const assert=require('node:assert/strict')
const fs=require('node:fs')
class ImageData{
 constructor(width,height){this.width=width;this.height=height;this.data=new Uint8ClampedArray(width*height*4)}
}
const src=['network','vision','pro','studio','smart','adaptive','engine','color','local','repair']
 .map(name=>fs.readFileSync('docs/'+name+'.js','utf8')).join('\n')
new Function('ImageData','assert',src+'\n('+run+')()')(ImageData,assert)

function run(){
 const w=120,h=80,im=new ImageData(w,h),labels=new Uint8Array(w*h)
 for(let y=0;y<h;y++)for(let x=0;x<w;x++){
  const i=y*w+x
  im.data.set(x<w/2?[64+y,60,51,255]:[32,84,130+x,255],4*i)
  if((x>=25&&x<38||x>=80&&x<93)&&y>20&&y<48)labels[i]=21
 }
 mini=im;stats=analyze(im);stats.scene=scene(im,stats)
 const faces=[];faces.segments=labels
 vision=inspectPhoto(im,stats,null,faces)
 refBase=matchData(im)
 const pick=smartSelection(vision,.27,.45)
 assert.ok(pick.semantic)
 assert.equal(pick.field[w*35+31],255)
 assert.equal(pick.field[w*35+88],0,'separate objects sharing a class')
 const fine=smartSelection({...vision,labels:null},.48,.4)
 assert.ok(!fine.semantic)
 assert.equal(fine.field[w*32+65],0)
 const base={id:'pin',kind:'pin',x:.45,y:.5,radius:38,range:50,feather:47,exposure:42,
   saturation:4,warmth:20,contrast:8,opacity:84,shape:100,angle:0}
 const at=(m,x,y)=>fieldValue(m.d,m.w,m.h,x,y)
 const pin=layerMask(base,vision)
 assert.ok(at(pin,.43,.5)>250&&at(pin,.55,.5)<1)
 assert.equal(pin,layerMask({...base,exposure:90},vision),'slider reuses geometry')
 const linear={...base,id:'linear',kind:'linear',x:.3,x2:.7,y2:.5}
 assert.equal(at(layerMask(linear,vision),.1,.5),255)
 assert.equal(at(layerMask(linear,vision),.9,.5),0)
 const brush={...base,id:'brush',kind:'brush',strokes:[
  {id:'first',points:[.2,.5,.8,.5],radius:9,feather:10},
  {id:'second',points:[.5,.5],subtract:true,radius:8,feather:10}]}
 const field=layerMask(brush,vision)
 assert.equal(at(field,.4,.5),255);assert.equal(at(field,.5,.5),0)
 assert.equal(at(layerMask({...brush,invert:true},vision),.4,.5),0)
 const light={...base,id:'light',kind:'light',tint:'ffc082',exposure:0,warmth:0,contrast:0,saturation:0}
 const glow=new ImageData(w,h)
 glow.data.set(im.data)
 applyLayers(glow,[light],vision,0,h)
 assert.equal(glow.data[0],im.data[0])
 assert.ok(glow.data[4*(w*40+54)]>im.data[4*(w*40+54)]+60)
 const flat=new ImageData(w,h),selection=new Uint8Array(w*h)
 for(let i=0;i<w*h;i++){
  selection[i]=Math.hypot(i%w-62,Math.floor(i/w)-40)<11?255:0
  flat.data.set(selection[i]?[232,11,24,255]:[60,70,80,255],i*4)
 }
 const original=flat.data.slice()
 const input={data:flat.data,selection,w,h,crop:{x:0,y:0,w:1,h:1}}
 const fill=fillSelection(input)
 assert.throws(()=>fillSelection({...input,selection:selection.map(()=>255)}),/smaller/)
 for(const [id,pixels] of [fill.pixels,fill.soft,fill.patch].entries()){
  const repaired=repairedInput(flat,[{...fill,pixels,id:String(id)}])
  for(let i=0;i<flat.data.length;i+=4){
   for(let c=0;c<3;c++)assert.ok(Math.abs(repaired.data[i+c]-(60+c*10))<2)
   assert.equal(repaired.data[i+3],255)
  }
 }
 assert.deepEqual(flat.data,original,'source pixels should be unchanged')
 const p=optimize(createGrade(im,stats),im)
 const lut=finish(im,p,p.start.values,0,h,true)
 fx.layers=[base,linear,light,brush,{...base,kind:'area',id:'area',area:7}]
 fx.heals=[{...fill,id:'patch'}]
 assert.deepEqual(finish(im,p,p.start.values,0,h,true).data,lut.data)
 fx.Sharpen=40;fx.Denoise=32
 const whole=finish(im,p,p.start.values)
 for(const step of [1,13]){
  for(let row=0;row<h;row+=step){
   const count=Math.min(h-row,step)
   const result=finish(sliceRows(im,row,count),p,p.start.values,row,h)
   assert.deepEqual(result.data,whole.data.slice(row*w*4,(row+count)*w*4),'export strip seam')
  }
 }
 assert.equal(copyFX(fx).heals[0].pixels,fx.heals[0].pixels)
 console.log('Selective color, connected masks, brush subtraction, lights, repairs and strip export passed.')
}
