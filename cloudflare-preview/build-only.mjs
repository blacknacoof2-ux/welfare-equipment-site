import { spawn, spawnSync } from 'node:child_process';
import { readFileSync, writeFileSync, copyFileSync, existsSync, readdirSync } from 'node:fs';
import { resolve } from 'node:path';
import assert from 'node:assert/strict';
import { setTimeout as delay } from 'node:timers/promises';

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
const guard = readJson('cloudflare-preview/wrangler.jsonc.template');
if (guard.name !== 'atomcare-welfare-site-preview' || guard.workers_dev !== false || guard.preview_urls !== false || guard.assets?.run_worker_first !== true || ['routes','route','services','d1_databases','kv_namespaces','r2_buckets','vars','secrets','triggers'].some(k => k in guard)) throw Error('Unsafe preview configuration');
run(process.execPath,['cloudflare-preview/preview-policy.test.mjs']);
run(npm,['ci','--no-audit','--no-fund']);
// Run #1 showed that OpenNext 1.20.19 requires Next >=16.4.5 on the 16.x line.
// Trial a patched 16.4 release in this disposable build only. Never force peer dependencies.
const adapter = '1.20.19';
const wrangler = '4.171.0';
// Exact versions verified by compatibility run #3 (2026-12-04).
const candidateNext = '16.4.6';
console.log('CANDIDATE_VERSIONS', JSON.stringify({baselineNext:pkg.dependencies.next,next:candidateNext,adapter,wrangler}));
run(npm,['view','next@'+candidateNext,'peerDependencies','engines','--json']);
run(npm,['view','@opennextjs/cloudflare@'+adapter,'peerDependencies','engines','--json']);
run(npm,['view','wrangler@'+wrangler,'engines','--json']);
run(npm,['install','--save-prod','--save-exact','--strict-peer-deps','--engine-strict','--no-audit','--no-fund','next@'+candidateNext]);
run(npm,['install','--save-dev','--save-exact','--strict-peer-deps','--engine-strict','--no-audit','--no-fund','@opennextjs/cloudflare@'+adapter,'wrangler@'+wrangler]);
const installed = readJson('package.json');
if (installed.dependencies.next !== candidateNext) throw Error('Unexpected Next candidate');
for (const [name,v] of Object.entries(pkg.dependencies)) if (name !== 'next' && installed.dependencies[name] !== v) throw Error('Application dependency changed: '+name);
run(npm,['ls','next','@opennextjs/cloudflare','wrangler']);
for (const [src,dst] of [['open-next.config.ts.template','open-next.config.ts'],['worker.mjs.template','cloudflare-preview-worker.mjs'],['wrangler.jsonc.template','wrangler.jsonc']]) {
  if (existsSync(dst)) throw Error('Use fresh clone: '+dst);
  copyFileSync('cloudflare-preview/'+src,dst);
}
run(npm,['exec','--','opennextjs-cloudflare','build']);
if (!existsSync('.open-next/worker.js') || !existsSync('.open-next/assets')) throw Error('Missing OpenNext output');
run(npm,['exec','--','wrangler','deploy','--dry-run','--outdir','.wrangler-dry-run']);
// Run only a local workerd instance. No upload, remote execution, or credentials.
const wranglerPkg = readJson('node_modules/wrangler/package.json');
const cli = resolve('node_modules/wrangler', typeof wranglerPkg.bin === 'string' ? wranglerPkg.bin : wranglerPkg.bin.wrangler);
const origin = 'http://127.0.0.1:8787';
const server = spawn(process.execPath,[cli,'dev','--local','--ip','127.0.0.1','--port','8787'],{
  env:{...env,CI:'true',WRANGLER_SEND_METRICS:'false'},
  stdio:['ignore','inherit','inherit']
});
let runtimeChecks = 0;
let spawnError;
server.on('error', error => { spawnError = error; });
async function request(path, method='GET') {
  const res = await fetch(origin+path,{method,redirect:'manual',signal:AbortSignal.timeout(20000)});
  assert.match(res.headers.get('x-robots-tag') ?? '',/noindex/i, path+' missing noindex');
  assert.match(res.headers.get('cache-control') ?? '',/no-store/i, path+' missing no-store');
  return res;
}
async function verify(path, status, {method='GET',contains}={}) {
  const res = await request(path,method);
  assert.equal(res.status,status,method+' '+path);
  const body = await res.text();
  if (contains) assert.ok(body.includes(contains),path+' missing expected content');
  if(method==='HEAD') assert.equal(body,'',path+' HEAD body');
  runtimeChecks++;
  console.log('RUNTIME_PASS',method,path,status);
  return body;
}
try {
  let ready = false;
  for(let attempt=0; attempt<90; attempt++){
    if(spawnError || server.exitCode!==null) throw Error('Local Wrangler exited before readiness');
    try {
      const res = await fetch(origin+'/robots.txt',{signal:AbortSignal.timeout(2000)});
      if(res.status===200){await res.text();ready=true;break;}
    }catch{}
    await delay(1000);
  }
  assert.ok(ready,'Local Worker readiness timed out');
  const home = await verify('/',200,{contains:'편안한 일상을 위한'});
  await verify('/products',200);
  await verify('/products?page=5',200);
  await verify('/products?q=WAG02',200);
  await verify('/products/wag02-adult-walker',200);
  await verify('/categories/safety-handle',200);
  await verify('/compare',200);
  await verify('/compare/wag02-vs-sporty',200);
  await verify('/consult',200);
  await verify('/guide/copay',200);
  await verify('/guide/welfare-equipment',200);
  await verify('/robots.txt',200,{contains:'Disallow: /'});
  await verify('/sitemap.xml',200,{contains:'/products?page=5'});
  await verify('/',200,{method:'HEAD'});
  const asset = home.match(/(?:src|href)="(\/_next\/static\/[^"?]+\.(?:css|js))(?:\?[^"]*)?"/);
  assert.ok(asset,'No static CSS/JS asset found in homepage HTML');
  await verify(asset[1],200);
  for (const route of ['/admin','/admin/login','/api/admin/smtp-test','/api/consultations','/internal/catalog-audit','/consult/cart','/unknown','/products%2f..%2fadmin']) await verify(route,404);
  for (const route of ['/api/consultations','/api/admin/smtp-test','/consult/cart']) await verify(route,405,{method:'POST'});
} finally {
  server.kill('SIGTERM');
}
writeFileSync('cloudflare-build-result.json',JSON.stringify({status:'BUILD_DRY_RUN_LOCAL_RUNTIME_PASS',baselineNext:pkg.dependencies.next,next:candidateNext,adapter,wrangler,runtimeChecks,remoteUpload:false,remoteDeployment:false},null,2)+'\n');
console.log('BUILD_DRY_RUN_LOCAL_RUNTIME_PASS',runtimeChecks,'local HTTP checks; no remote upload or deployment performed');
