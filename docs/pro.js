// Same color operations in the editor, preview worker, LUT and export path.
function newLab(){
 return {stock:0,amount:75,hsl:Array.from({length:8},()=>[0,0,0]),
  rgb:Array.from({length:4},()=>[0,0,0,0,0]),wheels:[[0,0],[0,0],[0,0]],
  local:regions.map(()=>[0,0,0]),protect:75}
}
const negatives=[
 null,
 // Relative layer response, contrast, black floor, chroma, cool shadows and warm highlights.
 [[1.04,1,.95],1.07,8,1.03,[-6,0,6],[9,4,-7]],
 [[.93,1.04,1.08],1.14,4,.91,[-9,3,11],[8,0,-6]],
 [[1.06,1.03,.96],1.21,3,1.24,[-3,3,1],[5,3,-3]],
 [[1,1,1],1.22,7,0,[0,0,0],[0,0,0]]
]
function computeScene(V,s){
 const [human,skin,sky,green,water,lights]=V.counts
 const means=V.maps.map((mask,i)=>{
  let v=0
  for(let j=0;j<mask.length;j++)v+=mask[j]*V.Y[j]
  return v/Math.max(1,V.counts[i]*mask.length)
 })
 const subject=V.portrait
 const dim=subject?unit((means[7]-means[0]-12)/74):0
 const dusk=s.warm>22&&sky>.03&&s.mid<164
 const already=unit(1-Math.abs(121-s.mid)/55)*unit((s.hi-s.lo-135)/72)*unit(1-Math.abs(58-s.chroma)/74)
 const preserve=already*(1-dim)
 const sceneName=dim>.4?'Backlit portrait':subject&&dusk?'Sunset portrait':subject&&lights>.025&&s.mid<98?'Night portrait':V.tag
 // Estimate illumination from regional brightness' proximity to the overall key.
 // Avoid raising a dark complexion to an absolute brightness target.
 const strength=1-preserve*.65
 const lift=V.Y.map((y,i)=>{
  const m=V.maps,p=m[0][i],face=m[8][i],bg=m[7][i],k=unit(y/38)*unit((255-y)/50)
  const fill=subject?(p*.62+face*.6)*(dim*19+clamp((s.mid-means[0])*.09,0,6)):0
  const burn=bg*(subject?3+dim*6:0)*smooth((y-85)/100)
  const skyDetail=m[2][i]*(smooth((y-132)/86)*-12+clamp(y-V.soft[i],-9,9)*.42)
  return k*strength*(fill-burn+skyDetail-5*m[5][i]+m[3][i]*2)
 })
 const warmth=V.Y.map((y,i)=>subject?(V.maps[0][i]*2-V.maps[7][i]*(dusk?1:3))*strength*unit(y/50)*unit((255-y)/60):0)
 const guard=V.maps[1].map((t,i)=>Math.max(t,V.maps[8][i]*.9))
 // Build a soft dodge and burn map at analysis resolution. Follow existing
 // direction of light and fall back to a gentle central lift on distant scenes.
 let left=0,right=0,objectMass=0
 for(let i=0;i<V.Y.length;i++){
  if(i%V.w<V.w/2)left+=V.Y[i];else right+=V.Y[i]
  objectMass+=V.depth?.[i]||0
 }
 const focus=objectMass>V.Y.length*.026,key=clamp((right-left)/V.Y.length/24,-1,1)
 const near=nearField(V,subject,focus)
 const field=V.Y.map((y,i)=>{
  const x=(i%V.w+.5)/V.w-.5,z=(Math.floor(i/V.w)+.5)/V.h-.5
  const radial=smooth(1-(x*x+z*z)*3.75)
  const main=subject?unit(V.maps[0][i]*.76+V.maps[8][i]*.55):focus?Math.max(V.depth[i],V.maps[0][i]*.62):unit(radial*.56+near[i]*.42)
  const roll=smooth(y/38)*smooth((255-y)/85)
  return roll*(main*(23-10*x*key)*(1-.38*V.maps[5][i])-(1-main)*(7+7*(1-radial)))
 })
 const relight=box(field,V.w,V.h,Math.max(1,Math.round(Math.min(V.w,V.h)/35)))
 return {...V,near,tag:sceneName,lift,warmth,guard,preserve,dim,means,relight,focus}
}
function grainAt(n,w,y){
 const x=n%w,k=Math.floor(n/w)
 const clump=noiseAt((x>>1)+((k>>1)*65537))
 return (noiseAt(n)*.78+clump*.42)*(.38+.62*Math.sin(Math.PI*unit(y/255)))
}
// Piecewise cubic through the five channel controls. Limit neighboring slopes
// to avoid ringing at peaks and reversals.
function labCurve(points){
 let ys=points.map((v,i)=>clamp(i*63.75+v*1.275))
 let d=ys.slice(1).map((v,i)=>v-ys[i])
 let m=ys.map((_,j)=>!j?d[0]:j===4?d[3]:d[j-1]*d[j]<=0?0:2*d[j-1]*d[j]/(d[j-1]+d[j]))
 return v=>{
  let u=unit(v/255)*4,j=Math.min(3,u|0),f=u-j
  return mix2(ys[j],ys[j+1],smooth(f))+f*(1-f)*((1-f)*m[j]-f*m[j+1])
 }
}
function labEnabled(l){
 return l&&(l.stock&&l.amount||l.hsl.some(a=>a.some(Boolean))||l.rgb.some(a=>a.some(Boolean))||l.wheels.some(a=>a.some(Boolean)))
}
function labTransform(l){
 const curves=l.rgb.map(labCurve),hues=[0,30,60,120,180,230,275,320,360],neg=negatives[l.stock]
 let mixed=l.hsl.some(a=>a.some(Boolean)),wheel=l.wheels.some(a=>a.some(Boolean))
 const tint=l.wheels.map(([x,y])=>[x*.45,-.225*x+.39*y,-.225*x-.39*y])
 const activeCurves=l.rgb.map(a=>a.some(Boolean))
 return function(px,i){
  let r=clamp(px[i]),g=clamp(px[i+1]),b=clamp(px[i+2]),Y=lum(r,g,b),u=Y/255
  if(mixed){
   let x=r-(g+b)/2,y=.8660254*(g-b),h=(Math.atan2(y,x)*180/Math.PI+360)%360
   let k=0;while(k<7&&h>=hues[k+1])k++
   let a=l.hsl[k],z=l.hsl[(k+1)%8],f=smooth((h-hues[k])/(hues[k+1]-hues[k]))
   let rad=mix2(a[0],z[0],f)*Math.PI/450,S=1+mix2(a[1],z[1],f)/100
   let du=(x*Math.cos(rad)-y*Math.sin(rad))*S*2/3,dv=(x*Math.sin(rad)+y*Math.cos(rad))*S*.57735027
   let value=Y+mix2(a[2],z[2],f)*.62*smooth(Math.hypot(x,y)/68)
   let base=value-lum(du,-du*.5+dv,-du*.5-dv)
   r=base+du;g=base-du*.5+dv;b=base-du*.5-dv
  }
  if(neg){
   const [layers,slope,floor,sat,cool,hot]=neg
   const t=l.amount/100
   const neutral=lum(r,g,b)
   for(let j=0;j<3;j++){
    let c=j===0?r:j===1?g:b
    let e=clamp((neutral+(c-neutral)*sat)*layers[j]/255,.0001,.9999)
    const density=1/(1+Math.exp(-slope*Math.log(e/(1-e))))
    const v=floor+(250-floor)*density+(cool[j]*(1-u)+hot[j]*u)*Math.sin(Math.PI*u)
    let out=mix2(c,v,t)
    if(!j)r=out;else if(j===1)g=out;else b=out
   }
  }
  const lo=wheel?1-smooth((u-.05)/.47):0,hi=wheel?smooth((u-.48)/.47):0
  for(let j=0;j<3;j++){
   let c=!j?r:j===1?g:b
   if(wheel)c+=lo*tint[0][j]+(1-lo-hi)*tint[1][j]+hi*tint[2][j]
   if(activeCurves[0])c=curves[0](c)
   if(activeCurves[j+1])c=curves[j+1](c)
   px[i+j]=clamp(c)
  }
 }
}
let lastLabKey='',lastLabTransform
function processLab(rendered,lab){
 if(!labEnabled(lab))return
 const key=JSON.stringify([lab.hsl,lab.rgb,lab.wheels,lab.stock,lab.amount])
 if(key!==lastLabKey){lastLabTransform=labTransform(lab);lastLabKey=key}
 for(let i=0;i<rendered.data.length;i+=4)lastLabTransform(rendered.data,i)
}
function filmTexture(image,stock,strength,row){
 const o=image.data
 for(let i=0;i<o.length;i+=4){
  const y=lum(o[i],o[i+1],o[i+2])
  const dust=grainAt((i>>2)+image.width*row,image.width,y)*strength*.01*(stock===4?18:stock===2?13:8)
  o[i]+=dust;o[i+1]+=dust;o[i+2]+=dust
 }
}
function allocateColorImage(img){
 return img.float?{width:img.width,height:img.height,data:new Float32Array(img.data.length)}:new ImageData(img.width,img.height)
}
function displayPixels(out){
 if(out instanceof ImageData)return out
 const view=new ImageData(out.width,out.height);view.data.set(out.data);return view
}
function finish(im,p,a=adj,offset=0,total=im.height,globalOnly=false,highPrecision=false){
 if(!globalOnly&&fx.heals?.length)im=repairedInput(im,fx.heals,offset,total)
 const input=im.float
 if(highPrecision||labEnabled(fx.lab))im.float=true
 let result
 try{result=renderBase(im,p,a,offset,total,globalOnly)}
 finally{im.float=input}
 processLab(result,fx.lab)
 if(!globalOnly&&fx.lab?.stock&&fx.lab.amount)filmTexture(result,fx.lab.stock,fx.lab.amount,offset)
 if(!globalOnly&&fx.layers?.length)applyLayers(result,fx.layers,vision,offset,total,fx.movingLayer)
 return highPrecision?result:displayPixels(result)
}
// Fit supervised example targets by minimizing robust pixel error against
// a paired retouch. The existing kernel regression interpolates these targets.
function fitPair(input,test,goal,person=null,faces=[]){
 mini=input;stats=analyze(input);stats.scene=scene(input,stats)
 fx=initial();automatic=true;activeLut=null;lessons=[]
 vision=inspectPhoto(input,stats,person,faces);refBase=matchData(input)
 const p=optimize(createGrade(input,stats),test)
 const target=goal.data,from=test.data
 if(Math.abs(goal.width-test.width)>1||Math.abs(goal.height-test.height)>1)throw Error('Use matching edits of the same photo, each at least 72 pixels long.')
 let best={...p.base},loss=Infinity
 function trial(a){
  const result=finish(test,p,a).data
  let err=0,weight=0
  for(let i=0;i<test.width*test.height;i++){
   const x=i%test.width,y=i/test.width|0,j=(Math.floor(y*goal.height/test.height)*goal.width+Math.floor(x*goal.width/test.width))*4
   if(from[i*4+3]<128||target[j+3]<128)continue
   for(let c=0;c<3;c++){let delta=Math.abs(result[i*4+c]-target[j+c]);err+=Math.min(48,delta);weight++}
  }
  if(!weight)throw Error('No visible pixels in the pair.')
  if(err/weight<loss){loss=err/weight;best=a}
 }
 trial(best)
 for(let step of [22,10,5])for(let k of ['Exposure','Contrast','Warmth','Tint','Saturation','Shadows','Highlights','Fade']){
  let base=best
  for(let sign of [-1,1])trial({...base,[k]:limitSetting(k,base[k]+sign*step)})
 }
 const settings={}
 for(let k in best)settings[k]=best[k]-p.base[k]+(k==='Intensity'?100:0)
 return {key:p.key,features:p.features,context:p.context,settings}
}
// A one-row halo on both sides makes the spatial filter independent of the
// strip height, even when an export overwrites the original canvas in place.
function sliceRows(im,row,rows){
 const {data,width,height}=im,stride=width*4,a=row*stride,b=a+rows*stride
 return {width,height:rows,data:data.subarray(a,b),
  before:row?data.subarray(a-stride,a):null,after:row+rows<height?data.subarray(b,b+stride):null}
}
function* canvasStrips(ctx,w,h){
 let before=null
 for(let row=0;row<h;row+=192){
  const rows=Math.min(192,h-row)
  const part=ctx.getImageData(0,row,w,rows)
  const previous=before
  before=part.data.slice(-4*w)
  yield {row,part:{width:w,height:rows,data:part.data,before:previous,
    after:row+rows<h?ctx.getImageData(0,row+rows,w,1).data:null}}
 }
}
// Bilateral residual in source pixels. Smooth chroma more than luminance.
// Only sharpen coherent edges above the noise floor.
function fineDetail(im,o,i,y,noise,sharp){
 const {width:w,data:d}=im,stride=w*4,x=i%stride,r=d[i],g=d[i+1],b=d[i+2]
 let total=1,red=0,green=0,blue=0
 for(let row=-1;row<=1;row++){
  let pos=i+row*stride,data=d
  if(pos<0){data=im.before;pos=x}
  else if(pos>=d.length){data=im.after;pos=x}
  if(!data)continue
  for(let col=-4;col<=4;col+=4){
   if((!row&&!col)||x+col<0||x+col>=stride)continue
   let j=pos+col
   if(data[j+3]<100)continue
   const a=data[j]-r,c=data[j+1]-g,e=data[j+2]-b
   const distance=a*a+c*c+e*e
   if(distance>9600)continue
   const weight=(row&&col?.7:1)/(1+lum(a,c,e)**2/260+distance/3200)
   total+=weight;red+=a*weight;green+=c*weight;blue+=e*weight
  }
 }
 const value=lum(red,green,blue)/total
 const edge=value*(noise*.72-sharp*1.7*smooth((Math.abs(value)-.7)/3.8))*(1-.48*complexion(r,g,b))
 o[i]+=edge+noise*(red/total-value)
 o[i+1]+=edge+noise*(green/total-value)
 o[i+2]+=edge+noise*(blue/total-value)
}
// Relative separation from scene labels, perspective and local detail.
// Values near one indicate a probable foreground, not distance in metres.
function nearField(V,subject,focus){
 const {maps:m,w,h,Y,soft}=V
 const contrast=box(Y.map((y,i)=>Math.min(36,Math.abs(y-soft[i]))),w,h,Math.max(1,Math.round(Math.min(w,h)/38)))
 const rough=Y.map((_,i)=>{
  const ground=smooth(((Math.floor(i/w)+.5)/h-.26)/.77)
  const person=subject?Math.max(m[0][i],m[8][i]):m[0][i]*.3
  const object=focus?V.depth[i]:0
  const space=.18+.38*ground+.24*smooth(contrast[i]/20)
  return Math.max(person,object,(1-m[2][i]*.95)*space*(subject?.67:1))
 })
 const r=Math.max(1,Math.round(Math.min(w,h)/70))
 const avg=box(rough,w,h,r)
 return avg.map((v,i)=>mix2(v,rough[i],.58*smooth(Math.abs(Y[i]-soft[i])/26)))
}
