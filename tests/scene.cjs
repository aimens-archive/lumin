const fs=require('node:fs'),assert=require('node:assert/strict'),zlib=require('node:zlib')
const source=['network','vision','pro','studio','smart','adaptive','engine','color'].map(k=>fs.readFileSync('docs/'+k+'.js','utf8')).join('\n')
class ImageData{
 constructor(width,height){this.width=width;this.height=height;this.data=new Uint8ClampedArray(4*width*height)}
}
const table=zlib.gunzipSync(fs.readFileSync('training/examples.csv.gz')).toString().trim().split('\n').slice(1).map(s=>s.split(',').map(Number))
function suite(){
 const errors=[[0,0,0],[0,0,0]]
 const trained=new Set(table.filter(r=>!r[1]).map(r=>r[0]))
 for(const [id,split,augmented,...row] of table){
  if(!split)continue
  assert.ok(!trained.has(id))
  const pred=predictCorrection(row.slice(0,12))
  const totals=errors[augmented]
  pred.forEach((x,i)=>{totals[0]+=Math.abs(x-row[12+i]);totals[1]+=Math.abs(row[12+i]);totals[2]++})
 }
 for(const [loss,neutral,count] of errors){
  assert.ok(count>=48&&loss<neutral,'Check held-out error against doing nothing')
  console.log('Model MAE',loss/count,'neutral MAE',neutral/count)
 }
 function setup(fn,mask){
  const w=96,h=60
  mini=new ImageData(w,h)
  for(let i=0;i<w*h;i++)mini.data.set([...fn(i%w/w,(i/w|0)/h),255],4*i)
  stats=analyze(mini);stats.scene=scene(mini,stats)
  vision=inspectPhoto(mini,stats,mask?Float32Array.from({length:w*h},(_,i)=>Number(mask(i%w/w,(i/w|0)/h))):null)
  refBase=matchData(mini)
 }
 const street=(x,y)=>y<.32?[35,62,95]:x<.42?[22,48,80]:y<.49?[218,136,50]:[35,24,16]
 setup(street,(x,y)=>x>.43&&x<.63&&y>.44)
 assert.equal(vision.tag,'Night lights')
 assert.match(vision.tip,/reflections/)
 const night=sceneVector(vision)
 setup((x,y)=>x<.5?[70,47,35]:[230,200,145],x=>x<.5)
 assert.equal(vision.tag,'Backlit portrait')
 const person=sceneVector(vision)
 lessons=[{features:[.3],context:person,settings:{Warmth:28}},{features:[.3],context:night,settings:{Warmth:-28}}]
 assert.ok(personalize([.3],person).values.Warmth>10)
 assert.ok(personalize([.3],night).values.Warmth< -10)
 const votes={features:stats.scene.features,context:night,dislike:true,recent:[{features:stats.scene.features,context:person,dislike:false}]}
 assert.ok(tasteScore(votes,stats.scene.features,person)>0)
 assert.ok(tasteScore(votes,stats.scene.features,night)<0)
 setup((x,y)=>y<.5?[85,142,220]:[110,93,82])
 const look={...stats,match:refBase,count:1,areas:structuredClone(vision.areas),parts:{areas:true}}
 delete look.scene
 const a={...defaults,Intensity:100}
 const original=finish(mini,look,a)
 look.areas[1][2]+=32
 const result=finish(mini,look,a)
 assert.ok(result.data[0]>original.data[0]+5,'The regional match should change the sky')
 assert.equal(result.data.at(-4),original.data.at(-4),'The sky adjustment should not leak into the ground')
 const part={width:96,height:30,data:mini.data.slice(96*30*4)}
 assert.deepEqual(finish(part,look,a,30,60).data,result.data.slice(96*30*4))
 look.parts.areas=false
 assert.deepEqual(finish(mini,look,a).data,original.data)
 console.log('Regional matching, strip consistency, scene-specific preference and subject checks passed.')
}
new Function('ImageData','assert','table',source+'\n('+suite+')()')(ImageData,assert,table)
