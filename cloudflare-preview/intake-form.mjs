// SEO-11B candidate; intentionally not imported by the live Worker yet.
export const intakePath='/consult/request';
const products=['성인용보행기','목욕의자','수동휠체어','전동침대','기타 복지용구','미정'];
const uuid=/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i;
const esc=x=>String(x??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const safeHeaders={'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-store','X-Robots-Tag':'noindex, nofollow, noarchive','X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer','X-Frame-Options':'DENY','Content-Security-Policy':"default-src 'none'; script-src https://challenges.cloudflare.com; frame-src https://challenges.cloudflare.com; connect-src https://challenges.cloudflare.com; style-src 'unsafe-inline'; form-action 'self'; base-uri 'none'; frame-ancestors 'none'"};
function html(body,status=200){return new Response('<!doctype html><html lang="ko"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>아톰케어 복지용구 상담</title><style>*{box-sizing:border-box}body{font:17px/1.65 system-ui,sans-serif;color:#173f39;background:#f5f7f3;margin:0}main{max-width:720px;margin:auto;padding:24px}section{background:white;padding:24px;border-radius:16px}label{display:block;margin:12px 0}input:not([type=checkbox]),select,button{display:block;width:100%;padding:12px;font:inherit;border:1px solid #b9c9c3;border-radius:8px}button{background:#173f39;color:white;margin-top:20px}a{color:#173f39}pre{font:inherit;white-space:pre-wrap;overflow-wrap:anywhere}p{overflow-wrap:anywhere}</style><main><a href="/">ATOMCARE</a><section>'+body+'</section></main></html>',{status,headers:safeHeaders});}
const unavailable=()=>html('<h1>상담 신청 준비 중</h1><p>온라인 신청은 아직 열리지 않았습니다.</p><a href="/consult">복지용구 추천으로 돌아가기</a>',503);
function goodNotice(n){return n?.ok===true&&typeof n.notice==='string'&&n.notice.trim().length>=30&&n.notice.length<=5000&&/^[a-f0-9]{64}$/.test(n.noticeHash)&&typeof n.siteKey==='string'&&/^[A-Za-z0-9_-]{11,128}$/.test(n.siteKey)&&n.action==='welfare_intake';}
function form(n,v={},message='',status=200){
 const opt=(value,label,selected)=>'<option value="'+esc(value)+'"'+(selected===value?' selected':'')+'>'+esc(label)+'</option>';
 return html('<h1>개인·기관 복지용구 상담</h1><p>인정번호, 주민등록번호, 질병·건강정보는 입력하지 마세요.</p>'+(message?'<p role="alert">'+esc(message)+'</p>':'')+'<form method="post" action="'+intakePath+'"><input type="hidden" name="requestId" value="'+esc(v.requestId||crypto.randomUUID())+'"><input type="hidden" name="noticeHash" value="'+esc(n.noticeHash)+'"><label>신청 유형<select name="type">'+opt('PERSONAL','개인',v.type)+opt('INSTITUTION','기관',v.type)+'</select></label><label>신청자명<input name="name" maxlength="80" required autocomplete="name" value="'+esc(v.name)+'"></label><label>연락처<input name="phone" type="tel" maxlength="40" required autocomplete="tel" value="'+esc(v.phone)+'"></label><label>기관명 (기관 상담만 입력)<input name="org" maxlength="100" value="'+esc(v.org)+'"></label><label>관심 품목<select name="product">'+products.map(p=>opt(p,p,v.product)).join('')+'</select></label><label>상담 목적<select name="purpose">'+opt('GENERAL','일반 상담',v.purpose)+opt('PURCHASE','구입 상담',v.purpose)+opt('RENTAL','대여 상담',v.purpose)+'</select></label><h2>개인정보 수집·이용 안내</h2><pre>'+esc(n.notice)+'</pre><label><input type="checkbox" name="consent" value="yes" required> 안내문을 읽었으며 개인정보 수집·이용에 동의합니다.</label><div class="cf-turnstile" data-sitekey="'+esc(n.siteKey)+'" data-action="welfare_intake"></div><script src="https://challenges.cloudflare.com/turnstile/v0/api.js" async defer></script><button type="submit">상담 신청</button></form>',status);
}
async function parse(req){
 if(!/^application\/x-www-form-urlencoded(?:\s*;.*)?$/i.test(req.headers.get('content-type')||'')||!req.body)return null;
 if(Number(req.headers.get('content-length')||0)>16000)return null;
 const reader=req.body.getReader(), decoder=new TextDecoder('utf-8',{fatal:true});let raw='',bytes=0;
 try{while(true){const x=await reader.read();if(x.done)break;bytes+=x.value.length;if(bytes>16000){await reader.cancel();return null;}raw+=decoder.decode(x.value,{stream:true});}raw+=decoder.decode();}catch{return null;}finally{reader.releaseLock();}
 const f=new URLSearchParams(raw),keys=['requestId','noticeHash','type','name','phone','org','product','purpose','consent','cf-turnstile-response'];
 if([...f.keys()].length!==keys.length||keys.some(k=>f.getAll(k).length!==1))return null;
 const v=Object.fromEntries(keys.map(k=>[k,f.get(k)]));
 if(!uuid.test(v.requestId)||!(/^[a-f0-9]{64}$/).test(v.noticeHash)||!['PERSONAL','INSTITUTION'].includes(v.type)||!products.includes(v.product)||!['GENERAL','PURCHASE','RENTAL'].includes(v.purpose)||v.consent!=='yes'||!v['cf-turnstile-response']||v['cf-turnstile-response'].length>2048)return null;
 for(const [k,max] of [['name',80],['phone',40],['org',100]])if(v[k].length>max||/[\u0000-\u001f\u007f]/.test(v[k]))return null;
 v.name=v.name.trim();v.org=v.org.trim();v.phone=v.phone.trim();
 if(!v.name||!/^0(?:1[016789]\d{7,8}|2\d{7,8}|[3-6]\d{8,9}|70\d{8})$/.test(v.phone.replace(/[^0-9]/g,''))||(v.type==='INSTITUTION'?!v.org:!!v.org))return null;
 return v;
}
export async function handleIntake(req,env){
 const url=new URL(req.url);
 if(url.pathname!==intakePath||url.search)return new Response(null,{status:404,headers:safeHeaders});
 if(!['GET','POST'].includes(req.method))return new Response(null,{status:405,headers:{...safeHeaders,Allow:'GET, POST'}});
 // The UI remains off until explicit runtime approval; CRM has a separate independent gate.
 if(env.WELFARE_INTAKE_FORM_ENABLED!=='true'||!env.CRM_BRIDGE)return unavailable();
 if(req.method==='POST'&&(req.headers.get('origin')!==url.origin||req.headers.get('sec-fetch-site')==='cross-site'))return html('<h1>잘못된 요청</h1>',403);
 let n;try{n=await env.CRM_BRIDGE.getConsultationNotice();}catch{return unavailable();}
 if(!goodNotice(n))return unavailable();
 if(req.method==='GET')return form(n);
 const v=await parse(req);if(!v)return form(n,{},'입력 항목과 보안 확인을 다시 확인해 주세요.',400);
 // Retain the same ID and payload for uncertain outcomes, require a new captcha and consent.
 if(v.noticeHash!==n.noticeHash)return form(n,v,'안내문이 변경되었습니다. 다시 확인하고 동의해 주세요.',409);
 let r;try{r=await env.CRM_BRIDGE.submitConsultation({requestId:v.requestId,name:v.name,phone:v.phone,type:v.type,product:v.product,org:v.org,purpose:v.purpose,consent:true,noticeHash:v.noticeHash,captcha:v['cf-turnstile-response']});}catch{return form(n,v,'접수 결과를 확인하지 못했습니다. 같은 내용으로 보안 확인 후 다시 시도해 주세요.',503);}
 if(r?.ok===true&&['ACCEPTED','ALREADY_ACCEPTED'].includes(r.code)&&r.requestNumber==='WEB-'+v.requestId.toLowerCase())return html('<h1>상담 접수 완료</h1><p>접수번호: '+esc(r.requestNumber)+'</p><p>담당자가 확인 후 연락드리겠습니다.</p><a href="/">홈페이지</a>');
 if(r?.code==='REQUEST_CONFLICT')return html('<h1>접수번호 확인 필요</h1><p>중복 접수를 방지하기 위해 담당자에게 확인해 주세요.</p><p>확인번호: '+esc(v.requestId)+'</p>',409);
 return form(n,v,'접수에 실패했습니다. 입력 내용과 보안 확인을 다시 확인해 주세요.',503);
}
