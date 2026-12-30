// The desktop and iPhone bundles package a snapshot of the editor. Keep the
// new pipeline opt-in on the web until it's been evaluated in those hosts.
const webEnhance=location.hostname!=='studio.lumin.invalid'&&!(location.hostname==='127.0.0.1'&&location.pathname.length>32)
const smallDevice=(navigator.deviceMemory||8)<=4||(navigator.hardwareConcurrency||4)<=4||
 /iPhone|iPad|iPod|Android/.test(navigator.userAgent)||(navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1)
const hasRepair=plan=>!!(plan?.noise||plan?.jpeg||plan?.blur)
function frameBounds(w,h,frame){
 const width=frame?Math.max(1,Math.round(w*frame.side)):w
 const height=frame?Math.max(1,Math.round(h*frame.side)):h
 return {x:frame?clamp(Math.round(w*frame.left),0,w-width):0,
  y:frame?clamp(Math.round(h*frame.top),0,h-height):0,width,height}
}
function exportGeometry(img,size,frame,precise=false){
 const edge=Math.max(img.width,img.height),side=frame?.side||1
 let ratio=size==='2x'?2:size==='4k'?3840/(edge*side):+size>0?Math.min(1,+size/(edge*side)):1
 const limit=precise?Math.max(1,Math.min(16000/edge,Math.sqrt(64000000/(img.width*img.height)))):
  Math.min((smallDevice?8192:16000)/edge,Math.sqrt((smallDevice?16000000:36000000)/(img.width*img.height)))
 const scale=Math.min(ratio,limit),w=Math.max(1,Math.round(img.width*scale)),h=Math.max(1,Math.round(img.height*scale))
 return {w,h,frame:frameBounds(w,h,frame),enlarge:scale>1.00001,capped:ratio>limit+.00001,interpolated:scale>4}
}
function cropResult(c,frame){
 if(!frame)return c
 const {x,y,width,height}=frameBounds(c.width,c.height,frame)
 const dst=document.createElement('canvas')
 dst.width=width;dst.height=height
 dst.getContext('2d').drawImage(c,x,y,width,height,0,0,width,height)
 return dst
}
// One strip in flight per worker. Recompute six input rows at each seam for
// restoration, both 2× passes and interpolation. No full-size intermediate.
function detailReader(img,w,h,plan,scene,signal){
 const sw=Math.min(w,img.width),sh=Math.min(h,img.height)
 // A second neural pass on a nearly-2× image costs four times the first
 // and can exaggerate high frequencies. Reserve it for larger jumps.
 const factor=w>sw*2.5||h>sh*2.5?4:w>sw||h>sh?2:1
 const input=document.createElement('canvas')
 const ctx=input.getContext('2d',{willReadFrequently:true})
 const active=new Set()
 const stop=()=>{
  for(const slot of active){
   slot.worker.terminate()
   slot.reject?.(new DOMException('Cancelled','AbortError'))
  }
  active.clear();input.width=1
  signal?.removeEventListener('abort',stop)
 }
 signal?.addEventListener('abort',stop,{once:true})
 const slot=()=>{
  const worker=new Worker('detail.js?v=15'),s={worker}
  active.add(s)
  worker.onmessage=({data:m})=>{
   const {resolve,reject}=s;s.reject=s.resolve=null
   if(m.reason)reject(Error(m.reason))
   else resolve(m.im)
  }
  worker.onerror=()=>{s.reject?.(Error('Detail model unavailable. Reload Lumin and try again.'));stop()}
  if(scene?.guard)worker.postMessage({guard:scene.guard,w:scene.w,h:scene.h})
  return s
 }
 async function read(row,count,s){
  if(signal?.aborted)throw new DOMException('Cancelled','AbortError')
  s=s||active.values().next().value||slot()
  const top=Math.max(0,Math.floor(row*sh/h)-6),end=Math.min(sh,Math.ceil((row+count)*sh/h)+6)
  let im
  if(img.sensor)im=rawStrip(img,sw,sh,top,end-top)
  else{
   input.width=sw;input.height=end-top
   ctx.imageSmoothingQuality='high';ctx.drawImage(img,0,-top,sw,sh)
   im=ctx.getImageData(0,0,sw,end-top)
  }
  const result=await new Promise((resolve,reject)=>{
   s.resolve=resolve;s.reject=reject
   s.worker.postMessage({im,top,full:sh,factor,w,h,row,count,plan:plan||{}},[im.data.buffer])
  })
  return result.data instanceof Uint8ClampedArray?new ImageData(result.data,w,count):result
 }
 async function draw(canvas,onProgress){
  const output=canvas.getContext('2d',{willReadFrequently:true})
  const concurrency=smallDevice||w*h<350000?1:Math.min(3,Math.floor(navigator.hardwareConcurrency/3)||1)
  const rows=Math.max(8,Math.floor((smallDevice?430000:590000)/Math.max(w,sw*factor*factor*sh/h)))
  let next=0,done=0
  try{
   await Promise.all(Array.from({length:concurrency},async()=>{
    const s=slot()
    while(next<h){
     const y=next;next+=rows
     const count=Math.min(rows,h-y),result=await read(y,count,s)
     const im=result.data instanceof Uint8ClampedArray?result:new ImageData(new Uint8ClampedArray(result.data),w,count)
     output.putImageData(im,0,y)
     onProgress?.(Math.round(100*(done+=count)/h))
    }
   }))
  }finally{stop()}
 }
 return {read,draw,stop}
}
async function drawEnhanced(img,c,plan,scene,progress,signal){
 const {width:w,height:h}=c
 if(!webEnhance||(!hasRepair(plan)&&w<=img.width&&h<=img.height)){
  const ctx=c.getContext('2d',{willReadFrequently:true})
  ctx.imageSmoothingQuality='high';ctx.drawImage(img,0,0,w,h);return
 }
 await detailReader(img,w,h,plan,scene,signal).draw(c,progress)
}
let detailState
function loadDetailSource(img,view){
 detailState?.job?.abort()
 detailState={source:img,original:view,key:'',cache:null}
 $('restoreProgress').hidden=true
 $('trimFrame').hidden=true
}
function positionCrop(){
 if(!webEnhance||!$('trimFrame'))return
 const crop=fx.enhance?.frame,el=$('trimFrame')
 el.hidden=!crop
 if(!crop)return
 const w=viewport.clientWidth,h=viewport.clientHeight
 Object.assign(el.style,{left:tx+crop.left*zoom*w+'px',top:ty+crop.top*zoom*h+'px',
  width:crop.side*zoom*w+'px',height:crop.side*zoom*h+'px'})
}
function syncDetailPreview(){
 const state=detailState
 if(!webEnhance||!state||state.source!==source||batching||exportTask)return
 positionCrop()
 const plan=fx.enhance||{},limit=smallDevice?1100:1700
 const size=exportGeometry(source,plan.size,plan.frame,true)
 const bigger=size.enlarge&&Math.max(source.width,source.height)<limit
 const key=bigger||hasRepair(plan)?[plan.noise,plan.jpeg,plan.blur,bigger?size.w:0].join(','):''
 $('enhance').classList.toggle('applied',!!fx.enhance)
 if(state.key===key)return
 state.key=key
 state.job?.abort()
 const badge=$('restoreProgress')
 badge.hidden=true
 const show=(view,img)=>{
  if(preview===view)return
  preview=view
  startPainter(img)
  if($('strip').children.length)list(personal)
  render()
 }
 if(!key){show(state.original,source);return}
 if(state.cache?.key===key){show(state.cache.view,state.cache.canvas);return}
 const controller=state.job=new AbortController(),canvas=document.createElement('canvas')
 const scale=Math.min(bigger?Math.max(size.w,size.h)/Math.max(source.width,source.height):1,limit/Math.max(source.width,source.height))
 canvas.width=Math.max(1,Math.round(source.width*scale));canvas.height=Math.max(1,Math.round(source.height*scale))
 badge.textContent='Restoring detail…';badge.hidden=false
 drawEnhanced(source,canvas,plan,vision,n=>badge.textContent='Restoring detail · '+n+'%',controller.signal)
 .then(async()=>{
  while(!controller.signal.aborted&&(busy||batching||exportTask||tracking.size))await new Promise(r=>setTimeout(r,80))
  if(controller.signal.aborted||state!==detailState||state.key!==key)return
  const view=canvas.getContext('2d').getImageData(0,0,canvas.width,canvas.height)
  state.cache={key,view,canvas};show(view,canvas)
 }).catch(error=>{
  if(!controller.signal.aborted){
   show(state.original,source)
   notify('Detail preview unavailable. Retry Enhance or switch off restoration.')
  }
 }).finally(()=>{if(state===detailState&&state.job===controller)badge.hidden=true})
}
