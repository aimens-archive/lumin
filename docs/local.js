// Local edits use unrotated image coordinates. Radius is a percentage of
// the shorter edge. The same masks are sampled by WebGL and strip exports.
const layerLimit=12
const localFields=new WeakMap(),repairedFrames=new WeakMap()
function fieldValue(field,w,h,u,v){
 const x=clamp(u*w-.5,0,w-1),y=clamp(v*h-.5,0,h-1)
 const l=x|0,t=y|0,r=Math.min(l+1,w-1),b=Math.min(t+1,h-1)
 return interpolate(field,t*w+l,t*w+r,b*w+l,b*w+r,x-l,y-t)
}
function layStroke(d,w,h,s){
 const subtract=s.subtract
 if(s.field){
  for(let y=0,i=0;y<h;y++)for(let x=0;x<w;x++,i++){
   const a=fieldValue(s.field,s.w,s.h,(x+.5)/w,(y+.5)/h)
   d[i]=subtract?Math.min(d[i],255-a):Math.max(d[i],a)
  }
  return
 }
 const r=Math.max(1,Math.min(w,h)*s.radius*.01),soft=Math.max(.8,r*s.feather*.01)
 function stamp(x,y){
  const y0=Math.max(0,Math.floor(y-r)),y1=Math.min(h,Math.ceil(y+r))
  const x0=Math.max(0,Math.floor(x-r)),x1=Math.min(w,Math.ceil(x+r))
  for(let j=y0;j<y1;j++)for(let k=x0;k<x1;k++){
   const dist=(j+.5-y)**2+(k+.5-x)**2
   if(dist>=r*r)continue
   const i=j*w+k,a=Math.round(255*smooth((r-Math.sqrt(dist))/soft))
   d[i]=subtract?Math.min(d[i],255-a):Math.max(d[i],a)
  }
 }
 let a,b
 for(let i=0;i<s.points.length;i+=2){
  const x=s.points[i]*w,y=s.points[i+1]*h
  if(i===0)stamp(x,y)
  else{
   const n=Math.max(1,Math.ceil(Math.hypot(x-a,y-b)/Math.max(.75,r*.24)))
   for(let k=1;k<=n;k++)stamp(mix2(a,x,k/n),mix2(b,y,k/n))
  }
  a=x;b=y
 }
}
function layerMask(layer,V,edge=1024){
 let cache=localFields.get(V)
 if(!cache)localFields.set(V,cache=new Map())
 const {kind,id,x,y,x2,y2,radius,feather,range,area,shape,angle,invert,strokes=[]}=layer
 const key=[edge,kind,x,y,x2,y2,radius,feather,range,area,shape,angle,invert,strokes.length,strokes.at(-1)?.id].join('|')
 const slot=id+'@'+edge
 const previous=cache.get(slot)
 if(previous?.key===key)return previous
 const scale=edge/Math.max(V.w,V.h),w=Math.max(1,Math.round(scale*V.w)),h=Math.max(1,Math.round(scale*V.h))
 const d=new Uint8Array(w*h)
 if(kind==='area'){
  const field=V.maps[area]
  if(field)for(let j=0,i=0;j<h;j++)for(let k=0;k<w;k++,i++)
   d[i]=Math.round(255*unit(fieldValue(field,V.w,V.h,(k+.5)/w,(j+.5)/h)))
 }else if(kind==='linear'){
  const dx=(x2-x)*w,dy=(y2-y)*h,dist=Math.max(1,dx*dx+dy*dy)
  for(let j=0,i=0;j<h;j++)for(let k=0;k<w;k++,i++)
   d[i]=Math.round(255*smooth(1-((k+.5-x*w)*dx+(j+.5-y*h)*dy)/dist))
 }else if(kind!=='brush'&&kind!=='erase'){
  const r=Math.max(1,Math.min(w,h)*radius*.01),aspect=(shape||100)*.01
  const a=(angle||0)*Math.PI/180,co=Math.cos(a),si=Math.sin(a)
  const X=x*w,Y=y*h,bound=r*Math.max(1,aspect)
  const right=Math.min(w,Math.ceil(X+bound)),bottom=Math.min(h,Math.ceil(Y+bound))
  const start=Math.max(0,Math.floor(X-bound)),soft=Math.max(1/r,feather*.01)
  const ref=4*(Math.min(V.h-1,Math.floor(y*V.h))*V.w+Math.min(V.w-1,Math.floor(x*V.w)))
  const D=V.rgb,threshold=12+1.9*range
  for(let j=Math.max(0,Math.floor(Y-bound));j<bottom;j++)for(let k=start;k<right;k++){
   const u=k+.5-X,v=j+.5-Y
   const dist=((co*u+si*v)**2+((co*v-si*u)/aspect)**2)/(r*r)
   if(dist>=1)continue
   let mask=smooth((1-Math.sqrt(dist))/soft)
   if(kind==='light')mask/=1+dist*(1+feather*.09)
   if(kind==='pin'&&D&&range<100){
    const i=4*(Math.floor((j+.5)*V.h/h)*V.w+Math.floor((k+.5)*V.w/w))
    const R=D[i]-D[ref],G=D[i+1]-D[ref+1],B=D[i+2]-D[ref+2],L=lum(R,G,B)
    const difference=(R-L)**2+(G-L)**2+(B-L)**2+.72*L*L
    mask*=1-smooth(difference/(threshold*threshold))
   }
   d[j*w+k]=Math.round(255*mask)
  }
 }
 for(const stroke of strokes)layStroke(d,w,h,stroke.inverted?{...stroke,subtract:!stroke.subtract}:stroke)
 if(invert)for(let i=0;i<d.length;i++)d[i]=255-d[i]
 const field={w,h,d,key}
 cache.delete(slot)
 if(cache.size>=2*layerLimit+2)cache.delete(cache.keys().next().value)
 cache.set(slot,field)
 return field
}
function layerParameters(layer){
 const tone=[2**(layer.exposure/50),1+layer.contrast*.01,1+layer.saturation*.01,layer.warmth*.55]
 const tint=layer.kind==='light'?layer.tint.match(/../g).map(n=>parseInt(n,16)/255):[0,0,0]
 return {tone,tint:[...tint,layer.opacity*.01]}
}
function applyLayers(out,layers,V,offset,total,dragId){
 const {width,height,data}=out
 for(const layer of layers.slice(0,layerLimit)){
  if(layer.disabled||!layer.opacity)continue
  const {w,h,d}=layerMask(layer,V,dragId===layer.id?384:1024),{tone,tint}=layerParameters(layer)
  const [gain,contrast,sat,heat]=tone
  for(let y=0,i=0;y<height;y++)for(let x=0;x<width;x++,i+=4){
   const alpha=fieldValue(d,w,h,(x+.5)/width,(y+offset+.5)/total)*tint[3]/255
   if(alpha<=0||!data[i+3])continue
   const mid=lum(data[i],data[i+1],data[i+2])
   for(let k=0;k<3;k++){
    const c=data[i+k],v=((mid+(c-mid)*sat)*gain-128)*contrast+128+(1-k)*heat
    data[i+k]=clamp(mix2(c,v+(255-v)*tint[k],alpha))
   }
  }
 }
}
// Apply repairs to the source before grading. Patch data stays immutable and
// the original photo remains available for comparison and a lossless undo.
function repairedInput(im,heals,offset=0,total=im.height){
 const active=heals.filter(item=>!item.disabled)
 if(!active.length)return im
 const key=active.map(item=>item.id).join('|'),full=!offset&&total===im.height
 const cache=full&&repairedFrames.get(im)
 if(cache&&cache.key===key)return cache.frame
 const {width:w,height:h}=im
 let frame=im
 for(const item of active){
  const {pixels,width,height,x,y}=item
  const left=Math.max(0,Math.ceil(x*w-.5)),right=Math.min(w,Math.ceil((x+item.w)*w-.5))
  const start=Math.max(im.before?-1:0,Math.ceil(y*total-.5)-offset)
  const end=Math.min(h+(im.after?1:0),Math.ceil((y+item.h)*total-.5)-offset)
  if(end<=start||right<=left)continue
  if(frame===im)frame={width:w,height:h,data:im.data.slice(),before:im.before?.slice(),after:im.after?.slice(),cacheable:im.cacheable,float:im.float}
  for(let row=start;row<end;row++){
   const dst=row<0?frame.before:row>=h?frame.after:frame.data
   const sy=clamp(((row+offset+.5)/total-y)*height/item.h-.5,0,height-1)
   const t=sy|0,b=Math.min(height-1,t+1)
   for(let col=left;col<right;col++){
    const sx=clamp(((col+.5)/w-x)*width/item.w-.5,0,width-1)
    const l=sx|0,r=Math.min(width-1,l+1)
    const a=(t*width+l)*4,c=(t*width+r)*4,e=(b*width+l)*4,f=(b*width+r)*4
    const alpha=interpolate(pixels,a+3,c+3,e+3,f+3,sx-l,sy-t)/255
    if(!alpha)continue
    const i=((row<0||row>=h?0:row)*w+col)*4
    for(let k=0;k<3;k++)dst[i+k]=mix2(dst[i+k],interpolate(pixels,a+k,c+k,e+k,f+k,sx-l,sy-t),alpha)
   }
  }
 }
 if(full)repairedFrames.set(im,{key,frame})
 return frame
}

// Use the connected object under a tap. Large scene classes like buildings
// fall back to the connected color around the tap, bounded in image space.
function smartSelection(V,u,v){
 const {w,h,rgb,labels}=V,n=w*h
 const x=Math.min(w-1,Math.floor(u*w)),y=Math.min(h-1,Math.floor(v*h))
 const first=y*w+x,label=labels?.[first]
 const todo=new Int32Array(n),field=new Uint8Array(n)
 function grow(semantic){
  field.fill(0);field[first]=255;todo[0]=first
  let end=1
  for(let i=0;i<end;i++){
   const j=todo[i]
   for(const k of [j-1,j+1,j-w,j+w]){
    if(k<0||k>=n||field[k]||Math.abs(k%w-j%w)>1)continue
    if(semantic){if(labels[k]!==label)continue}
    else{
     const radius=.135*Math.min(w,h)
     if((k%w-x)**2+(Math.floor(k/w)-y)**2>radius*radius)continue
     let distance=0,edge=0
     for(let c=0;c<3;c++){
      distance+=(rgb[first*4+c]-rgb[k*4+c])**2;edge+=(rgb[j*4+c]-rgb[k*4+c])**2
     }
     if(distance>5100||edge>2300)continue
    }
    field[k]=255;todo[end++]=k
   }
  }
  return end
 }
 const size=label?grow(true):0,semantic=size>=5&&size<n*.25
 if(!semantic)grow(false)
 const expanded=box(field,w,h,1)
 for(let i=0;i<n;i++)field[i]=expanded[i]>0?255:0
 return {w,h,field,semantic}
}
function maskBounds(mask,w,h,cut=1){
 let x0=w,y0=h,x1=0,y1=0
 for(let i=0;i<w*h;i++)if(mask[i]>=cut){
  const x=i%w,y=Math.floor(i/w)
  x0=Math.min(x0,x);y0=Math.min(y0,y)
  x1=Math.max(x1,x+1);y1=Math.max(y1,y+1)
 }
 if(x1<=x0||y1<=y0)return null
 return {x0,y0,x1,y1}
}
function repairCrop(image,mask,heals){
 const {w:mw,h:mh,d}=mask,bounds=maskBounds(d,mw,mh,20)
 if(!bounds)throw Error('Paint or select something to remove first.')
 const W=image.width,H=image.height
 const pad=Math.max(48,Math.max((bounds.x1-bounds.x0)*W/mw,(bounds.y1-bounds.y0)*H/mh)*1.4)
 const left=Math.max(0,Math.floor(bounds.x0*W/mw-pad)),top=Math.max(0,Math.floor(bounds.y0*H/mh-pad))
 const width=Math.min(W,Math.ceil(bounds.x1*W/mw+pad))-left,height=Math.min(H,Math.ceil(bounds.y1*H/mh+pad))-top
 const scale=Math.min(1,1400/Math.max(width,height)),canvas=document.createElement('canvas')
 const w=canvas.width=Math.max(1,Math.round(scale*width)),h=canvas.height=Math.max(1,Math.round(scale*height))
 const ctx=canvas.getContext('2d',{willReadFrequently:true})
 ctx.drawImage(image,left,top,width,height,0,0,w,h)
 const crop={x:left/W,y:top/H,w:width/W,h:height/H}
 const earlier=heals.map(p=>({...p,x:(p.x-crop.x)/crop.w,y:(p.y-crop.y)/crop.h,w:p.w/crop.w,h:p.h/crop.h}))
 const data=repairedInput(ctx.getImageData(0,0,w,h),earlier).data
 canvas.width=1
 const selection=new Uint8Array(w*h)
 for(let y=0,i=0;y<h;y++)for(let x=0;x<w;x++,i++)
  selection[i]=fieldValue(d,mw,mh,crop.x+(x+.5)*crop.w/w,crop.y+(y+.5)*crop.h/h)
 return {data,selection,w,h,crop}
}
