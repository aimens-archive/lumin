const assert=require('node:assert/strict'),fs=require('fs')
class ImageData {
 constructor(width,height){this.width=width;this.height=height;this.data=new Uint8ClampedArray(width*height*4)}
}
const source=['network','vision','pro','studio','smart','adaptive','engine','color','print'].map(name=>fs.readFileSync('docs/'+name+'.js','utf8').split('async function exportPhoto')[0]).join('\n')
function check(){
 function fixture(w,h,fn){
  const a=new ImageData(w,h)
  for(let i=0;i<w*h;i++)a.data.set([...fn((i%w+.5)/w,((i/w|0)+.5)/h),255],i*4)
  return a
 }
 let im=fixture(72,54,(x,y)=>[45+110*x,50+120*y,50+80*x])
 const target=fixture(72,54,(x,y)=>[75+110*x,50+120*y,20+80*x])
 const learned=fitPair(im,im,target)
 assert.ok(learned.settings.Warmth>0)
 assert.ok(Object.values(learned.settings).every(Number.isFinite))
 lessons=[learned];assert.ok(personalize(learned.features).values.Warmth>0)
 lessons=[]
 let base=optimize(createGrade(im,stats),im)
 assert.ok(base.tried>=30)
 const rgb=finish(im,base,base.start.values)
 let p=fx.lab
 p.stock=2;p.local[7]=[6,15,10];p.hsl[0][0]=30;p.rgb[1][2]=19;p.wheels[2]=[-20,26]
 const changed=finish(im,base,base.start.values)
 assert.notDeepEqual(rgb.data,changed.data)
 const precise=finish(im,base,base.start.values,0,im.height,false,true)
 assert.ok(precise.data instanceof Float32Array&&precise.data.some(v=>v%1))
 assert.deepEqual(displayPixels(precise).data,changed.data)
 const portion=new ImageData(72,16)
 portion.data.set(im.data.subarray(4*72*20,4*72*36))
 const crop=finish(portion,base,base.start.values,20,54)
 assert.ok(crop.data.every((v,j)=>Math.abs(v-changed.data[4*72*20+j])<=1))
 fx=initial()
 const sample=fixture(48,32,(x,y)=>x<.5?[60,44,38]:[235,197,150])
 let s=analyze(sample);s.scene=scene(sample,s)
 let V=inspectPhoto(sample,s,Float32Array.from({length:48*32},(_,k)=>+(k%48<24)),[])
 assert.equal(V.tag,'Backlit portrait')
 assert.ok(V.lift[50]>V.lift[94])
 const local=labTransform({...newLab(),stock:4,amount:100}),gray=[21,147,198];local(gray,0)
 assert.ok(Math.abs(gray[0]-gray[2])<.01)
 console.log('Paired supervision, Lab controls, precision rendering, film grain across tiles and backlit masks passed.')
 let scoreCount=0
 for(let n=0;n<200;n++){
  let x=fixture(16,12,(a,b)=>{
   let t=(n*31)%230+4,spread=16+(n*7)%210
   return [t+(a-.5)*spread, t+(b-.5)*spread, t+(a*b-.25)*spread]
  })
  mini=x;stats=analyze(x);stats.scene=scene(x,stats);vision=inspectPhoto(x,stats,null)
  let q=optimize(createGrade(x,stats),x)
  scoreCount+=q.tried
  const result=finish(x,q,q.start.values,0,x.height,false,true)
  assert.ok(result.data.every(Number.isFinite))
  assert.ok(q.tone.every((v,i,t)=>Number.isFinite(v)&&(!i||v>=t[i-1]-.001)))
 }
 console.log('200 generated scenes passed numerical checks across '+scoreCount+' grade candidates.')
}
new Function('ImageData','assert',source+'\n('+check+')()')(ImageData,assert)
