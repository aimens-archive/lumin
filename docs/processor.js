importScripts('network.js','vision.js','pro.js','studio.js','gpu.js','smart.js','adaptive.js','engine.js','color.js')
let proxy,job=0,refineTimer,batchValues
const channel=new MessageChannel()
channel.port1.onmessage=e=>{if(e.data===job)step()}
let step
function sendImage(type,token,img){
 postMessage({type,token,img,gpu:!!accelerator,gpuNote},[img.data.buffer])
}
self.onmessage=async({data:m})=>{
 try{
  if(m.type==='faces'){
   if(!self.tf)importScripts('vendor/tf.min.js')
   const faces=await faceBoxes(m.im)
   postMessage({type:m.type,token:m.token,faces});return
  }
  if(m.type==='regions'){
   const detected=inspectPhoto(m.thumb,m.stats,m.person,m.faces)
   postMessage({type:'regions',token:m.token,vision:detected});return
  }
  if(m.type==='maps'){
   vision=m.vision;delete proxy.regionData;delete proxy.areas;job++;clearTimeout(refineTimer);step=null
   return
  }
  if(m.type==='batchPart'){
   if(m.recipe){current=m.recipe.p;fx=m.recipe.fx;batchValues=m.recipe.settings;activeLut=m.recipe.activeLut;automatic=m.recipe.automatic}
   let out=finish(m.img,current,batchValues,m.offset,m.height)
   sendImage('batchPart',m.token,out);return
  }
  if(m.type==='rerank'){
   fx=initial();automatic=true;activeLut=null
   ;({stats,vision,refBase,tiny,custom,taste}=m)
   postMessage({type:'rank',token:m.token,looks:rank(tiny).slice(0,6)});return
  }
  if(m.type==='fitPair'){
   postMessage({type:m.type,token:m.token,lesson:fitPair(m.input,m.test,m.goal)});return
  }
  if(m.type==='analysis'||m.type==='blind'){
   fx=initial();automatic=true;activeLut=null
   mini=m.thumb;tiny=m.tiny;lessons=m.lessons;custom=m.custom;taste=m.taste
   stats=analyze(mini);stats.scene=scene(mini,stats)
   vision=inspectPhoto(mini,stats,m.person,m.faces)
   refBase=matchData(mini)
   let grade=(m.auto||m.type==='blind')?optimize(createGrade(mini,stats),tiny):null
   if(m.type==='blind'){
    sendImage('blind',m.token,finish(m.im,grade,grade.start.values));return
   }
   if(m.token===-1)current=grade
   postMessage({type:m.type,token:m.token,stats,vision,refBase,grade})
   if(m.auto&&m.token>0)postMessage({type:'rank',token:m.token,looks:rank(tiny).slice(0,6)})
   return
  }
  if(m.type==='source'){
   job++;clearTimeout(refineTimer)
   ;({preview,stats,vision,refBase,proxy}=m)
   proxy.cacheable=true;proxy.fastGPU=true
   return
  }
  if(m.p)current=m.p
  if('lut' in m)activeLut=m.lut
  fx=m.fx;automatic=m.auto
  if(m.type==='export'){
   job++;clearTimeout(refineTimer);step=null
   let img=finish(m.img,current,m.a,m.offset,m.height,false,!!m.precise)
   sendImage('export',m.token,img);return
  }
  step=null
  const id=++job
  clearTimeout(refineTimer)
  if(m.type==='cancel')return
  sendImage('quick',m.token,finish(proxy,current,m.a))
  refineTimer=setTimeout(()=>{
   if(job!==id)return
   const {width:w,height:h,data}=preview
   let result=new ImageData(w,h),row=0
   step=()=>{
    if(job!==id)return
    let count=Math.min(h-row,Math.max(1,Math.floor(30000/w)))
    let part={data:data.subarray(row*w*4,(row+count)*w*4),width:w,height:count}
    result.data.set(finish(part,current,m.a,row,h).data,row*4*w)
    row+=count
    if(row<h)channel.port2.postMessage(id)
    else{sendImage('fine',m.token,result);step=null}
   }
   step()
  },140)
 }catch(err){postMessage({type:'error',token:m.token,reason:String(err)})}
}
