// Stream a 16-bit RGB(A) PNG in horizontal strips. This avoids a second
// full-size canvas and the 16-megapixel canvas ceiling on some phones.
const crcTable=Uint32Array.from({length:256},(_,i)=>{
 let x=i;for(let j=0;j<8;j++)x=(x&1)?0xedb88320^(x>>>1):x>>>1
 return x>>>0
})
function pngChunk(type,data){
 const out=new Uint8Array(data.length+12),view=new DataView(out.buffer)
 view.setUint32(0,data.length)
 for(let i=0;i<4;i++)out[i+4]=type.charCodeAt(i)
 out.set(data,8)
 let crc=0xffffffff
 for(let i=4;i<data.length+8;i++)crc=crcTable[(crc^out[i])&255]^(crc>>>8)
 view.setUint32(data.length+8,(crc^0xffffffff)>>>0)
 return out
}
// Matrix/TRC profile made with LittleCMS 2, D65 and the Display P3
// primaries. The PNG profile payload is already zlib-compressed.
const p3Profile='eNqV0M8rRFEUwPHvzBDNjJBREjULZMGGwmIUM1NKFuNX+bV588YwNW+83ptJys4/MOUvIGUnlhPF0lIpNmJjJStKSrrOnVEjZeHW7X7ueeec7jvgjWRNy60ZAyuXd2YmouGFxaVw3RNBOmmiFY9huvZ4IjHFn+vtBo8+r/t1L/63AqlV1wRPvThi2k5eHBcPbeZt7W1xyFw3UuKiuM+RB4rPdDxZ8ZX2WsWP2s7cTEz8Lg6v/XDyh811xwJvm7jLyhbM7/foPwmu5uZndY7sDqYoYJEhJ/e4nC42WQy25J5g8I/a9nJtQmqTkp3BlOwUG9LJKPdCz/n3/Nz04EClUzAKtfdKvXZD3S58FpX62FPqcx98d3CRq9bvPMDouVLqtBrrHYHmAFyWqrHJczgZBn/JNhyjHPLJ9qbT8HIIDYvQIrP0L1dm8/2doxBMP0PsFo4PoEfyG1e+ACbVaSQ='
function gamutTag(){
 return pngChunk('iCCP',Uint8Array.from('Display P3\0\0'+atob(p3Profile),c=>c.charCodeAt(0)))
}
function pngStream(w,h,wide=false){
 const head=new Uint8Array(13),v=new DataView(head.buffer)
 v.setUint32(0,w);v.setUint32(4,h);head[8]=16;head[9]=6
 let chunks=[new Uint8Array([137,80,78,71,13,10,26,10]),pngChunk('IHDR',head),wide?gamutTag():pngChunk('sRGB',new Uint8Array([0]))]
 const encoder=new CompressionStream('deflate'),sink=encoder.writable.getWriter()
 const done=encoder.readable.pipeTo(new WritableStream({write(bytes){chunks.push(pngChunk('IDAT',bytes))}}))
 return {
  async write(pixels,rows){
   const bytes=new Uint8Array(rows*(1+w*8))
   let j=0,k=0
   for(let y=0;y<rows;y++){
    bytes[k++]=1
    for(let i=0;i<w*4;i++){
     const value=Math.round(clamp(pixels[j])*257)
     const prev=i>=4?Math.round(clamp(pixels[j-4])*257):0
     bytes[k++]=(value>>8)-(prev>>8);bytes[k++]=(value&255)-(prev&255);j++
    }
   }
   await sink.write(bytes)
  },
  async close(){
   await sink.close();await done
   chunks.push(pngChunk('IEND',new Uint8Array()))
   return new Blob(chunks,{type:'image/png'})
  }
 }
}
function rawStrip(img,w,h,start,count){
 const data=new Float32Array(w*count*4),src=img.sensor
 for(let y=0,i=0;y<count;y++)for(let x=0;x<w;x++){
  const ix=Math.floor((x+.5)*img.width/w),iy=Math.floor((start+y+.5)*img.height/h)
  const j=(iy*img.width+ix)*src.channels
  data[i++]=src.data[j]/257;data[i++]=src.data[j+1]/257;data[i++]=src.data[j+2]/257;data[i++]=255
 }
 return {data,width:w,height:count}
}
function p3Context(){
 const canvas=document.createElement('canvas')
 canvas.width=canvas.height=1
 try{
  const ctx=canvas.getContext('2d',{colorSpace:'display-p3',willReadFrequently:true})
  return ctx?.getImageData(0,0,1,1,{colorSpace:'display-p3'}).colorSpace==='display-p3'?ctx:null
 }catch{return null}
}
const linearLut=Float32Array.from({length:4097},(_,i)=>{
 const v=i/4096
 return v<=.04045?v/12.92:((v+.055)/1.055)**2.4
})
const encodeLut=Float32Array.from({length:16385},(_,i)=>{
 const x=i/16384
 return 255*(x<=.0031308?12.92*x:1.055*x**(1/2.4)-.055)
})
function lutAt(table,x){
 const k=Math.min(table.length-2,x|0)
 return table[k]+(x-k)*(table[k+1]-table[k])
}
function p3Values(data,i,to){
 const r=lutAt(linearLut,clamp(data[i])*4096/255),g=lutAt(linearLut,clamp(data[i+1])*4096/255),b=lutAt(linearLut,clamp(data[i+2])*4096/255)
 to[0]=lutAt(encodeLut,(.822462*r+.177538*g)*16384)
 to[1]=lutAt(encodeLut,(.033194*r+.966806*g)*16384)
 to[2]=lutAt(encodeLut,(.017083*r+.072397*g+.91052*b)*16384)
}
// The editor works in sRGB. Preserve the original wide-gamut component
// beyond a clipped sRGB channel, attenuated by deliberate desaturation.
function mapDisplayP3(result,input,wide,amount,repaired=input){
 const out=[0,0,0],before=[0,0,0]
 for(let i=0;i<result.length;i+=4){
  p3Values(result,i,out)
  if(wide&&amount&&repaired[i]===input[i]&&repaired[i+1]===input[i+1]&&repaired[i+2]===input[i+2]&&(input[i]<1||input[i]>254||input[i+1]<1||input[i+1]>254||input[i+2]<1||input[i+2]>254)){
   p3Values(input,i,before)
   for(let k=0;k<3;k++){
    const delta=wide[i+k]-before[k]
    if(Math.abs(delta)>1)out[k]+=delta*amount
   }
  }
  result[i]=out[0];result[i+1]=out[1];result[i+2]=out[2]
 }
}
async function print16(img,w,h,wide=false,signal){
 const plan=webEnhance?fx.enhance:null,frame=frameBounds(w,h,plan?.frame)
 const neural=webEnhance&&(hasRepair(plan)||w>img.width||h>img.height)
 const reader=neural?detailReader(img,w,h,plan,vision,signal):null
 const png=pngStream(frame.width,frame.height,wide),c=document.createElement('canvas')
 const gamut=wide&&!img.sensor&&!neural?p3Context():null
 if(gamut)gamut.canvas.width=w
 const mono=current.monochrome||current.sat===0
 const keep=wide?unit(1+adj.Saturation/100)*(mono?1-adj.Intensity/100:1)*
   (fx.lab.stock===4?1-fx.lab.amount/100:1)*(activeLut?1-fx.Mix/100:1):0
 c.width=w
 const ctx=c.getContext('2d',{willReadFrequently:true})
 if(!ctx)throw Error('Canvas unavailable')
 const [a,z]=rotation(w,h),co=Math.cos(a)/z,si=Math.sin(a)/z
 const pointY=(x,y)=>-si*(x-w/2)+co*(y-h/2)+h/2
 const step=Math.max(16,Math.floor(420000/w))
 try{
  for(let y=frame.y;y<frame.y+frame.height;y+=step){
   if(signal?.aborted)throw Error('Export stopped.')
   let rows=Math.min(step,frame.y+frame.height-y),start=y,end=y+rows
   if(a){
    start=Math.max(0,Math.floor(Math.min(pointY(0,y),pointY(w,y)))-1)
    end=Math.min(h,Math.ceil(Math.max(pointY(0,end),pointY(w,end)))+1)
   }
   let part
   if(fx.Denoise||fx.Sharpen){start=Math.max(0,start-1);end=Math.min(h,end+1)}
   if(reader)part=await reader.read(start,end-start)
   else if(img.sensor)part=rawStrip(img,w,h,start,end-start)
   else{
    c.height=end-start;ctx.drawImage(img,0,-start,w,h)
    part=ctx.getImageData(0,0,w,end-start)
   }
   let result=(await exportPart(part,start,h,true)).data
   if(wide){
    let original=null
    if(gamut&&keep){
     gamut.canvas.height=end-start
     gamut.drawImage(img,0,-start,w,h)
     original=gamut.getImageData(0,0,w,end-start,{colorSpace:'display-p3'}).data
    }
    const repaired=fx.heals?.length?repairedInput(part,fx.heals,start,h).data:part.data
    mapDisplayP3(result,part.data,original,keep,repaired)
   }
   if(a){
    let rotated=new Float32Array(rows*w*4)
    for(let row=0,i=0;row<rows;row++)for(let x=0;x<w;x++){
     let sx=clamp(co*(x+.5-w/2)+si*(row+y+.5-h/2)+w/2-.5,0,w-1)
     let sy=clamp(pointY(x+.5,row+y+.5)-start-.5,0,end-start-1)
     let left=sx|0,top=sy|0,next=Math.min(w-1,left+1)
     let low=Math.min(end-start-1,top+1)
     for(let k=0;k<4;k++)rotated[i++]=interpolate(result,(top*w+left)*4+k,(top*w+next)*4+k,(low*w+left)*4+k,(low*w+next)*4+k,sx-left,sy-top)
    }
    result=rotated
   }
   if(!a&&(start!==y||end!==y+rows))result=result.subarray((y-start)*w*4,(y-start+rows)*w*4)
   if(frame.width!==w){
    const trimmed=new Float32Array(rows*frame.width*4)
    for(let i=0;i<rows;i++){
     const from=(i*w+frame.x)*4
     trimmed.set(result.subarray(from,from+frame.width*4),i*frame.width*4)
    }
    result=trimmed
   }
   await png.write(result,rows)
   if(typeof document!=='undefined'&&$('submit'))$('submit').textContent='Rendering '+Math.round((y+rows)/h*100)+'%'
  }
  return await png.close()
 }finally{reader?.stop();c.width=1;if(gamut)gamut.canvas.width=1}
}
async function exportPhoto(){
 if(!source)return notify('Open a photo first.')
 const mobile=/iPhone|iPad|iPod/.test(navigator.userAgent)||(navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1)
 const plan=webEnhance?fx.enhance:null
 let size=plan?.size||'0',controller
 function configure(){
  const p3=$('format').value==='p3',high=p3||$('format').value==='png16'
  const select=$('outputSize')
  const base=exportGeometry(source,'0',plan?.frame,high)
  const length=Math.max(base.frame.width,base.frame.height)
  select.replaceChildren(new Option((base.capped?'Maximum':'Original')+' · '+length+' px','0'))
  if(webEnhance){
   const twice=exportGeometry(source,'2x',plan?.frame,high)
   select.add(new Option(twice.capped?'AI 2× · Limited at this format':'AI upscale · 2×','2x'))
   select.add(new Option(Math.max(source.width,source.height)*(plan?.frame?.side||1)<3840?'AI upscale · 4K (3840 px)':'4K · 3840 px','4k'))
  }
  for(let n of [3072,2048,1350,1080])if(n<length)select.add(new Option(n+' px',n))
  select.value=size
  if(!select.value)select.value='0'
  select.onchange=()=>{
   size=select.value
   const g=exportGeometry(source,size,plan?.frame,high)
   const notes=[g.frame.width+' × '+g.frame.height+' pixels']
   if(g.enlarge)notes.push(g.interpolated?'Neural 4× plus resizing':'AI upscale')
   if(hasRepair(plan))notes.push('Detail restoration')
   if(plan?.frame)notes.push('Cropped')
   if(g.capped)notes.push(high?'Limited for memory':'Size limited. Try 16-bit PNG for larger dimensions.')
   if(p3)notes.push(g.enlarge||hasRepair(plan)?'Display P3 from restored sRGB':'Display P3 SDR · Preview in sRGB')
   else if(high)notes.push('High precision, larger file')
   $('info').textContent=notes.join(' · ')
  }
  select.onchange()
 }
 const allow16=typeof CompressionStream==='function'&&typeof WritableStream==='function'
 dialog('Export photo','','<label>Format<select id=format><option value=jpeg>JPEG · High quality</option><option value=png>PNG · 8-bit</option>'+(allow16?'<option value=png16>PNG · 16-bit, full dimensions</option>'+(p3Context()?'<option value=p3>PNG · 16-bit Display P3</option>':''):'')+'<option value=webp>WebP</option></select></label><label>Long edge<select id=outputSize></select></label>',mobile?'Prepare photo':'Download photo',async()=>{
  const type=$('format').value
  const {w,h}=exportGeometry(source,$('outputSize').value,plan?.frame,type==='png16'||type==='p3')
  controller=new AbortController()
  $('format').disabled=$('outputSize').disabled=true
  $('stopExport').hidden=false
  const c=document.createElement('canvas')
  try{
   let blob
   if(type==='png16'||type==='p3')blob=await print16(source,w,h,type==='p3',controller.signal)
   else{
    c.width=w;c.height=h
    const ctx=c.getContext('2d',{willReadFrequently:true})
    await drawEnhanced(source,c,plan,vision,n=>$('submit').textContent='Restoring detail '+n+'%',controller.signal)
    for(const {row:i,part} of canvasStrips(ctx,w,h)){
     if(controller.signal.aborted)throw Error()
     ctx.putImageData(await exportPart(part,i,h),0,i)
     $('submit').textContent='Rendering '+Math.round((i+part.height)*100/h)+'%'
     await new Promise(r=>setTimeout(r,0))
    }
    blob=await new Promise(resolve=>cropResult(rotateCanvas(c),plan?.frame).toBlob(resolve,'image/'+type,.96))
   }
   if(!blob||controller.signal.aborted)throw Error()
   let a=document.createElement('a')
   a.href=URL.createObjectURL(blob)
   a.download=$('filename').textContent.replace(/\.[^.]+$/,'')+'-lumin.'+blob.type.split('/')[1]
   const file=new File([blob],a.download,{type:blob.type})
   if(mobile&&navigator.canShare?.({files:[file]})){
    setTimeout(()=>{
     dialog('Photo ready','Tap Share, then choose Save Image to keep a copy in Photos.','<button type="button" id="sharePic">Share</button>','Download instead',async()=>{a.click();learnedExport()})
     $('sharePic').onclick=async()=>{try{await navigator.share({files:[file]});learnedExport();$('modal').close()}catch(e){if(e.name!=='AbortError')$('info').textContent='Sharing unavailable. Use Download instead.'}}
     $('modal').addEventListener('close',()=>setTimeout(()=>URL.revokeObjectURL(a.href),30000),{once:true})
    },50)
   }else{a.click();learnedExport();setTimeout(()=>URL.revokeObjectURL(a.href),30000)}
  }catch{throw Error(controller.signal.aborted?'Export stopped.':'Export failed. Try a smaller size or JPEG.')}
  finally{
   $('format').disabled=$('outputSize').disabled=false
   $('stopExport').hidden=true;c.width=0;render()
  }
 })
 $('fields').insertAdjacentHTML('beforeend','<button type=button hidden id=stopExport>Cancel export</button>')
 $('stopExport').onclick=()=>controller?.abort()
 if(allow16&&size==='2x'&&exportGeometry(source,size,plan?.frame).capped)$('format').value='png16'
 $('format').onchange=configure;configure()
}
$('save').onclick=exportPhoto
