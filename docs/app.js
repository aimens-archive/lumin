const $=id=>document.getElementById(id)
const icons={
 folder:'M2.5 6V4h7l2 2h10v14h-19zM3 9h18',
 addImage:'M11 4H4a1 1 0 0 0-1 1v14a1 1 0 0 0 1 1h16a1 1 0 0 0 1-1v-8M16 5h6M19 2v6M3 17l5-5 5 5 3-3 5 5M9 8h.1',
 undo:'M8 5 3 10l5 5M3 10h11a6 6 0 0 1 6 6v2',redo:'M16 5l5 5-5 5M21 10H10a6 6 0 0 0-6 6v2',
 stack:'M3 8h13v13H3zM8 5V3h13v13h-2M3 17l4-4 4 4 2-2 3 3M12 11h.1',
 minus:'M4 12h16',grid:'M4 4h16v16H4zM9.3 4v16m5.4-16v16M4 9.3h16M4 14.7h16',
 tune:'M3 6h4m5 0h9M3 18h9m5 0h4M12 6a2.5 2.5 0 1 1-5 0 2.5 2.5 0 1 1 5 0M17 18a2.5 2.5 0 1 1-5 0 2.5 2.5 0 1 1 5 0',
 mask:'M12 3a9 9 0 1 1 0 18 9 9 0 1 1 0-18M12 3v18M12 9l5-5M12 14l8-8M12 19l9-9M15 20l5-5',
 layers:'M2 7 12 2l10 5-10 5zM2 12l10 5 10-5M2 17l10 5 10-5',
 sun:'M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5M17.5 17.5 19 19M5 19l1.5-1.5M17.5 6.5 19 5M17 12a5 5 0 1 1-10 0 5 5 0 1 1 10 0',
 color:'M17 8a5 5 0 1 1-10 0 5 5 0 1 1 10 0M12 15a5 5 0 1 1-10 0 5 5 0 1 1 10 0M22 15a5 5 0 1 1-10 0 5 5 0 1 1 10 0',
 upload:'M12 16V3m-5 5 5-5 5 5M4 14v6h16v-6',download:'M12 3v13m-5-5 5 5 5-5M4 16v5h16v-5',image:'M3 4h18v16H3zM3 17l6-6 4 4 3-3 5 5M16 8h.1',split:'M12 2v20M9 5H3v14h6m6 0h6V5h-6',expand:'M3 9V3h6m6 0h6v6m0 6v6h-6m-6 0H3v-6',move:'M8 7l-5 5 5 5m8-10 5 5-5 5',prev:'M15 5l-7 7 7 7',next:'M9 5l7 7-7 7',plus:'M12 4v16M4 12h16',close:'M5 5l14 14M5 19 19 5',spark:'M10 4Q10 13 2 13Q10 13 10 22Q10 13 18 13Q10 13 10 4ZM19 2v6m-3-3h6',sliders:'M3 6h4m4 0h10M7 4h4v4H7zM3 17h11m4 0h3M14 15h4v4h-4z',reset:'M4 10a8 8 0 1 1 1 7M4 4v6h6'}
document.querySelectorAll('[data-i]').forEach(el=>el.insertAdjacentHTML('afterbegin','<svg aria-hidden=true viewBox="0 0 24 24"><path d="'+icons[el.dataset.i]+'"/></svg>'))
function paint(c,p){
 if(c.width!==p.width)c.width=p.width
 if(c.height!==p.height)c.height=p.height
 c.getContext('2d').putImageData(p,0,0)
}
function sliders(changed){
 for(let key of changed?[changed]:Object.keys(adj)){
 let el=$(key);el.value=adj[key];el.style.setProperty('--x',100*(+el.value-el.min)/(el.max-el.min)+'%')
 $(key+'Out').textContent=key==='Exposure'?(adj[key]/50).toFixed(2)+' EV':adj[key]+(key==='Intensity'?'%':'')
 }
 render()
}
for(let key in adj){
 let label=document.createElement('label'),s=key==='Intensity'
 label.innerHTML='<div class=row>'+key+'<output id="'+key+'Out"></output></div><input type=range aria-label="'+key+'" id="'+key+'" min="'+(['Intensity','Fade','Grain','Vignette'].includes(key)?0:-100)+'" max=100 style="--fill:'+(s?'var(--a)':'#aaa')+'">'
 const group=s?'strength':['Exposure','Contrast','Highlights','Shadows','Whites','Blacks'].includes(key)?'lightPanel':['Vibrance','Saturation','Warmth','Tint'].includes(key)?'colorPanel':'filmPanel'
 $(group).append(label);$(key).oninput=e=>{adj[key]=+e.target.value;sliders(key)};label.ondblclick=()=>{remember();adj[key]=baseline(key);sliders()}
}
let picks=[],tiny
function choose(p){
 if(p.adaptive&&p.start.values.Intensity===undefined)p.start.values.Intensity=100
 if(p.adaptive)enableAuto(true)
 if(!p.adaptive)Object.assign(adj,defaults,{Intensity:p.count?100:defaults.Intensity})
 $('insights').hidden=$('teaching').hidden=!p.adaptive
 if(p.adaptive)Object.assign(adj,p.start.values)
 else if(p.strength)Object.assign(adj,defaults,{Intensity:p.strength})
 sliders()
 $('why').hidden=!!p.adaptive||!p.strength||!automatic
 $('prefer').hidden=p.adaptive||!p.strength
 $('prefer').textContent=taste[tasteKey(p)]&&!taste[tasteKey(p)].dislike?'♥ Preferred':'♡ Prefer this'
 if(!p.metrics)$('why').hidden=true
 if(p.strength&&!p.adaptive&&p.metrics){
 const S=stats.scene,q=p.metrics
 let actions=[S.flat>.35?'Deepens local contrast':S.bias>12?'Lifts dim midtones':S.bias< -10?'Tames bright midtones':'Balances midtones',q.color>stats.chroma+5?'adds color depth':q.color<stats.chroma-4?'softens strong colors':'preserves color intensity']
 $('why').textContent=S.tag+' · '+actions.join(' and ')+'.'
 }
 current=p;syncAutoBadge();$('look').textContent=p.name;$('desc').textContent=p.count?'Learned from '+p.count+' reference'+(p.count===1?'':'s')+' · Saved in this browser':p.description
 if(p.adaptive)describeGrade(p)
 if(p.areas&&p.parts?.areas!==false)$('desc').textContent+=' · Regional match'
 if($('feedback'))$('feedback').hidden=!!p.adaptive
 $('manage').hidden=!p.count
 if($('decision'))$('decision').hidden=!p.adaptive
 $('pickStyle').hidden=!p.adaptive
 $('palette').innerHTML=p.pal.map(rgb=>'<i style="background:rgb('+rgb.map(Math.round).join(',')+')"></i>').join('')
 for(let b of $('strip').children)markActive(b,p)
 render()
}
function list(own,append=null){
 $('browseFilms').hidden=!!own;$('learn').hidden=!own
 personal=own;$('smart').classList.toggle('active',own===2);$('mine').classList.toggle('active',own===true);$('films').classList.toggle('active',!own)
 let strip=$('strip');if(!append){resetThumbnails();strip.replaceChildren();strip.scrollLeft=0}
 if(own===true&&!custom.length)strip.innerHTML='<p>Use Match style to save a look from one or more reference photos.</p>'
 for(let p of append||(own===2?picks.filter(p=>p.adaptive):own?custom:filmChoices())){
 let b=document.createElement('button'),c=document.createElement('canvas'),t=document.createElement('span')
 b.profile=p;b.title=t.textContent=p.name;b.append(c,t);strip.append(b);b.onclick=()=>{choose(p);revealInspector()};markActive(b,current)
 scheduleThumbnail(c,p)

 }
}
$('films').onclick=()=>list(false);$('mine').onclick=()=>list(true)
for(let dir of ['prev','next'])$(dir).onclick=()=>$('strip').scrollBy({left:(dir==='next'?1:-1)*$('strip').clientWidth*.85,behavior:'smooth'})
function notify(msg){$('toast').textContent=msg;$('toast').hidden=false;clearTimeout(notify.timer);notify.timer=setTimeout(()=>$('toast').hidden=true,3500)}
async function nativeDecode(f){
 let img=new Image(),url=f?URL.createObjectURL(f):'sample.jpg'
 try{img.src=url;await img.decode();return img}finally{if(f)URL.revokeObjectURL(url)}
}
let sequence=0
async function openPhoto(f,newQueue){
 let id=++sequence;saveSession();$('mapping').hidden=true;$('busyNote').textContent='Opening photo…'
 loading(true);$('sceneName').textContent='Opening photo…'
 try{
 let img=await readFile(f);if(id!==sequence)return
 let thumb=pixels(img,300),t=pixels(img,72)
 if(!t.data.some((v,i)=>i%4===3&&v>=100))t=thumb
 if(!thumb.data.some((v,i)=>i%4===3&&v>=100))throw Error('No visible pixels')
 let view=pixels(img,document.body.classList.contains('phoneMode')?1280:1700)
 cancelAnimationFrame(raf);clearTimeout(slowTimer);stopPainter()
 paint($('photo'),view);compareView(false)
 fitView(img);updateHistogram(view);$('busyNote').textContent='Analyzing photo…'
 $('sceneName').textContent='Analyzing light and subjects…'
 const cached=!newQueue&&automatic&&recentAnalysis.get(f)
 let result=cached||await processPhoto(thumb,t,null,[],id)
 if(id!==sequence)return
 if(newQueue){sessionEdits.clear();recentAnalysis.clear();queue=newQueue;fileIndex=0;updateQueue()}
 keepAnalysis(f,result)
 stats=result.stats;vision=result.vision;refBase=result.refBase;picks=[];fx=initial();if(automatic)fx.Angle=autoAngle(vision);activeLut=null;historyList=[];future=[];historyButtons();syncFx();setScene();$('interpreted').textContent=''
 source=img;preview=view;mini=thumb;tiny=t;loadDetailSource(img,view);startPainter(img)
 $('filename').textContent=f?f.name:'Tokyo dusk.jpg';$('dims').textContent=img.width+' × '+img.height+(img.sensor?' · RAW 16':'')+(img.reduced?' · Half size':'')
 paint($('orig'),preview);compareView(false);Object.assign(adj,defaults);sliders()
 if(automatic&&result.grade){
  picks=[result.grade,...(result.options||interpretations(result.grade,t))]
  list(2);choose(result.grade)
 }
 else if(automatic)recommend()
 else {if(current.strength)current=presets.at(-1);list(!!current.count);choose(current)}
 applySession(f)
 if(webEnhance&&typeof scheduleSurvey==='function')scheduleSurvey()
 // The editor can already render the fitted curve. Load subject models after
 // the first frame and merge only their maps, never overwrite manual settings.
 if(!result.complete)requestAnimationFrame(()=>requestAnimationFrame(()=>refineRegions(id,thumb,result.stats)))
 }catch(err){if(id!==sequence)return;console.error(err);if(source){
  if(queue.includes(editingFile)){fileIndex=queue.indexOf(editingFile);updateQueue()}
  fitView(source);startPainter(source);render()
 }$('sceneName').textContent=vision?.tag||'';notify('Unable to process this file. Try JPEG or PNG.')}finally{if(id===sequence)loading(false)}
}
$('upload').onclick=()=>$('file').click()
const stage=$('stage')
stage.ondragover=e=>{e.preventDefault();stage.classList.add('drop')};stage.ondragleave=()=>stage.classList.remove('drop');stage.ondrop=e=>{e.preventDefault();stage.ondragleave();if(e.dataTransfer.files[0])filesSelected(e.dataTransfer.files)}

function compareView(v){split=v;$('compare').setAttribute('aria-pressed',v);$('compare').classList.toggle('on',v);stage.classList.toggle('split',v);$('divider').hidden=!v;position(v?50:0)}
$('compare').onclick=()=>compareView(!split)
$('reset').onclick=()=>{fx=initial();activeLut=null;$('interpreted').textContent='';syncFx();Object.assign(adj,current.adaptive?current.start.values:{...defaults,Intensity:current.strength||(current.count?100:85)});sliders()}
function enableAuto(v){
 automatic=v;syncAutoBadge();$('autoGrade').classList.toggle('on',v);$('autoGrade').setAttribute('aria-checked',v)
}
function recommend(){
 if(!tiny)return
 enableAuto(true);fx=resetGradeFx();fx.Angle=autoAngle(vision);activeLut=null;syncFx();$('interpreted').textContent='';const local=fx
 try{
  fx=initial()
  const main=optimize(createGrade(mini,stats),tiny)
  picks=[main,...interpretations(main,tiny)]
 }finally{fx=local}
 list(2);choose(picks[0])
}
function returnToAuto(){
 if(!picks[0]?.adaptive)return recommend()
 enableAuto(true);fx=resetGradeFx();fx.Angle=autoAngle(vision);activeLut=null;syncFx();$('interpreted').textContent=''
 list(2);choose(picks[0])
}
$('smart').onclick=()=>{if(picks.length)list(2);else{remember();returnToAuto()}}
$('prefer').onclick=()=>{
 recentAnalysis.clear();let key=tasteKey(current)
 if(taste[key]&&!taste[key].dislike)delete taste[key];else recordTaste(key,false)
 try{localStorage.luminTaste=JSON.stringify(taste)}catch{notify('Preference saved for this session only.');return}
 $('prefer').textContent=taste[key]?'♥ Preferred':'♡ Prefer this'
 notify(taste[key]?'Preferred for photos with similar colors and light.':'Preference removed.')
}
$('autoGrade').onclick=()=>{
 if(!automatic)return returnToAuto()
 enableAuto(false);if(current.adaptive)choose(presets.at(-1));$('why').hidden=true;list(!!current.count);render();notify('Automatic corrections off.')
}
function dialog(title,info,fields,action,fn){
 $('heading').textContent=title;$('info').textContent=info;$('fields').innerHTML=fields;$('submit').textContent=action
 $('form').onsubmit=async e=>{
 e.preventDefault();if(busy)return;busy=true;$('submit').disabled=true;$('submit').textContent='Working…'
 try{await fn();$('modal').close()}catch(err){$('info').textContent=err.message||'Please try again.'}
 finally{busy=false;$('submit').disabled=false;$('submit').textContent=action}
 }
 $('modal').showModal()
}
function persist(arr){
 recentAnalysis.clear()
 try{localStorage.luminLooks=JSON.stringify(arr);custom=arr}catch{throw Error('Allow browser storage to save your looks.')}
}
function learn(old){
 dialog(old?'Refine '+old.name:'Match a reference','Lighting matches the color of shadows, midtones and highlights. Regions compare similar subjects such as people and sky. Only the profile is saved.',(old?'':'<label>Look name<input type=text id=nickname maxlength=44 required placeholder="Midnight in Tokyo"></label>')+'<label>Reference images<input type=file id=refs accept="image/*" multiple required></label><label id=refWeightRow hidden>First image weight<select id=refWeight><option value=1>Equal blend</option><option value=2>2× influence</option><option value=4>4× influence</option></select></label><fieldset class=parts><legend>Match</legend>'+['color','tone','lighting','grain','areas'].map(k=>'<label><input id="ref'+k+'" type=checkbox '+(old?.parts?.[k]===false?'':'checked')+'>'+(k==='areas'?'Match regions':k)+'</label>').join('')+'</fieldset>',old?'Update look':'Save and apply',async()=>{
 let name=old?old.name:$('nickname').value.trim()
 if(!name)throw Error('Give this look a name.')
 if(!old&&custom.some(p=>p.name.toLowerCase()===name.toLowerCase()))throw Error('Name already used. Choose another or add references to that look.')
 let profile=old?JSON.parse(JSON.stringify(old)):{name,count:0,chroma:0,pal:Array.from({length:6},()=>[0,0,0])}
 profile.parts=Object.fromEntries(['tone','color','lighting','grain','areas'].map(k=>[k,$('ref'+k).checked]))
 if(!['tone','color','lighting','grain'].some(k=>profile.parts[k]))throw Error('Select at least one property to match.')
 let first=true
 for(let f of Array.from($('refs').files)){
 const weight=first?Number($('refWeight').value):1
 first=false
 let s,match
 try{
  const image=pixels(await readFile(f),300)
  if(!image.data.some((v,i)=>i%4===3&&v>=100))throw Error('Transparent image')
  s=analyze(image);s.scene=scene(image,s);match=matchData(image)
  profile.lighting=blendAreaProfiles(profile.lighting,lightProfile(image),weight)
  if(profile.parts.areas){
   $('submit').textContent='Matching regions…'
   const [person,faces]=await Promise.all([personMap(image),detectFaces(image,-12).catch(()=>[])])
   profile.areas=blendAreaProfiles(profile.areas,inspectPhoto(image,s,person,faces).areas,weight)
  }
 }catch{throw Error('Unable to read '+f.name+'. Try a JPEG or PNG.')}
 profile.weight=(profile.weight??profile.count)+weight
 profile.count++
 const n=profile.weight/weight
 profile.match=profile.match?profile.match.map((v,i)=>v+(match[i]-v)/n):match
 profile.chroma+=(s.chroma-profile.chroma)/n
 profile.pal=profile.pal.map((rgb,i)=>rgb.map((v,j)=>v+(s.pal[i][j]-v)/n))
 }
 remember();persist([profile,...custom.filter(p=>p.name!==old?.name)]);list(true);choose(profile);revealInspector();Object.assign(adj,defaults,{Intensity:100});sliders()
 })
 $('refs').onchange=()=>{
  const useWeight=!!old||$('refs').files.length>1
  $('refWeightRow').hidden=!useWeight
  if(!useWeight)$('refWeight').value='1'
 }
}
$('learn').onclick=()=>learn();$('more').onclick=()=>learn(current)
$('remove').onclick=()=>dialog('Delete this look?','This removes “'+current.name+'” and its learned profile from this browser.','','Delete look',()=>{persist(custom.filter(p=>p.name!==current.name));list(!!custom.length);choose(custom[0]||presets[0])})
$('modal').oncancel=e=>{if(busy)e.preventDefault()}
$('modal').querySelector('button').onclick=()=>{if(!busy)$('modal').close()}
