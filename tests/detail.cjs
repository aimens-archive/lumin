const fs=require('node:fs'),assert=require('node:assert/strict')
const code=file=>fs.readFileSync('docs/'+file+'.js','utf8')
function models(simd){
 const load=new Function('self','importScripts','WebAssembly',
  [code('weights'),code('vector'),code('detail'),code('director'),
   'const unit=x=>bound(x);const lum=(r,g,b)=>r*.299+g*.587+b*.114',
   'return {nets,detailPass,detailTile,checkRepair,diagnoseDetail,vectorModel,detailWeights}'].join('\n'))
 return load({},()=>{},simd?WebAssembly:undefined)
}
const scalar=models(false),fast=models(true)
const request=new Function(code('intelligence').split('function nativeSamples')[0]+'\nreturn smartRequest')()
const pixel=(w,h,fn)=>{
 const data=new Uint8ClampedArray(4*w*h)
 for(let i=0;i<w*h;i++){
  let y=fn(i%w,i/w|0)
  data.set([y,y,y,255],4*i)
 }
 return {data,width:w,height:h}
}
let seed=44
function rand(){seed=seed*16807%2147483647;return seed/2147483647}
for(const name of Object.keys(fast.nets)){
 const vector=fast.vectorModel(fast.detailWeights[name])
 for(let j=0;j<15;j++){
  const patch=Float32Array.from({length:25},()=>rand()*2-1)
  const a=scalar.nets[name](patch),b=vector(patch)
  assert.ok(a.every((x,i)=>Math.abs(x-b[i])<.00001))
 }
}
const flat=pixel(128,96,()=>126),noisy=pixel(128,96,()=>126+44*(rand()-.5))
const blocks=pixel(128,96,(x,y)=>110+13*((x>>3)+(y>>3)&1))
const blurry=pixel(128,96,(x,y)=>100+47*Math.sin(x*.31))
assert.deepEqual(fast.diagnoseDetail(flat),{noise:0,jpeg:0,blur:0})
const noise=fast.diagnoseDetail(noisy)
assert.ok(noise.noise>.55)
assert.ok(fast.diagnoseDetail(blocks).jpeg>.3)
assert.ok(fast.diagnoseDetail(blurry).blur>.1)
const guarded=fast.checkRepair(noisy,noise)
assert.ok(guarded.noise>0&&guarded.noise<=noise.noise)
const error=src=>src.data.reduce((s,v,i)=>s+Math.abs(v-flat.data[i]),0)
assert.ok(error(fast.detailPass(noisy,noise,false))<error(noisy)*.7)
const resized=fast.detailPass(flat,{},true)
assert.equal(resized.width,256)
assert.ok(resized.data.every((v,i)=>v===(i%4===3?255:126)))
const test=pixel(65,88,(x,y)=>100+65*Math.cos(x*.12)+20*Math.sin(y*.36)+20*rand())
for(let y=3;y<test.height;y+=8)test.data[4*(y*test.width+33)+3]=0
for(const factor of [1,2,4]){
 const full=test.height,w=factor===4?211:test.width*factor,h=factor===4?291:full*factor
 const plan={noise:.38,blur:.17,jpeg:.29}
 const whole=fast.detailTile({im:test,plan,top:0,full,factor,w,h,row:0,count:h})
 const result=new Uint8ClampedArray(whole.data.length)
 for(let row=0;row<h;row+=17){
  const count=Math.min(17,h-row),top=Math.max(0,Math.floor(row*full/h)-6)
  const end=Math.min(full,Math.ceil((row+count)*full/h)+6)
  const data=test.data.slice(4*top*test.width,4*end*test.width)
  const im={width:test.width,height:end-top,data}
  const part=fast.detailTile({im,plan,top,full,factor,w,h,row,count})
  result.set(part.data,row*w*4)
 }
 assert.ok(result.every((v,i)=>Math.abs(v-whole.data[i])<=1),'Seam across '+factor+'× strips')
 if(factor===1)assert.ok(result.every((v,i)=>i%4!==3||v===test.data[i]))
}
assert.equal(request('clean up noise, keep colors').repair,'noise')
assert.equal(request('Make this look professionally photographed.').mode,2)
assert.equal(request('Make this cleaner without changing the colors.').keep,true)
assert.equal(request('Make this look like a cinematic still.').mode,1)
assert.equal(request('Upscale this to 4K while preserving natural details.').size,'4k')
assert.equal(request('Make the lighting more dramatic but keep my face natural.').mode,1)
assert.equal(request('slightly lift shadows, cooler sky, warmer lights, keep skin natural, no grain'),null)
console.log('Detail networks, scalar fallback, artifact estimates, tiling, alpha and text requests passed.')
