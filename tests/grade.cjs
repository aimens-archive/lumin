const fs=require('node:fs'),assert=require('node:assert/strict')
class ImageData {
 constructor(w,h){this.width=w;this.height=h;this.data=new Uint8ClampedArray(w*h*4)}
}
const src=['network','vision','pro','studio','smart','adaptive','engine','color'].map(k=>fs.readFileSync('docs/'+k+'.js','utf8')).join('\n')
new Function('ImageData','assert',src+'\n('+exercise+')()')(ImageData,assert)
function exercise(){
 let sample=(fn)=>{
  let im=new ImageData(92,64)
  for(let i=0;i<92*64;i++){
   let x=(i%92)/91,y=Math.floor(i/92)/63
   im.data.set([...fn(x,y),255],i*4)
  }
  return im
 }
 const cases={
  portrait:(x,y)=>[x*160+65,x*143+y*8+37,x*120+y*15+24],
  night:(x,y)=>x>.95?[245,203,y*50+120]:[x*55,x*59,15+x*49],
  dim:(x,y)=>[8+x*58,10+x*65,y*35+x*38],
  snow:(x,y)=>[160+x*93,169+x*86,180+x*75],
  flat:(x,y)=>[104+x*52,100+x*55,110+y*39],
  mono:x=>[x*255,x*255,x*255],
  white:()=>[255,255,255],
  black:()=>[0,0,0]
 }
 let settings=[]
 for(let [name,fn] of Object.entries(cases)){
  let im=sample(fn);mini=im
  stats=analyze(im);stats.scene=scene(im,stats)
  vision=inspectPhoto(im,stats,null,[]);refBase=matchData(im)
  let p=optimize(createGrade(im,stats),im)
  settings.push(JSON.stringify(p.base))
  let looks=[p,...interpretations(p,im)]
  assert.equal(looks.length,5)
  assert.ok(looks.every(x=>x.adaptive))
  assert.equal(new Set(looks.map(x=>x.name)).size,5)
  let test=finish(im,p,p.start.values)
  console.log(name,stats.mid,'to',p.result.mid,stats.hi-stats.lo,'to',p.result.hi-p.result.lo)
  if(name==='dim')assert.ok(p.result.mid>stats.mid)
  if(name==='night')assert.ok(p.result.mid<65)
  if(name==='snow')assert.ok(p.result.mid>173)
  if(name==='flat')assert.ok(p.result.hi-p.result.lo>stats.hi-stats.lo)
  if(name==='mono')for(let i=0;i<test.data.length;i+=4)assert.ok(Math.abs(test.data[i]-test.data[i+2])<2)
  for(let look of looks){
   assert.ok(Object.values(look.start.values).every(Number.isFinite))
   assert.ok(look.tone.every((v,i,a)=>Number.isFinite(v)&&(!i||v>=a[i-1]-.01)))
  }
  for(let look of looks){
   let zero=finish(im,look,{...look.start.values,Intensity:0})
   assert.ok(zero.data.every((x,i)=>x===im.data[i]),name+' at zero strength')
  }
  if(name==='portrait'){
   let learned={...defaults,Intensity:100,Warmth:20};delete learned.Tint
   lessons=[{features:p.features,settings:learned}]
   let edit=personalize(p.features);assert.ok(edit.values.Warmth>10);assert.equal(edit.values.Tint,0)
   lessons=[]
   let ref=sample((x,y)=>[x*160,77+y*80,144+y*110])
   let profile={...analyze(ref),match:matchData(ref),name:'saved',count:1}
   assert.notDeepEqual(finish(im,profile).data,im.data)
   for(let look of [p,presets[0],profile]){
    let a={...defaults,Grain:30,Blacks:-14,Clarity:18,Tint:15,Highlights:-16}
    let top=new ImageData(92,30),bottom=new ImageData(92,34)
    top.data.set(im.data.subarray(0,top.data.length));bottom.data.set(im.data.subarray(top.data.length))
    let full=finish(im,look,a)
    let pieces=[...finish(top,look,a,0,64).data,...finish(bottom,look,a,30,64).data]
    assert.ok(full.data.every((v,i)=>Math.abs(v-pieces[i])<=1))
   }
  }
 }
 assert.ok(new Set(settings).size>=6)
 console.log('Grading checks passed.')
}

function checkSceneLabels(){
 function identify(colors){
  const photo=new ImageData(96,60)
  for(let y=0;y<60;y++)for(let x=0;x<96;x++)
   photo.data.set([...colors(x/96,y/60),255],(96*y+x)*4)
  const s=analyze(photo)
  s.scene=scene(photo,s)
  return inspectPhoto(photo,s,null)
 }
 const lake=identify((x,y)=>y<.53?[140,175,212]:[60,130,175])
 assert.equal(lake.tag,'Waterside')
 const street=identify((x,y)=>y<.32?[35,62,95]:x<.42?[22,48,80]:y<.49?[218,136,50]:[35,24,16])
 assert.ok(street.counts[4]>.047,'A blue reflection alone should be ambiguous')
 assert.equal(street.tag,'Night lights')
 assert.equal(identify(()=>[34,32,37]).tag,'Low light')
 console.log('Lake, reflected light and low-light scene labels passed.')
}
new Function('ImageData','assert',src+'\n('+checkSceneLabels+')()')(ImageData,assert)
