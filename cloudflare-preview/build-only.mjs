import { spawn, spawnSync } from 'node:child_process';
import { readFileSync, writeFileSync, copyFileSync, existsSync, readdirSync } from 'node:fs';
import { resolve } from 'node:path';
import assert from 'node:assert/strict';
import { setTimeout as delay } from 'node:timers/promises';

const readJson = (path) => JSON.parse(readFileSync(path, 'utf8'));
const mode = process.argv[2] ?? '--local-check';
const branch = 'feat/welfare-cloudflare-preview';
if (!['--local-check','--cloudflare-build','--upload-only'].includes(mode) || process.argv.length > 3) throw Error('Unknown mode');
const cloudflareMode = mode !== '--local-check';
if (cloudflareMode && (process.env.WORKERS_CI !== '1' || process.env.WORKERS_CI_BRANCH !== branch || !/^[a-f0-9]{40}$/.test(process.env.WORKERS_CI_COMMIT_SHA ?? ''))) throw Error('Cloudflare CI preview branch required');
const commitSha = cloudflareMode ? process.env.WORKERS_CI_COMMIT_SHA : null;
const forbidden = /^(SUPABASE_|CRM_|CONSULTATION_|ADMIN_SMTP_|SMTP_|DATABASE_URL$|NEXT_PUBLIC_SUPABASE_|BRIDGE_PROBE_TOKEN$)/i;
const expectedService = [{binding:'CRM_BRIDGE',service:'atomcare-welfare-v2',entrypoint:'WelfareIntakeBridge'}];
for (const name of Object.keys(process.env)) {
  if (forbidden.test(name)) throw Error('Sensitive application environment detected: ' + name);
}
if (mode === '--upload-only') {
  const report = readJson('cloudflare-build-result.json');
  const cfg = readJson('wrangler.jsonc');
  const template = readJson('cloudflare-preview/wrangler.jsonc.template');
  assert.equal(report.status,'BUILD_DRY_RUN_LOCAL_RUNTIME_PASS');
  assert.equal(report.mode,'--cloudflare-build');
  assert.equal(report.commitSha,commitSha);
  assert.equal(report.runtimeChecks,31);
  assert.equal(report.bridgeMockChecks,5);
  assert.equal(report.remoteUpload,false);
  assert.equal(report.remoteDeployment,false);
  assert.equal(report.next,'16.4.6');
  assert.equal(report.adapter,'1.20.19');
  assert.equal(report.wrangler,'4.171.0');
  assert.deepEqual(cfg,template);
  assert.deepEqual(Object.keys(cfg).sort(),['assets','compatibility_date','compatibility_flags','main','name','preview_urls','workers_dev','services'].sort());
  assert.deepEqual(cfg.services,expectedService);
  assert.equal(cfg.name,'atomcare-welfare-site-preview');
  assert.equal(cfg.workers_dev,false);
  assert.equal(cfg.preview_urls,false);
  assert.equal(cfg.assets.run_worker_first,true);
  assert.equal(cfg.assets.html_handling,'none');
  assert.equal(cfg.assets.not_found_handling,'none');
  assert.equal(cfg.assets.directory,'.open-next/assets');
  assert.equal(cfg.main,'cloudflare-preview-worker.mjs');
  assert.equal(readFileSync(cfg.main,'utf8'),readFileSync('cloudflare-preview/worker.mjs.template','utf8'));
  assert.equal(readJson('node_modules/wrangler/package.json').version,'4.171.0');
  assert.ok(existsSync('.open-next/worker.js') && existsSync('.open-next/assets'));
  const wp = readJson('node_modules/wrangler/package.json');
  const uploadCli = resolve('node_modules/wrangler',typeof wp.bin === 'string' ? wp.bin : wp.bin.wrangler);
  console.log('UPLOAD_ONLY_GATE_PASS', cfg.name, commitSha);
  const uploaded = spawnSync(process.execPath,[uploadCli,'versions','upload','--config','wrangler.jsonc'],{stdio:'inherit',env:process.env});
  if (uploaded.error || uploaded.status !== 0) throw Error('Version upload failed; do not activate any deployment');
  console.log('INACTIVE_VERSION_UPLOAD_COMPLETE');
  process.exit(0);
}
const pkg = readJson('package.json');
if (pkg.name !== 'welfare-equipment-site' || pkg.dependencies.next !== '16.4.0') throw Error('Wrong repository or baseline');
if (process.versions.node.split('.')[0] !== '22') throw Error('Node 22 required');
if (process.env.GITHUB_REF_NAME && process.env.GITHUB_REF_NAME !== 'feat/welfare-cloudflare-preview') throw Error('Wrong CI branch');
for (const name of readdirSync('.')) {
  if ((name.startsWith('.env') && name !== '.env.example') || name.startsWith('.dev.vars')) throw Error('Use a clean clone without environment files');
}
if (!cloudflareMode && Object.keys(process.env).some(name => /^(CLOUDFLARE_API_TOKEN|CF_API_TOKEN|CLOUDFLARE_API_KEY|CF_API_KEY)$/i.test(name))) throw Error('Local check must not have Cloudflare credentials');
const npm = process.platform === 'win32' ? 'npm.cmd' : 'npm';
// Build subprocesses receive only basic OS variables, never the Cloudflare upload token.
const safeEnv = Object.fromEntries(Object.entries(process.env).filter(([key]) => /^(PATH|HOME|USER|LOGNAME|SHELL|TMPDIR|TMP|TEMP|SystemRoot|ComSpec|PATHEXT|LANG|LC_.*|TERM|CI|GITHUB_REF_NAME)$/i.test(key)));
const env = {...safeEnv, NEXT_PUBLIC_SITE_URL:cloudflareMode?'https://atomcare-welfare-site-preview.blacknacoof2.workers.dev':'http://localhost:8787', CONSULTATION_SMTP_ENABLED:'false', ADMIN_SMTP_TEST_ENABLED:'false', NEXT_TELEMETRY_DISABLED:'1', WRANGLER_SEND_METRICS:'false'};
function run(bin, args, capture = false) {
  const result = spawnSync(bin, args, {env, encoding:'utf8', stdio: capture ? ['ignore','pipe','inherit'] : 'inherit', shell:process.platform === 'win32' && bin === npm});
  if (result.error || result.status !== 0) throw Error('Command failed: ' + bin + ' ' + args.join(' '));
  return result.stdout;
}
const guard = readJson('cloudflare-preview/wrangler.jsonc.template');
if (guard.name !== 'atomcare-welfare-site-preview' || guard.workers_dev !== false || guard.preview_urls !== false || guard.assets?.run_worker_first !== true || ['routes','route','d1_databases','kv_namespaces','r2_buckets','vars','secrets','triggers'].some(k => k in guard)) throw Error('Unsafe preview configuration');
assert.deepEqual(guard.services,expectedService);
assert.deepEqual(Object.keys(guard).sort(),['assets','compatibility_date','compatibility_flags','main','name','preview_urls','workers_dev','services'].sort());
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
// Local RPC fixture only: a separate Worker with no DB, network, or mail bindings.
// Production CRM service is never reachable from this local dev configuration.
const localToken='LOCAL_TEST_ONLY_'+'x'.repeat(32);
const localCfg={...guard,services:[{...expectedService[0],service:'atomcare-welfare-bridge-mock'}],vars:{BRIDGE_PROBE_TOKEN:localToken}};
writeFileSync('wrangler.local.jsonc',JSON.stringify(localCfg,null,2));
writeFileSync('bridge-mock.mjs',[
  "import { WorkerEntrypoint } from 'cloudflare:workers';",
  "export default {fetch(){return new Response(null,{status:404})}};",
  "export class WelfareIntakeBridge extends WorkerEntrypoint {",
  "  async probe(marker){return marker==='ATOMCARE-WELFARE-TEST-V1'?{ok:true,code:'BRIDGE_PROBE_PASS',protocol:'welfare-intake-probe-v1',storage:'NOT_ATTEMPTED',email:'NOT_ATTEMPTED'}:{ok:false,code:'SYNTHETIC_ONLY'}}",
  "}"
].join('\n'));
writeFileSync('wrangler.mock.jsonc',JSON.stringify({name:'atomcare-welfare-bridge-mock',main:'bridge-mock.mjs',compatibility_date:guard.compatibility_date,workers_dev:false,preview_urls:false},null,2));
const origin = 'http://127.0.0.1:8787';
const server = spawn(process.execPath,[cli,'dev','--local','-c','wrangler.local.jsonc','-c','wrangler.mock.jsonc','--ip','127.0.0.1','--port','8787'],{
  env:{...env,CI:'true',WRANGLER_SEND_METRICS:'false'},
  stdio:['ignore','inherit','inherit']
});
let runtimeChecks = 0;
let bridgeMockChecks = 0;
let spawnError;
server.on('error', error => { spawnError = error; });
async function request(path, method='GET', headers={}) {
  const res = await fetch(origin+path,{method,headers,redirect:'manual',signal:AbortSignal.timeout(20000)});
  assert.match(res.headers.get('x-robots-tag') ?? '',/noindex/i, path+' missing noindex');
  assert.match(res.headers.get('cache-control') ?? '',/no-store/i, path+' missing no-store');
  return res;
}
async function verify(path, status, {method='GET',contains,headers={}}={}) {
  const res = await request(path,method,headers);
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
  const probePath='/internal/bridge-probe';
  await verify(probePath,404); bridgeMockChecks++;
  await verify(probePath,404,{headers:{'X-Atomcare-Bridge-Test':'z'.repeat(localToken.length)}}); bridgeMockChecks++;
  const probe=await verify(probePath,200,{headers:{'X-Atomcare-Bridge-Test':localToken}});
  assert.deepEqual(JSON.parse(probe),{ok:true,code:'BRIDGE_PROBE_PASS',protocol:'welfare-intake-probe-v1',storage:'NOT_ATTEMPTED',email:'NOT_ATTEMPTED'}); bridgeMockChecks++;
  await verify(probePath,405,{method:'POST',headers:{'X-Atomcare-Bridge-Test':localToken}}); bridgeMockChecks++;
  await verify(probePath+'?invalid=1',404,{headers:{'X-Atomcare-Bridge-Test':localToken}}); bridgeMockChecks++;
  assert.equal(runtimeChecks,31);
  assert.equal(bridgeMockChecks,5);
  console.log('LOCAL_MOCK_RPC_PASS',bridgeMockChecks,'no production CRM call');
} finally {
  server.kill('SIGTERM');
}
writeFileSync('cloudflare-build-result.json',JSON.stringify({status:'BUILD_DRY_RUN_LOCAL_RUNTIME_PASS',mode,commitSha,baselineNext:pkg.dependencies.next,next:candidateNext,adapter,wrangler,runtimeChecks,bridgeMockChecks,remoteUpload:false,remoteDeployment:false},null,2)+'\n');
console.log('BUILD_DRY_RUN_LOCAL_RUNTIME_PASS',runtimeChecks,'local HTTP checks; no remote upload or deployment performed');
