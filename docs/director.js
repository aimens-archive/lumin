// Sample original pixels rather than measuring noise on a downsized preview.
// The 96 px tiles start on JPEG block boundaries. Ignore joins between tiles.
function diagnoseDetail(im){
 const {width:w,height:h,data:d}=im,Y=new Float32Array(w*h)
 for(let i=0;i<Y.length;i++)Y[i]=lum(d[4*i],d[4*i+1],d[4*i+2])
 const bins=[],seams=[0,0],samples=[0,0]
 let edges=0,focus=0,valid=0
 for(let row=0;row<h;row+=8)for(let col=0;col<w;col+=8){
  let high=0,n=0
  for(let y=row+1;y<row+8&&y<h-1;y++)for(let x=col+1;x<col+8&&x<w-1;x++){
   const i=y*w+x
   if(d[i*4+3]<180)continue
   valid++
   high+=Math.abs(Y[i]-Y[i-1]-Y[i-w]+Y[i-w-1]);n++
   for(const s of [1,w]){
    const z=(s===1?x:y)+1
    if(z%96===0)continue
    const a=Math.abs(Y[i+s]-Y[i]),b=Math.abs(Y[i]-Y[i-s])
    const seam=+(z%8===0)
    seams[seam]+=Math.min(20,a);samples[seam]++
    if(z%8!==0&&Math.abs(Y[i+s]-Y[i-s])>16){
     edges++;focus+=Math.abs(a-b)/(a+b)
    }
   }
  }
  if(n>24)bins.push(high/(n*1.596))
 }
 bins.sort((a,b)=>a-b)
 const sigma=bins[Math.floor(bins.length*.32)]||0
 const boundary=seams[1]/Math.max(1,samples[1]),interior=seams[0]/Math.max(1,samples[0])
 const block=unit(((boundary-interior)/(interior+1.5)-.16)*1.6)
 const noise=unit((sigma-1.8)/8)*(1-.55*block)
 const blur=edges>Math.max(55,valid*.007)?unit((.395-focus/edges)*5)*(1-noise)*(1-block):0
 const amount=x=>x<.09?0:Math.round(x*100)/100
 return {noise:amount(.86*noise),jpeg:amount(.84*block),blur:amount(.62*blur)}
}
// Keep the original aspect ratio. Avoid cutting through faces or salient
// foreground. Bias the crop toward a nearby third if this improves balance.
function suggestFrame(V){
 const {w,h,maps,Y}=V
 let x=0,y=0,sum=0,face=0,background=0,bgWeight=0
 for(let i=0;i<Y.length;i++){
  const dx=(i%w+.5)/w,dy=(Math.floor(i/w)+.5)/h
  const edges=Math.min(1,Math.abs(Y[i]-V.soft[i])/24)
  const interest=maps[8][i]*6+maps[0][i]*1.4+V.depth[i]+edges*.33
  x+=dx*interest;y+=dy*interest;sum+=interest
  face+=maps[8][i]
  background+=edges*maps[7][i];bgWeight+=maps[7][i]
 }
 x/=sum||1;y/=sum||1
 const busy=unit((background/(bgWeight||1)-.08)*3.8)
 const bias=z=>z<.43?1/3:z>.57?2/3:.5
 const coverage=V.counts[0]
 const margin=V.portrait?clamp(.16-.24*coverage,.04,.14):.075
 if(sum<Y.length*.008||w<40||h<40)return {busy,crop:null}
 for(let trim=margin;trim>=.039;trim-=.025){
  const side=1-trim,left=clamp(x-bias(x)*side,0,trim),top=clamp(y-bias(y)*side,0,trim)
  let lost=0,people=0
  for(let i=0;i<Y.length;i++){
   const xx=(i%w+.5)/w,yy=(Math.floor(i/w)+.5)/h
   if(xx<left||xx>left+side||yy<top||yy>top+side){
    lost+=maps[8][i];people+=maps[0][i]
   }
  }
  if(lost<.002*(face+1)&&people<.04*(coverage*Y.length+1))return {busy,crop:{left,top,side}}
 }
 return {busy,crop:null}
}
function evaluateEnhancement(m){
 ;({vision,stats,refBase,tiny,taste,lessons}=m)
 mini=m.thumb;automatic=true;activeLut=null;fx=initial()
 const p=m.grade||optimize(createGrade(mini,stats),tiny)
 const V=vision,S=stats.scene,detail=diagnoseDetail(m.native)
 const {busy,crop}=suggestFrame(V),focus=V.portrait||V.focus
 const before=quality(tiny,tiny),dim=V.dim||0,dark=unit((98-stats.mid)/75)*(1-S.night*.76)
 const flat=S.flat,pale=unit((54-stats.chroma)/44)*p.mono
 const haze=unit((stats.lo-19)/49)*unit((221-(stats.hi-stats.lo))/80)*(1-p.keyLight)
 const strong=unit((stats.hi-206)/44)
 // Avoid turning a low-key photograph into daylight. Look for agreement
 // between the global model, the endpoint distribution and the midtones.
 const [gamma=0,contrast=0,color=0]=p.recovery||[]
 const shifted=clamp((120-before.mean)/68,-1,1)
 const support=smooth((Math.abs(gamma)-.04)/.26)*(Math.sign(-gamma)===Math.sign(shifted)?1:.2)
 const compressed=smooth((contrast-.07)/.2)
 const weak=smooth((43-stats.chroma)/22)*smooth((p.span-82)/90)*p.mono*(1-compressed)*(1-.4*support)
 const offset=(shifted*(.34+.52*support)-clamp(gamma*2.4,-.78,.78)*support)*
  (1-.73*p.night)*(1-.55*p.keyLight)*(1-.65*flat)*(1-.87*weak)*(1-.9*compressed)
 const rescue=Math.max(weak,unit((color-.03)/.33)*p.mono*(1-flat))
 const need=Math.max(flat,haze,dark,dim,pale*.7,Math.abs(offset),rescue)
 const severity=unit((1-V.preserve)*.53+need*.84)*p.signal
 const protect=V.portrait||V.faces||V.counts[1]>.02
 const notes=[]
 if(dim>.1)notes.push('Lift the backlit subject')
 else if(dark>.24)notes.push('Open dark midtones')
 if(haze>.16)notes.push('Cut through haze')
 else if(flat>.22)notes.push('Restore contrast')
 if(strong>.72)notes.push('Hold bright highlights')
 if(focus&&busy>.17)notes.push('Quiet the background')
 if(pale>.26)notes.push('Bring back muted colors')
 if(protect)notes.push('Protect skin tones')
 const modes=['Natural','Cinematic','Professional','Creative']
 const fitted=effectiveAdjustments(p,p.start.values)
 const attempts=modes.map((name,index)=>{
  const cinema=index===1,creative=index===3,natural=index===0
  const drama=cinema||creative
  const cast=p.mono*(protect?.53:1)
  const accent=drama?(cinema?1:1.36):0
  const blend=p.start.values.Intensity*.01
  const goal=natural?.46+.32*severity:drama?1:.84+.16*severity
  const pigment=drama?0:weak
  const lightWeight=1-pigment*.84
  const strength=natural?.76:1
  // A bounded S curve bends around this photo's middle tones. Tint lives
  // inside adaptivePixels so chroma rolls off at the display boundary.
  const bend=((cinema?18:creative?11:4*severity)+5*haze+5*flat)*lightWeight*(1-.72*compressed)
  const bias=(creative?7:cinema?-4:0)+offset*26
  const tone=p.tone.map((value,i)=>{
   const u=i/255,pivot=clamp(stats.mid,70,176)
   const shape=Math.tanh((i-pivot)/65)
   const base=mix2(i,value,blend*(.88+.12*compressed)*lightWeight)
   return clamp(base+4*u*(1-u)*(bias+bend*shape-strong*3*smooth((i-165)/75))+(cinema?4*(1-u)**6:0))
  })
  for(let i=1;i<tone.length;i++)tone[i]=Math.max(tone[i-1],tone[i])
  const base={...fitted,Intensity:100}
  base.Contrast=Math.round(base.Contrast*.6)
  base.Highlights=limitSetting('Highlights',base.Highlights-strong*(drama?12:7))
  base.Shadows=limitSetting('Shadows',base.Shadows+dark*6+dim*12)
  base.Clarity=limitSetting('Clarity',base.Clarity+(protect?2:6)*severity+haze*8+(drama?4:0))
  base.Vibrance=limitSetting('Vibrance',base.Vibrance+p.mono*(pale*13+(creative?25:cinema?-8:0)))
  base.Vignette=drama?15:focus?4:0
  for(const key of ['Exposure','Contrast','Warmth','Tint','Highlights','Shadows','Whites','Blacks','Clarity','Vignette'])
   base[key]=limitSetting(key,base[key]*lightWeight)
  const look={tone,blendBase:base,localWeight:lightWeight*clamp((p.localWeight||0)*blend+.23+(drama?.24:0),0,1),
   tint:drama?cast*(cinema?26:32):p.tint*blend,
   tintX:cinema?.95:creative?-.45:p.tintX,tintY:cinema?.26:creative?-.92:p.tintY,
   gains:p.gains.map(x=>x*blend+rescue*(natural?.31:.43)+(creative?.13:cinema?-.07:0)),
   vibrance:p.vibrance*blend+pale*.1,wb:p.wb.map(v=>v*blend)}
  const recipe={...p,...look}
  let best
  for(const weight of [1,.8,.55,natural?0:.35]){
   const t=goal*weight*p.signal
   const a={...base,Intensity:limitSetting('Intensity',t*100)}
   fx=initial()
   fx.lab.protect=protect?100:85
   fx.Relight=Math.round(t*(dim*45+(focus?10:0)+accent*19))
   fx.Separation=Math.round(t*(focus?15+busy*23+accent*12:accent*5))
   if(focus){
    fx.lab.local[7][1]=-Math.round(t*(busy*23+accent*6))
    fx.zones[7]=-Math.round(t*busy*(drama?10:6))
   }
   if(drama){
    fx.Bloom=Math.round(t*accent*unit(V.counts[5]*12)*11)
   }
   const rendered=finish(tiny,recipe,a),q=quality(rendered,tiny)
   const target=(drama?14:natural?0:4)+severity*6+Math.abs(offset)*18
   const cost=Math.max(0,q.clip-before.clip-.008)*17+Math.max(0,q.crush-before.crush-.003)*28
    +Math.max(0,q.shift-(protect?7:18))*.12+Math.max(0,q.color-Math.max(80,before.color+14))*.1
    +Math.max(0,q.texture-before.texture*1.3-.8)*.4+Math.max(0,before.texture*.78-q.texture)*.5
   const score=1.4*(q.merit-before.merit)+(q.entropy-before.entropy)*.62-cost-.035*rescue*Math.abs(q.color-before.color*1.4)
    -.083*Math.abs(q.change-target)-Math.abs(weight-1)*(drama?1.5:natural?.06:.54)
    -.052*Math.abs(q.mean-before.mean-offset*24*strength-dim*5)+.07*unit(q.change/4)
   if(!best||score>best.score)best={name,a,look,effects:fx,score,weight,change:q.change,risk:cost}
  }
  return best
 })
 const safest=attempts[0],pro=attempts[2],cinema=attempts[1],bold=attempts[3]
 const ranked=[safest.score+.38*(1-severity),cinema.score+.57*S.night,pro.score+.43*severity,bold.score+.25*pale]
 const suggested=ranked.indexOf(Math.max(...ranked))
 return {detail,crop,notes,attempts,suggested,grade:m.grade?null:p,angle:autoAngle(V),tag:V.tag}
}
