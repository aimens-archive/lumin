// The web editor uses the same underlying controls at every screen size.
// Relocate controls instead of cloning them so the grade has a single owner.
if(webEnhance)(()=>{
 const body=document.body,dock=$('phoneDock'),aside=document.querySelector('aside')
 const tools=document.querySelector('.tools'),main=document.querySelector('main')
 const phone=()=>body.classList.contains('phoneMode')
 const icon=path=>'<svg aria-hidden="true" viewBox="0 0 24 24"><path d="'+path+'"/></svg>'
 const make=(tag,id,host)=>{
  const el=document.createElement(tag);el.id=id;host.append(el);return el
 }
 const button=(host,id,title,path,fn,label=true)=>{
  const b=make('button',id,host)
  b.type='button';b.setAttribute('aria-label',title);b.title=title
  b.innerHTML=(path?icon(path):'')+(label?'<span>'+title+'</span>':'')
  b.onclick=fn;return b
 }
 const paths={
  looks:'M3 5h13v14H3zM20 7v10M3 15l4-4 3 3 2-2 4 4M11 9h.1',
  tools:'M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h6v6h-6z',
  tick:'M4 12l5 5L20 6',panel:'M3 4h18v16H3zM14 4v16M8 9l3 3-3 3'
 }
 const open=name=>document.dispatchEvent(new CustomEvent('roomTool',{detail:name}))
 const nav=make('nav','quickDock',dock)
 nav.setAttribute('aria-label','Photo editor')
 const bar=make('div','editDock',dock)
 const anchor=document.createComment('enhance')
 $('enhance').before(anchor)
 const film=make('div','filmDrawer',document.querySelector('main section'))
 const rail=make('nav','roomRail',main)
 rail.setAttribute('aria-label','Workspace')
 const hint=make('div','swipeHint',stage)
 hint.hidden=true
 const tag=make('button','gradeTag',tools)
 tag.onclick=()=>$('sceneChip').click()
 tag.setAttribute('aria-label','About this edit')
 const swatch=make('i','gradeDot',tag),label=make('span','gradeName',tag)
 tag.insertAdjacentHTML('beforeend',icon('M9 6l6 6-6 6'))
 function showLook(){
  label.textContent=$('look').textContent
  swatch.style.background='linear-gradient(108deg,'+current.pal.map(c=>'rgb('+c.map(Math.round).join(',')+')').join(',')+')'
 }
 new MutationObserver(showLook).observe($('look'),{childList:true})
 showLook()
 const autoAnchor=document.createComment('auto')
 $('mobileAuto').before(autoAnchor)
 let entry=null,timer,priorPhone=null
 const tuning=name=>['Light','Color','Effects'].includes(name)
 function close(cancel=false){
  if(stage.classList.contains('zoom'))$('exitZoom').click()
  const original=entry
  entry=null;body.classList.remove('tray');hint.hidden=true
  open('Home')
  if(cancel&&original&&original.source===source){
   const {edit}=original
   fx=edit.fx;activeLut=edit.lut;enableAuto(edit.auto);choose(edit.p)
   Object.assign(adj,edit.a);syncFx();sliders()
   historyList=original.history;future=original.future;historyButtons()
   $('interpreted').textContent=edit.caption
   list(original.shelf)
  }
  $('quickDock').querySelector('button')?.focus({preventScroll:true})
 }
 function begin(){
  if(!entry&&source)entry={source,edit:snapshot(),history:[...historyList],future:[...future],shelf:personal}
 }
 function enter(name){
  if(!source||stage.classList.contains('working'))return
  if(split)compareView(false)
  begin();open(name)
 }
 button(nav,'seeLooks','Looks',paths.looks,()=>enter('Looks'))
 button(nav,'tunePhoto','Tune',icons.tune,()=>enter('Light'))
 button(nav,'seeTools','Tools',paths.tools,()=>$('openTools').click())
 button(bar,'discardTool','Cancel',icons.close,()=>close(true),false)
 const tabs=make('div','tuneTabs',bar)
 for(const name of ['Light','Color','Effects']){
  const b=button(tabs,'tune'+name,name,null,()=>open(name));b.dataset.mode=name
 }
 const lookActions=make('div','lookActions',bar)
 button(lookActions,'lookAmount','Intensity',icons.tune,()=>{
  open('Light')
  $('phoneChoice').querySelector('[data-key="Intensity"]').click()
 })
 const caption=make('strong','toolName',bar)
 button(bar,'acceptTool','Done',paths.tick,()=>close(),false)
 function updatePanel(){
  if(!phone())return
  const mode=dock.dataset.mode,active=mode!=='Home'
  body.classList.toggle('tray',active)
  if(!active)return
  begin()
  tabs.hidden=!tuning(mode)
  for(const b of tabs.children)b.setAttribute('aria-pressed',b.dataset.mode===mode?'true':'false')
  caption.hidden=tuning(mode)||mode==='Looks'
  caption.textContent=({More:'Studio',Lab:'Color lab',Masks:'Regions',Frame:'Straighten',LUT:'LUT strength'})[mode]||mode
  $('discardTool').hidden=mode==='More'
  if(tuning(mode)&&!shown){
   shown=true;tip('Swipe ↔ to adjust  ·  ↕ to switch')
  }
 }
 let shown=false
 function tip(text){
  clearTimeout(timer);hint.textContent=text;hint.hidden=false
  timer=setTimeout(()=>hint.hidden=true,2400)
 }
 new MutationObserver(updatePanel).observe(dock,{attributes:true,attributeFilter:['data-mode']})
 new MutationObserver(()=>{
  if(phone()&&stage.classList.contains('working')){entry=null;close()}
 }).observe(stage,{attributes:true,attributeFilter:['aria-busy']})
 document.addEventListener('keydown',e=>{
  if(e.key==='Escape'&&phone()&&body.classList.contains('tray')&&!document.querySelector('dialog[open]')&&!stage.classList.contains('zoom')){
   e.stopImmediatePropagation();close(dock.dataset.mode!=='More')
  }
 },true)
 // Match a drag to one axis after a dead zone. Preserve pinch, pan,
 // split view and press-to-compare. One drag creates one history item.
 let drag=null
 function finishDrag(){
  if(drag?.editing){tracking.delete(drag.id);if(!tracking.size&&!raf)refine()}
  drag=null
 }
 viewport.addEventListener('pointerdown',e=>{
  finishDrag()
  if(!phone()||fingers.size!==1||zoom!==1||split||!body.classList.contains('tray')||
     $('phoneSliders').hidden||body.classList.contains('placing'))return
  const input=$('phoneRange').querySelector('input')
  if(!input)return
  drag={x:e.clientX,y:e.clientY,id:e.pointerId,input,start:+input.value}
 })
 viewport.addEventListener('pointermove',e=>{
  const d=drag
  if(!d||d.id!==e.pointerId||!origin||fingers.size!==1)return
  if(!d.axis&&performance.now()-origin.time>250)return
  const dx=e.clientX-d.x,dy=e.clientY-d.y
  if(!d.axis){
   if(Math.max(Math.abs(dx),Math.abs(dy))<10)return
   d.axis=Math.abs(dx)>Math.abs(dy)?'x':'y'
   if(d.axis==='x'){d.editing=true;remember();tracking.add(d.id)}
  }
  if(d.axis==='x'){
   const el=d.input,span=el.max-el.min
   el.value=String(d.start+dx*span/Math.max(280,viewport.clientWidth))
   el.dispatchEvent(new Event('input',{bubbles:true}))
   tip(el.getAttribute('aria-label')+'  '+el.previousElementSibling.querySelector('output').textContent)
  }else if(Math.abs(dy)>=28){
   const options=[...$('phoneChoice').querySelectorAll('[data-key]')]
   const i=options.findIndex(b=>b.getAttribute('aria-pressed')==='true')
   const next=options[clamp(i+(dy<0?1:-1),0,options.length-1)]
   if(next){next.click();tip(next.textContent)}
   d.y=e.clientY
  }
 })
 for(const name of ['pointerup','pointercancel','lostpointercapture'])viewport.addEventListener(name,finishDrag)
 window.addEventListener('blur',finishDrag)
 // Desktop has independent film and adjustment drawers.
 function toggleFilm(){
  const show=body.classList.toggle('showFilm')
  $('deskLooks').setAttribute('aria-pressed',show)
  if(show)requestAnimationFrame(()=>$('strip').querySelector('.active')?.scrollIntoView({block:'nearest',inline:'nearest'}))
 }
 button(rail,'deskLooks','Looks',paths.looks,toggleFilm).setAttribute('aria-pressed','false')
 const sections={develop:['Adjust',icons.tune],lab:['Color lab',icons.color],maskTools:['Masks',icons.mask],extras:['Studio',icons.layers]}
 for(const [key,[name,path]] of Object.entries(sections)){
  const b=button(rail,'rail'+key,name,path,()=>{
   if(!body.classList.contains('hideSide')&&$(key).hidden===false)body.classList.add('hideSide')
   else{body.classList.remove('hideSide');switchPanel(key)}
   reflect()
  });b.dataset.group=key
 }
 button(rail,'deskTools','Tools',paths.tools,()=>$('openTools').click())
 const line=make('div','sideHeading',aside);aside.prepend(line)
 const title=make('strong','panelTitle',line)
 button(line,'hideSide','Collapse panel',paths.panel,()=>{body.classList.add('hideSide');reflect()},false)
 function reflect(){
  if(phone())return
  for(const b of rail.querySelectorAll('[data-group]')){
   const active=!$(b.dataset.group).hidden
   b.setAttribute('aria-pressed',active&&!body.classList.contains('hideSide'))
   if(active)title.textContent=sections[b.dataset.group][0]
  }
 }
 new MutationObserver(reflect).observe($('panels'),{subtree:true,attributes:true,attributeFilter:['aria-pressed']})
 button(film,'foldFilm','Close looks',icons.close,toggleFilm,false)
 const info=document.createElement('details'),summary=document.createElement('summary')
 info.id='gradeNotes';summary.textContent='Grade details';info.append(summary)
 $('sceneName').before(info)
 for(const id of ['sceneName','desc','gradeChoice','why','scopes'])info.append($(id))
 $('colorPanel').open=false
 const match=$('learn').querySelector('span')
 const titleText=(id,text)=>{const b=$(id);if(b.lastChild.nodeType===3)b.lastChild.textContent=text}
 function layout(){
  if(priorPhone===phone())return
  priorPhone=phone();entry=null;body.classList.remove('tray')
  if(phone()){
   nav.append($('enhance'));lookActions.prepend($('mobileAuto'))
   titleText('smart','Auto');titleText('mine','Saved');match.textContent='Match'
   info.open=true;open('Home')
  }else{
   anchor.after($('enhance'));autoAnchor.after($('mobileAuto'))
   titleText('smart','For you');titleText('mine','Saved');match.textContent='Match style'
   film.prepend(document.querySelector('.tabs'),$('strip'))
   info.open=false;reflect()
  }
  resizePhoto()
 }
 body.classList.add('room')
 new MutationObserver(layout).observe(body,{attributes:true,attributeFilter:['class']})
 layout()
})()
