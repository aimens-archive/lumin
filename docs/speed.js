// At most one quick pass runs at once. Coalesce slider changes until it finishes.
let painter=null,analyzer=null,frameSerial=0,inFlight=false,dirty=false,oldLook,oldLut,quickImage=null,slowTimer
let exportTask=null,exportId=0,readyRank=null
const pending=new Map()
function getAnalyzer(){
 if(analyzer)return analyzer
 analyzer=new Worker('processor.js')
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
async function detectFaces(im,id){
 if(typeof OffscreenCanvas!=='undefined'){
  try{return (await compute({type:'faces',token:id,im})).faces}catch{}
 }
 return faceBoxes(im)
}
async function processPhoto(thumb,t,person,faces,id){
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
  if(token!==sequence||(!person&&!faces.length))return
  const updated=await compute({type:'regions',token,thumb,stats:sceneStats,person,faces})
   .then(m=>m.vision,()=>inspectPhoto(thumb,sceneStats,person,faces))
  // Never change maps across strips of the same export.
  while(token===sequence&&(busy||batching))await new Promise(r=>setTimeout(r,100))
  if(token!==sequence)return
  const mask=$('mapPreview').value,defaultAngle=autoAngle(vision)
  vision=updated
  if(recentAnalysis.has(editingFile)){const cached=recentAnalysis.get(editingFile);cached.vision=vision;cached.complete=true}
  if(automatic&&!historyList.length&&fx.Angle===defaultAngle&&!sessionEdits.has(editingFile))fx.Angle=autoAngle(vision)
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
function stopPainter(){
 if(painter){painter.onmessage=painter.onerror=null;painter.terminate()}painter=null;oldLook=oldLut=null;inFlight=dirty=false
 if(exportTask){exportTask.fallback();exportTask=null}
}
function startPainter(img){
 frameSerial++;clearTimeout(slowTimer);cancelAnimationFrame(raf)
 thumbImage=pixels(img,168)
 quickImage=pixels(img,matchMedia('(max-width:900px)').matches?336:400)
 quickImage.cacheable=true
 stopPainter()
 try{
  painter=new Worker('processor.js')
  painter.onerror=()=>{stopPainter();render()}
  painter.onmessage=({data:m})=>{
   if(m.type==='error'){stopPainter();render();return}
   if(m.type==='export'){if(exportTask?.id===m.token){exportTask.resolve(m.img);exportTask=null}return}
   if(m.type==='quick'){
    inFlight=false
    if($('renderMethod')){
     $('renderMethod').textContent=m.gpu?'WebGL preview · precision export':'CPU preview · precision export'
     $('renderMethod').title=m.gpuNote||'WebGL starts with color adjustments on supported devices.'
    }
   }
   if(!batching&&!exportTask&&(m.token===frameSerial||m.type==='quick'&&dirty))plotFrame(m.img)
   if(dirty&&!inFlight)postFrame()
  }
  painter.postMessage({type:'source',preview,proxy:quickImage,vision,stats,refBase})
 }catch{stopPainter()}
}
function settings(){
 let data={fx,a:adj,auto:automatic}
 if(oldLook!==current){data.p=current;oldLook=current}
 if(oldLut!==activeLut){data.lut=activeLut;oldLut=activeLut}
 return data
}
function postFrame(){
 if(!preview||!quickImage||batching||exportTask)return
 if(inFlight){dirty=true;return}
 dirty=false
 if(painter){
  inFlight=true
  painter.postMessage({type:'frame',token:frameSerial,...settings()})
 }else{
  plotFrame(finish(quickImage,current))
  clearTimeout(slowTimer)
  slowTimer=setTimeout(()=>{if(!batching)plotFrame(finish(preview,current))},230)
 }
}
function render(){
 frameSerial++
 if(inFlight){dirty=true;return}
 cancelAnimationFrame(raf);raf=requestAnimationFrame(postFrame)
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
