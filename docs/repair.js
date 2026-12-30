// Content-aware repair runs in a short-lived worker on a crop of the source.
// Search for a translated patch with a similar boundary, then solve for a
// smooth color correction across the hole from coarse to fine.
function diffuseHole(rgb,mask,w,h){
 const W=Math.ceil(w/2),H=Math.ceil(h/2)
 if(w>1||h>1){
  const base=new Float32Array(3*W*H),holes=new Uint8Array(W*H)
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){
   const i=y*w+x,k=(y>>1)*W+(x>>1)
   if(mask[i])continue
   holes[k]++
   for(let c=0;c<3;c++)base[3*k+c]+=rgb[3*i+c]
  }
  for(let k=0;k<W*H;k++){
   if(holes[k])for(let c=0;c<3;c++)base[3*k+c]/=holes[k]
   holes[k]=+!holes[k]
  }
  diffuseHole(base,holes,W,H)
  for(let i=0;i<w*h;i++)if(mask[i]){
   const b=((Math.floor(i/w)>>1)*W+((i%w)>>1))*3
   for(let c=0;c<3;c++)rgb[3*i+c]=base[b+c]
  }
 }
 for(let pass=0;pass<10;pass++){
  for(let j=0;j<w*h;j++){
   const i=pass%2?w*h-1-j:j
   if(!mask[i])continue
   const l=i%w?i-1:i,r=i%w<w-1?i+1:i,t=i>=w?i-w:i,b=i<w*(h-1)?i+w:i
   for(let c=0;c<3;c++)rgb[3*i+c]=(rgb[3*l+c]+rgb[3*r+c]+rgb[3*t+c]+rgb[3*b+c])*.25
  }
 }
}
function donorOffset(data,mask,w,h,box){
 let [x0,y0,x1,y1]=box
 const band=Math.max(2,Math.ceil(Math.min(w,h)*.012))
 x0=Math.max(0,x0-band);y0=Math.max(0,y0-band)
 x1=Math.min(w,x1+band);y1=Math.min(h,y1+band)
 const border=[],inside=[]
 for(let y=y0;y<y1;y++)for(let x=x0;x<x1;x++){
  const i=y*w+x
  if(mask[i])inside.push(i)
  else if((x>=band&&mask[i-band])||(x+band<w&&mask[i+band])||
          (y>=band&&mask[i-band*w])||(y+band<h&&mask[i+band*w]))border.push(i)
 }
 let best=Infinity,dx=0,dy=0
 const stride=Math.max(1,Math.floor(border.length/256)),st=Math.max(1,Math.floor(inside.length/100))
 function score(u,v){
  if(x0+u<0||y0+v<0||x1+u>w||y1+v>h||(!u&&!v))return
  const off=v*w+u
  for(let j=0;j<inside.length;j+=st)if(mask[inside[j]+off])return
  let error=0,n=0
  for(let k=0;k<border.length;k+=stride){
   const i=border[k],j=i+off
   if(mask[j]||data[4*j+3]<100)return
   for(let c=0;c<3;c++)error+=Math.min(90,Math.abs(data[i*4+c]-data[j*4+c]))
   n+=3
  }
  if(!n)return
  const metric=error/n+3*Math.hypot(u/w,v/h)
  if(metric<best){best=metric;dx=u;dy=v}
 }
 let step=Math.max(1,Math.ceil(Math.max(w,h)/42))
 for(let i=-Math.floor(x0/step);i*step<=w-x1;i++)for(let j=-Math.floor(y0/step);j*step<=h-y1;j++)score(i*step,j*step)
 while(step>1){
  step=Math.ceil(step/2)
  const a=dx,b=dy
  for(let u=-2;u<=2;u++)for(let v=-2;v<=2;v++)score(a+u*step,b+v*step)
 }
 return {dx,dy,weight:Math.min(1,19/Math.max(1,best))}
}
// A coarse-to-fine patch search. Each location borrows a small piece of
// background, never any selected pixels. Neighbors propose matching offsets,
// and overlapping patches vote on the color along the seam.
function localTexture(data,mask,w,h,bounds,guide,pixels){
 let seed=531
 const rand=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296}
 function level(rgb,hole,W,H,box){
  const [l,t,r,b]=box,span=Math.max(r-l,b-t)
  let prior
  if(span>44&&Math.min(W,H)>42){
   const a=Math.ceil(W/2),z=Math.ceil(H/2),coarse=new Float32Array(a*z*3),skip=new Uint8Array(a*z)
   for(let i=0;i<W*H;i++){
    const j=(Math.floor(i/W)>>1)*a+((i%W)>>1)
    for(let c=0;c<3;c++)coarse[j*3+c]+=rgb[i*3+c]
    skip[j]|=hole[i]?16:0;skip[j]++
   }
   for(let i=0;i<a*z;i++){
    for(let c=0;c<3;c++)coarse[3*i+c]/=skip[i]&7
    skip[i]>>=4
   }
   prior=level(coarse,skip,a,z,[l>>1,t>>1,Math.ceil(r/2),Math.ceil(b/2)])
  }
  const step=span<95?2:span<280?3:Math.max(4,Math.ceil(span/102))
  const radius=step*2,L=l-step,T=t-step,nx=Math.ceil((r-L+step)/step),ny=Math.ceil((b-T+step)/step)
  const shiftX=new Int32Array(nx*ny),shiftY=new Int32Array(nx*ny),scores=new Float32Array(nx*ny)
  const valid=new Uint8Array(W*H)
  const table=new Int32Array((W+1)*(H+1))
  for(let y=0;y<H;y++)for(let x=0,row=0;x<W;x++){
   const i=y*W+x,j=y*(W+1)+x+1
   row+=+!!hole[i];table[j+W+1]=table[j]+row
  }
  for(let y=radius;y<H-radius;y++)for(let x=radius;x<W-radius;x++){
   const i=(y-radius)*(W+1)+x-radius,d=2*radius+1,j=i+d*(W+1)
   valid[y*W+x]=+(table[j+d]-table[j]-table[i+d]+table[i]===0)
  }
  const output=rgb.slice()
  for(let j=0;j<nx*ny;j++){
   const x=L+(j%nx)*step,y=T+Math.floor(j/nx)*step
   if(prior){
    const a=Math.min(prior.nx-1,Math.max(0,Math.round((x*.5-prior.L)/prior.step)))
    const b=Math.min(prior.ny-1,Math.max(0,Math.round((y*.5-prior.T)/prior.step)))
    shiftX[j]=prior.shiftX[b*prior.nx+a]*2
    shiftY[j]=prior.shiftY[b*prior.nx+a]*2
   }
  }
  if(prior)for(let y=t;y<b;y++)for(let x=l;x<r;x++){
   const a=y*W+x,k=(y>>1)*prior.W+(x>>1)
   if(hole[a])for(let c=0;c<3;c++)output[a*3+c]=prior.output[k*3+c]
  }
  const bw=r-l,votes=new Float32Array(bw*(b-t)*4)
  const rounds=prior?4:8
  const at=new Int32Array(25),importance=new Float32Array(25)
  for(let pass=0;pass<rounds;pass++){
   votes.fill(0)
   for(let cell=0;cell<nx*ny;cell++){
    const dir=pass%2?-1:1,j=dir===1?cell:nx*ny-cell-1
    const x=L+(j%nx)*step,y=T+Math.floor(j/nx)*step
    let count=0,weight=0
    for(let v=-radius;v<=radius;v+=step)for(let u=-radius;u<=radius;u+=step){
     if(y+v<0||y+v>=H||x+u<0||x+u>=W)continue
     const i=(y+v)*W+x+u
     at[count]=i*3;importance[count]=hole[i]?1:6
     weight+=importance[count++]
    }
    if(!count)continue
    let best=Infinity,sx=0,sy=0
    function consider(dx,dy){
     const X=x+dx,Y=y+dy
     if(X<0||Y<0||X>=W||Y>=H||!valid[Y*W+X])return
     const delta=(dy*W+dx)*3
     let error=weight*(560*dx*dx/(W*W)+24000*dy*dy/(H*H))
     for(let k=0;k<count;k++){
      const i=at[k],q=i+delta
      const dr=output[i]-rgb[q],dg=output[i+1]-rgb[q+1],db=output[i+2]-rgb[q+2]
      error+=importance[k]*Math.min(14000,dr*dr+dg*dg+db*db)
      if(error>=best)return
     }
     best=error;sx=dx;sy=dy
    }
    consider(shiftX[j],shiftY[j])
    for(const k of [j-dir,j-dir*nx,j+dir,j+dir*nx])if(k>=0&&k<shiftX.length)consider(shiftX[k],shiftY[k])
    for(let k=0;k<(pass===0?20:3);k++)consider(Math.floor(rand()*W)-x,Math.floor(rand()*H)-y)
    for(let d=Math.max(W,H)>>1;d>=1;d>>=1)
     consider(sx+Math.round((rand()*2-1)*d),sy+Math.round((rand()*2-1)*d))
    shiftX[j]=sx;shiftY[j]=sy;scores[j]=Math.sqrt(best/weight)
    if(!Number.isFinite(best))continue
    const off=sy*W+sx,factor=1/(12+scores[j])**2
    for(let v=Math.max(t-y,-radius);v<=Math.min(b-y-1,radius);v++)for(let u=Math.max(l-x,-radius);u<=Math.min(r-x-1,radius);u++){
     const i=(y+v)*W+x+u
     if(!hole[i])continue
     const a=4*((y+v-t)*bw+x+u-l)
     const k=factor*((1+radius-Math.abs(u))*(1+radius-Math.abs(v)))**2
     votes[a+3]+=k
     for(let c=0;c<3;c++)votes[a+c]+=k*rgb[(i+off)*3+c]
    }
   }
   for(let y=t,i=0;y<b;y++)for(let x=l;x<r;x++,i+=4)if(votes[i+3]){
    const q=3*(y*W+x)
    for(let c=0;c<3;c++)output[q+c]=votes[i+c]/votes[i+3]
   }
  }
  return {output,shiftX,shiftY,L,T,nx,ny,W,step}
 }
 const {output}=level(guide,mask,w,h,bounds)
 for(let y=bounds[1],i=0;y<bounds[3];y++)for(let x=bounds[0];x<bounds[2];x++,i+=4){
  const j=(y*w+x)*3
  for(let c=0;c<3;c++)pixels[i+c]=output[j+c]
 }
}
function fillSelection({data,selection,w,h,crop}){
 const n=w*h,mask=new Uint8Array(n),width=Math.max(1,Math.ceil(Math.min(w,h)*.003))
 let count=0,x0=w,y0=h,x1=0,y1=0
 // Dilate past the object's rim and feather just the outside edge.
 for(let i=0;i<n;i++)if(selection[i]>24){
  mask[i]=255
  if(selection[i]===255&&selection[i-1]&&selection[i+1]&&selection[i-w]&&selection[i+w])continue
  const x=i%w,y=Math.floor(i/w)
  for(let j=Math.max(0,y-2*width);j<=Math.min(h-1,y+2*width);j++)for(let k=Math.max(0,x-2*width);k<=Math.min(w-1,x+2*width);k++){
   const a=Math.round(255*Math.min(1,2-Math.hypot(j-y,k-x)/width))
   if(a>mask[j*w+k])mask[j*w+k]=a
  }
 }
 for(let i=0;i<n;i++)if(mask[i]){
  const x=i%w,y=Math.floor(i/w)
  x0=Math.min(x0,x);y0=Math.min(y0,y);x1=Math.max(x1,x+1);y1=Math.max(y1,y+1)
  count++
 }
 if(!count)throw Error('Brush over the area to remove.')
 if(count>n*.52)throw Error('Leave more of the background visible. Try a smaller selection.')
 const {dx,dy,weight}=donorOffset(data,mask,w,h,[x0,y0,x1,y1])
 const smooth=new Float32Array(3*n),guide=new Float32Array(3*n),sample=new Uint8Array(3*n)
 for(let y=0,i=0;y<h;y++)for(let x=0;x<w;x++,i++){
  const j=i+dy*w+dx
  const valid=weight&&x+dx>=0&&x+dx<w&&y+dy>=0&&y+dy<h&&!mask[j]&&data[4*j+3]>100
  for(let c=0;c<3;c++){
   const k=3*i+c
   if(valid)sample[k]=data[4*j+c]
   if(!mask[i]){guide[k]=data[4*i+c];smooth[k]=guide[k]-weight*sample[k]}
  }
 }
 diffuseHole(smooth,mask,w,h);diffuseHole(guide,mask,w,h)
 const widthOut=x1-x0,heightOut=y1-y0,pixels=new Uint8ClampedArray(widthOut*heightOut*4)
 const patch=pixels.slice(),soft=pixels.slice()
 for(let y=y0,k=0;y<y1;y++)for(let x=x0;x<x1;x++,k+=4){
  const i=y*w+x
  for(let c=0;c<3;c++){
   patch[k+c]=smooth[3*i+c]+weight*sample[3*i+c]
   pixels[k+c]=soft[k+c]=guide[3*i+c]
  }
  pixels[k+3]=patch[k+3]=soft[k+3]=mask[i]
 }
 localTexture(data,mask,w,h,[x0,y0,x1,y1],guide,pixels)
 return {pixels,patch,soft,width:widthOut,height:heightOut,x:crop.x+x0*crop.w/w,y:crop.y+y0*crop.h/h,w:widthOut*crop.w/w,h:heightOut*crop.h/h}
}
if(typeof self!=='undefined'&&typeof document==='undefined')self.onmessage=({data})=>{
 try{
  const patch=fillSelection(data)
  self.postMessage(patch,[patch.pixels.buffer,patch.patch.buffer,patch.soft.buffer])
 }catch(error){self.postMessage({error:error.message})}
}
