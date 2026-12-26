let project,secret,client,saving=false,shownAt,shownRev,photoURL,dead=false,reading=false
const home=location.origin+'/'
const link=k=>home+'#review/'+project+'/'+k
const expiry=()=>new Date(db.expires).toLocaleString(undefined,{dateStyle:'medium',timeStyle:'short'})
window.addEventListener('hashchange',()=>location.reload())
window.addEventListener('pageshow',e=>{if(e.persisted&&live)location.reload()})
function warn(msg){
 if(!modal.open)return toast(msg)
 let el=$('problem')
 if(!el){el=document.createElement('p');el.id='problem';el.setAttribute('role','alert');modal.querySelector('.dialogbody').append(el)}
 el.textContent=msg;el.scrollIntoView({block:'nearest'})
}
async function call(op,data={},image,title){
 const response=await fetch('/api/'+op,{method:'POST',headers:{'X-Folio':'review',...(image?{'Content-Type':'image/jpeg','X-Title':encodeURIComponent(title)}:{'Content-Type':'application/json'})},body:image||JSON.stringify({project,secret,...data}),cache:'no-store',credentials:'omit',signal:AbortSignal.timeout(45000)})
 if(response.ok&&op==='image')return response.blob()
 const result=await response.json().catch(()=>({}))
 if(!response.ok){const e=new Error(result.error||'Could not reach Folio. Try again.');e.status=response.status;throw e}
 return result
}
function uploadDialog(){
 pop('New review','<label for="weburl">Website URL</label><div class="linkrow"><input type="url" autocomplete="off" id="weburl" placeholder="https://example.com" inputmode="url">'+btn('captureurl','Capture','btn primary')+'</div><p class="sm" id="capturestatus" role="status">Public pages only. Thum.io receives and may cache the URL and desktop image. Keep private links out.</p><div class="divider">or upload a screenshot</div><label class="drop" id="drop"><input id="file" type="file" accept="image/png,image/jpeg,image/webp"><img hidden id="preview" alt=""><b id="chosen">Choose a screenshot or drop it here</b><span class="sm">PNG, JPEG or WebP · up to 16 MB</span></label><label>Review name<input name="title" required maxlength="70" placeholder="e.g. Studio website · Home"></label><p class="sm privacy">A compressed copy is stored online for this review. Links expire after 30 days. Only use images you can share and remove sensitive details first.</p>',cancel+ok('Create review'),async o=>{
 if(!shot)return warn('Capture a website or choose a screenshot first.')
 if(saving)return
 saving=true
 formEl.querySelectorAll('button,input').forEach(n=>n.disabled=true)
 const submitBtn=formEl.querySelector('[type=submit]');submitBtn.textContent='Uploading…'
 try{
 const result=await call('create',{},shot,o.title.trim())
 sessionStorageSafe('newReview',result.id)
 location.assign(home+'#review/'+result.id+'/'+result.secret)
 }catch(e){saving=false;formEl.querySelectorAll('button,input').forEach(n=>n.disabled=false);submitBtn.textContent='Create review';warn(e.message)}
 })
 const formEl=$('form'),drop=$('drop'),file=$('file'),title=formEl.elements.title,preview=$('preview'),choose=$('chosen')
 const urlField=$('weburl'),capture=formEl.querySelector('[data-do=captureurl]'),status=$('capturestatus')
 let controller
 const stop=()=>{controller?.abort();controller=null;capture.disabled=false;capture.textContent='Capture'}
 urlField.oninput=()=>{stop();sequence++;status.textContent='Use a public page only. Thum.io may cache this URL and image.';if(shot){shot=null;preview.hidden=true;choose.textContent='Choose a screenshot or drop it here'}}
 urlField.onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();capture.click()}}
 capture.onclick=async()=>{
 $('problem')?.remove()
 let u
 try{
 const raw=urlField.value.trim()
 u=new URL(/^https?:/i.test(raw)?raw:'https://'+raw)
 if(!/^https?:$/.test(u.protocol)||u.username||u.password||u.port||u.hash||u.search||!/^([a-z0-9-]+[.])+[a-z]{2,}$/i.test(u.hostname)||/[.](local|internal|localhost|test|invalid|lan|home)$/i.test(u.hostname)||u.href.length>1500)throw Error()
 }catch{return warn('Enter a public website address without a login, port, query string or # fragment.')}
 urlField.value=u.href;sequence++;shot=null;preview.hidden=true;capture.disabled=true;capture.textContent='Capturing…';status.textContent='Loading the desktop view. This can take up to 40 seconds.'
 const abort=controller=new AbortController(),timer=setTimeout(()=>abort.abort(),40000)
 try{
 const r=await fetch('https://image.thum.io/get/width/1280/crop/900/noanimate/'+u.href,{signal:abort.signal,credentials:'omit',referrerPolicy:'no-referrer'})
 if(!r.ok)throw Error()
 const blob=await r.blob()
 if(controller!==abort)return
 if(!blob.type.startsWith('image/'))throw Error()
 await pick(new File([blob],u.hostname+'.png',{type:blob.type}))
 if(controller===abort)status.textContent=shot?'Check the preview below before creating your review.':'Try uploading a screenshot.'
 }catch{if(controller===abort)status.textContent='Capture unavailable. Check the URL, retry or upload a screenshot.'}
 finally{clearTimeout(timer);if(controller===abort)stop()}
 }
 modal.addEventListener('close',stop,{once:true})
 let shot,sequence=0,auto=''
 async function pick(f){
 if(!f||saving)return
 const token=++sequence
 shot=null;preview.hidden=true;choose.textContent='Preparing screenshot…'
 if(preview.src)URL.revokeObjectURL(preview.src)
 $('problem')?.remove()
 try{
 if(!['image/png','image/jpeg','image/webp'].includes(f.type)||f.size>16*1024*1024)throw Error('Use a PNG, JPEG or WebP up to 16 MB.')
 const bitmap=await createImageBitmap(f)
 const canvas=document.createElement('canvas'),ctx=canvas.getContext('2d')
 const ratio=Math.min(1,3200/bitmap.width,12000/bitmap.height,Math.sqrt(15000000/(bitmap.width*bitmap.height)))
 canvas.width=Math.max(1,Math.round(bitmap.width*ratio));canvas.height=Math.max(1,Math.round(bitmap.height*ratio))
 ctx.fillStyle='#fff';ctx.fillRect(0,0,canvas.width,canvas.height);ctx.drawImage(bitmap,0,0,canvas.width,canvas.height);bitmap.close()
 let blob
 for(const q of [.94,.82,.67]){blob=await new Promise(r=>canvas.toBlob(r,'image/jpeg',q));if(blob&&blob.size<=6000000)break}
 if(!blob||blob.size>6000000)throw Error('Try a smaller screenshot or crop the page.')
 if(token!==sequence||!formEl.isConnected||!modal.open)return
 shot=blob;preview.src=URL.createObjectURL(blob);preview.hidden=false;choose.textContent='Replace screenshot · '+canvas.width+' × '+canvas.height
 if(!title.value||title.value===auto)title.value=auto=f.name.replace(/\.[^.]+$/,'').slice(0,70)
 }catch(e){if(token===sequence){choose.textContent='Choose another screenshot';warn(e.message)}}
 }
 const upload=f=>{if(!f)return;stop();urlField.value='';status.textContent='Using your uploaded screenshot.';pick(f)}
 file.onchange=()=>upload(file.files[0])
 drop.ondragover=e=>{e.preventDefault();drop.classList.add('over')}
 drop.ondragleave=()=>drop.classList.remove('over')
 drop.ondrop=e=>{e.preventDefault();drop.classList.remove('over');upload(e.dataTransfer.files[0])}
 modal.addEventListener('close',()=>{if(preview.src)URL.revokeObjectURL(preview.src);if(location.hash==='#new')history.replaceState(null,'','/')},{once:true})
}
function sessionStorageSafe(k,v){try{if(v)return sessionStorage.setItem(k,v);const value=sessionStorage.getItem(k);sessionStorage.removeItem(k);return value}catch{}}
function sharedHead(){
 const action=role?(db.status==='In review'?btn('review','Review design','btn primary','CircleCheck'):btn('record','Decision','btn','FileCheck2')):btn('new','New request','btn','Plus')+btn('share','Share','btn primary','Link2')
 $('top').innerHTML='<a href="/" class="brand" aria-label="Folio home"><svg viewBox="0 0 32 32" aria-hidden="true"><path fill="#305BE9" d="M3 3h27l-6 8H3zm0 10h19l-6 8H3zm0 10h12L3 31z"/></svg>Folio</a><span class="sep"></span><div class="crumbs"><b title="'+esc(db.title)+'">'+esc(db.title)+'</b>'+badge(db.status)+'</div><div class="actions"><span id="access" class="sm">'+names[role]+' view</span>'+action+icon('profile','Ellipsis','Review options','profile')+'</div>'
}
function emptyReview(){
 return '<div class="empty"><div>'+ico('MessageSquarePlus')+'</div><h3>Pin the first comment</h3><p>Choose a spot on the screenshot or leave a general note below.</p>'+btn('comment','Place a pin','btn','MessageSquarePlus')+'</div>'
}
function shareDialog(created=false){
 pop(created?'Review ready':'Share review','<p class="desc">Anyone with the client link can view this screenshot, comment and approve changes without signing in.</p><label>Client link<div class="linkrow"><input readonly id="clientLink" value="'+esc(link(client))+'">'+btn('copy','Copy link','btn primary','Link2')+'</div></label><p class="sm privacy">Access ends '+expiry()+'. Forwarding the link gives the recipient the same access.</p><div class="summary"><b>Keep your agency link private</b><p>Bookmark this page to manage the review. The address in your browser gives full control.</p>'+btn('owner','Copy agency link','small','Link2')+'</div>',btn('rotate','Replace client link','btn')+btn('close','Done','btn'))
}
async function copyLink(el,url){
 try{await navigator.clipboard.writeText(url);el.textContent='Copied';setTimeout(()=>{if(el.isConnected)el.textContent=el.dataset.do==='owner'?'Copy agency link':'Copy link'},1700)}
 catch{const input=document.createElement('input');input.readOnly=true;input.value=url;el.after(input);input.select();input.onblur=()=>input.remove();warn('Select the link and copy it manually.')}
}
function liveAction(a,id,el){
 switch(a){
 case 'profile':popup(el,'<div class="item"><b>'+names[role]+' view</b><br><span class="sm">Expires '+expiry()+'</span></div>'+(!role?btn('share','Share review','','Link2')+btn('upload','New review','','Plus'):'')+btn('history','Export activity','','History')+btn('export','Export approved changes','','FileDown')+(!role?btn('destroy','Delete review','','Trash2'):''));break
 case 'share':if(!role)shareDialog();break
 case 'copy':case 'owner':if(!role)copyLink(el,link(a==='owner'?secret:client));break
 case 'rotate':pop('Replace client link?','<p class="desc">The current link will stop working. Existing comments and decisions will stay here.</p>',btn('share','Cancel','btn')+btn('confirmrotate','Replace link','btn primary'));break
 case 'confirmrotate':mutate('rotate',{},()=>shareDialog());break
 case 'destroy':pop('Delete review?','<p class="desc">Permanently remove this screenshot, comments and decisions. Both links will stop working.</p>',cancel+btn('confirmdelete','Delete review','btn danger','Trash2'));break
 case 'confirmdelete':mutate('delete',{},()=>location.replace('/'));break
 case 'resolve':mutate('resolve',{id,done:!comment(id).done});break
 case 'agency':case 'client':case 'version':case 'asclient':case 'versions':case 'restore':case 'reset':case 'next':case 'revise':break
 default:return false
 }
 return true
}
function updateState(response){
 if(!response.db||response.db.rev<db.rev)return
 db=response.db;client=response.client
}
function failClosed(error){
 dead=true
 if(photoURL)URL.revokeObjectURL(photoURL)
 document.body.innerHTML='<section class="closed"><h2>Review unavailable</h2><p>'+esc(error.message)+'</p><a href="/">Open Folio</a></section>'
}
async function mutate(op,p,after=()=>{}){
 if(saving||dead)return
 saving=true
 $('top').classList.add('saving')
 try{
 const response=await call(op,p)
 if(response.deleted){dead=true;after();return}
 updateState(response);after();render()
 }catch(e){if(e.status===404)return failClosed(e);warn(e.message)}
 finally{saving=false;$('top')?.classList.remove('saving')}
}
function postMessageToReview(){
 mutate('post',{id:reply,text:draft.trim(),spot},()=>{
 const id=reply||db.comments.length
 resetDraft();select(id)
 })
}
async function syncReview(){
 if(saving||dead||reading||document.hidden)return
 reading=true
 try{
 const result=await call('read',{rev:db.rev})
 if(saving||dead)return
 if($('access'))$('access').textContent=names[role]+' view'
 if(result.same||result.db.rev<=db.rev)return
 const active=document.activeElement,writing=active?.id==='draft',start=active?.selectionStart,end=active?.selectionEnd
 updateState(result);render()
 if(writing&&$('draft')){$('draft').focus({preventScroll:true});$('draft').setSelectionRange(start,end)}
 }catch(e){if(e.status===404)failClosed(e);else if($('access'))$('access').textContent='Reconnecting…'}
 finally{reading=false}
}
async function start(){
 if(!live){render();if(location.hash==='#new')uploadDialog();return}
 document.body.classList.add('live','loading')
 $('top').textContent='Opening review…'
 const bits=location.hash.slice(1).split('/')
 project=bits[1];secret=bits[2]
 try{
 if(bits[0]!=='review'||bits.length!==3)throw Error('Check the link with the person who shared it.')
 const result=await call('read');role=result.role;db=result.db;client=result.client;v=1
 const photo=await call('image')
 const img=new Image();img.draggable=false;img.alt=db.title;img.src=photoURL=URL.createObjectURL(photo)
 await img.decode()
 const aspect=img.naturalWidth/img.naturalHeight
 $('art').style.aspectRatio=String(aspect)
 $('art').style.width='min(93cqw, '+(Math.max(aspect,.6)*90)+'cqh, 1600px)'
 $('design').replaceChildren(img);$('design').setAttribute('aria-label',db.title)
 document.title=db.title+' · Folio'
 document.body.classList.remove('loading')
 document.body.classList.add(role?'guest':'manager')
 render()
 if(aspect<.6){y=Math.max(0,($('art').offsetHeight-space.clientHeight)/2+12);transform()}
 if(!role&&sessionStorageSafe('newReview')===project)shareDialog(true)
 setInterval(syncReview,7000)
 document.addEventListener('visibilitychange',syncReview)
 window.addEventListener('focus',syncReview)
 }catch(e){failClosed(e)}
}
modal.addEventListener('cancel',e=>{if(saving)e.preventDefault()})
start()
