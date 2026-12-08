const UUID=/^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/;
const headers={'Cache-Control':'no-store','X-Content-Type-Options':'nosniff','Referrer-Policy':'same-origin','Permissions-Policy':'camera=(self), microphone=()'};
const json=(value,status=200)=>new Response(JSON.stringify(value),{status,headers:{...headers,'Content-Type':'application/json'}});
async function boundedBody(request,max){const reader=request.body?.getReader();if(!reader)throw Error('body');const chunks=[];let size=0;while(true){const {done,value}=await reader.read();if(done)break;size+=value.length;if(size>max){await reader.cancel();throw Error('size');}chunks.push(value);}const result=new Uint8Array(size);let offset=0;for(const value of chunks){result.set(value,offset);offset+=value.length;}return result;}
export function createApp(assets){return {async fetch(request,env){try{
const url=new URL(request.url),path=url.pathname;
const email=request.headers.get('oai-authenticated-user-email');
const admin=!!email&&!!env.ADMIN_EMAIL&&email.toLowerCase()===env.ADMIN_EMAIL.toLowerCase();
if(path==='/admin'&&!email)return new Response(null,{status:302,headers:{...headers,Location:'/signin-with-chatgpt?return_to=%2Fadmin'}});
if(path==='/admin'||path.startsWith('/api/admin/')){if(!admin)return new Response('管理者アカウントでログインしてください。',{status:403,headers});}
if(path==='/api/submissions'){
if(request.method!=='POST')return json({error:'Method not allowed'},405);
if(request.headers.get('origin')!==url.origin||request.headers.get('X-Photo-Consent')!=='capture-and-send-v1')return json({error:'Consent required'},403);
if(!env.BUCKET)return json({error:'Storage unavailable'},503);
let form;try{const body=await boundedBody(request,9*1024*1024);form=await new Response(body,{headers:{'Content-Type':request.headers.get('Content-Type')||''}}).formData();}catch{return json({error:'Invalid or too large upload'},400);}
const id=form.get('id');if(typeof id!=='string'||!UUID.test(id))return json({error:'Invalid id'},400);
const buffers={};let received=0;for(const side of ['back','front']){const file=form.get(side);if(!file)continue;if(typeof file==='string'||file.type!=='image/jpeg'||file.size>4*1024*1024)return json({error:'JPEG files up to 4 MB required'},400);const bytes=new Uint8Array(await file.arrayBuffer());if(bytes.length<4||bytes[0]!==255||bytes[1]!==216||bytes[2]!==255)return json({error:'Invalid JPEG'},400);buffers[side]=bytes;received++;}if(!received)return json({error:'At least one JPEG is required'},400);
const recordKey='records/'+id+'.json',existing=await env.BUCKET.head(recordKey);for(const side of ['back','front'])if(buffers[side]&&!await env.BUCKET.head('photos/'+id+'/'+side+'.jpg'))await env.BUCKET.put('photos/'+id+'/'+side+'.jpg',buffers[side],{httpMetadata:{contentType:'image/jpeg'}});
if(existing)return json({ok:true,id,merged:true});
const createdAt=new Date().toISOString();await env.BUCKET.put('records/'+id+'.json',JSON.stringify({id,createdAt,consentVersion:'capture-and-send-v1'}),{httpMetadata:{contentType:'application/json'},customMetadata:{createdAt}});return json({ok:true,id});
}
if(path==='/api/admin/submissions'){
if(request.method!=='GET')return json({error:'Method not allowed'},405);
const list=await env.BUCKET.list({prefix:'records/',limit:50,cursor:url.searchParams.get('cursor')||undefined,include:['customMetadata']});return json({items:list.objects.map(o=>({id:o.key.slice(8,-5),createdAt:o.customMetadata?.createdAt||o.uploaded.toISOString()})),cursor:list.truncated?list.cursor:null});}
const photo=path.match(/^\/api\/admin\/photos\/([^/]+)\/(back|front)$/);
if(photo){if(request.method!=='GET'||!UUID.test(photo[1]))return json({error:'Not found'},404);const obj=await env.BUCKET.get('photos/'+photo[1]+'/'+photo[2]+'.jpg');if(!obj)return json({error:'Not found'},404);return new Response(obj.body,{headers:{...headers,'Content-Type':'image/jpeg','Content-Disposition':(url.searchParams.has('download')?'attachment':'inline')+'; filename="'+photo[2]+'.jpg"'}});}
if(path.startsWith('/api/'))return json({error:'Not found'},404);
if(request.method!=='GET'&&request.method!=='HEAD')return json({error:'Method not allowed'},405);
const key=path==='/'?'/index.html':path==='/admin'?'/admin.html':path;const asset=assets[key];if(!asset)return new Response('Not found',{status:404,headers});return new Response(request.method==='HEAD'?null:asset.body,{headers:{...headers,'Content-Type':asset.type,'Content-Security-Policy':"default-src 'self'; script-src 'self'; style-src 'self'; img-src 'self' blob:; media-src 'self' blob:; connect-src 'self'; object-src 'none'; base-uri 'self'; frame-ancestors 'self' https://chatgpt.com"}});
}catch{return json({error:'Server error'},500);}}};}
