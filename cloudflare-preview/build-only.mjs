import { spawnSync } from 'node:child_process';
import { readFileSync, writeFileSync, copyFileSync, existsSync, readdirSync } from 'node:fs';

const readJson = (path) => JSON.parse(readFileSync(path, 'utf8'));
const pkg = readJson('package.json');
if (pkg.name !== 'welfare-equipment-site' || pkg.dependencies.next !== '16.4.0') throw Error('Wrong repository or baseline');
if (process.versions.node.split('.')[0] !== '22') throw Error('Node 22 required');
if (process.env.GITHUB_REF_NAME && process.env.GITHUB_REF_NAME !== 'feat/welfare-cloudflare-preview') throw Error('Wrong CI branch');
for (const name of readdirSync('.')) {
  if ((name.startsWith('.env') && name !== '.env.example') || name.startsWith('.dev.vars')) throw Error('Use a clean clone without environment files');
}
for (const name of Object.keys(process.env)) {
  if (/^(SUPABASE_|CRM_|CONSULTATION_|ADMIN_SMTP_|SMTP_|CLOUDFLARE_API_TOKEN$|CF_API_TOKEN$)/i.test(name)) throw Error('Sensitive environment detected: ' + name);
}
const npm = process.platform === 'win32' ? 'npm.cmd' : 'npm';
const env = {...process.env, NEXT_PUBLIC_SITE_URL:'http://localhost:8787', CONSULTATION_SMTP_ENABLED:'false', ADMIN_SMTP_TEST_ENABLED:'false', NEXT_TELEMETRY_DISABLED:'1'};
function run(bin, args, capture = false) {
  const result = spawnSync(bin, args, {env, encoding:'utf8', stdio: capture ? ['ignore','pipe','inherit'] : 'inherit', shell:process.platform === 'win32' && bin === npm});
  if (result.error || result.status !== 0) throw Error('Command failed: ' + bin + ' ' + args.join(' '));
  return result.stdout;
}
function version(name) {
  const v = JSON.parse(run(npm,['view',name+'@latest','version','--json'],true));
  if (typeof v !== 'string' || !/^\d+\.\d+\.\d+$/.test(v)) throw Error('Unverified stable version: '+name);
  return v;
}
const guard = readJson('cloudflare-preview/wrangler.jsonc.template');
if (guard.name !== 'atomcare-welfare-site-preview' || guard.workers_dev !== false || guard.preview_urls !== false || guard.assets?.run_worker_first !== true || ['routes','route','services','d1_databases','kv_namespaces','r2_buckets','vars','secrets','triggers'].some(k => k in guard)) throw Error('Unsafe preview configuration');
run(process.execPath,['cloudflare-preview/preview-policy.test.mjs']);
run(npm,['ci','--no-audit','--no-fund']);
const adapter = version('@opennextjs/cloudflare');
const wrangler = version('wrangler');
console.log('CANDIDATE_VERSIONS', JSON.stringify({next:pkg.dependencies.next, adapter, wrangler}));
run(npm,['view','@opennextjs/cloudflare@'+adapter,'peerDependencies','engines','--json']);
run(npm,['view','wrangler@'+wrangler,'engines','--json']);
run(npm,['install','--save-dev','--save-exact','--strict-peer-deps','--engine-strict','--no-audit','--no-fund','@opennextjs/cloudflare@'+adapter,'wrangler@'+wrangler]);
const installed = readJson('package.json');
for (const [name,v] of Object.entries(pkg.dependencies)) if (installed.dependencies[name] !== v) throw Error('Application dependency changed: '+name);
run(npm,['ls','next','@opennextjs/cloudflare','wrangler']);
for (const [src,dst] of [['open-next.config.ts.template','open-next.config.ts'],['worker.mjs.template','cloudflare-preview-worker.mjs'],['wrangler.jsonc.template','wrangler.jsonc']]) {
  if (existsSync(dst)) throw Error('Use fresh clone: '+dst);
  copyFileSync('cloudflare-preview/'+src,dst);
}
run(npm,['exec','--','opennextjs-cloudflare','build']);
if (!existsSync('.open-next/worker.js') || !existsSync('.open-next/assets')) throw Error('Missing OpenNext output');
run(npm,['exec','--','wrangler','deploy','--dry-run','--outdir','.wrangler-dry-run']);
writeFileSync('cloudflare-build-result.json',JSON.stringify({status:'BUILD_AND_DRY_RUN_PASS',next:pkg.dependencies.next,adapter,wrangler,remoteUpload:false,remoteDeployment:false},null,2)+'\n');
console.log('BUILD_AND_DRY_RUN_PASS; no remote upload or deployment performed');
