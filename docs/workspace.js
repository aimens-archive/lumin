// Keep only the settings for inactive files. Full pixels and depth maps belong
// to the current photo, even if a large batch is open.
const sessionEdits=new Map(),recentAnalysis=new Map()
function keepAnalysis(file,result){
 if(!file||queue.length<2||!result.grade)return
 recentAnalysis.delete(file)
 recentAnalysis.set(file,result)
 // Keep a small bounded working set. Older files keep their lightweight
 // settings and get new analysis maps only if they are opened again.
 if(recentAnalysis.size>2)recentAnalysis.delete(recentAnalysis.keys().next().value)
}
let editingFile=null
function manualEdit(edit,V){
 if(edit.fx?.heals?.length||!edit.auto||!edit.p?.adaptive||edit.p.name!=='Auto grade'||edit.lut)return true
 if((edit.p.autoStyle||'balanced')!==(taste.autoStyle||'balanced'))return true
 const control=initial();control.Angle=autoAngle(V)
 return Object.keys(defaults).some(k=>edit.a[k]!==edit.p.start.values[k])||
  JSON.stringify(control)!==JSON.stringify(edit.fx)
}
function saveSession(){
 if(!editingFile||!source||queue.length<2)return
 const state=snapshot()
 if(!manualEdit(state,vision)){sessionEdits.delete(editingFile);return}
 if(current.adaptive){
  // Preserve the selected curve if Auto refits the image on another visit.
  // Spatial layers are the only large fields and are source-dependent.
  const {layers,Y,hist,...recipe}=current
  state.adaptiveName=current.name;state.recipe=recipe;delete state.p
 }
 sessionEdits.set(editingFile,state)
}
function restoreRecipe(edit,base){
 return edit.recipe?{...base,...edit.recipe}:edit.p||base
}
function applySession(file){
 editingFile=file
 let edit=sessionEdits.get(file)
 if(!edit)return
 if(edit.adaptiveName&&!picks.length)recommend()
 const selected=edit.adaptiveName?restoreRecipe(edit,picks.find(p=>p.name===edit.adaptiveName)||picks[0]):edit.p
 if(!selected)return
 enableAuto(edit.auto);choose(selected)
 Object.assign(adj,edit.a);fx=structuredClone(edit.fx);activeLut=edit.lut
 $('interpreted').textContent=edit.caption;syncFx();sliders()
 if(!selected.adaptive)list(selected.count?true:false)
}
function baseline(k){
 return current.adaptive&&k in current.start.values?current.start.values[k]:k==='Intensity'?(current.strength||(current.count?100:85)):defaults[k]??(k==='Mix'?100:0)
}
function markActive(b,p){
 const active=b.profile===p||b.profile?.name===p.name&&!!b.profile.count===!!p.count
 b.classList.toggle('active',active);b.setAttribute('aria-pressed',active)
}
function syncAutoBadge(){
 let auto=automatic&&current.adaptive
 $('mobileAuto').classList.toggle('on',!!auto)
 $('mobileAuto').setAttribute('aria-pressed',!!auto)
}
function switchPanel(id){
 for(let b of $('panels').children){
  $(b.dataset.panel).hidden=b.dataset.panel!==id
  b.setAttribute('aria-pressed',b.dataset.panel===id)
 }
 $('inspector').scrollTop=0
 if(id==='lab')syncLab()
 if(id==='develop'&&preview)updateHistogram(lastFrame||preview)
}
function revealInspector(){if(!document.body.classList.contains('phoneMode'))switchPanel('develop')}
for(let b of $('panels').children)b.onclick=()=>switchPanel(b.dataset.panel)
$('mobileAuto').onclick=()=>{remember();returnToAuto();document.dispatchEvent(new Event('showGrades'))}
$('toast').setAttribute('role','status')
let lastFrame
function updateHistogram(image){
 lastFrame=image
 if($('develop').hidden||document.body.classList.contains('phoneMode'))return
 const c=$('hist'),ctx=c.getContext('2d'),d=image.data
 const n=128,bins=Array.from({length:3},()=>new Float32Array(n))
 let stride=4*Math.max(1,Math.ceil(d.length/52000))
 for(let i=0;i<d.length;i+=stride){
  if(d[i+3]<100)continue
  bins[0][d[i]>>1]++;bins[1][d[i+1]>>1]++;bins[2][d[i+2]>>1]++
 }
 let curves=bins.map(b=>b.map((v,i)=>(v*2+(b[i-1]??v)+(b[i+1]??v))/4))
 let peak=Math.max(1,...curves[0],...curves[1],...curves[2])
 ctx.clearRect(0,0,c.width,c.height);ctx.globalCompositeOperation='lighter'
 for(let [j,b] of curves.entries()){
  ctx.fillStyle=['#ed54699c','#53d98a92','#528effa6'][j]
  ctx.beginPath();ctx.moveTo(0,c.height)
  for(let i=0;i<n;i++)ctx.lineTo(i*c.width/(n-1),c.height-1-(c.height-5)*(b[i]/peak)**.69)
  ctx.lineTo(c.width,c.height);ctx.fill()
 }
}
const viewport=$('viewport')
let ratio=16/9,zoom=1,tx=0,ty=0,divide=50,holdTimer,lastTap=null
const fingers=new Map()
let origin=null,pinch=null
function fitView(img){
 ratio=img.width/img.height;zoom=1;tx=ty=0
 stopPeek();resizePhoto()
}
function resizePhoto(){
 const s=getComputedStyle(stage)
 const availW=stage.clientWidth-parseFloat(s.paddingLeft)-parseFloat(s.paddingRight)
 const availH=stage.clientHeight-parseFloat(s.paddingTop)-parseFloat(s.paddingBottom)
 const fitW=Math.min(availW,availH*ratio)
 viewport.style.width=Math.max(1,Math.round(fitW))+'px'
 viewport.style.height=Math.max(1,Math.round(fitW/ratio))+'px'
 transformPhoto()
}
function position(x){
 divide=clamp(x,0,100)
 $('divider').style.left=divide+'%'
 $('divider').setAttribute('aria-valuenow',Math.round(divide))
 let boundary=stage.classList.contains('peeking')?100:split?divide:0
 const cut=clamp((boundary-100*tx/Math.max(1,viewport.clientWidth))/zoom,0,100)
 $('orig').style.clipPath='inset(0 '+(100-cut)+'% 0 0)'
}
function transformPhoto(){
 let w=viewport.clientWidth,h=viewport.clientHeight
 tx=clamp(tx,w*(1-zoom),0);ty=clamp(ty,h*(1-zoom),0)
 let transform='translate('+tx+'px,'+ty+'px) scale('+zoom+')'
 for(let el of [$('photo'),$('livePreview'),$('orig'),$('maskImage')])if(el.parentElement===viewport)el.style.transform=transform
 $('zoomFit').textContent=zoom===1?'Fit':Math.round(100*zoom)+'%'
 $('zoomIn').disabled=zoom>=6;$('zoomOut').disabled=zoom<=1
 viewport.style.cursor=split?'ew-resize':zoom>1?'grab':'default'
 position(divide)
 if(typeof positionCrop==='function')positionCrop()
}
function zoomTo(value,x=viewport.clientWidth/2,y=viewport.clientHeight/2){
 let scale=clamp(value,1,6)
 tx=x-(x-tx)*(scale/zoom);ty=y-(y-ty)*(scale/zoom);zoom=scale;transformPhoto()
}
$('zoomFit').onclick=()=>zoomTo(1)
$('zoomOut').onclick=()=>zoomTo(zoom/1.5)
$('zoomIn').onclick=()=>zoomTo(zoom*1.5)
$('divider').onkeydown=e=>{
 if(['ArrowLeft','ArrowRight'].includes(e.key)){
  e.preventDefault();position(divide+(e.key==='ArrowLeft'?-2:2))
 }
}
function stopPeek(){clearTimeout(holdTimer);stage.classList.remove('peeking');position(divide)}
function coordinates(e){
 let r=viewport.getBoundingClientRect()
 return {x:e.clientX-r.left,y:e.clientY-r.top}
}
function pinchData(){
 const [a,b]=[...fingers.values()]
 return {x:(a.x+b.x)/2,y:(a.y+b.y)/2,d:Math.max(1,Math.hypot(a.x-b.x,a.y-b.y))}
}
viewport.oncontextmenu=e=>e.preventDefault()
viewport.onpointerdown=e=>{
 if(e.button!==0||stage.classList.contains('working'))return
 viewport.setPointerCapture(e.pointerId)
 let pt=coordinates(e);fingers.set(e.pointerId,pt)
 if(fingers.size>1){
  stopPeek();lastTap=null;pinch={...pinchData(),zoom,tx,ty};origin=null;return
 }
 origin={...pt,tx,ty,time:performance.now(),moved:false}
 if(split)position(pt.x/viewport.clientWidth*100)
 else holdTimer=setTimeout(()=>{if(origin&&!origin.moved&&!split){stage.classList.add('peeking');position(divide)}},250)
}
viewport.onpointermove=e=>{
 if(!fingers.has(e.pointerId))return
 const p=coordinates(e);fingers.set(e.pointerId,p)
 if(fingers.size===2&&pinch){
  let b=pinchData();zoom=clamp(pinch.zoom*b.d/pinch.d,1,6)
  tx=b.x-(pinch.x-pinch.tx)*zoom/pinch.zoom;ty=b.y-(pinch.y-pinch.ty)*zoom/pinch.zoom;transformPhoto()
 }else if(origin){
  let dx=p.x-origin.x,dy=p.y-origin.y
  if(Math.hypot(dx,dy)>5){origin.moved=true;stopPeek()}
  if(split)position(p.x/viewport.clientWidth*100)
  else if(zoom>1){tx=origin.tx+dx;ty=origin.ty+dy;transformPhoto()}
 }
}
function releasePointer(e){
 if(!fingers.delete(e.pointerId))return
 stopPeek()
 if(e.type==='pointerup'&&origin&&!origin.moved&&!split&&performance.now()-origin.time<250){
  let now=performance.now()
  if(lastTap&&now-lastTap.time<310&&Math.hypot(lastTap.x-origin.x,lastTap.y-origin.y)<28){
   zoomTo(zoom===1?2.5:1,origin.x,origin.y);lastTap=null
  }else lastTap={x:origin.x,y:origin.y,time:now}
 }
 pinch=origin=null
}
viewport.onpointerup=viewport.onpointercancel=viewport.onlostpointercapture=releasePointer
$('expand').onclick=()=>{
 stage.classList.add('zoom');$('exitZoom').hidden=false;resizePhoto()
}
$('exitZoom').onclick=()=>{
 stage.classList.remove('zoom');$('exitZoom').hidden=true;resizePhoto()
}
document.addEventListener('keydown',e=>{
 if($('modal').open||e.target.matches('input,select,textarea,button'))return
 if(e.key==='Escape'){
  if(stage.classList.contains('zoom'))$('exitZoom').click()
  else if(split)compareView(false)
  else zoomTo(1)
 }
 if(e.code==='Space'&&!e.repeat){e.preventDefault();stage.classList.add('peeking');position(divide)}
})
document.addEventListener('keyup',e=>{if(e.code==='Space')stopPeek()})
window.addEventListener('blur',()=>{stopPeek();fingers.clear()})
new ResizeObserver(resizePhoto).observe(stage)
wireStudio();wireTeaching();wireProjects();wireLearning();sliders();choose(current);openPhoto()
