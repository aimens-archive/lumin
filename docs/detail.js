// Local CPU worker. Each network sees a contrast-normalized 5×5 luminance
// neighborhood. The four outputs of "double" are in raster order.
importScripts('weights.js?v=15','vector.js?v=15')
function detailModel(name){
 try{return vectorModel(detailWeights[name])}catch{}
 const layers=detailWeights[name].map(([weights,bias])=>{
  const size=bias.length,n=weights.length/size
  const matrix=Float32Array.from(weights,(_,i)=>weights[(i%n)*size+Math.floor(i/n)])
  return {matrix,n,b:Float32Array.from(bias),out:new Float32Array(size)}
 })
 return patch=>{
  let input=patch
  for(let k=0;k<3;k++){
   const {matrix,n,b,out}=layers[k]
   for(let i=0,j=0;i<out.length;i++){
    let sum=b[i],a=0
    for(;a+3<n;a+=4,j+=4)sum+=input[a]*matrix[j]+input[a+1]*matrix[j+1]+input[a+2]*matrix[j+2]+input[a+3]*matrix[j+3]
    for(;a<n;a++,j++)sum+=input[a]*matrix[j]
    out[i]=k===2?sum:Math.max(0,sum)
   }
   input=out
  }
  return input
 }
}
const nets=Object.fromEntries(Object.keys(detailWeights).map(name=>[name,detailModel(name)]))
const bound=(n,lo=0,hi=1)=>Math.min(hi,Math.max(lo,n))
function lumaField(src){
 const d=src.data,light=new Float32Array(d.length>>2)
 for(let i=0;i<light.length;i++)light[i]=.299*d[i*4]+.587*d[i*4+1]+.114*d[i*4+2]
 return light
}
function detailPass(src,settings,double,map){
 const {width:w,height:h,data:d}=src,light=lumaField(src)
 const target={width:double?w*2:w,height:double?h*2:h}
 const out=target.data=new d.constructor(d.length*(double?4:1))
 const patch=new Float32Array(25),neighbors=new Int32Array(25)
 const denoise=bound(settings.noise||0),deblock=bound(settings.jpeg||0),deblur=bound(settings.blur||0)
 const smooth=Math.max(denoise,deblock*.45)
 for(let y=0;y<h;y++){
  for(let x=0;x<w;x++){
   const i=y*w+x,p=i*4,Y=light[i],alpha=d[p+3]
   let sum=0,lo=0,hi=0
   for(let dy=-2,t=0;dy<=2;dy++){
    const row=bound(y+dy,0,h-1)*w
    for(let dx=-2;dx<=2;dx++,t++){
     let idx=row+bound(x+dx,0,w-1)
     if(Math.abs(d[idx*4+3]-alpha)>45)idx=i
     neighbors[t]=idx
     const v=light[idx]-Y
     patch[t]=v;sum+=v*v
     if(Math.abs(dy)<=1&&Math.abs(dx)<=1){lo=Math.min(lo,v);hi=Math.max(hi,v)}
    }
   }
   const scale=9+Math.sqrt(sum*.04)
   patch[12]=9
   for(let j=0;j<25;j++)patch[j]/=scale
   if(double){
    const prediction=sum>.01?nets.double(patch):null
    for(let j=0;j<4;j++){
     const dx=(j&1)?1:-1,dy=j<2?-5:5
     const a=neighbors[12+dx],b=neighbors[12+dy],c=neighbors[12+dx+dy]
     const q=((y*2+(j>>1))*w*2+x*2+(j&1))*4
     const linear=(3*(light[a]+light[b])+light[c]-7*Y)/16
     const room=Math.min(8,(hi-lo)*.12)
     const delta=prediction?bound(prediction[j]*scale,lo-room,hi+room):0
     for(let k=0;k<3;k++){
      const rgb=(9*d[p+k]+3*(d[a*4+k]+d[b*4+k])+d[c*4+k])/16
      out[q+k]=bound(rgb+delta-linear,0,255)
     }
     out[q+3]=alpha
    }
    continue
   }
   let protection=1
   if(map?.guard){
    const sample=Math.min(map.w-1,Math.floor((x+.5)*map.w/w))
    const row=Math.min(map.h-1,Math.floor((map.top+y+.5)*map.h/map.full))
    protection-=.36*map.guard[row*map.w+sample]
   }
   let delta=0
   if(sum>.01&&alpha>0){
    if(denoise)delta+=denoise*nets.noise(patch)[0]
    if(deblock)delta+=deblock*(1-denoise*.65)*nets.jpeg(patch)[0]
    if(deblur)delta+=deblur*(1-smooth)*nets.blur(patch)[0]
    const room=Math.min(9,(hi-lo)*.18)*deblur
    delta=bound(delta*scale*protection,Math.max(-38,lo-room),Math.min(38,hi+room))
   }
   // Filter chroma separately using luminance and color edge weights.
   let cr=0,cg=0,cb=0,ws=1
   if(smooth&&alpha>0){
    for(let dy=-5;dy<=5;dy+=5)for(let dx=-1;dx<=1;dx++){
     const a=neighbors[12+dy+dx]
     if(a===i)continue
     const dl=light[a]-Y,r=d[4*a]-d[p]-dl,g=d[4*a+1]-d[p+1]-dl,b=d[4*a+2]-d[p+2]-dl
     const wt=1/(1+dl*dl/500+(r*r+g*g+b*b)/1300)
     cr+=r*wt;cg+=g*wt;cb+=b*wt;ws+=wt
    }
   }
   const blend=smooth*protection/ws
   out[p]=bound(d[p]+delta+cr*blend,0,255)
   out[p+1]=bound(d[p+1]+delta+cg*blend,0,255)
   out[p+2]=bound(d[p+2]+delta+cb*blend,0,255)
   out[p+3]=alpha
  }
 }
 return target
}
// Use global coordinates so adjacent strips interpolate exactly the same way.
function detailTile(m){
 let im=m.im
 if(m.plan.noise||m.plan.jpeg||m.plan.blur)im=detailPass(im,m.plan,false,m.map)
 for(let i=1;i<m.factor;i*=2)im=detailPass(im,m.plan,true)
 const {w,h,row,count,top,full}=m
 const out=new im.data.constructor(w*count*4),d=im.data,W=im.width,H=im.height
 if(W===w&&full*m.factor===h){
  const first=(row-top*m.factor)*w*4
  out.set(d.subarray(first,first+out.length))
 }else{
  for(let y=0,q=0;y<count;y++){
   const sy=bound((row+y+.5)*full*m.factor/h-.5-top*m.factor,0,H-1)
   const y1=sy|0,y2=Math.min(H-1,y1+1),fy=sy-y1
   for(let x=0;x<w;x++){
    const sx=bound((x+.5)*W/w-.5,0,W-1),x1=sx|0,x2=Math.min(W-1,x1+1),fx=sx-x1
    for(let k=0;k<4;k++)out[q++]=(1-fy)*((1-fx)*d[4*(y1*W+x1)+k]+fx*d[4*(y1*W+x2)+k])
     +fy*((1-fx)*d[4*(y2*W+x1)+k]+fx*d[4*(y2*W+x2)+k])
   }
  }
 }
 return {width:w,height:count,data:out}
}
// Compare the corrected sample with the input before committing to a repair.
// An edge should gain definition without ringing. A low-noise area should
// not lose most of its structure. Back off if the stronger trial fails.
function checkRepair(im,plan){
 const candidate=detailPass(im,plan,false)
 const a=lumaField(im),b=lumaField(candidate),w=im.width,h=im.height
 let pixels=0,sharp=0,original=0,shift=0,clip=0,ring=0
 for(let y=1;y<h-1;y++)for(let x=1;x<w-1;x++){
  const i=y*w+x
  if(im.data[4*i+3]<200||x%96<2||x%96>93||y%96<2||y%96>93)continue
  pixels++
  shift+=b[i]-a[i]
  if((b[i]<1||b[i]>254)&&a[i]>2&&a[i]<253)clip++
  const dx=a[i-1]-a[i+1],dy=a[i-w]-a[i+w]
  const before=Math.hypot(dx,dy)
  if(before<28)continue
  const after=Math.hypot(b[i-1]-b[i+1],b[i-w]-b[i+w])
  original+=before;sharp+=after
  const lo=Math.min(a[i],a[i+1],a[i-1],a[i-w],a[i+w])
  const hi=Math.max(a[i],a[i+1],a[i-1],a[i-w],a[i+w])
  if(b[i]<lo-5||b[i]>hi+5)ring++
 }
 if(pixels<128)return plan
 const ratio=sharp/(original||1)
 let strength=1
 if(clip/pixels>.003||ring/pixels>.01||Math.abs(shift)>pixels*1.4)strength=.5
 if(original>pixels*2&&(ratio>1.25||ratio<.76))strength=Math.min(strength,.65)
 if(original>pixels*2&&ratio>1.45||clip/pixels>.018)strength=.2
 return Object.fromEntries(Object.entries(plan).map(([key,n])=>[key,Math.round(n*strength*100)/100]))
}

let faceMap
self.onmessage=({data:m})=>{
 try{
  if(m.audit){postMessage({plan:checkRepair(m.im,m.plan)});return}
  if(m.guard){faceMap=m;return}
  if(faceMap)m.map={...faceMap,full:m.full,top:m.top}
  const im=detailTile(m)
  postMessage({im,id:m.id},[im.data.buffer])
 }catch(error){postMessage({reason:String(error),id:m.id})}
}
