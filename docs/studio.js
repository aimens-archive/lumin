let vision,refBase,historyList=[],future=[],queue=[],fileIndex=0,activeLut=null,chain=Promise.resolve(),batching=false
const initial=()=>({layers:[],heals:[],Relight:0,Separation:0,Sharpen:0,Bloom:0,Halation:0,Diffusion:0,Denoise:0,Angle:0,Lens:0,Mix:100,lab:newLab(),zones:regions.map(()=>0)})
let fx=initial()
// Patch pixels are immutable. Share them across undo states.
function copyFX(state){
 return {...structuredClone({...state,heals:[]}),heals:[...(state.heals||[])]}
}
function resetGradeFx(){
 return {...initial(),layers:fx.layers||[],heals:fx.heals||[]}
}
const snapshot=()=>({p:current,a:{...adj},fx:copyFX(fx),lut:activeLut,auto:automatic,caption:$('interpreted').textContent})
function remember(){
 if(!source||batching||$('stage').classList.contains('working'))return
 historyList.push(snapshot());if(historyList.length>30)historyList.shift()
 future=[];historyButtons()
}
function historyButtons(){$('undo').disabled=!historyList.length;$('redo').disabled=!future.length}
function restore(from,to){
 if(!from.length||$('stage').classList.contains('working'))return
 to.push(snapshot());let last=from.pop();$('interpreted').textContent=last.caption;fx=last.fx;activeLut=last.lut;enableAuto(last.auto);choose(last.p);Object.assign(adj,last.a);syncFx();sliders();historyButtons()
}
function rotation(w,h){
 let a=fx.Angle*Math.PI/180
 return [a,Math.cos(a)+Math.abs(Math.sin(a))*Math.max(w/h,h/w)]
}
function rotateCanvas(c){
 if(!fx.Angle)return c
 let out=document.createElement('canvas'),w=out.width=c.width,h=out.height=c.height,ctx=out.getContext('2d'),[a,z]=rotation(w,h)
 ctx.translate(w/2,h/2);ctx.rotate(a);ctx.scale(z,z);ctx.drawImage(c,-w/2,-h/2);return out
}
function parseCube(text){
 let size,data=[],low=[0,0,0],high=[1,1,1]
 for(let row of text.split(/\r?\n/)){
  let line=row.split('#')[0].trim()
  if(!line||/^TITLE/i.test(line))continue
  let [key,...values]=line.split(/\s+/)
  if(key==='LUT_3D_SIZE'){size=+values[0];if(!Number.isInteger(size)||size<2||size>65)throw Error('Choose a 3D LUT between 2 and 65 points per axis.')}
  else if(key==='DOMAIN_MIN')low=values.map(Number)
  else if(key==='DOMAIN_MAX')high=values.map(Number)
  else {let rgb=[key,...values].map(Number);if(rgb.length!==3||!rgb.every(Number.isFinite))throw Error('Use a standard 3D .cube file.');data.push(...rgb)}
 }
 if(data.length!==size**3*3||low.length!==3||high.length!==3||!low.every((x,i)=>Number.isFinite(high[i]-x)&&high[i]>x))throw Error('Invalid LUT dimensions or domain.')
 return {size,data:new Float32Array(data),low,high}
}
function applyCube(data,i,lut,t){
 let {size:n,data:L,low,high}=lut
 let ax=unit((data[i]/255-low[0])/(high[0]-low[0]))*(n-1),ay=unit((data[i+1]/255-low[1])/(high[1]-low[1]))*(n-1),az=unit((data[i+2]/255-low[2])/(high[2]-low[2]))*(n-1)
 let x=Math.min(n-2,ax|0),y=Math.min(n-2,ay|0),z=Math.min(n-2,az|0),j=3*(x+n*(y+n*z)),s=3*n,d=s*n
 for(let k=0;k<3;k++,j++)data[i+k]=mix2(data[i+k],255*mix2(interpolate(L,j,j+3,j+s,j+s+3,ax-x,ay-y),interpolate(L,j+d,j+d+3,j+d+s,j+d+s+3,ax-x,ay-y),az-z),t)
}
function effectiveAdjustments(p,a){
 // Scale the fitted recipe with its intensity. Independent manual changes
 // remain available even with the automatic correction dialed all the way down.
 if(p.adaptive&&p.blendBase&&a.Intensity!==100){
  const scale=1-a.Intensity/100
  a={...a}
  for(let k in p.blendBase)if(k!=='Intensity')a[k]=clamp(a[k]-p.blendBase[k]*scale,['Fade','Grain','Vignette'].includes(k)?0:-100,100)
 }
 return a
}
function renderBase(im,p,a=adj,offset=0,total=im.height,globalOnly=false){
 a=effectiveAdjustments(p,a)
 let rendered=grade(im,p,a,offset,total),o=rendered.data,d=im.data,V=vision
 if(!V)return rendered
 const cached=im.regionData&&im.areas&&im.regionsFor===V
 const maps=im.cacheable?(im.regionData??=new Float32Array(d.length)):null
 const areas=im.cacheable?(im.areas??=new Float32Array(d.length/2)):null
 const keyLight=(fx.Relight||0)*.01+(p.adaptive?(p.keyFill||0)*a.Intensity*.01:0)
 const separation=(fx.Separation||0)*.01+(p.adaptive?(p.separation||0)*a.Intensity*.01:0)
 let amount=a.Intensity/100,reference=p.match?matchTable(p.match,refBase):null
 const illumination=!globalOnly&&reference&&amount?lightCorrections(p,V):null
 const areasRGB=!globalOnly&&reference&&amount?regionCorrections(p,V):null
 const selected=fx.lab.local.map((v,i)=>[i,...v]).filter(a=>a.slice(1).some(Boolean))
 let zones=fx.zones.map((v,i)=>[i,v]).filter(([,v])=>v)
 if(!keyLight&&!separation&&!fx.Sharpen&&!fx.lab.stock&&!selected.length&&!a.Clarity&&!reference&&!activeLut&&!zones.length&&!fx.Denoise&&!fx.Halation&&!fx.Diffusion&&!fx.Bloom&&!fx.Lens){
  if((!p.adaptive&&(!fx.lab.protect||p.sat===0))||!amount)return rendered
 }
 if(maps&&!globalOnly)im.regionsFor=V
 let grain=reference&&!globalOnly&&p.parts?.grain!==false?clamp((p.match.at(-1)-refBase.at(-1))*1.5,0,10)*amount:0
 for(let i=0;i<o.length;i+=4){
  let r=d[i],g=d[i+1],b=d[i+2],y=lum(r,g,b),v=lum(o[i],o[i+1],o[i+2])
  if(reference){
   let shade=p.parts?.tone===false?0:amount*.77*(reference.table[Math.round(y)]-Math.round(y))
   let idx=Math.atan2(.866*(g-b),r-(g+b)/2)*6/Math.PI+12,k=idx|0,t=idx-k
   let m=reference.colors[k%12],n=reference.colors[(k+1)%12],protect=p.parts?.color===false?0:1-.65*complexion(r,g,b)
   let sat=amount*protect*(mix2(m[0],n[0],t)-1),turn=amount*protect*mix2(m[1],n[1],t)*.577
   if(grain)shade+=grain*noiseAt((i>>2)+offset*im.width)
   o[i]+=shade+(r-y)*sat+(b-g)*turn;o[i+1]+=shade+(g-y)*sat+(r-b)*turn;o[i+2]+=shade+(b-y)*sat+(g-r)*turn
  }
  if(!globalOnly){
   let n=i/4,xx=(n%im.width+.5)/im.width,yy=((n/im.width|0)+offset+.5)/total
   let sample
   if(!cached||zones.length||selected.length||areasRGB||keyLight||separation){
    let x=clamp(xx*V.w-.5,0,V.w-1),z=clamp(yy*V.h-.5,0,V.h-1),l=x|0,u=z|0,j=u*V.w+l,k=j+(l<V.w-1),h=j+(u<V.h-1)*V.w,m=h+k-j
    sample=map=>interpolate(map,j,k,h,m,x-l,z-u)
   }
   let lift,delta,glow,light,skinGuard,warm
   if(cached){
    lift=maps[i];delta=maps[i+1];glow=maps[i+2];light=maps[i+3];warm=areas[i/2];skinGuard=areas[i/2+1]
   }else{
    light=sample(V.maps[5]);delta=sample(V.soft)-y;glow=sample(V.glow)
    lift=(p.adaptive||maps)?sample(V.lift):0
    warm=sample(V.warmth);skinGuard=sample(V.guard)
    if(maps){areas[i/2]=warm;areas[i/2+1]=skinGuard;maps[i]=lift;maps[i+1]=delta;maps[i+2]=glow;maps[i+3]=light}
   }
   if(areasRGB){
    const sky=sample(V.maps[2]),plants=sample(V.maps[3]),water=sample(V.maps[4])
    const bg=unit(sample(V.maps[7])-skinGuard-sky-plants-water)
    const shade=smooth((106-y)/88)*(1-skinGuard)
    const scale=amount*smooth(y/32)*smooth((255-y)/38)
    for(let c=0;c<3;c++)o[i+c]+=scale*(skinGuard*areasRGB[0][c]+sky*areasRGB[1][c]+plants*areasRGB[2][c]+water*areasRGB[3][c]+bg*areasRGB[4][c]+shade*areasRGB[5][c])
   }
   if(illumination){
    const lo=smooth((139-y)/98),hi=smooth((y-113)/99)
    const weight=amount*(1-skinGuard*.85)*smooth(y/32)*smooth((255-y)/36)
    for(let c=0;c<3;c++)o[i+c]+=weight*(lo*illumination[0][c]+(1-lo-hi)*illumination[1][c]+hi*illumination[2][c])
   }
   if(reference)v=lum(o[i],o[i+1],o[i+2])
   let correction=p.adaptive?amount*lift*(p.localWeight??1):0
   if(keyLight&&V.relight)correction+=keyLight*sample(V.relight)
   if(separation&&V.near)correction+=separation*(sample(V.near)-.46)*48*smooth(y/36)*smooth((255-y)/54)
   let heat=p.adaptive?amount*warm*(p.localWeight??1):0
   let localS=0
   for(let a=0;a<selected.length;a++){
    let [channel,w,s,c]=selected[a],weight=sample(V.maps[channel])
    heat+=weight*w*.48;localS+=s*.01*weight;correction+=weight*c*.006*(v-120)
   }
   if(heat||localS){
    o[i]+=heat+(o[i]-v)*localS;o[i+1]+=(o[i+1]-v)*localS;o[i+2]+=-heat+(o[i+2]-v)*localS
   }
   if(amount&&fx.lab.protect&&(p.adaptive||p.match||p.sat!==0)&&!p.monochrome){
    const safe=skinGuard*fx.lab.protect*.01
    if(safe>.01){
     const over=unit((Math.max(Math.abs(o[i]-o[i+2]-r+b),Math.abs(2*o[i+1]-o[i]-o[i+2]-2*g+r+b)*.7)-6)/29)*safe*(1-Math.min(1,Math.abs(a.Saturation)/80))
     if(over>0){
      o[i]=mix2(o[i],v+r-y,over);o[i+1]=mix2(o[i+1],v+g-y,over);o[i+2]=mix2(o[i+2],v+b-y,over)
     }
    }
   }
   for(let a=0;a<zones.length;a++)correction+=sample(V.maps[zones[a][0]])*zones[a][1]*.85
   let autoNoise=p.adaptive?amount*p.grain*.48:0
   let denoise=(fx.Denoise*.0014+autoNoise)*smooth(1-Math.abs(delta)/30)
   let diff=delta*fx.Diffusion*.0026+delta*denoise-clamp(delta,-28,28)*a.Clarity*.0075*(1-.62*complexion(r,g,b))
   if(fx.Denoise||fx.Sharpen)fineDetail(im,o,i,y,fx.Denoise*.01,(fx.Sharpen||0)*.01)
   let halo=(fx.Halation+(fx.lab.stock===2?fx.lab.amount*.28:0))*.68*Math.max(0,glow-light),edge=((xx-.5)**2+(yy-.5)**2)
   let base=correction*(.25+.75*4*(v/255)*(1-v/255))+diff+glow*fx.Bloom*.53-fx.Lens*edge*edge*1.45
   o[i]+=base+halo+fx.Lens*edge*.23;o[i+1]+=base+halo*.26;o[i+2]+=base-fx.Lens*edge*.18
  }
  if(activeLut)applyCube(o,i,activeLut,fx.Mix/100)
 }
 return rendered
}
function downloadBlob(blob,name){
 let a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),60000)
}
function exportCube(){
 if(!source)return
 let n=33,img=new ImageData(n*n,n)
 for(let k=0;k<n**3;k++)img.data.set([k%n*255/(n-1),Math.floor(k/n)%n*255/(n-1),Math.floor(k/n/n)*255/(n-1),255],4*k)
 let pp=current.adaptive?{...current,layers:[new Float32Array([1]),new Float32Array([0]),new Float32Array([1]),new Float32Array([0])],w:1,h:1,faceLift:0}:current
 let save=automatic
 if(!pp.adaptive)automatic=false
 let data
 try{data=finish(img,pp,{...adj,Grain:0,Vignette:0},0,n,true).data}finally{automatic=save}
 let lines=['TITLE "Lumin global color approximation"','LUT_3D_SIZE 33']
 for(let i=0;i<data.length;i+=4)lines.push([0,1,2].map(j=>(data[i+j]/255).toFixed(6)).join(' '))
 downloadBlob(new Blob([lines.join('\n')]),'Lumin.cube')
}
function syncFx(changed){
 if(!changed&&typeof syncLab==='function')syncLab()
 for(let el of document.querySelectorAll('[data-fx]')){
  if(changed&&changed!==el)continue
  let key=el.dataset.fx;el.value=key.startsWith('z')?fx.zones[+key.slice(1)]:(fx[key]??0)
  el.previousElementSibling.querySelector('output').textContent=el.value+(key==='Angle'?'°':'')
  el.style.setProperty('--x',100*(el.value-el.min)/(el.max-el.min)+'%')
 }
 $('lutName').textContent=activeLut?.name||'No LUT applied';$('clearLut').hidden=!activeLut
 $('MixRow').hidden=!activeLut
}
function addFx(parent,key,name,min=0,max=100,step=1){
 let el=document.createElement('label');el.id=key+'Row'
 el.innerHTML='<div class=row>'+name+'<output></output></div><input type=range style="--fill:#c6d0be" aria-label="'+name+'" data-fx="'+key+'" min="'+min+'" max="'+max+'" step="'+step+'">'
 $(parent).append(el);let slider=el.lastElementChild
 slider.oninput=()=>{if(key.startsWith('z'))fx.zones[+key.slice(1)]=+slider.value;else fx[key]=+slider.value;syncFx(slider);render()}
}
function autoAngle(v){
 return ['Waterside','Open sky','Green landscape'].includes(v.tag)&&Math.abs(v.angle)<=4?v.angle:0
}
function setScene(){
 $('mapPreview').value=''
 $('maskImage').hidden=true
 $('sceneName').textContent=vision.tag
 if($('sceneChip'))$('sceneChip').textContent=vision.tag
 $('detect').textContent=(vision.faces?vision.faces+' face regions protected. ':'')+(vision.objects?.length?'Detected '+vision.objects.join(', ')+'. ':'')+(vision.semantic?'Masks combine scene labels with color and position.':'Region masks use available face, color and position estimates.')
 $('suggestion').textContent=vision.tip
 $('level').textContent=vision.angle?'Straighten '+vision.angle+'°':'No clear tilt detected'
 $('level').disabled=!vision.angle
 regions.forEach((r,i)=>{$('z'+i+'Row').title=Math.round(vision.counts[i]*100)+'% estimated coverage'})
}
// Parse clauses separately so a request about the sky cannot tint a face.
// A direction changes only the requested controls. Exact look names and Auto
// explicitly start from a new base. All actions share one undo step.
function parseDirection(text,V){
 const phrases=text.toLowerCase().normalize('NFD').replace(/\p{Diacritic}/gu,'')
  .replace(/black (?:and|&) white|noir et blanc|b&w/g,'monochrome')
  .replace(/teal (?:and|&) orange/g,'teal shadows, orange highlights')
  .replace(/hautes lumieres/g,'highlights')
  .replace(/monochrome grain high key/g,'monochrome, grain, high key')
  .replace(/\b(?:a little|a bit|un peu|legerement)\b/g,'slightly')
  .replace(/\b(?:do not|don['’]t|pas de|without|sans)\b/g,'no')
  .replace(/([a-z])\s+(?=no |keep |preserve |avoid )/g,'$1, ')
  .split(/\s*(?:[,;.!]|\b(?:and|but|then|with|et|mais|puis|avec)\b)\s*/).filter(Boolean)
 const labels=[],skipped=[],adjust={},effects={},local={},zones={},wheels={}
 let protect=false,reset=false
 const aliases=[/\b(person|people|subject|sujet)\b/,/\b(skin|peau)\b/,/\b(sky|skies|ciel)\b/,
  /\b(trees?|foliage|grass|greens|verdure|arbres)\b/,/\b(sea|water|ocean|mer|eau)\b/,
  /\b(lights|lamps|lumieres)\b/,/\b(clothes|clothing|outfit|vetements)\b/,
  /\b(background|backdrop|arriere.plan|fond)\b/,/\b(faces?|visage)\b/]
 for(const part of phrases){
  const t=part.trim()
  if(!t)continue
  const strength=/slight|gently|subtl|touch|softly/.test(t)?.45:/very|much|strong|deeply|tres|beaucoup/.test(t)?1.55:1
  const negate=/\b(no|avoid|never|skip|not)\b/.test(t)
  const lower=/\b(less|decrease|reduce|lower|softer|moins|redui\w*)\b/.test(t)
  const i=aliases.findIndex(r=>r.test(t))
  let hit=false
  const put=(key,n)=>{
   hit=true
   const map=key in defaults?adjust:effects
   map[key]=negate?0:Math.round(n*strength*(lower?-1:1))
  }
  const warmth=/cool|cold|icy|froid|bleu|blue|teal|cyan/.test(t)?-1:/warm|golden|amber|chaud|dore|orange/.test(t)?1:0
  const light=/dark|dim|deepen|assombr|fonc/.test(t)?-1:/bright|lighten|lift|open|eclair|clair|lumine/.test(t)?1:0
  const saturation=/muted|desatur|faded|dull|ternes/.test(t)?-1:/saturat|vivid|vibran|punch|colou?rful|intense/.test(t)?1:0
  const sign=negate?0:strength*(lower?-1:1)
  if(i>=0){
   if((i===1||i===8)&&/keep|preserv|protect|natural|realistic|naturel|proteg/.test(t)){
    protect=true;hit=true
   }else if(warmth||light||saturation||/contrast/.test(t)){
    hit=true
    if(light)zones[i]=Math.round(light*sign*(i===8?19:26))
    const moves=local[i]??=[]
    if(warmth)moves[0]=Math.round(warmth*sign*26)
    if(saturation)moves[1]=Math.round(saturation*sign*24)
    if(/contrast/.test(t))moves[2]=Math.round(sign*22)
   }
   if(hit&&V?.counts?.[i]<.003)skipped.push('Check the '+regions[i].toLowerCase()+' mask')
  }else{
   const band=/shadow|ombres/.test(t)?'Shadows':/highlight|hautes lumieres/.test(t)?'Highlights':
    /\bblacks?\b/.test(t)?'Blacks':/\bwhites?\b/.test(t)?'Whites':null
   if(band||/midtone|tons moyens/.test(t)){
    const tame=/recover|restore|tame|soften|protect/.test(t)
    const tint=/teal|cyan/.test(t)?[-24,2]:/magenta|pink|rose/.test(t)?[15,-18]:
     /violet|purple/.test(t)?[5,-22]:/green|vert/.test(t)?[-12,19]:
     /\b(red|rouge)\b/.test(t)?[21,0]:warmth<0?[-15,-16]:warmth>0?[22,13]:null
    if(tint){
     const wheel=band==='Shadows'||band==='Blacks'?0:band?2:1
     wheels[wheel]=tint.map(x=>Math.round(x*sign*(wheel===1&&V?.portrait?.5:1)))
     hit=true
    }
    if(!tint||tame||light)put(band||'Exposure',(light||(tame&&band==='Highlights'?-1:1))*(band?22:10))
   }else if(/monochrome/.test(t)){
    if(!negate){adjust.Saturation=-100;adjust.Warmth=0;adjust.Tint=0;hit=true}
   }else{
    if(/nostalg|vintage|retro|analog|35mm/.test(t)){put('Fade',14);put('Grain',15);put('Warmth',9);put('Lens',17);put('Halation',26)}
    if(/cinema|movie|dramatic|moody|filmique/.test(t)){put('Contrast',V?.portrait?10:16);put('Vignette',20);put('Halation',16)}
    if(/noir|gloom|melanchol|night|nuit/.test(t)){put('Exposure',V?.tag?.includes('Night')?-5:-14);put('Saturation',-14);put('Contrast',12);put('Vignette',24)}
    if(/airy|pastel|high key/.test(t)){put('Exposure',12);put('Contrast',-10);put('Fade',8)}
    if(/dream|soft\b|hazy|romantic|glow|reve|doux/.test(t)){put('Contrast',-7);put('Diffusion',36);put('Bloom',30)}
    if(/summer|italy|italian|sunset|sunny|coucher/.test(t)){put('Warmth',19);put('Exposure',4);put('Bloom',17)}
    if(/\brain\w*/.test(t)){put('Warmth',-14);put('Saturation',-9)}
    if(warmth)put('Warmth',warmth*(V?.portrait?15:22))
    if(light||/exposure|exposition/.test(t))put('Exposure',(light||1)*12)
    if(saturation)put(/vibran/.test(t)?'Vibrance':'Saturation',saturation*22)
    if(/contrast/.test(t))put('Contrast',16)
    if(/grain|gritty/.test(t))put('Grain',24)
    if(/denoise|noise|clean|bruit/.test(t)){put('Denoise',45);adjust.Grain=0}
    if(/clarity|crisp/.test(t))put('Clarity',21)
    if(/sharpen|detail|nettet/.test(t))put('Sharpen',32)
    if(/depth|separation|profondeur/.test(t))put('Separation',34)
    if(/vignett/.test(t))put('Vignette',24)
    if(/relight|sculpt/.test(t))put('Relight',28)
    if(/neutral|natural|realistic|naturel|\bauto\b/.test(t)&&!negate){reset=true;hit=true}
   }
  }
  if(hit)labels.push(t)
  else skipped.push('Unrecognized · '+t)
 }
 return {labels,skipped,adjust,effects,local,zones,wheels,protect,reset}
}
function lookByText(text){
 if(!source)return
 if(typeof smartRequest==='function'&&webEnhance&&smartRequest(text))return openIntelligence(text)
 const x=text.trim().toLowerCase()
 const p=[...custom,...(typeof filmChoices==='function'?filmChoices():presets)].find(p=>p.name&&x.split(/[,;.!]/).some(t=>t.trim()===p.name.toLowerCase()))||
   (/japan|tokyo|neon|cyberpunk/.test(x)?recipes[5]:/kodak|portra\b/.test(x)?recipes[8]:/fuji|velvia/.test(x)?recipes[2]:null)
 const plan=parseDirection(text,vision)
 if(!plan.labels.length&&!p)return notify('Try “lift shadows, cooler sky, no grain”.')
 remember()
 if(p||plan.reset){
  fx=plan.reset?initial():resetGradeFx();activeLut=null;enableAuto(true)
  if(!p&&!picks[0]?.adaptive)recommend()
  choose(p||picks[0])
 }
 for(const [k,v] of Object.entries(plan.adjust))adj[k]=limitSetting(k,v)
 for(const [k,v] of Object.entries(plan.effects))fx[k]=clamp(v,k==='Relight'||k==='Separation'?-100:0,100)
 for(const [i,values] of Object.entries(plan.local))values.forEach((v,k)=>fx.lab.local[i][k]=clamp(v,-100,100))
 for(const [i,v] of Object.entries(plan.zones))fx.zones[i]=clamp(v,-100,100)
 for(const [i,v] of Object.entries(plan.wheels))fx.lab.wheels[i]=v
 if(plan.protect)fx.lab.protect=100
 syncFx();sliders()
 $('interpreted').textContent=['Applied '+[p?.name,...plan.labels].filter(Boolean).join(' · '),...plan.skipped.filter(t=>!p||!t.includes(p.name.toLowerCase()))].join(' · ')
}
let duelIndex=0
function duel(){
 if(!source)return
 if(!current.adaptive){remember();recommend()}
 const options=[{Warmth:16,Saturation:5},{Contrast:12,Shadows:-9,Blacks:-6},{Vibrance:16,Saturation:7},
  {Exposure:9,Highlights:-6},{Tint:10,Warmth:-5},{Shadows:13,Whites:-8,Contrast:-5}]
 const change=options[duelIndex++%options.length],base={...adj}
 const pair=[-1,1].map(sign=>{
  const a={...base}
  for(let [key,n] of Object.entries(change))a[key]=limitSetting(key,base[key]+sign*n)
  return a
 })
 if(Math.random()<.5)pair.reverse()
 dialog('Which do you prefer?','Choose a version to teach Lumin your taste for similar photos.','<div id=pair class=blind></div>','Keep current edit',async()=>{})
 for(let [i,a] of pair.entries()){
  let btn=document.createElement('button'),c=document.createElement('canvas')
  btn.type='button';paint(c,finish(mini,current,a));btn.append(c,i?'B':'A')
  btn.onclick=()=>{
   const delta=Object.fromEntries(Object.keys(change).map(k=>[k,(a[k]-pair[1-i][k])/32]))
   const vote={id:crypto.randomUUID(),features:current.features,context:sceneVector(vision),delta}
   taste.pairs=[vote,...(taste.pairs||[])].slice(0,200)
   let saved=true
   try{localStorage.luminTaste=JSON.stringify(taste)}catch{saved=false;notify('Choice kept for this session.')}
   recentAnalysis.clear()
   remember();Object.assign(adj,a);sliders();render();$('modal').close();describeGrade(current)
   if(saved)notify('Preference saved for similar photos.')
  }
  $('pair').append(btn)
 }
}
async function readFile(f){
 let name=f?.name||''
 if(/\.(dng|cr2|cr3|arw|nef|raf|orf|rw2|pef|srw|nrw|raw)$/i.test(name)){
  const Raw=(await import('./vendor/raw/index.js')).default,raw=new Raw()
  try{
   let timeout
   const work=async()=>{
    const halfSize=/iPhone|iPad/.test(navigator.userAgent)&&!$('fullRaw').checked
    await raw.open(new Uint8Array(await f.arrayBuffer()),{useCameraWb:true,outputColor:1,outputBps:16,halfSize,highlight:2})
    let img=await raw.imageData()
    if(!img?.data||![8,16].includes(img.bits)||img.colors<3)throw Error('Unsupported RAW encoding.')
    const data=img.bits===16?new Uint16Array(img.data.buffer,img.data.byteOffset,img.data.byteLength/2):img.data
    if(data.length<img.width*img.height*img.colors)throw Error('Incomplete RAW file.')
    let frame=new ImageData(img.width,img.height),scale=img.bits===16?1/257:1
    for(let i=0,j=0;i<frame.data.length;i+=4,j+=img.colors){
     frame.data[i]=data[j]*scale;frame.data[i+1]=data[j+1]*scale;frame.data[i+2]=data[j+2]*scale;frame.data[i+3]=255
    }
    let c=document.createElement('canvas');paint(c,frame)
    if(img.bits===16)c.sensor={data,channels:img.colors}
    c.reduced=halfSize;return c
   }
   try{return await Promise.race([work(),new Promise((_,reject)=>timeout=setTimeout(()=>reject(Error('RAW conversion timed out')),45000))])}finally{clearTimeout(timeout)}
  }finally{raw.dispose()}
 }
 try{return await nativeDecode(f)}catch(err){
  if(!/\.hei[cf]$/i.test(name))throw err
  if(!window.heic2any)await loadScript('vendor/heic.js')
  let conversion=await heic2any({blob:f,toType:'image/jpeg',quality:.98})
  return nativeDecode(Array.isArray(conversion)?conversion[0]:conversion)
 }
}
function filesSelected(files){
 if(batching||!files.length)return
 const filesToOpen=Array.from(files)
 openPhoto(filesToOpen[0],filesToOpen)
}
function updateQueue(){
 $('queue').hidden=queue.length<2;$('number').textContent=(fileIndex+1)+' / '+queue.length
 $('earlier').disabled=fileIndex===0;$('later').disabled=fileIndex>=queue.length-1
}
// Group by key and lighting. Keep outliers such as night shots, snow,
// sunsets, and low-color photos away from the ordinary daylight median.
function albumProfile(im){
 const s=analyze(im),sceneInfo=scene(im,s)
 let n=0,r=0,g=0,b=0
 for(let i=0;i<im.data.length;i+=4){
  const d=im.data,y=lum(d[i],d[i+1],d[i+2])
  if(d[i+3]<100||y<52||y>211||Math.max(d[i],d[i+1],d[i+2])-Math.min(d[i],d[i+1],d[i+2])>27)continue
  n++;r+=d[i]-y;g+=d[i+1]-y;b+=d[i+2]-y
 }
 const group=(sceneInfo.night>.48||s.mid<63?'dark':s.mid>182?'high':'day')+
   (s.chroma<9?' mono':s.warm>29?' amber':s.warm< -29?' cool':'')
 return {group,mid:s.mid,span:s.hi-s.lo,color:s.chroma,neutral:n>im.data.length*.012,
  warmth:(r-b)/(n||1),tint:((r+b)*.5-g)/(n||1)}
}
function albumBalance(a,raw,graded,album,mix){
 const group=album.filter(p=>p?.group===raw.group&&Math.abs(p.mid-raw.mid)<75)
 if(group.length<2||!mix)return a
 function correction(k,limit,factor){
  const values=group.filter(p=>!['warmth','tint'].includes(k)||p.neutral).map(p=>p[k]).sort((a,b)=>a-b)
  if(values.length<2)return 0
  const middle=.5*(values[(values.length-1)>>1]+values[values.length>>1])
  const deviation=middle-raw[k]
  // Subtract what Auto already corrected. Do not push past the group.
  const residual=deviation-(graded[k]-raw[k])
  if(residual*deviation<=0)return 0
  return mix*clamp(Math.sign(deviation)*Math.min(Math.abs(deviation),Math.abs(residual))*factor,-limit,limit)
 }
 const out={...a}
 function add(k,delta){out[k]=limitSetting(k,a[k]+delta)}
 add('Exposure',correction('mid',8,.38))
 add('Contrast',correction('span',7,.31))
 if(raw.color>=9){
  add('Vibrance',correction('color',8,.46))
  if(raw.neutral){
   add('Warmth',correction('warmth',7,.65))
   add('Tint',correction('tint',6,.75))
  }
 }
 return out
}
async function batch(){
 if(!window.fflate)await loadScript('vendor/zip.js')

 let entries={},failed=[],total=0
 const match=$('batchMatch').checked,template=snapshot()
 const keep=$('batchKeep').checked
 if(keep)saveSession()
 const balance=Number($('albumBalance').value)*.01,album=[]
 let original={source,stats,vision,refBase,preview,mini,tiny,current,fx,activeLut,automatic}
 batching=true;fx=initial();activeLut=null;automatic=true
 try{
  if(balance)for(let i=0;i<queue.length;i++){
   if($('cancelBatch').checked)break
   $('submit').textContent='Reading light '+(i+1)+' of '+queue.length
   try{
    const img=queue[i]===editingFile?source:await readFile(queue[i])
    album[i]=albumProfile(pixels(img,96))
    if(img!==source&&img.sensor)img.width=1
   }catch{album[i]=null}
  }
  for(let i=0;i<queue.length;i++){
   fx=initial();activeLut=null;automatic=true
   if($('cancelBatch').checked)break
   $('submit').textContent='Grading '+(i+1)+' of '+queue.length
   try{
    let f=queue[i],img=f===editingFile?source:await readFile(f);mini=pixels(img,300);tiny=pixels(img,72)
    let [person,faces]=await Promise.all([personMap(mini),detectFaces(mini,-1)])
    let result=await processPhoto(mini,tiny,person,faces,-1)
    ;({vision,stats,refBase}=result)
    fx.Angle=autoAngle(vision)
    let p=result.grade||optimize(createGrade(mini,stats),tiny),c=document.createElement('canvas'),w=c.width=Math.max(1,Math.round(img.width*Math.min(1,3072/Math.max(img.width,img.height)))),h=c.height=Math.max(1,Math.round(img.height*Math.min(1,3072/Math.max(img.width,img.height)))),ctx=c.getContext('2d',{willReadFrequently:true})
    let settings=p.start.values
    const edited=keep&&sessionEdits.get(f)
    if(edited){
     p=restoreRecipe(edited,p);settings=edited.a;automatic=edited.auto
     fx=structuredClone(edited.fx);activeLut=edited.lut
    }else if(match){
     fx=copyFX(template.fx)
     if(f!==editingFile){fx.layers=[];fx.heals=[]}
     fx.Angle=autoAngle(vision);activeLut=template.lut;automatic=template.auto
     if(template.p.adaptive){
      const list=[p,...interpretations(p,tiny)]
      p=list.find(item=>template.p.direction?item.direction===template.p.direction:item.name===template.p.name)||p
      settings={...p.start.values}
      for(const key in settings)settings[key]=limitSetting(key,settings[key]+template.a[key]-template.p.start.values[key])
     }else{p=template.p;settings=template.a}
    }
    if(!edited&&balance&&album[i]){
     const graded=albumProfile(finish(tiny,p,settings))
     settings=albumBalance(settings,album[i],graded,album,balance)
    }
    if(!edited&&f!==editingFile)delete fx.enhance
    await drawEnhanced(img,c,fx.enhance,vision)
    for(const {row,part} of canvasStrips(ctx,w,h)){
     let buffer
     if(result.grade){
      try{buffer=(await compute({type:'batchPart',token:-1,img:part,offset:row,height:h,recipe:row===0?{p,settings,fx,activeLut,automatic}:null})).img}catch{}
     }
     ctx.putImageData(buffer||finish(part,p,settings,row,h),0,row)
     await new Promise(r=>setTimeout(r,0))
    }
    let blob=await new Promise(r=>cropResult(rotateCanvas(c),fx.enhance?.frame).toBlob(r,'image/jpeg',.94));c.width=1
    let key=(i+1)+'-'+f.name.replace(/\.[^.]+$/,'').replace(/[\/\\]/g,'_')+'.jpg'
    entries[key]=new Uint8Array(await blob.arrayBuffer());total+=blob.size
    if(total>85000000){downloadBlob(new Blob([fflate.zipSync(entries,{level:0})]),'Lumin-through-'+(i+1)+'.zip');entries={};total=0}
   }catch{failed.push(queue[i].name)}
  }
  if(Object.keys(entries).length)downloadBlob(new Blob([fflate.zipSync(entries,{level:0})],{type:'application/zip'}),'Lumin-batch.zip')
  if(failed.length)throw Error('Skipped '+failed.join(', ')+'. Any successful photos were exported.')
 }finally{
  ;({source,stats,vision,refBase,preview,mini,tiny,current,fx,activeLut,automatic}=original)
  batching=false;render()
 }
}
function wireStudio(){
 addFx('lightPanel','Relight','Relight',-100,100)
 addFx('lightPanel','Separation','Depth separation',-100,100)
 addFx('filmPanel','Sharpen','Sharpen')
 for(let key of ['Bloom','Halation','Diffusion','Denoise','Lens','Mix'])addFx(key==='Mix'?'lutPanel':'filmPanel',key,key==='Lens'?'Vintage lens':key==='Mix'?'LUT strength':key)
 addFx('compose','Angle','Straighten',-15,15,.1)
 regions.forEach((label,i)=>addFx('masks','z'+i,label,-100,100))
 $('mapPreview').onchange=e=>{
  let c=$('maskImage'),value=$('mapPreview').value
  c.hidden=value===''
  if(c.hidden||!vision)return
  let mask=value==='near'?vision.near:vision.maps[+value],img=new ImageData(vision.w,vision.h)
  for(let i=0;i<mask.length;i++){let y=vision.Y[i],t=mask[i];img.data.set([y*.32+t*50,y*.32+t*180,y*.32+t*110,255],i*4)}
  paint(c,img)
 }
 $('direction').onsubmit=e=>{e.preventDefault();lookByText($('prompt').value)}
 $('duel').onclick=duel
 $('filmStock').onchange=e=>{if(!e.target.value)return;lookByText(e.target.value);e.target.value=''}
 const grids=[$('grid'),$('compositionGrid')]
 for(const button of grids){
  button.setAttribute('aria-pressed','false')
  button.onclick=()=>{
   const visible=$('guides').hidden
   $('guides').hidden=!visible
   for(const other of grids){
    other.classList.toggle('accent',visible)
    other.setAttribute('aria-pressed',String(visible))
   }
  }
 }
 $('level').onclick=()=>{remember();fx.Angle=vision.angle;syncFx();render()}
 $('readLut').onclick=()=>$('lutFile').click()
 $('lutFile').onchange=async e=>{
  let f=e.target.files[0];e.target.value='';if(!f)return
  try{if(f.size>30000000)throw Error('File too large. Use a 3D LUT up to 65³.');let lut=parseCube(await f.text());remember();activeLut={...lut,name:f.name};fx.Mix=100;syncFx();render()}catch(err){notify(err.message)}
 }
 $('clearLut').onclick=()=>{remember();activeLut=null;syncFx();render()}
 $('writeLut').onclick=exportCube
 $('undo').onclick=()=>restore(historyList,future);$('redo').onclick=()=>restore(future,historyList)
 document.addEventListener('pointerdown',e=>{if(!document.body.classList.contains('placing')&&e.target.matches('input[type=range]'))remember()},true)
 document.addEventListener('keydown',e=>{
  if($('modal').open||$('intelligence')?.open||document.body.classList.contains('placing')||e.target.matches('input[type=text]'))return
  if(e.target.matches('input[type=range]')&&/Arrow|Home|End|Page/.test(e.key))remember()
  if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='z'){e.preventDefault();$(e.shiftKey?'redo':'undo').click()}
 })
 for(let id of ['reset','autoGrade'])$(id).addEventListener('click',remember,true)
 $('strip').addEventListener('click',e=>{if(e.target.closest('button'))remember()},true)
 $('earlier').onclick=()=>{openPhoto(queue[--fileIndex]);updateQueue()}
 $('later').onclick=()=>{openPhoto(queue[++fileIndex]);updateQueue()}
 $('batch').onclick=()=>dialog('Auto grade batch','Match light and color across similar scenes. Each photo still gets its own grade. Daylight and night shots stay separate. Saves a ZIP of JPEGs up to 3072 px. Export individually for AI upscaling.','<label>Album consistency<select id=albumBalance><option value=0>Off · grade independently</option><option value=60 selected>Balanced</option><option value=100>Strong</option></select></label><label class=checkline><input type=checkbox id=batchKeep checked> Keep individual edits</label><label class=checkline><input type=checkbox id=batchMatch> Use this look on remaining photos</label><label class=checkline><input type=checkbox id=cancelBatch style="width:auto"> Stop after current photo</label>','Grade '+queue.length+' photos',batch)
 $('file').onchange=e=>{filesSelected(e.target.files);e.target.value=''}
 stage.ondrop=e=>{e.preventDefault();stage.ondragleave();if(!document.body.classList.contains('placing'))filesSelected(e.dataTransfer.files)}
 historyButtons();syncFx()
 if(location.hostname==='127.0.0.1'&&location.pathname.length>32)$('offline').textContent='Studio and models installed on this iPhone.'
 else if('serviceWorker' in navigator)setTimeout(()=>navigator.serviceWorker.register('offline.js').then(()=>navigator.serviceWorker.ready).then(()=>{$('offline').textContent='Offline copy ready on this device.'}).catch(()=>{$('offline').textContent='Offline caching unavailable in this browser.'}),3500)
}
