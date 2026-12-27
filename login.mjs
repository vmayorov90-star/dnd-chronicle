import {randomBytes,randomUUID,createHash,createPublicKey,verify} from 'node:crypto';
import {readFile,writeFile} from 'node:fs/promises';
const issuer='https://auth.openai.com',resource='https://api.openai.com/v1';
const rand=()=>randomBytes(32).toString('base64url');
const file=new URL('./.chronicle-host',import.meta.url);
let account,session,attempt,refreshing;
export function status(){return {models:session?.models||[],signedIn:!!session}}
async function json(url,opts={}){
 const r=await fetch(url,{...opts,signal:AbortSignal.timeout(20000)});
 if(!r.ok)throw Error('OpenAI HTTP '+r.status);
 return r.json()
}
export async function begin(port,fresh){
 if(!account)try{account=JSON.parse(await readFile(file,'utf8'))}catch{account={host:'urn:uuid:'+randomUUID()};await writeFile(file,JSON.stringify(account),{mode:0o600})}
 const client=fresh?null:account.client;
 const p=attempt={client,state:rand(),nonce:rand(),verifier:rand(),expires:Date.now()+600000,uri:'http://127.0.0.1:'+port+'/auth/callback'};
 return issuer+'/api/accounts/authorize?'+new URLSearchParams({client_id:client||'dynamic_agent_client',...client?{}:{agent_name_hint:'Chronicle'},ext_agent_host_id:account.host,response_type:'code',redirect_uri:p.uri,scope:'openid profile email offline_access resource.invoke chatgpt.tokens.use.direct',resource,state:p.state,nonce:p.nonce,code_challenge_method:'S256',code_challenge:createHash('sha256').update(p.verifier).digest('base64url')})
}
function exchange(fields){return json(issuer+'/api/accounts/oauth/token',{method:'POST',body:new URLSearchParams({...fields,resource})})}
export async function callback(q){
 const p=attempt;
 if(!p||p.state!==q.get('state')||Date.now()>p.expires)throw Error('Вход устарел');
 attempt=null;
 const client=q.get('client_id')||p.client;
 if(!client||client==='dynamic_agent_client'||(p.client&&client!==p.client)||!q.get('code'))throw Error('Вход отменен');
 const t=await exchange({grant_type:'authorization_code',client_id:client,code:q.get('code'),code_verifier:p.verifier,redirect_uri:p.uri});
 const discovery=await json(issuer+'/.well-known/openid-configuration');
 if(discovery.issuer!==issuer||new URL(discovery.jwks_uri).origin!==issuer)throw Error('OIDC issuer');
 const keys=await json(discovery.jwks_uri);
 const [h,b,s]=t.id_token.split('.'),parse=x=>JSON.parse(Buffer.from(x,'base64url')),header=parse(h);
 const jwk=keys.keys.find(k=>k.kid===header.kid&&k.kty==='RSA');
 if(!jwk||header.alg!=='RS256'||!verify('RSA-SHA256',Buffer.from(h+'.'+b),createPublicKey({key:jwk,format:'jwk'}),Buffer.from(s,'base64url')))throw Error('OIDC signature');
 const a=parse(b);
 if(a.iss!==issuer||![a.aud].flat().includes(client)||!(a.exp>Date.now()/1000)||a.nonce!==p.nonce||!a.sub||(p.client&&account.sub!==a.sub))throw Error('OIDC identity');
 if(!t.scope?.split(' ').includes('chatgpt.tokens.use.direct')||!t.access_token)throw Error('Нет доступа к плану');
 const catalog=await json(resource+'/models',{headers:{Authorization:'Bearer '+t.access_token}});
 const models=catalog.models.filter(m=>m.visibility==='list').map(({slug,display_name})=>({slug,name:display_name}));
 account={host:account.host,client,sub:a.sub};await writeFile(file,JSON.stringify(account),{mode:0o600});
 session={...t,models,expires:Date.now()+t.expires_in*1000}
}
export function logout(){session=null;attempt=null}
export async function infer(slug,instructions,input){
 const cur=session;
 if(!cur?.models.some(m=>m.slug===slug))throw Error('Выбери модель в настройках');
 if(cur.expires<Date.now()+60000){
 refreshing??=exchange({grant_type:'refresh_token',client_id:account.client,refresh_token:cur.refresh_token}).then(t=>{
 if(!t.access_token||t.scope&&!t.scope.split(' ').includes('chatgpt.tokens.use.direct'))throw Error('Повтори вход');
 Object.assign(cur,t,{expires:Date.now()+t.expires_in*1000})
 }).finally(()=>refreshing=null);
 await refreshing
 }
 if(session!==cur)throw Error('Повтори вход');
 const r=await fetch(resource+'/responses',{method:'POST',headers:{Authorization:'Bearer '+cur.access_token,'Content-Type':'application/json'},body:JSON.stringify({model:slug,instructions,input:[{role:'user',content:input}],store:false,stream:true}),signal:AbortSignal.timeout(110000)});
 if(!r.ok)throw Error('ChatGPT HTTP '+r.status+' · проверь доступ и лимит модели');
 return parseStream(r.body.pipeThrough(new TextDecoderStream()))
}
export async function parseStream(stream){
 let buf='',out='';
 for await(const part of stream){
 buf+=part;
 const lines=buf.split('\n');buf=lines.pop();
 for(const l of lines){
 if(!l.startsWith('data:')||l.includes('[DONE]'))continue;
 const e=JSON.parse(l.slice(5));
 if(e.type==='response.output_text.delta')out+=e.delta;
 if(e.type==='response.completed')return out||e.response.output.flatMap(o=>o.content||[]).map(x=>x.text||'').join('');
 if(['response.failed','response.incomplete','error'].includes(e.type))throw Error('Ответ прерван')
 }}
 throw Error('Поток прерван')
}
