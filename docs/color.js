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
function preferenceModel(p){
 const model={},context=p.context||[]
 let total=0
 for(const row of Array.isArray(taste?.pairs)?taste.pairs:[]){
  if(row?.features?.length!==p.features.length||context.length!==row.context?.length||!row.delta)continue
  const dist=p.features.reduce((a,x,i)=>a+(x-row.features[i])**2,0)+
    .45*context.reduce((a,x,i)=>a+(x-row.context[i])**2,0)
  const weight=Math.exp(-3*dist)
  if(!(weight>.035))continue
  total+=weight
  for(const k of Object.keys(defaults))if(Number.isFinite(row.delta[k]))
   model[k]=(model[k]||0)+weight*clamp(row.delta[k],-1,1)
 }
 const coeff=Object.entries(model).map(([k,v])=>[k,v/(1.25+total)])
 return {total,score:a=>coeff.reduce((s,[k,v])=>s+v*Math.tanh((a[k]-defaults[k])/13),0)}
}
function optimize(p,im){
 const pref=preferenceModel(p)
 p.preferences=pref.total
 const original=quality(im,im),[gamma,contrast,sat,temp]=vision.net
 const mono=p.mono,room=1-p.night*.83, [black,low,,mid,,high,white]=p.qs
 const dark=unit((67-low)/67)*room, hot=unit((high-176)/70)
 const portrait=vision.portrait||(!vision.neural&&!vision.faces&&p.face>.45&&!p.night)
 const bright=1-p.keyLight*.8
 const sound=unit((original.merit-.27)*2)*(1-p.flat*.65)
 // Let Auto do more when there is clear evidence of underexposure,
 // backlighting, washed-out contrast or a learned preference.
 const need=Math.max(smooth((150-p.span)/85),smooth((91-mid)/45)*room,vision.dim||0,
   unit(Math.abs(gamma)*3+Math.abs(contrast)),unit(pref.total*.4))
 // If contrast is healthy and color is weak, try restoring chroma without
 // pulling high-key or low-key photos toward middle gray.
 const muted=mono*smooth((53-original.color)/33)*smooth((p.span-110)/77)*(1-need*.8)
 const target={
  mean:mix2(original.mean,124,.45*room*bright*p.signal*(1-muted*.88)),
  sd:mix2(original.sd,clamp(original.sd+7,43,71),p.signal*.82*(1-muted*.8)),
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
  v+=4.6*(q.merit-original.merit)+.82*pref.score(a)
  v-=muted*(.1*Math.abs(q.mean-original.mean)+.09*Math.abs(q.sd-original.sd)+.065*Math.abs(q.color-target.color))
  v-=sound*(Math.abs(q.mean-original.mean)*.056+Math.abs(q.sd-original.sd)*.043+Math.abs(q.color-original.color)*.038)
  const margin=2+6*need+3*(1-sound)
  v-=(1-need)*(.028*q.change+.18*Math.max(0,q.change-margin)+.11*Math.max(0,Math.abs(q.mean-original.mean)-6))
  // A restrained edit can improve local light without materially shifting
  // global values. Reserve an untouched frame for low-signal or risky edits.
  v+=.46*p.signal*(1-vision.preserve*.8)*Math.min(1,q.change/2.4)
  v-=vision.preserve*(a.Intensity*.004+Math.abs(q.mean-original.mean)*.08+Math.abs(q.color-original.color)*.044)
  if(v>score){score=v;best=a;p.fitGain=q.merit-original.merit}
 }
 test({...defaults,Intensity:100})
 test(seed)
 test({...seed,Exposure:0,Warmth:0,Contrast:0,Saturation:0})
 if(muted>.1){
  const amount=clamp(Math.round(muted*55+sat*23),10,58)
  for(const strength of [24,44,68]){
   test({...defaults,Intensity:strength,Vibrance:amount,Saturation:Math.round(amount*.24)})
  }
 }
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
 for(const amount of [0,9,18,36,60,80]){
  test({...defaults,Intensity:amount})
  if(amount)test({...center,Intensity:amount})
 }
 p.tried=tried
 p.base=best
 for(let key in best)p.start.values[key]=limitSetting(key,p.start.values[key]+best[key]-(key==='Intensity'?100:0))
 // Only scale Auto's contribution. Keep learned offsets at their chosen strength.
 p.blendBase={...p.base}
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
 const low=p.dark,soft=p.flat,skin=vision.portrait,sat=p.mono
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
