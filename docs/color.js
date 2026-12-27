// Tonal ranges are evaluated on the source, so their boundaries do not move
// when another slider changes the exposure. Cache the soft masks in tables.
const toneBands = Array.from({length:256}, (_, i) => {
 const x=i/255
 return [1-smooth(x/.27), smooth(x/.24)*(1-smooth((x-.24)/.34)),
         smooth((x-.42)/.34)*(1-smooth((x-.76)/.24)), smooth((x-.73)/.27)]
})
function toneOffsets(a){
 if(!(a.Blacks||a.Shadows||a.Highlights||a.Whites))return null
 return Float32Array.from(toneBands,([black,dark,light,white])=>
   black*.3*a.Blacks+dark*.52*a.Shadows+light*.52*a.Highlights+white*.3*a.Whites)
}
function noiseAt(index){
 let seed=Math.imul(index+5381,0x9e3779b1)
 seed=Math.imul(seed^(seed>>>16),0x21f0aaad)
 return ((seed^(seed>>>15))>>>0)/4294967296-.5
}
function exposureRoll(v,gain){
 if(gain<=1)return v*gain
 const knee=177+32/gain, light=v*gain
 if(light<knee)return light
 const top=255-knee
 // The softness must vanish continuously as the gain approaches one.
 const range=top*Math.min(1,(gain-1)*5)
 const shoulder=255-range
 return light<=shoulder?light:shoulder+range*(1-Math.exp((shoulder-light)/range))
}
// Compare candidates against this image's tonal distribution. Preserve
// intentional night shots and bright scenes instead of normalizing every mean.
function optimize(p,im){
 const original=quality(im,im),[gamma,contrast,sat,temp]=vision.net
 const mono=p.mono,room=1-p.night*.83, [black,low,,mid,,high,white]=p.qs
 const dark=unit((67-low)/67)*room, hot=unit((high-176)/70)
 const portrait=p.face>.45||vision.faces>0||vision.neural&&vision.counts[0]>.1
 const bright=1-p.keyLight*.8
 const target={
  mean:mix2(original.mean,124,.45*room*bright*p.signal),
  sd:mix2(original.sd,clamp(original.sd+7,43,71),p.signal*.82),
  color:original.color+mono*clamp((65-original.color)*.44,-5,16)
 }
 const seed={...defaults,Intensity:100,
   Exposure:Math.round(clamp(gamma*27,-14,15)*room*p.signal),
   Contrast:Math.round(contrast*21*p.signal),Saturation:Math.round(sat*23*mono),
   Warmth:Math.round(temp*19*room*mono),
   Shadows:Math.round(dark*(portrait?14:9)*p.signal),
   Highlights:-Math.round(hot*(white>240?17:9)*p.signal),
   Blacks:-Math.round(unit((black-11)/38)*12*p.signal),
   Vibrance:Math.round(unit((53-original.color)/50)*mono*18)}
 // Re-use the scene basis for every trial. Score the rendered pixels, including
 // subject masks, to catch changes to faces and clipped color channels.
 im.cacheable=true
 let best,score=-Infinity,tried=0
 const seen=new Set()
 function test(a){
  const key=JSON.stringify(a)
  if(seen.has(key))return
  seen.add(key);tried++
  p.blendBase=a
  let q=quality(finish(im,p,a),im)
  let v=q.entropy*1.6+Math.min(q.texture,original.texture*1.35)*.115
     -Math.abs(q.mean-target.mean)*.067-Math.abs(q.sd-target.sd)*.056
     -Math.max(0,q.clip-original.clip)*32-Math.max(0,q.crush-original.crush)*45
     -q.shift*(portrait?.092:.045)-Math.abs(q.color-target.color)*.039
     -.009*(Math.abs(a.Exposure)+Math.abs(a.Saturation)+Math.abs(a.Warmth))
  v-=vision.preserve*(a.Intensity*.009+Math.abs(q.mean-original.mean)*.15+Math.abs(q.color-original.color)*.07)
  if(v>score){score=v;best=a}
 }
 test({...defaults,Intensity:100})
 test(seed)
 test({...seed,Exposure:0,Warmth:0,Contrast:0,Saturation:0})
 const trials=[
  ['Exposure',Math.round((6+5*p.dark)*room*bright*p.signal)],
  ['Contrast',Math.round((6+7*p.flat)*(1-.6*p.grain)*p.signal)],
  ['Shadows',Math.round((7+10*dark)*room*p.signal)],
  ['Highlights',Math.round((7+12*hot)*p.signal)],
  ['Saturation',Math.round(9*mono)],
  ['Warmth',Math.round(7*mono*room)]
 ]
 for(let [key,step] of trials){
  if(!step)continue
  let from=best
  for(let direction of [-1,1])test({...from,[key]:from[key]+step*direction})
 }
 // Search joint light/color variations around the best individual corrections.
 const center=best
 for(let n=0;n<24;n++){
  let candidate={...center}
  for(let j=0;j<trials.length;j++){
   const [key,magnitude]=trials[j]
   candidate[key]=limitSetting(key,center[key]+magnitude*.87*Math.sin((n+1)*(j+1)*2.39996))
  }
  candidate.Intensity=[100,88,72,56][n%4]
  test(candidate)
 }
 if(vision.preserve>.36||p.signal<.05)for(const amount of [0,25,50,75])test({...defaults,Intensity:amount})
 p.tried=tried
 p.base=best
 for(let key in best)p.start.values[key]=limitSetting(key,p.start.values[key]+best[key]-(key==='Intensity'?100:0))
 p.blendBase={...p.start.values}
 p.result=analyze(finish(im,p,p.start.values))
 p.pal=p.result.pal;p.name='Auto grade'
 return p
}
function limitSetting(key,n){
 return clamp(Math.round(n),['Intensity','Fade','Grain','Vignette'].includes(key)?0:-100,100)
}
// Two independent interpretations retain the photo's fitted tone curve,
// light maps, local hue measurements and learned corrections.
function interpretations(p,im){
 const low=p.dark,soft=p.flat,skin=vision.faces||vision.tag==='Portrait',sat=p.mono
 const directions=[
  ['Film depth',{Contrast:10+7*soft,Blacks:-9,Shadows:-8+10*low,Highlights:-9,
      Warmth:(skin?4:7)*sat,Vibrance:10*sat,Clarity:skin?3:11,Vignette:16},1.85],
  ['Soft light',{Exposure:Math.round(6*(1-p.keyLight)),Contrast:-10,Shadows:11,Highlights:-14,
      Warmth:-4*sat,Saturation:-10*sat,Fade:13,Clarity:-8},.48]
 ]
 return directions.map(([name,change,tint])=>{
  let start={values:{...p.start.values,Intensity:100},total:p.start.total}
  for(let k in change)start.values[k]=limitSetting(k,start.values[k]+change[k])
  let look={...p,name,tint:p.tint*tint,start,blendBase:{...start.values}}
  look.result=analyze(finish(im,look,start.values));look.pal=look.result.pal
  return look
 })
}
