const fs=require('node:fs'),assert=require('node:assert/strict'),zlib=require('node:zlib')
const scripts=['network','vision','pro','studio','smart','adaptive','engine','color']
const source=scripts.map(k=>fs.readFileSync('docs/'+k+'.js','utf8')).join('\n')
class ImageData {
 constructor(width,height){this.width=width;this.height=height;this.data=new Uint8ClampedArray(width*height*4)}
}
const stock=zlib.gunzipSync(fs.readFileSync('training/stock.csv.gz')).toString().trim().split('\n').slice(1)
function exercise(){
 const train=new Set(),held=new Set()
 let intact=0,wins=0,pairs=0
 for(const line of stock){
  const row=line.split(',')
  if(row[1]==='0'){train.add(row[0]);continue}
  held.add(row[0])
  const merit=gradeLikelihood(row.slice(3,15).map(Number))
  assert.ok(merit>=0&&merit<=1)
  if(+row[2]===0)intact=merit
  else{pairs++;wins+=merit<intact}
 }
 for(const id of held)assert.ok(!train.has(id))
 assert.equal(held.size,348)
 assert.equal(train.size,3072)
 assert.equal(pairs,held.size*10)
 assert.ok(wins/pairs>.70)
 console.log('Held-out stock comparisons',wins,'of',pairs)

 function image(fn){
  const pic=new ImageData(72,48)
  for(let i=0;i<72*48;i++)pic.data.set([...fn((i%72)/72,(i/72|0)/48),255],i*4)
  return pic
 }
 mini=image((x,y)=>[30+170*x,39+161*x,32+x*186])
 stats=analyze(mini);stats.scene=scene(mini,stats)
 const faces=[{cx:37,cy:21,size:18}]
 faces.segments=Uint8Array.from({length:72*48},(_,i)=>i<72*10?3:i%72<22?21:13)
 const person=new Float32Array(72*48)
 vision=inspectPhoto(mini,stats,person,faces)
 assert.ok(vision.objects.includes('people')&&vision.objects.includes('car')&&vision.objects.includes('sky'))
 assert.ok(vision.guard[21*72+37]>.6)
 assert.equal(vision.portrait,true)
 const p=optimize(createGrade(mini,stats),mini),a=p.start.values
 const unlit=finish(mini,p,a)
 fx.Relight=65
 assert.notDeepEqual(finish(mini,p,a).data,unlit.data)
 fx.Relight=0
 const target=image(x=>[35+190*x,40+149*x,55+115*x])
 const goal={lighting:lightProfile(target)}
 const light=lightCorrections(goal,vision)
 assert.ok(light[0][2]>0&&light[2][0]>0)
 for(const rgb of light)assert.ok(Math.abs(lum(...rgb))<.00001)
 assert.equal(lightCorrections({...goal,parts:{lighting:false}},vision),null)
 const profile=blendAreaProfiles([[1,2,3]],[[1,12,13]],4)
 assert.deepEqual(profile,[[5,10,11]])
 taste.pairs=[{features:p.features,context:p.context,delta:{Warmth:1,Saturation:.25}}]
 const model=preferenceModel(p)
 assert.ok(model.score({...defaults,Warmth:12})>model.score({...defaults,Warmth:-12}))
 const opposite={features:p.features.map(x=>x+1),context:p.context}
 assert.equal(preferenceModel(opposite).total,0)

 const raw=albumProfile(mini)
 const different={...raw,group:'dark',mid:23}
 assert.equal(albumBalance(defaults,raw,raw,[raw,different],1),defaults)
 const brighter={...raw,mid:raw.mid+30,warmth:raw.warmth-9}
 const balanced=albumBalance(defaults,raw,raw,[raw,brighter,different],1)
 assert.ok(balanced.Exposure>0&&balanced.Exposure<=8)
 assert.ok(balanced.Warmth<0)
 assert.equal(albumBalance(defaults,raw,brighter,[raw,brighter],1).Exposure,0)
 assert.equal(defaults.Exposure,0)
 console.log('Object masks, face protection, relighting, reference colors, A/B votes and album grouping passed.')
}
new Function('ImageData','assert','stock',source+'\n('+exercise+')()')(ImageData,assert,stock)
