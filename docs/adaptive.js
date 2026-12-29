// The automatic path is independent of the film library. Pixel values are display sRGB.
const smooth=x=>unit(x)**2*(3-2*unit(x))
const mix2=(x,y,t)=>x+(y-x)*t
function box(a,w,h,r){
 const I=new Float64Array((w+1)*(h+1)),out=new Float32Array(w*h),s=w+1
 for(let y=0;y<h;y++){
  let sum=0
  for(let x=0;x<w;x++){sum+=a[y*w+x];I[(y+1)*s+x+1]=sum+I[y*s+x+1]}
 }
 for(let y=0;y<h;y++)for(let x=0;x<w;x++){
  let l=Math.max(0,x-r),u=Math.max(0,y-r),v=Math.min(h,y+r+1),b=Math.min(w,x+r+1)
  out[y*w+x]=(I[v*s+b]-I[u*s+b]-I[v*s+l]+I[u*s+l])/((b-l)*(v-u))
 }
 return out
}
// Fit local linear models of luminance. Interpolate coefficients, not the blurred image.
function guided(Y,w,h,r,epsilon){
 let avg=box(Y,w,h,r),m2=box(Y.map(v=>v*v),w,h,r)
 let A=m2.map((v,i)=>{const variance=Math.max(0,v-avg[i]**2);return variance/(variance+epsilon)})
 return [box(A,w,h,r),box(avg.map((v,i)=>(1-A[i])*v),w,h,r)]
}
function interpolate(field,i,j,k,l,x,y){
 return mix2(mix2(field[i],field[j],x),mix2(field[k],field[l],x),y)
}
function curve(nodes){
 let slopes=nodes.slice(1).map(([x,y],i)=>(y-nodes[i][1])/(x-nodes[i][0]))
 let deriv=nodes.map((_,i)=>i===0?slopes[0]:i===slopes.length?slopes[i-1]:2*slopes[i]*slopes[i-1]/(slopes[i]+slopes[i-1]))
 let lut=new Float32Array(256),j=0
 for(let x=0;x<256;x++){
  while(x>nodes[j+1][0])j++
  let [x0,a]=nodes[j],[x1,b]=nodes[j+1],h=x1-x0,t=(x-x0)/h
  lut[x]=a+(b-a)*smooth(t)+h*t*(1-t)*((1-t)*deriv[j]-t*deriv[j+1])
 }
 return lut
}
function signature(im,s){
 let {width:w,height:h,data:d}=im,Y=new Float32Array(w*h),hist=new Uint32Array(256)
 let total=0,neutral=0,R=0,B=0,skin=0,skinY=0,black=0,white=0,noise=0,flatN=0
 let bands=Array.from({length:12},()=>[0,0]),axisX=0,axisY=0
 for(let i=0;i<Y.length;i++){
  let j=i*4,r=d[j],g=d[j+1],b=d[j+2],y=lum(r,g,b)
  if(d[j+3]<100){Y[i]=s.mid;continue}
  Y[i]=y;hist[Math.round(y)]++;total++;black+=y<34;white+=y>216
  let c=Math.max(r,g,b)-Math.min(r,g,b),nt=smooth((33-c)/22)*smooth((y-28)/55)*smooth((246-y)/45)
  neutral+=nt;R+=(r-y)*nt;B+=(b-y)*nt
  let sk=complexion(r,g,b);skin+=sk;skinY+=sk*y
  let u=r-(g+b)/2,v=.8660254*(g-b),ang=Math.atan2(v,u),weight=smooth(c/53)
  let sector=(Math.round(ang*6/Math.PI)+12)%12
  bands[sector][0]+=weight;bands[sector][1]+=c*weight
  axisX+=weight*u*(y-s.mid);axisY+=weight*v*(y-s.mid)
  if(i%w&&i>=w&&y<100){
   let e=Math.abs(y-Y[i-1]-Y[i-w]+Y[i-w-1])
   if(e<18){noise+=e;flatN++}
  }
 }
 function percentile(f){let n=0;return hist.findIndex(v=>(n+=v)>=total*f)}
 let qs=[.01,.1,.25,.5,.75,.9,.99].map(percentile),[lo,q10,q25,median,q75,q90,hi]=qs
 let span=hi-lo,flat=smooth((215-span)/155),key=smooth((median-153)/64),dark=smooth((95-median)/75),night=dark*Math.max(smooth((white/total+.016)*24),smooth((q90-median-78)/85),smooth((hi-median-105)/80))*smooth(black/total*3)
 let signal=smooth(span/52),mono=smooth((s.chroma-1)/14),grain=unit((noise/Math.max(1,flatN)-2)/7)
 let confidence=smooth(neutral/total*10)*(.76-.46*night)*mono
 R=R/Math.max(1,neutral)*confidence;B=B/Math.max(1,neutral)*confidence
 let gains=bands.map(([n,c])=>n?clamp((83-c/n)/155,-.13,.25):0)
 gains=gains.map((v,i)=>(2*v+gains[(i+11)%12]+gains[(i+1)%12])/4)
 let angle=Math.atan2(axisY,axisX),strength=unit(Math.hypot(axisX,axisY)/total/950)
 let tintX=mix2(.78,Math.cos(angle),.62*strength),tintY=mix2(.57,Math.sin(angle),.62*strength)
 let face=unit(skin/total*6),faceLift=face*unit((116-skinY/Math.max(1,skin))/75)
 let features=[...qs.map(x=>x/255),s.chroma/130,s.warm/115,face,night,s.scene.features.green,s.scene.features.sky]
 return {w,h,Y,hist,qs,features,flat,signal,mono,night,key,dark,grain,face,faceLift,span,gains,wb:[R,-(.299*R+.114*B)/.587,B],tintX,tintY,
  layers:[...guided(Y,w,h,Math.max(2,Math.round(Math.min(w,h)*.066)),880),...guided(Y,w,h,2,130)]}
}
function buildTone(f,exposure,contrast){
 let [lo,q10,q25,mid,q75,q90,hi]=f.qs
 let range=Math.max(1,hi-lo)
 let black=clamp(lo*.32+6,6,36),white=clamp(hi*.36+157,194,250)
 let nodes=[[0,0]],maxSlope=1.85+.55*f.dark
 for(let v of f.qs){
  let [x,y]=nodes.at(-1)
  if(v-x<6||v>249)continue
  let t=(v-lo)/range,z=v/255,center=4*z*(1-z)
  let stretch=(black+t*(white-black)-v)*(.34+.47*f.flat)*(1-.75*f.night)*(1-.77*f.key)
  let shift=exposure*Math.pow(center,.72)*(1+.32*(1-z))
  let target=v+f.signal*(stretch+shift+contrast*center*(v-mid)/100)
  let lower=Math.max(y+.28*(v-x),255-3.5*(255-v)),upper=Math.min(y+maxSlope*(v-x),255-.35*(255-v))
  nodes.push([v,clamp(target,lower,upper)])
 }
 nodes.push([255,255])
 return curve(nodes)
}
function createGrade(im,s){
 let f=signature(im,s),mid=s.mid
 // Warm lights can look like skin. Reserve extra fill for likely subjects.
 if(vision?.neural&&!vision.portrait&&!vision.faces)f.faceLift*=unit(vision.counts[8]*30)
 let exposure=clamp((122-mid)*.36,-21,39)*(1-f.night*.76)*(1-f.key*.64)
 let contrast=(3+13*f.flat)*(1-.5*f.grain)
 let vibrance=f.mono*clamp((76-s.chroma)/155,.04,.38)
 let tone=buildTone(f,exposure,contrast)
 let tint=(4+6*f.flat+4*f.night)*f.mono*(1-.38*f.face)
 let p={...f,tone,vibrance,tint,keyFill:vision?.portrait?.1+.23*vision.dim:vision?.focus?.16:0,keyLight:f.key,adaptive:true,name:'Custom grade',strength:100,description:'Built from this photo’s light and color.'}
 let output=adaptivePixels(im,p,{...defaults,Intensity:100})
 let target=analyze(output)
 // Measure the result, then refine the curve if the first pass still misses its tonal target.
 let goal=mix2(mid,122,.49*(1-.78*f.night)*(1-.8*f.key))
 let correction=clamp(goal-target.mid,-11,11)*f.signal
 if(Math.abs(correction)>1){
  p.tone=buildTone(f,exposure+correction,contrast)
  output=adaptivePixels(im,p,{...defaults,Intensity:100})
  target=analyze(output)
 }
 // Anchor the midpoint after slope limiting. A monotone remap avoids reversals.
 let pivot=p.tone[mid],aim=clamp(mix2(mid,goal,f.signal),mid*.6,mid*2.15)
 if(pivot>1&&pivot<254&&Math.abs(aim-pivot)>3){
  let gamma=clamp(Math.log(aim/255)/Math.log(pivot/255),.68,1.48)
  p.tone=p.tone.map(v=>255*Math.pow(v/255,gamma))
  target=analyze(adaptivePixels(im,p,{...defaults,Intensity:100}))
 }
 p.pal=target.pal;p.result=target
 p.reading=recoveryFeatures(im);p.context=sceneVector(vision)
 p.start=personalize(f.features,p.context)
 p.key=JSON.stringify([...f.qs,...s.pal.flat().map(Math.round)])
 return p
}
function adaptivePixels(img,p,a,offset=0,total=img.height){
 const reuse=img.cacheable&&img.recipe===p&&img.basisTone===p.tone
 const cache=img.cacheable?(img.basis??=new Float32Array(img.width*img.height*5)):null
 if(cache){img.recipe=p;img.basisTone=p.tone}
 const out=allocateColorImage(img),o=out.data,d=img.data
 const {w,h,layers:[A,B,C,D],tone}=p
 const bands=toneOffsets(a)
 let strength=a.Intensity/100,exp=2**(a.Exposure/50),contrast=1+a.Contrast/100,saturation=1+a.Saturation/100
 let xmap=Float32Array.from({length:img.width},(_,x)=>clamp((x+.5)*w/img.width-.5,0,w-1))
 for(let row=0;row<img.height;row++){
  let fy=(row+offset+.5)/total,sy=clamp(fy*h-.5,0,h-1),y0=Math.floor(sy),y1=Math.min(h-1,y0+1),dy=sy-y0
  for(let x=0;x<img.width;x++){
   let i=(row*img.width+x)*4,r=d[i],g=d[i+1],b=d[i+2],y=lum(r,g,b)
   let value,factor,red,green,blue
   if(reuse){
    let z=(i>>2)*5
    value=cache[z];factor=cache[z+1];red=cache[z+2];green=cache[z+3];blue=cache[z+4]
   }else{
   let sx=xmap[x],x0=Math.floor(sx),x1=Math.min(w-1,x0+1),dx=sx-x0
   let j=y0*w+x0,k=y0*w+x1,l=y1*w+x0,m=y1*w+x1
   let broad=interpolate(A,j,k,l,m,dx,dy)*y+interpolate(B,j,k,l,m,dx,dy)
   let fine=interpolate(C,j,k,l,m,dx,dy)*y+interpolate(D,j,k,l,m,dx,dy)
   let skin=complexion(r,g,b),u=y/255,window=4*u*(1-u),protect=1-.78*skin
   let texture=clamp(fine-broad,-24,24)*(.23+.29*p.flat)+clamp(y-fine,-12,12)*(.13-.32*p.grain)
   value=mix2(tone[y|0],tone[Math.min(255,(y|0)+1)],y-(y|0))
   value+=window*((p.localWeight??1)*(texture*protect+(127-broad)*.065*(1-p.night))+skin*p.faceLift*17)
   let color=Math.max(r,g,b)-Math.min(r,g,b),ang=Math.atan2(.8660254*(g-b),r-(g+b)/2)*6/Math.PI+12,bin=Math.floor(ang)
   let hue=mix2(p.gains[bin%12],p.gains[(bin+1)%12],ang-bin)
   factor=(protect*(hue*p.mono+p.vibrance*smooth(1-color/147)-.13*smooth((color-152)/85)))
   let cast=window*protect,split=cast*p.tint*Math.tanh((y-p.qs[3])/61)
   let tx=split*p.tintX,ty=split*p.tintY,neutral=.299*tx+.587*(-tx*.5+.866*ty)+.114*(-tx*.5-.866*ty)

    red=tx-neutral-cast*p.wb[0];green=-tx*.5+.866*ty-neutral-cast*p.wb[1];blue=-tx*.5-.866*ty-neutral-cast*p.wb[2]
    if(cache){let z=(i>>2)*5;cache[z]=value;cache[z+1]=factor;cache[z+2]=red;cache[z+3]=green;cache[z+4]=blue}
   }
   value=(exposureRoll(mix2(y,value,strength)+(bands?bands[Math.round(y)]:0),exp)-128)*contrast+128
   value=value*(1-a.Fade*.004)+a.Fade*.57
   let vibrance=a.Vibrance?1+a.Vibrance*.009*smooth(1-(Math.max(r,g,b)-Math.min(r,g,b))/177)*(1-.75*complexion(r,g,b)):1
   let sat=saturation*(1+strength*factor)*vibrance
   let rr=(r-y)*sat+Math.min(saturation,1)*strength*red+a.Warmth*.54+a.Tint*.255
   let gg=(g-y)*sat+Math.min(saturation,1)*strength*green-a.Tint*.27
   let bb=(b-y)*sat+Math.min(saturation,1)*strength*blue-a.Warmth*.54+a.Tint*.255
   // Compress chroma along a common axis to retain hue at the display boundary.
   let scale=Math.max(0,Math.min(1,(255-value)/Math.max(.001,rr,gg,bb),value/Math.max(.001,-rr,-gg,-bb)))
   if(!strength&&!bands&&!a.Exposure&&!a.Contrast&&!a.Warmth&&!a.Saturation&&!a.Tint&&!a.Vibrance)scale=1
   let vig=1-a.Vignette*.03*(((x+.5)/img.width-.5)**2+(fy-.5)**2)**2
   let noise=a.Grain?grainAt((i>>2)+offset*img.width,img.width,y)*a.Grain*.74:0
   o[i]=(value+rr*scale)*vig+noise;o[i+1]=(value+gg*scale)*vig+noise;o[i+2]=(value+bb*scale)*vig+noise;o[i+3]=d[i+3]
  }
 }
 return out
}
let lessons=[]
try{lessons=JSON.parse(localStorage.luminEdits||'[]')}catch{}
// Compare the subject separately from the light and palette. Older
// examples have no context vector and keep their original weighting.
function sceneVector(v){
 if(!v)return null
 const [person,,sky,green,water,lights]=v.counts
 return [v.portrait?1:v.neural?unit(person*1.5):0,unit(v.dim||0),unit(sky*2.5),
  unit(green*3.2),unit(water*4),unit(lights*12),v.tag.includes('Night')?1:0]
}
function personalize(features,context){
 let total=0,values={...defaults,Intensity:100},delta={}
 for(let e of lessons){
  let dist=features.reduce((sum,v,i)=>sum+(v-e.features[i])**2,0)
  if(context&&e.context){
   dist+=context.reduce((s,x,i)=>s+[.86,.3,.105,.18,.17,.09,.42][i]*(x-e.context[i])**2,0)
  }
  let weight=Math.exp(-5*dist)
  if(weight<.06)continue
  total+=weight
  for(let key in values)delta[key]=(delta[key]||0)+((e.settings[key]??values[key])-values[key])*weight
 }
 if(total)for(let key in values)values[key]+=Math.round(delta[key]/(total+.32))
 return {values,total}
}
function describeGrade(p){
 let change=p.result.mid-p.qs[3],spread=p.result.hi-p.result.lo-(stats.hi-stats.lo)
 let light=change>4?'Lifted midtones':change< -4?'Softened bright midtones':'Kept the original brightness'
 let color=p.mono<.1?'kept neutral tones':p.face>.25?(vision?.faces?'protected skin tones':'protected warm tones'):p.result.chroma>stats.chroma+3?'boosted muted colors':'balanced individual hues'
 $('desc').textContent=light+', '+(spread>9?'deepened contrast':spread< -9?'softened contrast':'preserved contrast')+' and '+color+'.'
 $('profile').textContent=(p.start.total>.06||p.preferences>.1?'Your edits influenced this grade. ':'')+(p.tried||0)+' corrections compared.'
 if($('decision'))$('decision').textContent=p.tried+' trials · '+(p.strategy||'Fitted to this photo')
 $('memory').textContent=lessons.length+' saved '+(lessons.length===1?'example':'examples')+(taste.pairs?.length?' · '+taste.pairs.length+' A/B votes':'')
 $('forget').hidden=!lessons.length&&!taste.pairs?.length
 $('teach').textContent=lessons.some(x=>x.key===p.key)?'Update my example':'Learn my edits'
 let c=$('curve'),ctx=c.getContext('2d'),peak=Math.max(...p.hist)
 ctx.clearRect(0,0,c.width,c.height)
 for(let x=0;x<256;x++){ctx.fillStyle='#485159';ctx.fillRect(2*x,150,2,-145*Math.sqrt(p.hist[x]/peak))}
 function line(data,color){ctx.beginPath();ctx.strokeStyle=color;ctx.lineWidth=2.5;for(let x=0;x<256;x++)ctx.lineTo(2*x,149-147*data[x]/255);ctx.stroke()}
 line(Array.from({length:256},(_,x)=>x),'#929aa3');line(p.tone,'#d4fa91')
 $('levels').textContent=[['Shadows',stats.lo,p.result.lo],['Midtones',stats.mid,p.result.mid],['Highlights',stats.hi,p.result.hi]].map(([name,a,b])=>name+' '+a+' → '+b).join('   ·   ')
}
function wireTeaching(){
 $('teach').onclick=()=>{
  if(!current.adaptive)return
  let e=lessonFromEdit()
  let updated=[e,...lessons.filter(x=>x.key!==e.key)].slice(0,200)
  try{localStorage.luminEdits=JSON.stringify(updated)}catch{return notify('Allow browser storage to save edits.')}
  lessons=updated;recentAnalysis.clear();// Learning is a write to preferences only. Keep the current render and undo stack intact.
  describeGrade(current)
  notify('Saved. Similar photos will use your adjustments.')
 }
 $('forget').onclick=()=>dialog('Clear edit history?','Remove all learned slider settings and A/B votes from this browser? Your reference looks and favorite films will stay.','','Clear history',async()=>{
  delete taste.pairs;localStorage.luminTaste=JSON.stringify(taste)
  localStorage.removeItem('luminEdits');lessons=[];recentAnalysis.clear();recommend()
 })
}
