let painter=null,analyzer=null,frameSerial=0,inFlight=false,dirty=false,oldLook,oldLut,quickImage=null,slowTimer
let exportTask=null,exportId=0,readyRank=null
const pending=new Map()
function getAnalyzer(){
 if(analyzer)return analyzer
 analyzer=new Worker('processor.js?v=12')
 analyzer.onmessage=({data:m})=>{
  if(m.type==='rank'){
   if(m.token===sequence&&readyRank===sequence&&picks[0]?.adaptive&&!batching){
    if(recentAnalysis.has(editingFile))recentAnalysis.get(editingFile).ranked=m.looks
    picks=[...picks.filter(p=>p.adaptive),...m.looks]
    if(personal===2)list(2,m.looks)
   }
   return
  }
  let cb=pending.get(m.token)
  if(cb){pending.delete(m.token);m.type==='error'?cb.reject(Error(m.reason)):cb.resolve(m)}
 }
 analyzer.onerror=()=>{for(let cb of pending.values())cb.reject(Error('Analysis worker unavailable'));pending.clear();analyzer?.terminate();analyzer=null}
 return analyzer
}
function requestRanking(token,thumb,test){
 try{getAnalyzer().postMessage({type:'rerank',token,thumb,tiny:test,stats,vision,refBase,custom,taste})}
 catch{const looks=rank(test).slice(0,6);picks.push(...looks);if(personal===2)list(2,looks)}
}
function compute(data){
 return new Promise((resolve,reject)=>{
  let w=getAnalyzer();pending.set(data.token,{resolve,reject});w.postMessage(data)
 })
}
// Keep heavy segmentation separate from interactive grading and exports.
let detector,detectID=0
const detections=new Map()
function dropDetector(){
 detector?.terminate();detector=null
 for(let done of [...detections.values()])done(null)
}
async function detectFaces(im,id){
 if(typeof OffscreenCanvas!=='undefined')try{
  if(!detector){
   detector=new Worker('processor.js?v=12')
   detector.onerror=dropDetector
   detector.onmessage=({data})=>detections.get(data.token)?.(data.faces)
  }
  const faces=await new Promise(resolve=>{
   const token=++detectID,timer=setTimeout(dropDetector,25000)
   detections.set(token,faces=>{clearTimeout(timer);detections.delete(token);resolve(faces)})
   detector.postMessage({type:'faces',token,im})
  })
  if(faces)return faces
 }catch{dropDetector()}
 return faceBoxes(im)
}
async function processPhoto(thumb,t,person,faces,id){
 if(id>0)initLiveGPU()
 try{return await compute({type:'analysis',token:id,thumb,tiny:t,person,faces,custom,taste,lessons,auto:automatic})}
 catch{
  let s=analyze(thumb);s.scene=scene(thumb,s)
  return {stats:s,vision:inspectPhoto(thumb,s,person,faces),refBase:matchData(thumb)}
 }
}
async function refineRegions(token,thumb,sceneStats){
 if(token!==sequence||batching)return
 $('mapping').hidden=false
 try{
  const [person,faces]=await Promise.all([personMap(thumb),detectFaces(thumb,token)])
  if(token!==sequence||(!person&&!faces.length&&!faces.segments))return
  const shouldFit=()=>automatic&&!historyList.length&&!future.length&&current===picks[0]&&current?.adaptive&&!sessionEdits.has(editingFile)
  const {vision:updated,grade}=await compute({type:'regions',token,thumb,stats:sceneStats,person,faces,tiny,lessons,taste,auto:shouldFit()})
   .catch(()=>({vision:inspectPhoto(thumb,sceneStats,person,faces)}))
  // Never change maps across strips of the same export.
  while(token===sequence&&(busy||batching||tracking.size))await new Promise(r=>setTimeout(r,100))
  if(token!==sequence)return
  const mask=$('mapPreview').value,defaultAngle=autoAngle(vision)
  vision=updated
  if(recentAnalysis.has(editingFile)){const cached=recentAnalysis.get(editingFile);cached.vision=vision;cached.complete=true}
  if(automatic&&!historyList.length&&fx.Angle===defaultAngle&&!sessionEdits.has(editingFile))fx.Angle=autoAngle(vision)
  if(grade&&shouldFit()){
   const extra=picks.filter(p=>!p.adaptive)
   picks=[grade,...interpretations(grade,tiny),...extra]
   if(recentAnalysis.has(editingFile))recentAnalysis.get(editingFile).grade=grade
   if(personal===2)list(2)
   choose(grade)
  }
  setScene();syncFx()
  if(mask){$('mapPreview').value=mask;$('mapPreview').onchange()}
  delete quickImage.regionData;delete quickImage.areas
  if(painter)painter.postMessage({type:'maps',vision})
  for(let b of $('strip').children)if(b.profile?.adaptive){
   const canvas=b.querySelector('canvas');if(canvas?.drawThumb)thumbTasks.push(canvas)
  }
  if(thumbTasks.length&&!nextThumb)nextThumb=requestAnimationFrame(paintNextThumbnail)
  render()
 }catch(e){console.warn('Using estimated regions',e)}
 finally{if(token===sequence)$('mapping').hidden=true}
}
function plotFrame(image){
 let c=$('photo');paint(c,image);updateHistogram(image)
 if(fx.Angle){let rotated=rotateCanvas(c);c.getContext('2d').drawImage(rotated,0,0)}
}
const liveCanvas=document.getElementById('livePreview')
let liveGPU,liveShown=false,refining=false,settled=0,lastScope=0,scopeBusy=false
const tracking=new Set()
function displayLive(visible){
 if(liveShown===visible)return
 liveShown=visible
 liveCanvas.hidden=!visible
 $('photo').style.visibility=visible?'hidden':''
}
function initLiveGPU(){
 if(liveGPU!==undefined)return
 try{liveGPU=createLivePreview(liveCanvas)}
 catch{liveGPU=null}
}
liveCanvas.addEventListener('webglcontextlost',event=>{
 event.preventDefault()
 liveGPU=null
 displayLive(false)
 render()
})
liveCanvas.addEventListener('webglcontextrestored',()=>{
 liveGPU=undefined
 initLiveGPU()
 render()
})
function activeControl(target){
 return target.closest?.('input[type="range"],#curvesEditor,.wheel')
}
document.addEventListener('pointerdown',event=>{
 if(activeControl(event.target))tracking.add(event.pointerId)
},true)
function endDrag(e){
 if(!tracking.delete(e.pointerId)||tracking.size)return
 if(!raf&&settled!==frameSerial)refine()
}
for(const name of ['pointerup','pointercancel','lostpointercapture'])document.addEventListener(name,endDrag,true)
window.addEventListener('blur',()=>{
 if(tracking.size){tracking.clear();if(!raf)refine()}
})
function stopPainter(){
 cancelAnimationFrame(raf);raf=0
 clearTimeout(slowTimer)
 frameSerial++
 tracking.clear()
 displayLive(false)
 liveGPU?.release()
 if(painter){painter.onmessage=painter.onerror=null;painter.terminate()}
 painter=null;oldLook=oldLut=null
 inFlight=dirty=refining=scopeBusy=false
 if(exportTask){exportTask.fallback();exportTask=null}
}
function startPainter(img){
 stopPainter()
 thumbImage=pixels(img,168)
 quickImage=pixels(img,240)
 quickImage.cacheable=true
 initLiveGPU()
 try{
  painter=new Worker('processor.js?v=12')
  painter.onerror=()=>{stopPainter();render()}
  painter.onmessage=({data:m})=>{
   if(m.type==='error'){stopPainter();render();return}
   if(m.type==='export'){
    if(exportTask?.id===m.token){exportTask.resolve(m.img);exportTask=null}
    return
   }
   if(m.type==='scope'){
    scopeBusy=false
    if(liveShown&&!batching&&!exportTask)updateHistogram(m.img)
    return
   }
   if(m.type==='quick'){
    inFlight=false
    // On slower CPUs keep making progress while the latest request is pending.
    if(!batching&&!exportTask&&!liveShown&&(m.token===frameSerial||dirty))plotFrame(m.img)
    if(dirty&&!raf)queueFrame()
    return
   }
   if(m.type==='fine'&&m.token===frameSerial&&!batching&&!exportTask){
    refining=false
    settled=m.token
    plotFrame(m.img)
    displayLive(false)
   }
  }
  painter.postMessage({type:'source',preview,proxy:quickImage,thumb:tiny,vision,stats,refBase})
 }catch{stopPainter();quickImage=pixels(img,160);quickImage.cacheable=true}
}
function settings(){
 let data={fx,a:adj,auto:automatic}
 if(oldLook!==current){data.p=current;oldLook=current}
 if(oldLut!==activeLut){data.lut=activeLut;oldLut=activeLut}
 return data
}
function refine(){
 clearTimeout(slowTimer)
 if(tracking.size||!preview||batching||exportTask||refining||settled===frameSerial)return
 if(dirty||raf)return
 const token=frameSerial
 refining=true
 if(painter){
  painter.postMessage({type:'refine',token,...settings()})
  return
 }
 // No worker available. Yield between strips so a new drag can interrupt.
 const {width,height,data}=preview
 const result=new ImageData(width,height)
 let row=0
 function strip(){
  if(token!==frameSerial||batching||exportTask){refining=false;return}
  const rows=Math.min(height-row,Math.max(1,Math.floor(10000/width)))
  const part={width,height:rows,data:data.subarray(4*row*width,4*(row+rows)*width)}
  result.data.set(finish(part,current,adj,row,height).data,row*width*4)
  row+=rows
  if(row<height)slowTimer=setTimeout(strip,0)
  else{settled=token;refining=false;plotFrame(result);displayLive(false)}
 }
 slowTimer=setTimeout(strip,0)
}
function interactiveFrame(){
 if(liveGPU){
  try{
   if(liveGPU.draw(preview,vision,current,adj)){
    displayLive(true)
    // The histogram can run at a lower rate without reading the canvas back.
    if(painter&&!scopeBusy&&!$('develop').hidden&&!document.body.classList.contains('phoneMode')
       &&performance.now()-lastScope>100){
     scopeBusy=true
     lastScope=performance.now()
     painter.postMessage({type:'scope',token:frameSerial,...settings()})
    }
    return true
   }
  }catch(error){
   console.warn('Switching to CPU preview',error)
   liveGPU=null
  }
 }
 displayLive(false)
 return false
}
function postFrame(){
 raf=0
 if(!preview||!quickImage||batching||exportTask)return
 dirty=false
 const gpu=interactiveFrame()
 if(!gpu){
  if(inFlight){dirty=true;return}
  if(painter){
   inFlight=true
   painter.postMessage({type:'frame',token:frameSerial,...settings()})
  }else plotFrame(finish(quickImage,current))
 }
 const method=$('renderMethod')
 const label=gpu?'Live GPU preview · precision export':'Adaptive CPU preview · precision export'
 if(method&&method.textContent!==label)method.textContent=label
 // Wait only for keyboard input to settle. Pointer release starts refinement immediately.
 if(!tracking.size)slowTimer=setTimeout(refine,70)
}
function queueFrame(){
 if(!raf)raf=requestAnimationFrame(postFrame)
}
function render(){
 frameSerial++
 clearTimeout(slowTimer)
 if(refining){
  painter?.postMessage({type:'cancel'})
  refining=false
 }
 queueFrame()
}
function exportPart(img,offset,height,precise=false){
 if(!painter)return finish(img,current,adj,offset,height,false,precise)
 return new Promise(resolve=>{
  let id=++exportId
  exportTask={resolve,id,fallback:()=>resolve(finish(img,current,adj,offset,height,false,precise))}
  painter.postMessage({type:'export',token:id,img,offset,height,precise,...settings()})
 })
}
function loading(v){
 $('stage').classList.toggle('working',v)
 $('stage').setAttribute('aria-busy',String(v))
 $('save').disabled=$('batch').disabled=$('mobileAuto').disabled=$('compare').disabled=v
 for(let el of [document.querySelector('aside'),$('direction'),$('strip'),document.querySelector('.tabs')])el.inert=v
}
let thumbObserver,thumbImage,thumbTasks=[],nextThumb=0
function resetThumbnails(){
 thumbObserver?.disconnect();thumbTasks.length=0;cancelAnimationFrame(nextThumb);nextThumb=0
 if(typeof IntersectionObserver==='undefined')return
 thumbObserver=new IntersectionObserver(entries=>{
  for(let entry of entries)if(entry.isIntersecting){
   thumbObserver.unobserve(entry.target)
   thumbTasks.push(entry.target);if(!nextThumb)nextThumb=requestAnimationFrame(paintNextThumbnail)
  }
 },{root:$('strip'),rootMargin:'0px 160px'})
}
function paintNextThumbnail(){
 nextThumb=0
 if(tracking.size){nextThumb=requestAnimationFrame(paintNextThumbnail);return}
 const start=performance.now()
 while(thumbTasks.length){
  const canvas=thumbTasks.shift()
  if(canvas.isConnected)canvas.drawThumb?.()
  if(performance.now()-start>6)break
 }
 if(thumbTasks.length)nextThumb=requestAnimationFrame(paintNextThumbnail)
}
function scheduleThumbnail(c,p){
 if(!mini)return
 const input=thumbImage||tiny
 paint(c,input)
 c.drawThumb=()=>{
  if(!c.isConnected||batching||input!==thumbImage)return
  paint(c,p.adaptive||p.match?finish(input,p,p.start?.values||{...defaults,Intensity:p.strength||100}):grade(input,p,{...defaults,Intensity:p.strength||85}))
 }
 if(thumbObserver)thumbObserver.observe(c)
 else c.drawThumb()
}
function loadScript(src){
 return new Promise((resolve,reject)=>{let e=document.createElement('script');e.src=src;e.onload=resolve;e.onerror=()=>reject(Error('Unable to load '+src));document.head.append(e)})
}
