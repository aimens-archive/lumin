(()=>{
const svg=path=>'<svg aria-hidden="true" viewBox="0 0 24 24"><path d="'+path+'"/></svg>'
const eye='M2 12Q12 -3 22 12Q12 27 2 12M15.5 12a3.5 3.5 0 1 1-7 0 3.5 3.5 0 1 1 7 0'
const items={
 erase:['AI erase','M3 15 13 5l7 7-9 9H8zM7 11l7 7M10 21h11M19 2v5m-2.5-2.5h5M4 4v3M2.5 5.5h3'],
 pin:['Selective','M9 3a9.5 9.5 0 0 0-6 6M3 15a9.5 9.5 0 0 0 6 6M15 21a9.5 9.5 0 0 0 6-6M21 9a9.5 9.5 0 0 0-6-6M16 12a4 4 0 1 1-8 0 4 4 0 1 1 8 0'],
 light:['Add light',icons.sun],
 brush:['Brush','M9 14 19 3q3-1 2 2L11 16M12 17q-1 5-10 4 3-2 3-4a3.5 3.5 0 1 1 7 0'],
 radial:['Radial','M22 12a10 7 0 1 1-20 0 10 7 0 1 1 20 0M9.5 12h5M12 9.5v5'],
 linear:['Linear','M3 4h18M3 20h18M12 4v6m0 4v6M14 12a2 2 0 1 1-4 0 2 2 0 1 1 4 0'],
 area:['AI masks',icons.mask],
 zones:['Regions',icons.tune],
 layers:['Layers',icons.layers]
}
const properties={
 exposure:['Exposure',-100,100],contrast:['Contrast',-100,100],saturation:['Saturation',-100,100],warmth:['Warmth',-100,100],
 opacity:['Strength',0,100],radius:['Size',2,160],shape:['Shape',15,200],angle:['Angle',-90,90],feather:['Feather',1,100],
 range:['Color range',2,100],brushSize:['Brush size',.4,28,.2],softness:['Softness',0,95],tint:['Color']
}
const header=document.createElement('div'),panel=document.createElement('div')
header.id='localBar';panel.id='localPanel'
document.body.insertBefore(header,document.querySelector('main'))
document.querySelector('main').append(panel)
const overlay=document.createElement('canvas'),wash=document.createElement('canvas')
overlay.id='localOverlay';overlay.setAttribute('aria-hidden',true);viewport.append(overlay)
const uid=()=>Date.now().toString(36)+'-'+Math.random().toString(36).slice(2)
let active=false,saved,kind,layer,index,mode,key,visible,brushSize,softness,back,forward,worker,repair,originView
let moving,lastField,drawRequest,variants,warning,paintMode=false,comparing=false
const button=(host,text,fn,selected)=>toolButton(host,text,fn,selected)
function iconButton(host,path,text,fn){
 const el=button(host,'',fn)
 el.innerHTML=svg(path);el.title=text;el.setAttribute('aria-label',text);return el
}
function fresh(type){
 return {kind:type,id:uid(),x:.5,y:type==='linear'?.18:.5,x2:.5,y2:.78,
  opacity:type==='light'?62:100,radius:type==='light'?55:type==='pin'?24:38,feather:78,
  angle:0,shape:type==='radial'?72:100,area:vision.portrait?0:vision.counts[2]>.08?2:7,
  range:41,tint:'ffcc85',invert:false,disabled:false,strokes:[],
  exposure:type==='light'?0:type==='linear'?-26:26,contrast:0,saturation:0,warmth:0}
}
function launch(){
 if(!source||batching||busy||active||stage.classList.contains('working'))return
 if(stage.classList.contains('zoom'))$('exitZoom').click()
 originView={split,divide,zoom,tx,ty}
 stopPeek();compareView(false)
 $('mapPreview').value='';$('maskImage').hidden=true
 active=true;document.body.classList.add('placing')
 back=[];forward=[];menu()
 resizePhoto()
}
$('openTools').onclick=launch
function leave(){
 worker?.terminate();worker=null;repair=null;variants=null;pointers.clear();active=false;kind=null;layer=null;moving=null
 lastField=null;comparing=false
 overlay.width=wash.width=1;header.replaceChildren();panel.replaceChildren()
 document.body.classList.remove('placing')
 ;({zoom,tx,ty}=originView)
 stopPeek();compareView(originView.split);position(originView.divide)
 resizePhoto();syncFx();render()
}
function cancel(){
 if(saved)fx=saved
 saved=null
 if(kind==='menu')return leave()
 worker?.terminate();worker=null;repair=null;variants=null;pointers.clear();moving=null;layer=null
 menu();render()
}
function save(){
 if(worker)return
 if(!layer||kind==='layers')return leave()
 if(kind==='erase'&&!repair)return erase()
 if(kind==='brush'&&!layer.strokes.length)return notify('Paint on the photo first.')
 if(fx.movingLayer)commit()
 const edited=fx
 fx=saved;remember();fx=edited;saved=null
 leave()
}
function bar(title){
 header.replaceChildren()
 const left=labRow(header,'barGroup'),right=document.createElement('div')
 right.className='barGroup'
 iconButton(left,kind==='menu'?icons.close:icons.prev,kind==='menu'?'Close tools':'Cancel and return to tools',cancel)
 if(layer){
  iconButton(left,icons.undo,'Undo in tool',()=>step(back,forward)).id='localUndo'
  iconButton(left,icons.redo,'Redo in tool',()=>step(forward,back)).id='localRedo'
 }
 const name=document.createElement('strong');name.textContent=title
 header.append(name,right)
 const peek=iconButton(right,eye,'Hold to see original',()=>{})
 peek.addEventListener('pointerdown',e=>{
  peek.setPointerCapture(e.pointerId);comparing=true
  stage.classList.add('peeking');position(divide);refresh()
 })
 const stop=()=>{comparing=false;stopPeek();refresh()}
 for(const type of ['pointerup','pointercancel','lostpointercapture','blur'])peek.addEventListener(type,stop)
 const apply=button(right,kind==='erase'&&!repair?'Erase':'Done',save)
 apply.id='localDone';apply.className='primary'
 history()
}
function menu(){
 kind='menu';layer=null;lastField=null;panel.replaceChildren()
 bar('Tools')
 const tiles=labRow(panel,'toolTiles')
 for(const [type,[name,path]] of Object.entries(items)){
  const count=(fx.layers?.length||0)+(fx.heals?.length||0)
  const b=button(tiles,type==='layers'&&count?name+' · '+count:name,()=>{
   if(type==='layers')return stack()
   if(type==='zones'){
    leave()
    if(document.body.classList.contains('phoneMode'))document.dispatchEvent(new Event('showMasks'))
    else{document.body.classList.remove('hideSide');switchPanel('maskTools')}
    return
   }
   begin(type)
  })
  b.dataset.tool=type;b.insertAdjacentHTML('afterbegin',svg(path))
 }
 if(document.body.matches('.room.phoneMode')){
  for(const [tool,title,path] of [['Frame','Straighten',icons.grid],['Lab','Color lab',icons.color],['More','Studio',icons.layers]]){
   const b=button(tiles,title,()=>{leave();document.dispatchEvent(new CustomEvent('roomTool',{detail:tool}))})
   b.dataset.tool=tool;b.insertAdjacentHTML('afterbegin',svg(path))
  }
 }
 refresh()
}
function stack(){
 kind='layers';layer=null;bar('Layers');panel.replaceChildren()
 const list=labRow(panel,'savedLayers')
 const count=(fx.layers?.length||0)+(fx.heals?.length||0)
 if(!count)labCopy(list,'Your masks, lights and repairs will appear here.')
 function change(field,next){
  remember();fx={...fx,[field]:next};render();stack()
 }
 for(let field of ['layers','heals']){
  const all=fx[field]||[]
  for(let i=all.length-1;i>=0;i--){
   const row=labRow(list,'layerRow'),p=all[i],heal=field==='heals'
   const label=(heal?'Repair':p.kind==='area'?regions[p.area]:items[p.kind][0])+' '+(i+1)
   const toggle=iconButton(row,eye,(p.disabled?'Show ':'Hide ')+label,()=>change(field,all.map(q=>q===p?{...q,disabled:!q.disabled}:q)))
   toggle.setAttribute('aria-pressed',!p.disabled)
   const entry=button(row,label,()=>heal?toggle.click():begin(p.kind,i))
   entry.className='entry'
   if(!heal){
    iconButton(row,icons.stack,'Duplicate '+label,()=>{
     if(all.length>=layerLimit)return notify('Up to 12 adjustment layers per photo.')
     change(field,[...all,{...p,id:uid()}])
    })
    iconButton(row,'M5 14l7-7 7 7','Move '+label+' up',()=>{
     let next=all.slice();next.splice(i,1);next.splice(i+1,0,p);change(field,next)
    }).disabled=i===all.length-1
   }
   iconButton(row,'M4 6h16M9 6V3h6v3M6 6l1 15h10l1-15M10 10v7M14 10v7','Remove '+label,()=>change(field,all.filter(q=>q!==p)))
  }
 }
 button(panel,'Add a tool',menu).className='moreTools'
}
function begin(type,edit=-1){
 const layers=fx.layers||[]
 if(edit<0&&type!=='erase'&&layers.length>=layerLimit)return notify('Up to 12 adjustment layers. Manage them in Layers.')
 saved=fx;kind=type;index=edit<0?layers.length:edit
 layer=edit<0?fresh(kind):{...layers[index],disabled:false}
 mode=type==='erase'?'pick':type==='brush'?'add':'position'
 visible=type==='erase'||type==='area'
 key=type==='erase'?'brushSize':type==='light'?'opacity':'exposure'
 brushSize=type==='erase'?3:6;softness=type==='erase'?12:55
 warning='';repair=null;back=[];forward=[];paintMode=false
 bar(items[type][0]);controls();commit()
}
function history(){
 if(!layer)return
 $('localUndo').disabled=!!worker||(!back.length&&!repair)
 $('localRedo').disabled=!!worker||!forward.length||!!repair
 $('localDone').disabled=!!worker||(kind==='erase'&&!repair&&!layer.strokes.length)
}
function keep(state=layer){
 back.push(state);if(back.length>40)back.shift()
 forward=[];history()
}
function step(from,to){
 if(worker||moving)return
 if(repair){repair=null;variants=null;visible=true;bar('AI erase');controls();commit();return}
 if(!from.length)return
 to.push(layer);layer=from.pop();controls();commit()
}
function commit(quick=false){
 if(kind==='erase')fx=repair?{...saved,heals:[...(saved.heals||[]),repair]}:saved
 else{
  const next=[...(saved.layers||[])];next[index]=layer;fx={...saved,layers:next}
  if(quick)fx.movingLayer=layer.id
 }
 history();refresh()
 if(kind!=='erase'||!moving)render()
}
function erase(){
 if(worker||!layer.strokes.length)return
 try{
  const input=repairCrop(source,layerMask(layer,vision),saved.heals||[])
  worker=new Worker('repair.js?v=14')
  const failed=message=>{
   worker?.terminate();worker=null;history();warning=message;controls()
  }
  worker.onerror=()=>failed('Could not start repair. Reopen the editor and try again.')
  worker.onmessage=({data})=>{
   if(data.error)return failed(data.error)
   worker.terminate();worker=null
   const {patch,soft,pixels,...bounds}=data
   variants=[pixels,soft,patch].map(pixels=>({...bounds,pixels,id:uid()}))
   repair=variants[0];visible=false
   bar('Review erase');controls();commit()
  }
  worker.postMessage(input,[input.selection.buffer,input.data.buffer])
  controls();history()
 }catch(error){worker?.terminate();worker=null;warning=error.message;controls();history()}
}
function hint(){
 if(warning)return warning
 if(mode==='pan')return 'Drag to pan. Pinch with two fingers to zoom.'
 if(kind==='erase'){
  if(mode==='pick')return vision.semantic?'Tap an object. Refine the red area, then tap Erase.':'Tap a color or brush over a small distraction.'
  return mode==='add'?'Paint over the object and its edges.':'Brush away any red you want to keep.'
 }
 if(mode==='pick')return vision.semantic?'Tap an object to add it to this mask.':'Tap to add a connected area of similar color.'
 if(mode==='add'||mode==='subtract')return mode==='add'?'Paint to add to this mask. Pinch to zoom.':'Brush over an area to exclude it.'
 return {pin:'Tap a color to adjust similar tones nearby.',light:'Drag the light into position. Tap Color to change its hue.',
  linear:'Drag from full effect to where it fades out.',radial:'Drag the center. Use Size and Shape to fit the area.',
  area:vision.semantic?'Select a region. Use the brush to refine it.':'Estimated regions · Brush to refine the selection.'}[kind]||'Pinch to zoom. Drag to position.'
}
function controls(){
 panel.replaceChildren()
 if(worker){labCopy(panel,'Filling from nearby detail…');return}
 if(repair){
  labCopy(panel,'Check the repair. Pinch to zoom or hold the eye to compare.')
  const fills=labRow(panel,'chipTrack fills')
  for(const [i,name] of ['Texture','Smooth','Patch'].entries()){
   button(fills,name,()=>{repair=variants[i];controls();commit()},repair===variants[i])
  }
  button(panel,'Refine selection',()=>step(back,forward)).className='moreTools'
  return
 }
 const note=labRow(panel,'toolHint');note.id='toolHint';note.setAttribute('role','status');note.textContent=hint()
 if(kind==='area'){
  const areas=labRow(panel,'chipTrack')
  for(const [i,name] of regions.entries()){
   const b=button(areas,name,()=>{keep();layer={...layer,area:i};visible=true;controls();commit()},layer.area===i)
   if(layer.area===i)center(b)
  }
 }
 const row=labRow(panel,'chipTrack actionsLocal')
 const brush=mode==='add'||mode==='subtract'
 const setMode=m=>{
  warning='';mode=m
  if(m==='add'||m==='subtract'){key='brushSize';visible=true}
  if(m==='pick')visible=true
  controls();refresh()
 }
 if(kind==='erase'||kind==='brush')button(row,'Smart pick',()=>setMode('pick'),mode==='pick')
 if(!['erase','brush','area'].includes(kind))button(row,'Move',()=>setMode('position'),mode==='position')
 button(row,'+ Brush',()=>setMode('add'),mode==='add')
 button(row,'− Brush',()=>setMode('subtract'),mode==='subtract')
 if(kind!=='erase'){
  const mask=button(row,'Mask',()=>{visible=!visible;mask.setAttribute('aria-pressed',visible);refresh()},visible)
  mask.setAttribute('aria-label','Show selection mask')
  button(row,'Invert',()=>{keep();layer={...layer,invert:!layer.invert};controls();commit()},layer.invert)
 }
 button(row,mode==='pan'?'Fit':'Pan',()=>{
  if(mode==='pan'){zoomTo(1);setMode(kind==='erase'?'pick':kind==='brush'?'add':'position')}
  else{setMode('pan');if(zoom===1)zoomTo(2)}
  refresh()
 },mode==='pan')
 const keys=kind==='erase'?['brushSize','softness']:kind==='light'?['opacity','tint','radius','feather','shape','angle']:
  ['exposure','contrast','saturation','warmth','opacity']
 if(kind==='pin')keys.splice(1,0,'radius','range','feather')
 if(kind==='radial')keys.splice(1,0,'radius','shape','feather','angle')
 if(kind!=='erase'&&(kind==='brush'||brush||layer.strokes.length))keys.unshift('brushSize','softness')
 if(!keys.includes(key))key=keys[0]
 const choices=labRow(panel,'chipTrack localProperties')
 for(let k of keys){
  const chip=button(choices,properties[k][0],()=>{
   key=k
   if(k!=='brushSize'&&k!=='softness'&&kind!=='erase'){visible=false;row.querySelector('[aria-label="Show selection mask"]').setAttribute('aria-pressed',false)}
   selectControl();center(chip);refresh()
  })
  chip.dataset.setting=k
 }
 const holder=labRow(panel,'controlLocal')
 function selectControl(){
  for(const b of choices.children)b.setAttribute('aria-pressed',b.dataset.setting===key)
  holder.replaceChildren()
  const el=document.createElement('input')
  if(key==='tint'){
   const set=value=>{layer={...layer,tint:value};el.value='#'+value;commit()
    for(const b of holder.querySelectorAll('button'))b.setAttribute('aria-pressed',b.dataset.color===value)}
   for(const t of ['ff8942','ffcc85','fff8ee','88d4ff','9980ff','ff6299']){
    const b=button(holder,'',()=>{keep();set(t)})
    b.dataset.color=t;b.style.background='#'+t;b.setAttribute('aria-label','Light color #'+t)
    b.setAttribute('aria-pressed',layer.tint===t)
   }
   el.type='color';el.setAttribute('aria-label','Custom light color');el.value='#'+layer.tint
   el.onpointerdown=()=>keep();el.oninput=()=>set(el.value.slice(1))
   holder.append(el);return
  }
  const [title,min,max,inc=1]=properties[key]
  el.type='range';el.min=min;el.max=max;el.step=inc;el.id='localRange'
  el.setAttribute('aria-label',title)
  el.value=key==='brushSize'?brushSize:key==='softness'?softness:layer[key]
  const out=document.createElement('output');out.htmlFor='localRange'
  const fine=key==='brushSize'||key==='softness'
  let sliding=false
  function value(){
   el.style.setProperty('--x',100*(el.value-min)/(max-min)+'%')
   out.textContent=key==='exposure'?(el.value/50).toFixed(2)+' EV':el.value+(key==='angle'?'°':'%')
  }
  value()
  const start=()=>{if(!fine)keep()}
  el.onpointerdown=()=>{sliding=true;start()}
  const settle=()=>{sliding=false;if(layer&&fx.movingLayer===layer.id)commit()}
  el.onpointerup=el.onpointercancel=el.onlostpointercapture=settle
  el.onkeydown=e=>{if(!e.repeat&&/Arrow|Home|End|Page/.test(e.key))start()}
  el.oninput=()=>{
   value()
   if(key==='brushSize')brushSize=+el.value
   else if(key==='softness')softness=+el.value
   else{
    if(visible&&!['radius','shape','angle','feather','range'].includes(key)){
     visible=false;row.querySelector('[aria-label="Show selection mask"]').setAttribute('aria-pressed',false)
    }
    layer={...layer,[key]:+el.value};commit(sliding&&['radius','shape','angle','feather','range'].includes(key))
   }
   if(fine){paintMode=true;refresh()}
  }
  el.onchange=()=>{paintMode=false;refresh()}
  iconButton(holder,icons.reset,'Reset '+title,()=>{
   start()
   el.value=key==='brushSize'?kind==='erase'?3:6:key==='softness'?kind==='erase'?12:55:fresh(kind)[key]
   el.oninput();el.onchange()
  })
  holder.prepend(el,out)
 }
 selectControl();center(choices.querySelector('[aria-pressed=true]'))
 const hot=row.querySelector('[aria-pressed=true]');if(hot)center(hot)
}
function center(child){
 requestAnimationFrame(()=>{
  if(!child.isConnected)return
  const parent=child.parentElement,r=parent.getBoundingClientRect(),b=child.getBoundingClientRect()
  if(b.left<r.left||b.right>r.right)parent.scrollLeft+=b.left-r.left+(b.width-r.width)/2
 })
}
function refresh(){
 if(!drawRequest)drawRequest=requestAnimationFrame(draw)
}
function draw(){
 drawRequest=0
 if(!active)return
 const w=viewport.clientWidth,h=viewport.clientHeight,dpr=Math.min(2,devicePixelRatio)
 if(overlay.width!==Math.round(w*dpr)||overlay.height!==Math.round(h*dpr)){
  overlay.width=Math.round(w*dpr);overlay.height=Math.round(h*dpr)
 }
 const ctx=overlay.getContext('2d')
 ctx.resetTransform();ctx.clearRect(0,0,overlay.width,overlay.height)
 if(!layer||repair||comparing||!w||!h)return
 const [angle,z]=rotation(w,h)
 ctx.scale(dpr,dpr)
 ctx.translate(tx,ty);ctx.scale(zoom,zoom);ctx.translate(w/2,h/2);ctx.rotate(angle);ctx.scale(z,z);ctx.translate(-w/2,-h/2)
 const scale=1/(zoom*z),r=Math.min(w,h)
 if(visible||moving?.stroke){
  const field=layerMask(layer,vision,fx.movingLayer===layer.id?384:1024)
  if(lastField!==field){
   lastField=field
   wash.width=field.w;wash.height=field.h
   const c=wash.getContext('2d'),im=c.createImageData(field.w,field.h)
   for(let n=0;n<field.d.length;n++){
    im.data[n*4]=255;im.data[n*4+1]=62;im.data[n*4+2]=101;im.data[n*4+3]=field.d[n]*.59
   }
   c.putImageData(im,0,0)
  }
  ctx.drawImage(wash,0,0,w,h)
 }
 ctx.lineWidth=scale*1.5;ctx.strokeStyle='#fff';ctx.shadowColor='#000b';ctx.shadowBlur=3
 if(mode==='position'&&!['brush','area','erase'].includes(kind)){
  const x=layer.x*w,y=layer.y*h
  function pin(x,y,fill){
   ctx.beginPath();ctx.arc(x,y,7*scale,0,Math.PI*2);ctx.fillStyle=fill;ctx.fill();ctx.stroke()
  }
  if(kind==='linear'){
   ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(w*layer.x2,h*layer.y2);ctx.stroke()
   pin(w*layer.x2,h*layer.y2,'#101112')
  }else{
   const size=layer.radius*r/100
   ctx.setLineDash([5*scale,4*scale]);ctx.lineWidth=scale;ctx.strokeStyle='#ffffffbc'
   ctx.beginPath();ctx.ellipse(x,y,size,size*layer.shape/100,layer.angle*Math.PI/180,0,Math.PI*2);ctx.stroke()
   ctx.setLineDash([]);ctx.lineWidth=1.5*scale;ctx.strokeStyle='#fff'
  }
  pin(x,y,kind==='light'?'#'+layer.tint:'#b2ee6c')
 }
 if(moving?.stroke){
  const p=moving.stroke.points
  ctx.lineCap=ctx.lineJoin='round';ctx.lineWidth=brushSize*r*.02;ctx.shadowBlur=0
  ctx.strokeStyle=mode==='subtract'?'#59dfffad':'#ff355eaa'
  ctx.beginPath();ctx.moveTo(p[0]*w,p[1]*h)
  for(let i=2;i<p.length;i+=2)ctx.lineTo(p[i]*w,p[i+1]*h)
  if(p.length===2)ctx.lineTo(p[0]*w+.01,p[1]*h)
  ctx.stroke()
  ctx.lineWidth=scale*1.5;ctx.strokeStyle='#fff';ctx.beginPath();ctx.arc(p.at(-2)*w,p.at(-1)*h,brushSize*r/100,0,Math.PI*2);ctx.stroke()
 }else if(paintMode){
  ctx.resetTransform();ctx.scale(dpr,dpr)
  ctx.beginPath();ctx.arc(w/2,h/2,brushSize*r/100/scale,0,Math.PI*2);ctx.stroke()
 }
}
const pointers=new Map()
let pinchStart
function inputPoint(p){
 const w=viewport.clientWidth,h=viewport.clientHeight,[a,z]=rotation(w,h)
 const x=(p.x-tx)/zoom-w/2,y=(p.y-ty)/zoom-h/2
 return [unit(.5+(x*Math.cos(a)+y*Math.sin(a))/(z*w)),unit(.5+(y*Math.cos(a)-x*Math.sin(a))/(z*h))]
}
function pinchPair(){
 const [a,b]=[...pointers.values()]
 return {x:(a.x+b.x)/2,y:(a.y+b.y)/2,d:Math.max(1,Math.hypot(a.x-b.x,a.y-b.y))}
}
function revertGesture(){
 if(moving?.initial){layer=moving.initial;commit()}
 moving=null;refresh()
}
function movePin(x,y){
 if(kind==='linear'){
  if(moving.handle==='end')layer={...layer,x2:x,y2:y}
  else if(moving.handle==='start')layer={...layer,x,y}
  else layer={...layer,x2:x,y2:y}
 }else layer={...layer,x,y}
 commit(true)
}
function start(e){
 if(!active)return
 e.stopImmediatePropagation()
 if(e.button||worker)return
 e.preventDefault();viewport.setPointerCapture(e.pointerId)
 const p=coordinates(e);pointers.set(e.pointerId,p)
 if(pointers.size>1){
  revertGesture();pinchStart={...pinchPair(),zoom,tx,ty};return
 }
 if(!layer||repair||mode==='pan'||(kind==='area'&&mode==='position')){
  moving={pan:true,p,tx,ty};return
 }
 moving={initial:layer,p}
 warning='';$('toolHint').textContent=hint()
 const [x,y]=inputPoint(p)
 if(mode==='pick')moving.pick=true
 else if(mode==='add'||mode==='subtract'){
  moving.stroke={id:uid(),inverted:layer.invert,points:[x,y],radius:brushSize,feather:softness,subtract:mode==='subtract'}
  refresh()
 }else if(kind==='linear'){
  const near=(u,v)=>Math.hypot((x-u)*viewport.clientWidth,(y-v)*viewport.clientHeight)*zoom<20
  if(near(layer.x2,layer.y2))moving.handle='end'
  else if(near(layer.x,layer.y))moving.handle='start'
  else layer={...layer,x,y,x2:x,y2:unit(y+(y<.62?.43:-.43))}
  commit()
 }else if(kind!=='area')movePin(x,y)
}
function drag(e){
 if(!active)return
 e.stopImmediatePropagation()
 if(!pointers.has(e.pointerId))return
 const p=coordinates(e);pointers.set(e.pointerId,p)
 if(pointers.size>1&&pinchStart){
  const b=pinchPair(),a=pinchStart
  zoom=clamp(a.zoom*b.d/a.d,1,6)
  tx=b.x-(a.x-a.tx)*zoom/a.zoom;ty=b.y-(a.y-a.ty)*zoom/a.zoom
  transformPhoto();refresh();return
 }
 if(!moving)return
 if(moving.pan){
  tx=moving.tx+p.x-moving.p.x;ty=moving.ty+p.y-moving.p.y
  transformPhoto();refresh();return
 }
 const [x,y]=inputPoint(p)
 if(moving.stroke){
  const pts=moving.stroke.points
  if(Math.hypot((x-pts.at(-2))*vision.w,(y-pts.at(-1))*vision.h)*zoom>.38)pts.push(x,y)
  refresh()
 }else if(!moving.pick&&kind!=='area')movePin(x,y)
}
function finishGesture(e){
 if(!active)return
 e.stopImmediatePropagation()
 if(!pointers.has(e.pointerId))return
 const p=coordinates(e);pointers.delete(e.pointerId)
 if(!pointers.size)pinchStart=null
 if(!moving)return
 if(e.type!=='pointerup'){revertGesture();return}
 const {stroke,pick,initial,pan}=moving
 moving=null
 if(pan||!initial)return
 if(pick||stroke){
  const s=stroke||{...smartSelection(vision,...inputPoint(p)),id:uid(),inverted:layer.invert}
  if(pick){
   warning=s.semantic?'Object selected. Refine the red area with the brushes.':'Selected a similar color. Use the brushes to refine.'
   $('toolHint').textContent=warning
  }
  layer={...layer,strokes:[...layer.strokes,s]}
 }
 if(layer!==initial){keep(initial);commit()}
 else if(fx.movingLayer)commit()
 refresh()
}
for(const [type,fn] of Object.entries({pointerdown:start,pointermove:drag,pointerup:finishGesture,pointercancel:finishGesture,lostpointercapture:finishGesture}))
 viewport.addEventListener(type,fn,true)
viewport.addEventListener('wheel',e=>{
 if(!active)return
 e.preventDefault();const p=coordinates(e)
 zoomTo(zoom*Math.exp(-e.deltaY*.002),p.x,p.y);refresh()
},{passive:false})
document.addEventListener('sceneReady',()=>{
 if(!active)return
 if($('toolHint'))$('toolHint').textContent=hint()
 refresh()
})
new ResizeObserver(refresh).observe(viewport)
window.addEventListener('blur',()=>{if(active){pointers.clear();revertGesture()}})
document.addEventListener('keydown',e=>{
 if(!active)return
 if(e.key==='Escape'){e.preventDefault();e.stopImmediatePropagation();cancel()}
 if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='z'){
  e.preventDefault();e.stopImmediatePropagation()
  if(layer)step(...(e.shiftKey?[forward,back]:[back,forward]))
  else{$(e.shiftKey?'redo':'undo').click();if(kind==='layers')stack()}
 }
},true)
})()
