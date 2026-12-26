'use strict';
const $=id=>document.getElementById(id), modal=$('modal'), feed=$('feed'), space=$('space'), menu=$('menu');
const esc=x=>String(x??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const ico=(k,w=1.8)=>'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="'+w+'" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+paths[k]+'</svg>';
const btn=(a,t,c='',k='',title='')=>'<button type="button" class="'+c+'" data-do="'+a+'" '+(title?'aria-label="'+esc(title)+'" title="'+esc(title)+'"':'')+'>'+(k?ico(k):'')+t+'</button>';
const icon=(a,k,title,c='')=>btn(a,'','icon '+c,k,title);
const live=location.hash.length>1&&location.hash!=='#new';
const names = ["Agency", "Client"];
const face = i => '<span class="avatar r' + i + '" aria-hidden="true">' + ico(i ? "UserRound" : "BriefcaseBusiness") + '</span>';
const fmt=n=>'€'+Number(n).toLocaleString('en-IE',{maximumFractionDigits:2}),days=n=>n?'+'+n+(n==1?' day':' days'):'No delay',code=id=>'CR-'+String(id).padStart(3,'0');
const now=()=>Date.now(),time=t=>new Date(t).toLocaleTimeString('en-US',{hour:'numeric',minute:'2-digit'}),date=t=>new Date(t).toLocaleDateString('en-GB',{day:'numeric',month:'short',year:'numeric'})+' · '+time(t);
const badge=t=>'<span class="badge '+({Approved:'done',Declined:'declined','Changes requested':'declined',Archived:'archived'}[t]||'')+'">'+esc(t)+'</span>';
const key='folio_studio_sample_9';
function seed(){
 const t=now(),ago=m=>t-m*60000;
 return {version:3,status:'In review',comments:[
 {id:1,v:3,by:1,at:ago(38),text:'Can we add a “Shop the look” feature so customers can buy everything in this photo?',x:77,y:62,answers:[]},
 {id:2,v:3,by:0,at:ago(26),text:'I’ve updated the headline and made the collection button more prominent.',x:24,y:59,answers:[]},
 {id:3,v:3,by:1,at:ago(8),text:'Love the new category images. Can we move Lighting to the first spot?',x:53,y:88,answers:[]}],
 requests:[{id:1,comment:1,v:3,title:'Shop the look',details:'Add a shoppable panel to the homepage photo with product names, prices and links for up to four items. Includes desktop and mobile layouts.',amount:250,duration:2,status:'Pending',at:ago(31)}],
 events:[{t:ago(8),text:'Client added comment #3.'},{t:ago(26),text:'Agency added comment #2.'},{t:ago(31),text:'Agency proposed CR-001 · Shop the look · €250 · +2 days.'},{t:ago(38),text:'Client added comment #1.'},{t:ago(50),text:'Agency shared Homepage v3 for review.'}]}
}
let db;try{db=JSON.parse(localStorage.getItem(key))}catch{}if(!db?.version)db=seed();
let role=0,tab=0,v=db.version,selected=0,reply=0,spot=null,mode='pointer',visible=true,zoom=1,x=0,y=0,filter='All comments',draft='',timer,drag=null,submit;
const historical=()=>v!==db.version,comments=()=>db.comments.filter(c=>c.v===v),request=id=>db.requests.find(r=>r.id===id),comment=id=>db.comments.find(c=>c.id===id);
const total=(s,f)=>db.requests.filter(r=>r.status===s).reduce((a,r)=>a+r[f],0);
function toast(t){clearTimeout(timer);$('toast').hidden=false;$('toast').textContent=t;timer=setTimeout(()=>$('toast').hidden=true,2500)}
function save(text){if(text)db.events.unshift({t:now(),text:names[role]+' '+text});try{localStorage.setItem(key,JSON.stringify(db))}catch{toast('Storage unavailable. This session still works.')}render()}
function resetDraft(){draft='';spot=null;reply=0}
function head(){
 if(live)return sharedHead();
 let action=historical()?btn('latest','Latest version','btn'):role?(db.status==='In review'?btn('review','Review design','btn primary','CircleCheck'):btn('record','Decision','btn','FileCheck2')):(db.status==='Changes requested'?btn('revise','New version','btn primary','Plus'):btn('new','New request','btn primary','Plus'));
 $('top').innerHTML='<div class="brand"><svg viewBox="0 0 32 32" aria-hidden="true"><path fill="#305BE9" d="M3 3h27l-6 8H3zm0 10h19l-6 8H3zm0 10h12L3 31z"/></svg>Folio</div><span class="sep"></span><div class="crumbs"><span>Forma Living</span><span class="slash">/</span><b>Homepage</b>'+btn('versions','v'+v+ico('ChevronDown'),'version','','Choose version')+badge(historical()?'Archived':db.status)+'</div><div class="actions"><div class="mode" aria-label="Demo role">'+btn('agency','Agency',role?'':'on','BriefcaseBusiness')+btn('client','Client view',role?'on':'','UserRound')+'</div>'+btn('upload','New review','btn primary upload','Plus')+action.replace('btn primary','btn')+btn('profile',face(role)+ico('ChevronDown'),'profile','','Demo menu and reset')+'</div>';
}
document.querySelectorAll('i[data-icon]').forEach(n=>n.outerHTML=ico(n.dataset.icon));
const tiles=[...document.querySelectorAll('.products div')];tiles.forEach(n=>n.innerHTML+=ico('MoveUpRight'));
function art(){
 if(live){pins();tools();return}
 document.querySelector('.copy h1').innerHTML=v===1?'At home<br>with Forma.':v===2?'Considered<br>comfort.':'Made for<br>slow living.';
 document.querySelector('.copy span').textContent=v===1?'Discover more':v===2?'Explore the range':'Shop collection';
 document.querySelector('.copy small').textContent=v<3?'FORMA LIVING':'THE NEW COLLECTION';
 document.querySelector('.hero').style.backgroundPosition=v===1?'center bottom':'center 52%';
 tiles[1].style.order=v>3?-1:0;tiles[2].style.order=v===1?-2:0;
 pins();tools()
}
function pins(){
 $('pins').innerHTML=visible?comments().filter(c=>c.x!=null).map(c=>'<button class="pin '+(c.id===selected?'active ':'')+(c.done?'solved':'')+'" data-do="pin:'+c.id+'" title="'+esc(c.text)+'" aria-label="View comment '+c.id+'" style="left:'+c.x+'%;top:'+c.y+'%">'+(c.done?ico('Check'):c.id)+'</button>').join('')+(spot?'<span class="pin active" style="display:grid;place-items:center;left:'+spot.x+'%;top:'+spot.y+'%">+</span>':''):''
}
function transform(){
 const a=$('art'),mx=Math.max(0,(a.offsetWidth*zoom-space.clientWidth)/2+50),my=Math.max(0,(a.offsetHeight*zoom-space.clientHeight)/2+50);
 x=Math.max(-mx,Math.min(mx,x));y=Math.max(-my,Math.min(my,y));
 a.style.transform='translate('+x+'px,'+y+'px) scale('+zoom+')';a.style.setProperty('--inv',1/zoom);
 space.className=mode+(mode==='pointer'&&(zoom>1||live&&a.offsetHeight*zoom>space.clientHeight)?' moving':'');
}
function tools(){
 const focus=document.body.classList.contains('focus');
 $('tools').innerHTML=[['pointer','MousePointer2','Select (V)'],['hand','Hand','Pan (H)'],['comment','MessageSquarePlus','Pin a comment (C)']].map(([a,k,t])=>a==='comment'&&historical()?'':icon(a,k,t,mode===a?'selected':'')).join('')+'<span class="sep"></span>'+icon('out','Minus','Zoom out')+btn('fit',Math.round(zoom*100)+'%','zoom','','Fit design (0)')+icon('in','Plus','Zoom in')+'<span class="sep"></span>'+icon('visibility',visible?'Eye':'EyeOff',visible?'Hide pins':'Show pins')+icon('focus',focus?'Minimize':'Maximize',focus?'Exit focus view':'Focus view (F)');
 $('hint').hidden=mode!=='comment';$('hint').textContent='Click anywhere on the design to pin a comment';
 transform()
}
function card(r){
 return '<button class="request" data-do="details:'+r.id+'"><div class="topline"><span class="row">'+ico('FileText')+code(r.id)+'</span>'+badge(r.status)+'</div><strong>'+esc(r.title)+'</strong><div class="line"><span class="amount">'+fmt(r.amount)+'</span><span class="sep"></span><span class="row">'+ico('CalendarDays')+days(r.duration)+'</span>'+ico('ChevronRight')+'</div>'+(role&&r.status==='Pending'?'<div class="decision">Review request</div>':'')+'</button>'
}
function author(c){return '<div class="author">'+face(c.by)+'<div class="who"><strong>'+names[c.by]+'</strong><span title="'+date(c.at)+'">'+time(c.at)+'</span></div></div>'}
function thread(c){
 const req=db.requests.find(r=>r.comment===c.id);
 return '<article id="thread'+c.id+'" class="thread '+(selected===c.id?'active':'')+'"><div class="line">'+author(c)+'<div class="row">'+(c.x!=null?btn('locate:'+c.id,c.id,'num','','Locate pin '+c.id):'')+(historical()?'':btn('resolve:'+c.id,'','resolve '+(c.done?'yes':''),'CircleCheck',c.done?'Reopen comment':'Resolve comment'))+'</div></div><p>'+esc(c.text)+'</p>'+(req?card(req):'')+c.answers.map(a=>'<div class="reply">'+author(a)+'<p>'+esc(a.text)+'</p></div>').join('')+(historical()?'':btn('reply:'+c.id,'Reply','small','MessageCircle')+(!role&&!req&&!c.done?btn('new:'+c.id,'Create request','small','FilePlus2'):'')+(c.done?'<span class="sm" style="color:var(--green);float:right;margin-top:12px">Resolved</span>':''))+'</article>'
}
function tabs(){
 $('tabs').innerHTML=['Comments','Changes','Activity'].map((l,i)=>btn('tab:'+i,l+(i===2?'':'<span class="count">'+(i?db.requests.length:comments().length)+'</span>'),tab===i?'active':'')).join('');
}
function panel(){
 tabs();
 if(tab===0){
 let list=comments().filter(c=>filter==='All comments'||(filter==='Resolved'?c.done:!c.done));
 feed.innerHTML=(historical()?'<div class="section sm">Archived design · v'+v+' is read-only.</div>':'')+list.map(thread).join('')+(list.length?'':live&&!db.comments.length?emptyReview():'<div class="section sm">No comments here yet.</div>');
 }else if(tab===1){
 feed.innerHTML='<div class="section"><div class="line"><h3>Project changes</h3>'+icon('export','Download','Export approved items')+'</div><div class="sums"><div><span class="sm">Approved</span><b>'+fmt(total('Approved','amount'))+'</b></div><div><span class="sm">Pending</span><b>'+fmt(total('Pending','amount'))+'</b></div><div><span class="sm">Added time</span><b>'+days(total('Approved','duration'))+'</b></div></div>'+[...db.requests].reverse().map(card).join('')+'</div>';
 }else{
 feed.innerHTML='<div class="section"><div class="line" style="margin-bottom:20px"><h3>Project activity</h3>'+icon('history','Download','Export history')+'</div>'+db.events.map(e=>'<div class="event"><p>'+esc(e.text)+'</p><span class="sm">'+date(e.t)+'</span></div>').join('')+'</div>';
 }
 composer()
}
function composer(){
 let f=$('composer');
 if(tab===0&&!historical()){
 f.innerHTML='<div class="box">'+(reply||spot?'<div class="bar context">'+(reply?'Replying to '+names[comment(reply).by]:'Pinned comment')+btn('cancelreply',ico('X'),'','','Cancel')+'</div>':'')+'<textarea id="draft" maxlength="1800" rows="2" placeholder="'+(reply?'Write a reply…':'Add a comment…')+'" aria-label="Write a comment">'+esc(draft)+'</textarea><div class="bar">'+btn('filter',filter,'small','ListFilter')+'<button data-do="send" title="Send comment" aria-label="Send comment" '+(draft.trim()?'':'disabled')+'>'+ico('Send')+'</button></div></div>';
 $('draft').oninput=e=>{draft=e.target.value;f.querySelector('[data-do="send"]').disabled=!draft.trim()};
 }else f.innerHTML=tab===1?btn('export','Export approved changes','btn wide','FileDown'):tab===2?btn('history','Export activity','btn wide','Download'):btn('latest','Return to latest version','btn wide');
}
function render(){head();art();panel()}
function select(id,locate=false){
 if(document.body.classList.contains('focus'))document.body.classList.remove('focus');
 const c=comment(id);selected=id;tab=0;filter='All comments';visible=true;
 if(c?.x!=null&&(zoom>1||live&&locate)){x=(.5-c.x/100)*$('art').offsetWidth*zoom;y=(.5-c.y/100)*$('art').offsetHeight*zoom}
 render();const el=$('thread'+id);
 if(innerWidth>740){if(el)feed.scrollTop=el.offsetTop-feed.firstElementChild.offsetTop}
 else (locate?$('stage'):el)?.scrollIntoView({block:'center',behavior:'smooth'});
}
function send(){
 if(!draft.trim()||saving)return;
 if(live)return postMessageToReview();
 const post={by:role,text:draft.trim(),at:now()},id=reply||db.comments.length+1;
 if(reply)comment(reply).answers.push(post);else db.comments.push({...post,...spot,id,v,answers:[]});
 const message=reply?'replied to comment #'+id+'.':'added comment #'+id+'.';resetDraft();save(message);select(id)
}
function pop(title,body,foot,fn){
 submit=fn;modal.innerHTML='<form id="form"><div class="line"><h2 id="modal-title">'+esc(title)+'</h2>'+icon('close','X','Close')+'</div><div class="dialogbody">'+body+'</div><div class="foot">'+foot+'</div></form>';
 modal.setAttribute('aria-labelledby','modal-title');if(!modal.open)modal.showModal();modal.scrollTop=0;
 $('form').onsubmit=e=>{e.preventDefault();const o=Object.fromEntries(new FormData(e.target));for(const el of e.target.querySelectorAll('[required]'))if(!el.value.trim()){el.focus();return}if(submit)submit(o)};
}
const ok=t=>'<button type="submit" class="btn primary">'+t+'</button>',cancel=btn('close','Cancel','btn');
function edit(cid=0,r){
 let cm=comment(cid);
 pop(r?'Edit request':'New change request',(cm?'<p class="summary">'+esc(cm.text)+'</p>':'')+'<label>Request title<input name="title" maxlength="90" value="'+esc(r?.title)+'" required placeholder="e.g. Product quick view"></label><label>What’s included<textarea name="details" maxlength="1500" rows="3" required placeholder="Describe the extra work for your client.">'+esc(r?.details)+'</textarea></label><div class="pair"><label>Additional fee (€)<input type="number" step=".01" min="0" max="999999" name="amount" required value="'+(r?.amount??'')+'" placeholder="250"></label><label>Extra workdays<input type="number" name="duration" min="0" max="365" required value="'+(r?.duration??'')+'" placeholder="2"></label></div><p class="sm" style="margin-top:16px">'+(live?'Anyone with the client link can review this request.':'This demo updates Client view on this device. No email will be sent.')+'</p>',cancel+ok(r?'Save changes':'Send for approval'),o=>{
 const item={id:r?.id||db.requests.length+1,v:r?.v||v,comment:cid,title:o.title.trim(),details:o.details.trim(),amount:+o.amount,duration:+o.duration,at:now(),status:'Pending'};
 if(live)return mutate('quote',{...item,id:r?.id||0,previous:r?.at},()=>{modal.close();tab=1;feed.scrollTop=0;toast('Request shared')});
 if(r)Object.assign(r,item);else db.requests.push(item);
 modal.close();tab=1;feed.scrollTop=0;save((r?'updated ':'proposed ')+code(item.id)+' · '+item.title+' · '+fmt(item.amount)+' · '+days(item.duration)+'.');toast('Request ready in Client view')
 })
}
const facts=rows=>'<div class="fact">'+rows.map(([a,b])=>'<div class="line"><span>'+a+'</span><b>'+esc(b)+'</b></div>').join('')+'</div>';
function details(r){
 const pending=r.status==='Pending';
 shownAt=r.at;pop(r.title,'<div class="line"><span class="sm">'+code(r.id)+(live?' · Screenshot v':' · Homepage v')+r.v+'</span>'+badge(r.status)+'</div><p class="desc">'+esc(r.details)+'</p>'+facts([['Additional fee',fmt(r.amount)],['Schedule impact',r.duration?'+'+r.duration+' working day'+(r.duration===1?'':'s'):'No change'],['Proposed by',names[0]],...(pending?[]:[[r.status+' by',names[1]],['Decision',date(r.decided)]])])+(r.note?'<p class="desc">'+esc(r.note)+'</p>':'')+'<p class="sm">'+(pending?(role?'Approval adds this fee and time to the project. The homepage design has its own sign-off.':live?'Waiting for the client to review this request.':'Waiting for the client. Switch to Client view to try the decision.'):(r.status==='Approved'?'Included in the approved project total.':'No fee or extra days added.'))+'</p>',pending?(role?btn('decline:'+r.id,'Decline','btn')+btn('accept:'+r.id,'Approve '+fmt(r.amount),'btn primary','Check'):btn('edit:'+r.id,'Edit request','btn','Pencil')+(live?btn('share','Share review','btn primary','Link2'):btn('asclient:'+r.id,'Client view','btn primary','UserRound'))):btn('close','Done','btn primary'))
}
function decide(r,accept,note=''){
 if(live)return mutate('decide',{id:r.id,previous:shownAt,accept,note},()=>{modal.close();tab=1;toast(accept?'Request approved':'Request declined')});
 r.status=accept?'Approved':'Declined';r.decided=now();r.note=note;modal.close();tab=1;save(r.status.toLowerCase()+' '+code(r.id)+' · '+r.title+' · '+fmt(r.amount)+' · '+days(r.duration)+(note?' — '+note:'.'));feed.scrollTop=0;
 toast(accept?'Approved · '+fmt(r.amount)+' added to project':'Request declined. No charge added.')
}
function review(){
 shownRev=db.rev;pop(live?'Review design':'Review homepage v'+v,'<p class="desc">Approve this design for production or leave a revision note for the agency.</p>'+facts([['Approved extras',fmt(total('Approved','amount'))],['Additional time',days(total('Approved','duration'))],['Pending requests',db.requests.filter(r=>r.status==='Pending').length]])+'<p class="summary">Approving the design leaves pending fees undecided. Review those separately in Changes.</p>',btn('revision','Request changes','btn')+btn('approve','Approve design','btn primary','Check'))
}
function decision(approved,note=''){
 if(live)return mutate('sign',{previous:shownRev,approve:approved,note},()=>{modal.close();tab=2;toast(db.status)});
 db.status=approved?'Approved':'Changes requested';db.sign={note,t:now()};modal.close();tab=2;
 if(note)db.comments.push({id:db.comments.length+1,v,by:1,text:note,at:now(),answers:[]});
 save((approved?'approved Homepage v':'requested changes to Homepage v')+v+(note?' — '+note:'.'));feed.scrollTop=0;toast(db.status)
}
function exportCsv(history){
 const approved=db.requests.filter(r=>r.status==='Approved');
 if(!history&&!approved.length){toast(live?'No approved changes yet':'Approve a request in Client view first');return}
 let rows=history?[['Date','Activity'],...db.events.map(e=>[new Date(e.t).toISOString(),e.text])]:[['Project','Version','Reference','Change','Scope','Fee EUR','Extra workdays','Approved by','Decision time'],...approved.map(r=>[live?db.title:'Forma Living',r.v,code(r.id),r.title,r.details,r.amount,r.duration,names[1],new Date(r.decided).toISOString()])];
 const str=rows.map(row=>row.map(a=>{let s=String(a);if(/^[\s]*[=+@-]/.test(s))s="'"+s;return '"'+s.replaceAll('"','""')+'"'}).join(',')).join('\r\n');
 let a=document.createElement('a');a.download=(live?'Folio-':'Forma-')+(history?'activity':'approved-changes')+'.csv';a.href=URL.createObjectURL(new Blob(['\ufeff'+str],{type:'text/csv;charset=utf-8'}));a.click();setTimeout(()=>URL.revokeObjectURL(a.href),3000)
}

function popup(el,body,up=false){
 const r=el.getBoundingClientRect();menu.innerHTML=body;menu.hidden=false;menu.style.left=Math.max(6,Math.min(innerWidth-menu.offsetWidth-9,r.left))+'px';menu.style.top=(up?r.top-menu.offsetHeight-10:r.bottom+9)+'px';
}
function switchRole(i){role=i;resetDraft();selected=0;mode='pointer';document.body.classList.remove('focus');render();if(innerWidth<=740)window.scrollTo(0,0)}
function version(i){v=i;selected=0;tab=0;mode='pointer';filter='All comments';resetDraft();zoom=1;x=y=0;render();feed.scrollTop=0}
function changeZoom(f){zoom=Math.max(.5,Math.min(3,Math.round((zoom+f)*100)/100));if(zoom<=1&&!live)x=y=0;tools()}
function action(a,id,el){
 if(saving)return;
 if(a==='upload'&&(!live||!role))return uploadDialog();
 if(live&&liveAction(a,id,el))return;
 let r=request(id),c=comment(id);
 switch(a){
 case 'close':modal.close();break;
 case 'agency':case 'client':switchRole(+(a==='client'));break;
 case 'versions':popup(el,Array.from({length:db.version},(_,i)=>btn('version:'+(db.version-i),'Homepage v'+(db.version-i)+(i?'':' · Current'),'',v===db.version-i?'Check':'Layers')).join(''));break;
 case 'version':version(id);break;
 case 'latest':version(db.version);break;
 case 'tab':tab=id;panel();feed.scrollTop=0;break;
 case 'profile':popup(el,'<div class="item"><b>'+names[role]+'</b><br><span class="sm">'+(role?'Forma Living · Client':'Studio North · Agency')+'</span></div>'+btn('help','Demo walkthrough','','CircleHelp')+btn('export','Export approved changes','','FileDown')+btn('history','Export activity','','History')+btn('reset','Reset demo','','RotateCcw'));break;
 case 'help':pop('Presenting Folio','<p class="desc"><b>1. Review the design.</b> Select a numbered pin to open its conversation. Use the comment tool to place a new pin.</p><p class="desc"><b>2. Quote extra work.</b> Open CR-001 or use Create request under a comment to propose a fee and extra time.</p><p class="desc"><b>3. Switch to Client view.</b> Review the request and approve or decline it. Use Review design to sign off on the homepage separately.</p><p class="desc"><b>4. Show the result.</b> Back in Agency, open Changes to export approved work or Activity to see decisions.</p><p class="summary">Demo only. All changes stay in this browser. You can reset the sample from the profile menu.</p>',btn('close','Got it','btn primary'));break;
 case 'reset':pop('Reset this demo?','<p class="desc">Restore the sample homepage, comments and pending €250 request. This removes your demo changes in this browser.</p>',cancel+btn('restore','Reset demo','btn primary'));break;
 case 'restore':modal.close();db=seed();role=0;visible=true;document.body.classList.remove('focus');version(3);save();window.scrollTo(0,0);toast('Demo reset');break;
 case 'export':case 'history':exportCsv(a==='history');break;
 case 'new':edit(id);break;
 case 'edit':edit(r.comment,r);break;
 case 'details':details(r);break;
 case 'asclient':switchRole(1);details(r);break;
 case 'accept':decide(r,true);break;
 case 'decline':pop('Decline '+code(id)+'?','<p class="desc">The project cost and delivery schedule will stay the same.</p><label>Note for Alex (optional)<textarea name="note" rows="3" maxlength="800"></textarea></label>',btn('details:'+id,'Back','btn')+ok('Decline request'),o=>decide(r,false,o.note.trim()));break;
 case 'review':review();break;
 case 'approve':decision(true);break;
 case 'revision':pop('Request design changes','<label>What should the agency update?<textarea name="note" maxlength="1500" rows="4" required placeholder="Describe the revisions you need…"></textarea></label>',cancel+ok('Request changes'),o=>decision(false,o.note.trim()));break;
 case 'record':pop(live?'Design decision':'Homepage v'+v,badge(db.status)+facts([['Reviewed by',names[1]],['Decision',date(db.sign.t)]])+'<p class="desc">'+esc(db.sign.note)+'</p>',btn('close','Done','btn'));break;
 case 'revise':pop('Share homepage v'+(v+1),' <p class="desc">'+esc(db.sign.note)+'</p><p class="summary">Simulate a revised mockup using the sample layout with Lighting first. Version '+v+' will be archived. Project fees stay unchanged.</p>',cancel+btn('next','Share demo revision','btn primary'));break;
 case 'next':modal.close();db.version++;db.status='In review';db.sign=null;version(db.version);save('shared Homepage v'+v+' for review.');break;
 case 'pin':case 'locate':select(id,a==='locate');break;
 case 'resolve':c.done=!c.done;save((c.done?'resolved':'reopened')+' comment #'+id+'.');break;
 case 'reply':reply=id;spot=null;select(id);$('draft').focus();break;
 case 'cancelreply':spot=null;reply=0;composer();pins();break;
 case 'filter':popup(el,['All comments','Unresolved','Resolved'].map((l,i)=>btn('filterset:'+i,l,'',filter===l?'Check':'Circle')).join(''),true);break;
 case 'filterset':filter=['All comments','Unresolved','Resolved'][id];panel();break;
 case 'send':send();break;
 case 'pointer':case 'hand':case 'comment':if(a==='comment'&&historical())break;mode=a;if(a==='comment'){visible=true;pins()}tools();break;
 case 'visibility':visible=!visible;pins();tools();break;
 case 'fit':x=y=0;zoom=1;tools();break;
 case 'out':case 'in':changeZoom(a==='in'?.25:-.25);break;
 case 'focus':document.body.classList.toggle('focus');tools();if(innerWidth<=740)window.scrollTo(0,0);break;
 }
}
document.addEventListener('click',e=>{
 const el=e.target.closest('[data-do]');let open=!menu.hidden;menu.hidden=true;
 if(el){const [a,id]=el.dataset.do.split(':');if(open&&['profile','filter','versions'].includes(a))return;action(a,Number(id||0),el);return}
 if(e.target===modal&&!saving){const b=modal.getBoundingClientRect();if(e.clientX<b.left||e.clientX>b.right||e.clientY<b.top||e.clientY>b.bottom)modal.close();return}
 if(!saving&&mode==='comment'&&$('art').contains(e.target)){
 const b=$('art').getBoundingClientRect();spot={x:Math.min(live?100:97,100*(e.clientX-b.left)/b.width),y:Math.max(live?0:3,100*(e.clientY-b.top)/b.height)};reply=0;tab=0;mode='pointer';selected=0;document.body.classList.remove('focus');render();$('draft').focus();
 }else if(e.target.closest('.thread')){select(+e.target.closest('.thread').id.slice(6),true)}
});
space.onpointerdown=e=>{
 if(e.target.closest('button')||mode==='comment'||(mode!=='hand'&&zoom<=1&&(!live||$('art').offsetHeight*zoom<=space.clientHeight)))return;
 drag={sx:e.clientX-x,sy:e.clientY-y};space.setPointerCapture(e.pointerId);space.classList.add('dragging')
};
space.onpointermove=e=>{if(drag){x=e.clientX-drag.sx;y=e.clientY-drag.sy;transform();space.classList.add('dragging')}};
space.onlostpointercapture=()=>{drag=null;transform()};
document.addEventListener('keydown',e=>{
 if(modal.open||saving)return;
 if(e.target.id==='draft'&&e.key==='Enter'&&!e.shiftKey&&!e.isComposing){e.preventDefault();send();return}
 if(e.key==='Escape'){menu.hidden=true;if(document.body.classList.contains('focus'))action('focus');else{mode='pointer';spot=null;reply=0;selected=0;render()}return}
 if(e.ctrlKey||e.altKey||e.metaKey||e.target.matches('input,textarea,button,select'))return;
 const a={c:'comment',v:'pointer',h:'hand',f:'focus','0':'fit','+':'in','-':'out'}[e.key];if(a)action(a);
});
window.addEventListener('resize',()=>{menu.hidden=true;transform()});
