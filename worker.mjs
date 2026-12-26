const headers={'Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer','X-Robots-Tag':'noindex, nofollow, noarchive','Content-Security-Policy':"default-src 'self'; connect-src 'self' https://image.thum.io; img-src 'self' blob: data:; style-src 'self' 'unsafe-inline'; frame-ancestors 'none'; base-uri 'none'; object-src 'none'; form-action 'none'"}
const json=(data,status=200)=>Response.json(data,{status,headers})
const bad=(message='Check your entry and try again.',status=400)=>{throw json({error:message},status)}
const invalid=()=>bad('This review link is invalid, expired or no longer active.',404)
const conflict=()=>bad('This review changed. Refresh and check the latest decision.',409)
const hex=b=>Array.from(new Uint8Array(b),v=>v.toString(16).padStart(2,'0')).join('')
const random=(size=32)=>hex(crypto.getRandomValues(new Uint8Array(size)))
const hash=async s=>hex(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(s)))
const tidy=(str,max)=>{if(typeof str!=='string'||!str.trim()||str.length>max)bad();return str.trim()}
const num=(n,max)=>{if(!Number.isFinite(n)||n<0||n>max)bad();return n}
const code=i=>'CR-'+String(i).padStart(3,'0')
const ttl=30*86400000
async function read(req,limit){
 if(!req.body||Number(req.headers.get('Content-Length'))>limit)bad('File or message is too large.',413)
 const stream=req.body.getReader(), chunks=[];let size=0
 while(true){const {done,value}=await stream.read();if(done)break
 size+=value.length;if(size>limit){await stream.cancel();bad('File or message is too large.',413)}chunks.push(value)}
 const buf=new Uint8Array(size);let offset=0
 for(const c of chunks){buf.set(c,offset);offset+=c.length}
 return buf
}
async function clean(bucket){
 const list=await bucket.list({prefix:'review/',limit:12}), keys=[]
 for(const item of list.objects){
 const id=item.key.slice(7)
 if(Number(id.split('-')[0])+ttl<Date.now())keys.push(item.key,'image/'+id)
 }
 for(const it of (await bucket.list({prefix:'quota/',limit:24})).objects)if(+it.key.slice(6).split('-')[0]<Math.floor(Date.now()/3600000)-1)keys.push(it.key)
 if(keys.length)await bucket.delete(keys)
}
async function allowCreation(req,bucket){
 const hour=Math.floor(Date.now()/3600000)
 const source=req.headers.get('cf-connecting-ip')||'shared'
 const key='quota/'+hour+'-'+await hash(hour+'|'+source)
 const limit=source==='shared'?100:15
 for(let attempt=0;attempt<3;attempt++){
 const old=await bucket.get(key),n=old?Number(await old.text()):0
 if(n>=limit)bad('Upload limit reached. Try again next hour.',429)
 if(await bucket.put(key,String(n+1),{onlyIf:old?{etagMatches:old.etag}:{etagDoesNotMatch:'*'}}))return
 }
 bad('Please wait a moment before uploading.',429)
}
async function create(req,b,ctx){
 let title
 try{title=decodeURIComponent(req.headers.get('X-Title')||'')}catch{bad()}
 title=tidy(title,70)
 const bytes=await read(req,6000000)
 if(bytes.length<100||bytes[0]!==255||bytes[1]!==216||bytes[2]!==255||bytes.at(-2)!==255||bytes.at(-1)!==217)bad('Select a valid screenshot.')
 await allowCreation(req,b)
 const now=Date.now(),id=now+'-'+random(16),secret=random(),salt=random(16)
 const client=await hash(secret+salt)
 const db={title,version:1,rev:1,expires:now+ttl,status:'In review',comments:[],requests:[],events:[{t:now,text:'Agency created the review.'}]}
 const doc={db,salt,owner:await hash(secret),guest:await hash(client)}
 await b.put('image/'+id,bytes,{httpMetadata:{contentType:'image/jpeg'}})
 try{await b.put('review/'+id,JSON.stringify(doc))}catch(e){await b.delete('image/'+id);throw e}
 ctx.waitUntil(clean(b).catch(()=>{}))
 return json({id,secret})
}
function apply(d,op,p,role){
 const at=Date.now(),who=role?'Client':'Agency'
 const c=d.comments.find(x=>x.id===p.id),r=d.requests.find(x=>x.id===p.id)
 let message=''
 if(op==='post'){
 const item={by:role,text:tidy(p.text,1800),at}
 if(p.id){if(!c)bad();c.answers.push(item);message='replied to comment #'+c.id}
 else{
 const id=d.comments.length+1
 if(p.spot){item.x=num(p.spot.x,100);item.y=num(p.spot.y,100)}
 d.comments.push({...item,id,v:1,answers:[]});message='added comment #'+id
 }
 }else if(op==='resolve'){
 if(!c)bad();c.done=!!p.done;message=(c.done?'resolved':'reopened')+' comment #'+c.id
 }else if(op==='quote'&&!role){
 if(p.id&&(!r||r.status!=='Pending'||p.previous!==r.at))conflict()
 if(p.comment&&(!d.comments.some(x=>x.id===p.comment)||d.requests.some(x=>x.comment===p.comment&&x!==r)))conflict()
 const item={id:r?r.id:d.requests.length+1,comment:p.comment||0,v:1,at,title:tidy(p.title,90),details:tidy(p.details,1500),amount:num(p.amount,999999),duration:num(p.duration,365),status:'Pending'}
 if(!Number.isInteger(item.duration)||+item.amount.toFixed(2)!==item.amount)bad()
 if(r)Object.assign(r,item);else d.requests.push(item)
 message=(r?'updated ':'proposed ')+code(item.id)+' · '+item.title+' · €'+item.amount+' · '+item.duration+' extra workdays'
 }else if(op==='decide'&&role){
 if(!r||r.status!=='Pending'||p.previous!==r.at)conflict()
 r.status=p.accept===true?'Approved':'Declined';r.decided=at;r.note=p.note?tidy(p.note,800):''
 message=r.status.toLowerCase()+' '+code(r.id)+' · €'+r.amount+(r.note?' — '+r.note:'')
 }else if(op==='sign'&&role){
 if(d.status!=='In review'||p.previous!==d.rev)conflict()
 const note=p.approve===true?'':tidy(p.note,1500)
 d.status=note?'Changes requested':'Approved';d.sign={note,t:at}
 if(note)d.comments.push({id:d.comments.length+1,v:1,by:1,at,text:note,answers:[]})
 message=note?'requested changes — '+note:'approved the design'
 }else bad('This action is unavailable for this link.',403)
 if(d.events.length>=600)bad('This review is full. Start a new review.',409)
 d.events.unshift({t:at,text:who+' '+message+'.'})
}
async function api(req,b,ctx){
 if(req.method!=='POST'||req.headers.get('X-Folio')!=='review')bad('Access denied.',403)
 const op=new URL(req.url).pathname.substring(5)
 if(op==='create')return create(req,b,ctx)
 let p
 try{p=JSON.parse(new TextDecoder().decode(await read(req,20000)))}catch{bad()}
 if(!/^\d{13}-[0-9a-f]{32}$/.test(p?.project)||!/^\w{64}$/.test(p?.secret))invalid()
 const key='review/'+p.project,img='image/'+p.project,check=await hash(p.secret)
 for(let i=0;i<4;i++){
 const current=await b.get(key)
 if(!current)invalid()
 const doc=await current.json(),d=doc.db,role=check===doc.owner?0:check===doc.guest?1:-1
 if(role<0)invalid()
 if(d.expires<=Date.now()){await b.delete([key,img]);invalid()}
 const result=async()=>json({role,db:d,client:role?null:await hash(p.secret+doc.salt)})
 if(op==='read')return p.rev===d.rev?json({same:true}):result()
 if(op==='image'){
 const image=await b.get(img);if(!image)invalid()
 return new Response(image.body,{headers:{...headers,'Content-Type':'image/jpeg'}})
 }
 if(op==='delete'&&!role){await b.delete([key,img]);return json({deleted:true})}
 if(op==='rotate'&&!role){doc.salt=random(16);doc.guest=await hash(await hash(p.secret+doc.salt))}
 else apply(d,op,p,role)
 d.rev++
 if(await b.put(key,JSON.stringify(doc),{onlyIf:{etagMatches:current.etag}}))return result()
 }
 conflict()
}
export default {async fetch(req,env,ctx){
 try{
 const path=new URL(req.url).pathname
 if(path.startsWith('/api/'))return await api(req,env.BUCKET,ctx)
 const k=path==='/'?'/index.html':path
 if(!Object.hasOwn(files,k))return new Response('Not found',{status:404,headers})
 const type={html:'text/html; charset=utf-8',js:'text/javascript; charset=utf-8',css:'text/css; charset=utf-8',webp:'image/webp',jpg:'image/jpeg',woff2:'font/woff2',txt:'text/plain'}[k.split('.').pop()]
 const body=Uint8Array.from(atob(files[k]),c=>c.charCodeAt(0))
 return new Response(body,{headers:{...headers,'Content-Type':type}})
 }catch(e){if(e instanceof Response)return e;return json({error:'Review storage is temporarily unavailable. Please try again.'},503)}
}}
