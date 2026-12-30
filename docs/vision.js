function inferPhoto(im){
 let d=im.data,hist=new Uint32Array(256),n=0,m=0,sq=0,chroma=0,R=0,G=0,B=0,dark=0,bright=0
 for(let i=0;i<d.length;i+=4){
  if(d[i+3]<100)continue
  let r=d[i],g=d[i+1],b=d[i+2],y=lum(r,g,b);hist[Math.round(y)]++;n++;m+=y;sq+=y*y
  R+=r-y;G+=g-y;B+=b-y;chroma+=Math.max(r,g,b)-Math.min(r,g,b);dark+=y<16.575;bright+=y>239.7
 }
 let q=t=>{let a=0;return hist.findIndex(v=>(a+=v)>=t*n)/255}
 let features=[q(.05),q(.25),q(.5),q(.75),q(.95),Math.sqrt(Math.max(0,sq/n-(m/n)**2))/255,...[chroma,R,G,B].map(x=>x/n/255),dark/n,bright/n]
 if(!n)return [0,0,0,0]
 const base=predictCorrection(features)
 const fix=modelPass(colorNet.restoration,features)
 const weight=.15+.45*(1-gradeLikelihood(features))
 return base.map((x,i)=>x*(1-weight)+clamp(fix[i],-.5,.5)*weight)
}
// The score estimates whether a sample resembles the finished photos in
// training. Compare changes within a frame, never use it to rate a person.
function gradeLikelihood(features){
 const value=modelPass(colorNet.judge,features)[0]
 return 1/(1+Math.exp(-value))
}
function modelPass(model,features){
 let v=features.map((x,i)=>clamp((x-model.mu[i])/model.sd[i],-4,4))
 for(let k=0;k<model.b.length;k++){
  const next=model.b[k].slice(),weights=model.w[k]
  for(let i=0;i<v.length;i++)
   for(let j=0;j<next.length;j++)next[j]+=v[i]*weights[i][j]
  v=k===model.b.length-1?next:next.map(Math.tanh)
 }
 return v
}
function predictCorrection(features){
 let v=features.map((x,i)=>clamp((x-colorNet.mu[i])/colorNet.sd[i],-3,3))
 for(let k=0;k<3;k++)v=colorNet.b[k].map((b,j)=>{let z=v.reduce((total,x,i)=>total+x*colorNet.w[k][i][j],b);return k===2?clamp(z,-.65,.65):Math.tanh(z)})
 return colorNet.taper?v.map(x=>x*Math.min(1,(x/colorNet.taper)**2)):v
}
let segmenter,segmentQueue=Promise.resolve()
function personMap(im){
 let task=segmentQueue.then(async()=>{
  let c=document.createElement('canvas');paint(c,im)
  if(!segmenter){
   if(!document.createElement('canvas').getContext('webgl2'))throw Error('WebGL unavailable')
   if(!window.SelfieSegmentation)await loadScript('vendor/person/selfie_segmentation.js')
   segmenter=new SelfieSegmentation({locateFile:f=>new URL('vendor/person/'+f,document.baseURI).href})
   segmenter.setOptions({modelSelection:0})
  }
  let result
  segmenter.onResults(r=>{
   let ctx=c.getContext('2d');ctx.clearRect(0,0,c.width,c.height);ctx.drawImage(r.segmentationMask,0,0,c.width,c.height)
   let data=ctx.getImageData(0,0,c.width,c.height).data
   result=Float32Array.from({length:c.width*c.height},(_,i)=>data[4*i]/255)
  })
  await segmenter.send({image:c});return result
 })
 segmentQueue=task.catch(()=>{segmenter=null})
 return Promise.race([task,new Promise(resolve=>setTimeout(()=>resolve(null),7500))]).catch(()=>null)
}
function horizon(Y,w,h){
 let best=0,deg=0,total=0
 if(w<30||h<20)return 0
 for(let a=-16;a<=16;a++){
  let slope=Math.tan(a*Math.PI/360),peak=0
  for(let y=Math.floor(h*.18);y<h*.83;y++){
   let sum=0
   for(let x=1;x<w-1;x+=2){
    let j=Math.round(y+(x-w/2)*slope)*w+x
    if(j<w||j>=Y.length-w)continue
    sum+=clamp(Math.abs(Y[j+w]-Y[j-w])-.65*Math.abs(Y[j+1]-Y[j-1]),0,55)
   }
   peak=Math.max(sum,peak)
  }
  total+=peak
  if(peak>best){best=peak;deg=-a/2}
 }
 return best>w*5&&best>total/33*1.32?deg:0
}
const regions=['Person','Skin','Sky','Foliage','Water','Lights','Clothing','Background','Face']
// Blue reflections can occupy a large area of a street. Require a broad
// horizontal band before using water as evidence for horizon correction.
function broadWater(mask,w,h){
 let rows=0
 for(let y=Math.floor(h/2);y<h;y++){
  let coverage=0
  for(let x=0;x<w;x++)if(mask[y*w+x]>.2)coverage++
  if(coverage>=w*.6)rows++
 }
 return rows>=Math.ceil(h*.08)
}
function inspectPhoto(im,s,person,faces=[]){
 const {width:w,height:h,data:d}=im,n=w*h
 let maps=regions.map(()=>new Float32Array(n)),Y=new Float32Array(n),hot=new Float32Array(n)
 const labels=faces.segments,detected=new Uint32Array(151),skinColors=skinSamples(im,faces)
 const depth=new Float32Array(n)
 let counts=maps.map(()=>0),cx=0,mass=0
 for(let i=0;i<n;i++){
  let u=(i%w+.5)/w,v=(Math.floor(i/w)+.5)/h,j=i*4,r=d[j],g=d[j+1],b=d[j+2],y=Y[i]=lum(r,g,b)
  let skin=complexion(r,g,b),p=person?smooth((person[i]-.12)/.76):skin*.48,face=0
  for(let f of faces){
   let dx=(i%w-f.cx)/f.size,dy=(Math.floor(i/w)-f.cy)/f.size
   face=Math.max(face,smooth((1.07-Math.hypot(dx*1.62,dy*1.3))/.35))
   if(!person)p=Math.max(p,smooth((dy-.38)*3)*smooth((1.42-Math.abs(dx))/.55)*smooth(4-dy))
  }
  const label=labels?.[i]||0
  detected[label]++
  if(label)p=label===13?Math.max(.88,p):p*.42
  p=Math.max(p,face)
  if(face||p>.12){
   let likeness=0
   for(let k=0;k<skinColors.length;k++){
    const [a,c]=skinColors[k],da=(r-y)/(y+36)-a,dc=(b-y)/(y+36)-c
    likeness=Math.max(likeness,smooth(1-(da*da+dc*dc)*33))
   }
   skin=Math.max(skin,p*likeness*.88,face*.86)
  }
  let blue=smooth((b-r+6)/40)*smooth((b-g+22)/34),green=smooth((g-r+4)/29)*smooth((g-b)/28)
  let sky=(1-p)*smooth((.64-v)/.34)*Math.max(blue,smooth((y-162)/67)*.75)*(1-green)
  let water=(1-p)*smooth((v-.42)/.27)*blue*smooth((g-r+8)/40)
  if(label){
   sky=label===3?Math.max(sky,.94):sky*.28
   green=label===5||label===10||label===18||label===73?Math.max(.84,green):green*.4
   water=label===22||label===27||label===61||label===114||label===129?Math.max(.87,water):water*.24
   if(label===21||label===77||label===81||label===84||label===91||label===103||label===104||label===121||label===127||label===128)depth[i]=1
  }
  hot[i]=smooth((y-165)/82)
  let values=[p,skin*(person?.28+.72*p:1),sky,(1-p)*green,water,hot[i],p*(1-skin)*smooth((v-.23)*6),1-p,faces.length?face:skin*p]
  for(let k=0;k<maps.length;k++){maps[k][i]=values[k];counts[k]+=values[k]/n}
  let weight=person||labels?p:face
  mass+=weight;cx+=u*weight
 }
 counts=refineMaps(maps,Y,w,h,!!person||!!labels||!!faces.length)
 let [human,skin,sky,green,water,lights]=counts
 const waterside=water>.047&&sky>.04&&broadWater(maps[4],w,h)
 const nightLights=s.mid<75&&(lights>.005||(s.hi-s.mid>80&&s.scene.features.gold>.15&&sky>.04))
 let tag='Mixed light'
 // A distant pedestrian should not override the light of a street scene.
 const portrait=faces.some(f=>f.size>Math.min(w,h)*.105)||!!(person||labels)&&(human>.24||human>.13&&counts[8]>.014)
 if(portrait)tag='Portrait'
 else if(nightLights)tag='Night lights'
 else if(waterside)tag='Waterside'
 else if(s.mid<72)tag='Low light'
 else if(detected[6]+detected[8]+detected[15]+detected[20]+detected[24]>.16*n)tag='Indoor light'
 else if(detected[2]+detected[49]+detected[7]>.31*n)tag='City light'
 else if(detected[17]>.14*n)tag='Mountain light'
 else if(green>.11)tag='Green landscape'
 else if(s.warm>33&&lights>.025)tag='Golden light'
 else if(sky>.085)tag='Open sky'
 else if(s.scene.flat>.5)tag='Soft light'
 let angle=horizon(Y,w,h),tip='Use the grid to check verticals and keep important details away from the edges.'
 if(portrait&&mass&&human>.04)tip=cx/mass<.25?'The person is close to the left edge. Leave a little space on that side.':cx/mass>.75?'The person is close to the right edge. Leave space on that side.':'Keep an eye near the upper grid line and leave room in the direction of the gaze.'
 else if(tag==='Night lights')tip='Keep bright lights away from the edges and check reflections in the shadows.'
 else if(tag==='Open sky'||tag==='Waterside')tip='Try placing the horizon on the lower third for more sky, or the upper third to emphasize the foreground.'
 let radius=Math.max(1,Math.round(Math.min(w,h)/45))
 let glow=box(box(hot,w,h,radius),w,h,radius*2)
 const objects=summarizeObjects(detected,n)
 const V=computeScene({portrait,objects,semantic:!!labels,depth:box(depth,w,h,radius),maps:maps.map(v=>box(v,w,h,1)),Y,hot,glow,soft:box(Y,w,h,2),w,h,counts,angle,tag,tip,faces:faces.length,neural:!!person||!!labels,net:inferPhoto(im)},s)
 V.lighting=lightProfile(im)
 V.rgb=im.data;V.labels=labels
 V.areas=regionalProfile(im,V)
 return V
}
// Compare light colors by tonal range. Prefer lower-chroma surfaces when
// estimating the illuminant so a red wall cannot dominate a whole scene.
function lightProfile(im){
 const sums=[[0,0,0],[0,0,0],[0,0,0]],d=im.data
 let count=0
 for(let i=0;i<d.length;i+=4){
  if(d[i+3]<100)continue
  count++
  const r=d[i],g=d[i+1],b=d[i+2],y=lum(r,g,b)
  const w=smooth(y/32)*smooth((255-y)/36)/(1+((Math.max(r,g,b)-Math.min(r,g,b))/57)**2)
  const low=smooth((139-y)/98),high=smooth((y-113)/99)
  for(let j=0;j<3;j++){
   const a=w*(j===0?low:j===2?high:1-low-high),s=sums[j]
   s[0]+=a;s[1]+=a*(r-y);s[2]+=a*(b-y)
  }
 }
 return sums.map(([n,r,b])=>n?[n/count,r/n,b/n]:[0,0,0])
}
function lightCorrections(p,V){
 if(!p.lighting||!V?.lighting||p.parts?.lighting===false)return null
 return p.lighting.map(([n,r,b],i)=>{
  const [m,R,B]=V.lighting[i]
  const trust=smooth(Math.min(m,n)/.036)*.42
  const red=clamp(r-R,-34,34)*trust,blue=clamp(b-B,-34,34)*trust
  return [red,-(.299*red+.114*blue)/.587,blue]
 })
}
function matchData(im){
 let d=im.data,ys=[],bins=Array.from({length:12},()=>[0,0,0,0]),texture=0,count=0
 for(let i=0;i<d.length;i+=4){
  if(d[i+3]<100)continue
  let r=d[i],g=d[i+1],b=d[i+2],y=lum(r,g,b),angle=Math.atan2(.866*(g-b),r-(g+b)/2),k=(Math.round(angle*6/Math.PI)+12)%12,c=Math.max(r,g,b)-Math.min(r,g,b)
  ys.push(y)
  if(c>15){let t=bins[k];t[0]++;t[1]+=c;t[2]+=Math.cos(angle);t[3]+=Math.sin(angle)}
  if(i>=8&&i/4%im.width>1){let a=lum(d[i-4],d[i-3],d[i-2]),b2=lum(d[i-8],d[i-7],d[i-6]);if(Math.abs(y-b2)<6&&Math.abs(y-a)<14){texture+=Math.abs(y-2*a+b2);count++}}
 }
 ys.sort((a,b)=>a-b)
 return [...Array.from({length:17},(_,i)=>ys[Math.round((ys.length-1)*i/16)]),...bins.flatMap(([n,c,x,y])=>[n/ys.length,c/(n||1),x/(n||1),y/(n||1)]),texture/(count||1)]
}
function matchTable(ref,src){
 let table=[]
 for(let y=0;y<256;y++){
  let j=1;while(j<16&&src[j]<y)j++
  const f=unit((y-src[j-1])/Math.max(.001,src[j]-src[j-1]))
  // Interpolate offsets, keeping identity even in the clipped tails.
  const shift=mix2(ref[j-1]-src[j-1],ref[j]-src[j],f)
  table.push(y+clamp(shift,-78,78))
 }
 return {table,colors:Array.from({length:12},(_,k)=>{
  let i=17+4*k,w=smooth(Math.min(ref[i],src[i])*60)
  let t=Math.atan2(ref[i+3],ref[i+2])-Math.atan2(src[i+3],src[i+2])
  return [1+w*clamp(ref[i+1]/Math.max(1,src[i+1])-1,-.5,.7),clamp(Math.sin(t),-.26,.26)*w]
 })}
}
let faceModel,visionRuntime
function prepareVision(){
 return visionRuntime??=(async()=>{
  if(typeof document==='undefined'){
   try{
    importScripts('vendor/tf-backend-wasm.min.js')
    tf.wasm.setWasmPaths(new URL('vendor/',self.location.href).href)
    tf.env().set('WASM_HAS_MULTITHREAD_SUPPORT',false)
    await tf.setBackend('wasm')
    if(tf.getBackend()==='wasm'){await tf.ready();return}
   }catch{}
  }
  await tf.setBackend('cpu');await tf.ready()
 })()
}
async function faceBoxes(im){
 try{
  if(typeof tf==='undefined')await loadScript('vendor/tf.min.js')
  if(!faceModel)faceModel=(async()=>{await prepareVision();return tf.loadGraphModel('vendor/blazeface.json')})()
  let net=await faceModel,c=typeof document==='undefined'?new OffscreenCanvas(1,1):document.createElement('canvas'),dim=Math.max(im.width,im.height),ox=Math.floor((dim-im.width)/2),oy=Math.floor((dim-im.height)/2)
  c.width=c.height=dim;c.getContext('2d').putImageData(im,ox,oy)
  return tf.tidy(()=>{
   let input=tf.image.resizeBilinear(tf.browser.fromPixels(c.getContext('2d').getImageData(0,0,dim,dim)),[256,256]).toFloat().div(127.5).sub(1).expandDims()
   let outputs=net.predict(input),boxes=[]
   for(let count of [512,384]){
    let logits=outputs.find(t=>t.size===count).dataSync(),coord=outputs.find(t=>t.size===count*16).dataSync()
    let grid=count===512?16:8,per=count===512?2:6
    for(let i=0;i<count;i++){
     if(logits[i]<.75)continue
     let idx=Math.floor(i/per),cx=((idx%grid+.5)/grid+coord[i*16]/256)*dim-ox,cy=((Math.floor(idx/grid)+.5)/grid+coord[i*16+1]/256)*dim-oy
     let size=coord[i*16+2]*dim/256
     if(size>5&&cx>=0&&cy>=0&&cx<im.width&&cy<im.height)boxes.push({cx,cy,size,score:logits[i]})
    }
   }
   let keep=[]
   for(let b of boxes.sort((a,b)=>b.score-a.score))if(keep.length<10&&!keep.some(a=>Math.hypot(a.cx-b.cx,a.cy-b.cy)<.6*a.size))keep.push(b)
   return keep
  })
 }catch(e){console.warn('Face detector unavailable',e);return []}
}

// Suppress isolated patches of blue. Compare neighboring pixels against
// the top edge and refine subject boundaries using the local light gradient.
function refineMaps(maps,Y,w,h,subject){
 const [people,skin,sky,green,water]=maps,reach=new Float32Array(Y.length)
 for(let y=0;y<Math.min(h,Math.ceil(h*.67));y++){
  for(let x=0;x<w;x++){
   const i=y*w+x
   const prev=y?Math.max(reach[i-w],x?reach[i-w-1]:0,x+1<w?reach[i-w+1]:0):1
   reach[i]=Math.min(smooth(sky[i]*4),prev)
  }
  for(let x=1;x<w;x++){let i=y*w+x;reach[i]=Math.max(reach[i],Math.min(reach[i-1]*.99,sky[i]*3))}
  for(let x=w-2;x>=0;x--){let i=y*w+x;reach[i]=Math.max(reach[i],Math.min(reach[i+1]*.99,sky[i]*3))}
 }
 const wide=broadWater(water,w,h),r=Math.max(1,Math.round(Math.min(w,h)/70))
 const avg=box(Y,w,h,r),sq=box(Y.map(y=>y*y),w,h,r)
 for(let i=0;i<Y.length;i++){
  const texture=smooth((sq[i]-avg[i]*avg[i]-50)/880)
  sky[i]*=(.19+.81*reach[i])*(1-.64*texture)
  water[i]*=(wide?1:.55)*(1-.7*sky[i])*(1-.25*texture)
  green[i]*=1-Math.max(sky[i],water[i])
  if(subject)skin[i]*=.3+.7*Math.max(people[i],maps[8][i])
 }
 for(const k of subject?[0,1,2,4]:[2,4]){
  const src=maps[k],mu=box(src,w,h,r),cov=box(src.map((m,i)=>m*Y[i]),w,h,r)
  const a=cov.map((z,i)=>(z-mu[i]*avg[i])/(Math.max(0,sq[i]-avg[i]*avg[i])+120))
  const aa=box(a,w,h,r),bb=box(mu.map((m,i)=>m-a[i]*avg[i]),w,h,r)
  maps[k]=src.map((v,i)=>unit(.35*v+.65*(Y[i]*aa[i]+bb[i])))
 }
 maps[7]=maps[0].map(x=>1-x)
 return maps.map(mask=>mask.reduce((s,x)=>s+x,0)/mask.length)
}
// Skin, sky, foliage, water, background and shadows. Store aggregate
// luminance and two opponent-color channels, never the reference bitmap.
function regionalProfile(im,V){
 const sums=Array.from({length:6},()=>[0,0,0,0]),m=V.maps,w=new Float32Array(6)
 for(let i=0;i<V.Y.length;i++){
  const j=i*4,y=V.Y[i]
  if(im.data[j+3]<100)continue
  const red=im.data[j]-y,blue=im.data[j+2]-y
  w[0]=V.guard[i];w[1]=m[2][i];w[2]=m[3][i];w[3]=m[4][i]
  w[4]=unit(m[7][i]-w[0]-w[1]-w[2]-w[3])
  w[5]=smooth((106-y)/88)*(1-w[0])
  for(let k=0;k<6;k++){
   const a=sums[k],weight=w[k]*w[k]
   a[0]+=weight;a[1]+=weight*y;a[2]+=weight*red;a[3]+=weight*blue
  }
 }
 return sums.map(([n,y,r,b])=>n?[n/V.Y.length,y/n,r/n,b/n]:[0,0,0,0])
}
function regionCorrections(p,V){
 if(!p.areas||!V?.areas||p.parts?.areas===false)return null
 return p.areas.map(([weight,y,r,b],i)=>{
  const [n,Y,R,B]=V.areas[i]
  const trust=smooth(Math.min(n,weight)/(i===0?.012:.035))
  const t=p.parts?.tone===false?0:trust*(i===0?.1:.19)*clamp(y-Y,-55,55)
  const c=p.parts?.color===false?0:trust*[.12,.5,.38,.46,.26,.33][i]
  const red=c*clamp(r-R,-36,36),blue=c*clamp(b-B,-36,36)
  return [red+t,t-(.299*red+.114*blue)/.587,blue+t]
 })
}
function blendAreaProfiles(a,b,weight=1){
 if(weight!==1)b=b.map(([n,...rest])=>[n*weight,...rest])
 if(!a)return b
 return a.map((row,i)=>{
  const add=b[i],w=row[0]+add[0]
  return row.map((x,k)=>!k?w:w?(x*row[0]+add[k]*add[0])/w:0)
 })
}

// DeepLab's ADE20K IDs are one-based. Inference runs only on the analysis
// thumbnail. Retain the compact label map in the worker until masks are built.
let semanticNet
async function classifyRegions(im){
 if(typeof tf==='undefined')importScripts('vendor/tf.min.js')
 if(!semanticNet)semanticNet=(async()=>{
  await prepareVision()
  if(tf.getBackend()!=='wasm')throw Error('Needs WebAssembly')
  return tf.loadGraphModel('vendor/ade20k.json')
 })()
 const net=await semanticNet
 const scale=257/Math.max(im.width,im.height)
 const input=tf.tidy(()=>tf.image.resizeBilinear(tf.browser.fromPixels(im),
  [Math.max(1,Math.round(scale*im.height)),Math.max(1,Math.round(scale*im.width))]).toInt().expandDims())
 let out
 try{
  out=net.predict(input)
  const labels=tf.tidy(()=>Uint8Array.from(tf.image.resizeNearestNeighbor(out.squeeze([0]).expandDims(-1),[im.height,im.width]).dataSync()))
  if(labels.length!==im.width*im.height)throw Error('Unexpected label dimensions')
  return labels
 }finally{input.dispose();out?.dispose()}
}
function summarizeObjects(counts,n){
 const names={1:'wall',2:'building',3:'sky',5:'trees',6:'ceiling',7:'road',9:'window',10:'grass',12:'pavement',13:'people',17:'mountain',18:'plants',20:'chair',21:'car',22:'water',26:'house',27:'sea',30:'field',34:'desk',35:'rocks',37:'lamp',44:'sign',47:'sand',49:'skyscraper',53:'path',61:'river',62:'bridge',67:'flowers',69:'hills',73:'palm',77:'boat',81:'bus',84:'truck',85:'tower',88:'streetlight',91:'plane',93:'clothing',102:'stage',103:'van',104:'ship',119:'oven',121:'food',127:'animal',128:'bicycle',129:'lake'}
 return Object.keys(names).filter(i=>counts[i]>.012*n).sort((a,b)=>counts[b]-counts[a]).slice(0,5).map(i=>names[i])
}
// Sample each detected face independently in luminance-normalized chroma.
// A dark or cool-lit face should not have to satisfy a fixed red threshold.
function skinSamples(im,faces){
 const {data:d,width:w,height:h}=im,profiles=[]
 for(const f of faces.slice(0,8)){
  const r=Math.max(2,f.size*.24),a=[],b=[]
  for(let y=Math.max(0,Math.floor(f.cy-r));y<Math.min(h,f.cy+r);y++){
   for(let x=Math.max(0,Math.floor(f.cx-r));x<Math.min(w,f.cx+r);x++){
    const k=4*(x+y*w),l=lum(d[k],d[k+1],d[k+2])
    if(l<10||l>246||d[k+3]<128)continue
    a.push((d[k]-l)/(l+36));b.push((d[k+2]-l)/(l+36))
   }
  }
  const mid=v=>v.sort((x,y)=>x-y)[v.length>>1]
  if(a.length>=8)profiles.push([mid(a),mid(b)])
 }
 return profiles
}
