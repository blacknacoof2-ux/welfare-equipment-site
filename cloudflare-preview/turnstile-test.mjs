// SEO-11H: temporary, storage-free test for the actual CRM Turnstile verifier.
export const turnstileTestPath='/internal/turnstile-test';
const host='atomcare-welfare-site-preview.blacknacoof2.workers.dev';
const action='welfare_intake_test';
const headers={'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-store','X-Robots-Tag':'noindex, nofollow, noarchive','X-Content-Type-Options':'nosniff','Referrer-Policy':'same-origin','X-Frame-Options':'DENY','Content-Security-Policy':"default-src 'none'; script-src https://challenges.cloudflare.com; frame-src https://challenges.cloudflare.com; connect-src https://challenges.cloudflare.com; style-src 'unsafe-inline'; form-action 'self'; base-uri 'none'; frame-ancestors 'none'"};
const response=(body,status=200,more={})=>new Response(body,{status,headers:{...headers,...more}});
const page=(body,status=200)=>response('<!doctype html><html lang="ko"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>아톰케어 보안 인증 시험</title><style>body{margin:0;background:#f5f7f3;color:#173f39;font:18px/1.65 system-ui,sans-serif}main{box-sizing:border-box;max-width:680px;margin:48px auto;padding:28px;background:#fff;border-radius:16px}button{font:inherit;border:0;border-radius:8px;background:#173f39;color:#fff;padding:12px 20px;margin-top:16px}a{color:#173f39}pre{white-space:pre-wrap}</style><main><a href="/">ATOMCARE</a>'+body+'</main></html>',status);
const fail=(status=503)=>page('<h1>인증 시험 불가</h1><p>시험 설정 또는 인증 결과를 확인해 주세요.</p><a href="'+turnstileTestPath+'">다시 시도</a>',status);
const storageFree=v=>v?.storage==='NOT_ATTEMPTED'&&v?.email==='NOT_ATTEMPTED';
async function readToken(request){
  if(!/^application\/x-www-form-urlencoded(?:\s*;.*)?$/i.test(request.headers.get('content-type')||'')||!request.body||Number(request.headers.get('content-length')||0)>8192)return null;
  const reader=request.body.getReader(),decoder=new TextDecoder('utf-8',{fatal:true});let raw='',size=0;
  try{while(true){const x=await reader.read();if(x.done)break;size+=x.value.length;if(size>8192){await reader.cancel();return null;}raw+=decoder.decode(x.value,{stream:true});}raw+=decoder.decode();}catch{return null;}finally{reader.releaseLock();}
  const fields=new URLSearchParams(raw);
  if([...fields.keys()].length!==1||fields.getAll('cf-turnstile-response').length!==1)return null;
  const token=fields.get('cf-turnstile-response');
  return token&&token.length<=2048?token:null;
}
export async function handleTurnstileTest(request,env){
  const url=new URL(request.url);
  if(url.pathname!==turnstileTestPath||url.search||env.WELFARE_TURNSTILE_TEST_ENABLED!=='true')return response(null,404);
  if(!['GET','POST'].includes(request.method))return response(null,405,{Allow:'GET, POST'});
  if(!env.CRM_BRIDGE)return fail();
  if(request.method==='POST'&&(request.headers.get('origin')!==url.origin||request.headers.get('sec-fetch-site')==='cross-site'))return fail(403);
  let cfg;try{cfg=await env.CRM_BRIDGE.getTurnstileTestConfig();}catch{return fail();}
  if(cfg?.ok!==true||cfg.action!==action||!storageFree(cfg)||typeof cfg.siteKey!=='string'||!/^[A-Za-z0-9_-]{11,128}$/.test(cfg.siteKey))return fail();
  if(request.method==='GET')return page('<h1>Turnstile 보안 인증 시험</h1><p>개인정보를 입력하지 않는 시험입니다. 상담 저장, 이메일 및 문자를 발송하지 않습니다.</p><form method="post" action="'+turnstileTestPath+'"><div class="cf-turnstile" data-sitekey="'+cfg.siteKey+'" data-action="'+action+'"></div><script src="https://challenges.cloudflare.com/turnstile/v0/api.js" async defer></script><button type="submit">인증 시험 실행</button></form>');
  const token=await readToken(request);if(!token)return fail(400);
  let result;try{result=await env.CRM_BRIDGE.verifyTurnstileTest(token);}catch{return fail();}
  if(result?.ok!==true||result.code!=='TURNSTILE_TEST_PASS'||result.hostname!==host||result.action!==action||!storageFree(result))return fail(422);
  return page('<h1>인증 시험 성공</h1><pre>TURNSTILE_TEST_PASS\nstorage: NOT_ATTEMPTED\nemail: NOT_ATTEMPTED</pre><p>실제 상담 접수는 계속 닫혀 있습니다.</p><a href="/">홈페이지</a>');
}
