const fs=require('node:fs'),assert=require('node:assert/strict')
const source=['network','vision','pro','studio','smart','adaptive','engine','color'].map(k=>fs.readFileSync('docs/'+k+'.js','utf8')).join('\n')
class ImageData{
 constructor(width,height){this.width=width;this.height=height;this.data=new Uint8ClampedArray(width*height*4)}
}
function exercise(){
 let request=parseDirection('Slightly lift shadows, cooler sky, warmer lights, keep skin natural, no grain',null)
 assert.equal(request.adjust.Shadows,10)
 assert.equal(request.adjust.Grain,0)
 assert.equal(request.local[2][0],-26)
 assert.equal(request.local[5][0],26)
 assert.equal(request.protect,true)
 assert.equal(request.reset,false)
 assert.equal(request.adjust.Warmth,undefined)
 assert.equal(parseDirection('assombrir le ciel, éclaircir le visage',null).zones[8],19)
 assert.equal(parseDirection('no vintage',null).adjust.Grain,0)
 assert.equal(parseDirection('less saturation',null).adjust.Saturation,-22)
 const split=parseDirection('teal and orange, warm midtones',{portrait:true})
 assert.equal(split.adjust.Shadows,undefined)
 assert.equal(split.adjust.Highlights,undefined)
 assert.deepEqual(split.wheels,{0:[-24,2],1:[11,7],2:[22,13]})
 const w=130,h=97
 mini=new ImageData(w,h)
 for(let i=0;i<w*h;i++){
  const y=i/w|0,d=(i%5)*3
  mini.data.set(y<31?[125+d,162,224,255]:i%w<w/2?[144,95+d,60,255]:[77+d,83,82,255],4*i)
 }
 const mask=Float32Array.from({length:w*h},(_,i)=>Number(i%w<w/2&&i>=31*w))
 stats=analyze(mini);stats.scene=scene(mini,stats)
 vision=inspectPhoto(mini,stats,mask)
 assert.ok(vision.near.every(x=>x>=0&&x<=1))
 assert.ok(vision.near[60*w+14]>vision.near[8*w+14]+.3)
 refBase=matchData(mini)
 const profile={...stats,name:'Copy',count:1,match:refBase,lighting:vision.lighting,areas:vision.areas}
 let a={...defaults,Intensity:100}
 assert.deepEqual(finish(mini,profile,a).data,mini.data,'Identical references must not double-correct the photograph')
 const p=optimize(createGrade(mini,stats),mini)
 assert.ok(p.verified&&p.reading.length===28&&p.recovery.every(Number.isFinite)&&p.tried>=30)
 mini.cacheable=false;delete mini.regionData;delete mini.areas
 const before=finish(mini,p,a)
 fx.Sharpen=40;fx.Denoise=65;fx.Separation=39
 const out=finish(mini,p,a)
 assert.notDeepEqual(out.data,before.data)
 for(const high of [false,true]){
  const full=finish(mini,p,a,0,h,false,high)
  for(let row=0;row<h;row+=7){
   const part=sliceRows(mini,row,Math.min(h-row,7))
   const result=finish(part,p,a,row,h,false,high)
   assert.deepEqual(result.data,full.data.slice(row*w*4,(row+part.height)*w*4))
  }
 }
 const clean=new ImageData(11,11)
 for(let i=0;i<121;i++)clean.data.set([i%11>5?224:70,80,85,255],4*i)
 const idx=(5*11+3)*4
 clean.data[idx]+=18
 const pixels=clean.data.slice()
 fineDetail(clean,pixels,idx,lum(88,80,85),1,0)
 assert.ok(pixels[idx]<80)
 const edge=4*(5*11+6)
 fineDetail(clean,pixels,edge,lum(224,80,85),1,0)
 assert.ok(pixels[edge]>221)
 console.log('Directional edits, self-reference, depth, detail and seamless strips passed.')
}
const data=fs.readFileSync('training/changes.csv','utf8').trim().split('\n').slice(1).map(line=>line.split(',').map(Number))
assert.ok(data.every(row=>row.length===20&&row.every(Number.isFinite)))
assert.equal(new Set(data.map(row=>row[0])).size,data.length)
assert.equal(data.filter(row=>row[1]===0).length,191)
assert.equal(data.filter(row=>row[1]===1).length,50)
new Function('ImageData','assert',source+'\n('+exercise+')()')(ImageData,assert)
