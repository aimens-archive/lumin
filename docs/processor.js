importScripts('network.js?v=15','vision.js?v=15','pro.js?v=15','studio.js?v=15','smart.js?v=15','adaptive.js?v=15','engine.js?v=15','color.js?v=15','local.js?v=15')
let proxy,job=0,batchValues,scopeThumb
const channel=new MessageChannel()
channel.port1.onmessage=e=>{if(e.data===job&&step)step()}
let step
function sendImage(type,token,img){
 postMessage({type,token,img},[img.data.buffer])
}
// Keep the CPU fallback below a frame budget without resizing the export.
// Reuse the image-specific tone and region caches at each preview size.
let levels=[],level=1,frames=0,meanTime=0
function smallerProxy(image,scale){
 const w=Math.max(1,Math.round(image.width*scale))
 const h=Math.max(1,Math.round(image.height*scale))
 const dst=new ImageData(w,h)
 dst.cacheable=true
 for(let y=0;y<h;y++){
  const sy=(y+.5)*image.height/h-.5
  const top=sy|0,bottom=Math.min(image.height-1,top+1)
  for(let x=0;x<w;x++){
   const sx=(x+.5)*image.width/w-.5
   const left=sx|0,right=Math.min(image.width-1,left+1)
   for(let k=0;k<4;k++)dst.data[(y*w+x)*4+k]=interpolate(image.data,
    (top*image.width+left)*4+k,(top*image.width+right)*4+k,
    (bottom*image.width+left)*4+k,(bottom*image.width+right)*4+k,sx-left,sy-top)
  }
 }
 return dst
}
function paintProxy(m){
 const input=levels[level]??=smallerProxy(proxy,[.5,.72,1][level])
 const start=performance.now()
 const result=finish(input,current,m.a)
 const ms=performance.now()-start
 sendImage('quick',m.token,result)
 // The first frame populates the caches. Avoid reacting to that one-time cost.
 if(frames++)meanTime=frames===2?ms:meanTime*.7+ms*.3
 if(frames>3&&meanTime>14&&level>0){level--;frames=0}
 else if(frames>12&&meanTime<5&&level<2){level++;frames=0}
}
function refinePreview(m,id){
 const {width:w,height:h,data}=preview
 const result=new ImageData(w,h)
 let row=0
 step=()=>{
  if(job!==id)return
  const count=Math.min(h-row,Math.max(1,Math.floor(16000/w)))
  const part=sliceRows(preview,row,count)
  result.data.set(finish(part,current,m.a,row,h).data,row*4*w)
  row+=count
  if(row<h)channel.port2.postMessage(id)
  else{step=null;sendImage('fine',m.token,result)}
 }
 step()
}
self.onmessage=async({data:m})=>{
 try{
  if(m.type==='enhanceView'){
   ;({vision,stats,refBase}=m)
   activeLut=null
   const frames=m.recipes.map(recipe=>{
    fx=recipe.fx;automatic=recipe.auto
    return finish(m.im,recipe.p,recipe.a)
   })
   postMessage({type:m.type,token:m.token,frames},frames.map(im=>im.data.buffer))
   return
  }
  if(m.type==='enhance'){
   if(typeof evaluateEnhancement==='undefined')importScripts('director.js?v=15')
   postMessage({type:m.type,token:m.token,plan:evaluateEnhancement(m)})
   return
  }
  if(m.type==='faces'){
   if(!self.tf)importScripts('vendor/tf.min.js')
   const faces=await faceBoxes(m.im)
   try{faces.segments=await classifyRegions(m.im)}catch(error){console.warn('Scene model unavailable',error)}
   postMessage({type:m.type,token:m.token,faces});return
  }
  if(m.type==='stylePreview'){
   fx=initial();automatic=true;activeLut=null
   ;({stats,vision,refBase,tiny,taste,lessons}=m)
   mini=m.thumb
   const grade=optimize(createGrade(mini,stats),tiny,m.style)
   const img=finish(mini,grade,grade.start.values)
   postMessage({type:m.type,token:m.token,grade,options:interpretations(grade,tiny),img},[img.data.buffer])
   return
  }
  if(m.type==='regions'){
   const detected=inspectPhoto(m.thumb,m.stats,m.person,m.faces)
   let grade=null
   if(m.auto){
    vision=detected;stats=m.stats;lessons=m.lessons;taste=m.taste||{};mini=m.thumb;tiny=m.tiny
    automatic=true;fx=initial();activeLut=null
    grade=optimize(createGrade(m.thumb,m.stats),tiny)
   }
   postMessage({type:'regions',token:m.token,vision:detected,grade,options:grade?interpretations(grade,tiny):null});return
  }
  if(m.type==='maps'){
   vision=m.vision;job++;step=null
   return
  }
  if(m.type==='batchPart'){
   if(m.recipe){current=m.recipe.p;fx=m.recipe.fx;batchValues=m.recipe.settings;activeLut=m.recipe.activeLut;automatic=m.recipe.automatic}
   let out=finish(m.img,current,batchValues,m.offset,m.height)
   sendImage('batchPart',m.token,out);return
  }
  if(m.type==='fitPair'){
   const saved=taste
   taste={}
   try{postMessage({type:m.type,token:m.token,lesson:fitPair(m.input,m.test,m.goal,m.person,m.faces)})}
   finally{taste=saved}
   return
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
   const options=grade&&m.token>0?interpretations(grade,tiny):null
   postMessage({type:m.type,token:m.token,stats,vision,refBase,grade,options})
   return
  }
  if(m.type==='source'){
   job++;step=null
   ;({preview,stats,vision,refBase,proxy}=m)
   proxy.cacheable=true
   levels=[null,null,proxy]
   scopeThumb=m.thumb
   scopeThumb.cacheable=true
   return
  }
  if(m.type==='cancel'){job++;step=null;return}
  if(m.p)current=m.p
  if('lut' in m)activeLut=m.lut
  if(m.fx?.heals===null)m.fx.heals=fx.heals
  fx=m.fx;automatic=m.auto
  if(m.type==='export'){
   job++;step=null
   let img=finish(m.img,current,m.a,m.offset,m.height,false,!!m.precise)
   sendImage('export',m.token,img);return
  }
  if(m.type==='scope'){
   sendImage('scope',m.token,finish(scopeThumb,current,m.a))
   return
  }
  step=null
  const id=++job
  if(m.type==='frame')paintProxy(m)
  else if(m.type==='refine')refinePreview(m,id)
 }catch(err){postMessage({type:'error',token:m.token,reason:String(err)})}
}
