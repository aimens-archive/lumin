let labMode='Mixer',labHue=0,labRegion=8,labChannel=0,labTone=0
const labNames=['Mixer','Curves','Wheels','Film','Local']
const ink=['#ff6166','#ffab56','#ecde53','#65d07a','#43dcca','#5b99fa','#a483fc','#f171c5']
function toolButton(holder,name,clicked,selected){
 const b=document.createElement('button');b.type='button';b.textContent=name
 if(selected!==undefined)b.setAttribute('aria-pressed',selected)
 b.onclick=clicked;holder.append(b);return b
}
function labSelect(host,label,names,index,change){
 const s=document.createElement('select');s.setAttribute('aria-label',label)
 names.forEach((name,i)=>s.add(new Option(name,String(i),false,i===index)))
 s.onchange=()=>change(+s.value);host.append(s);return s
}
function labRange(host,name,obj,key,min=-100,max=100,onchange){
 const row=document.createElement('label')
 row.innerHTML='<div class=row>'+name+'<output></output></div><input type=range min="'+min+'" max="'+max+'" aria-label="'+name+'" style="--fill:var(--a)">'
 let el=row.lastElementChild
 function show(){
  el.value=obj[key];row.querySelector('output').textContent=Math.round(obj[key])
  el.style.setProperty('--x',100*(obj[key]-min)/(max-min)+'%')
 }
 el.oninput=()=>{obj[key]=+el.value;show();onchange?.();render()}
 host.append(row);show();return show
}
function labRow(host,cls='labRow'){
 const el=document.createElement('div');el.className=cls;host.append(el);return el
}
function labCopy(host,text){
 const p=document.createElement('p');p.textContent=text;host.append(p)
}
function trackLab(el,start,change){
 let drag=false
 function move(e){
  if(!drag||!el.hasPointerCapture(e.pointerId))return
  const r=el.getBoundingClientRect()
  change(unit((e.clientX-r.left)/r.width),unit((e.clientY-r.top)/r.height));render()
 }
 el.onpointerdown=e=>{remember();el.setPointerCapture(e.pointerId);drag=true;start?.(e);move(e)}
 el.onpointermove=move
 el.onpointerup=el.onpointercancel=()=>{drag=false}
}
function syncLab(){
 const host=$('labBody')
 if(!host||$('lab').hidden)return
 const l=fx.lab
 const tabs=$('labModes')
 tabs.replaceChildren();host.replaceChildren()
 for(let name of labNames)toolButton(tabs,name,()=>{labMode=name;syncLab()},labMode===name)
 tabs.querySelector('[aria-pressed=true]').scrollIntoView({block:'nearest',inline:'nearest'})
 if(labMode==='Mixer'){
  const swatches=labRow(host,'swatches')
  ;['Red','Orange','Yellow','Green','Aqua','Blue','Violet','Magenta'].forEach((name,i)=>{
   let b=toolButton(swatches,'',()=>{labHue=i;syncLab()},i===labHue)
   b.title=name;b.setAttribute('aria-label',name);b.style.setProperty('--ink',ink[i])
  })
  ;['Hue','Saturation','Luminance'].forEach((name,i)=>labRange(host,name,l.hsl[labHue],i))
  labCopy(host,'Select a color to adjust nearby hues. The other colors stay in place.')
 }else if(labMode==='Curves'){
  const sel=labRow(host),colors=['#e0edcf','#ff7779','#71de8b','#88b9ff']
  ;['RGB','Red','Green','Blue'].forEach((name,i)=>toolButton(sel,name,()=>{labChannel=i;syncLab()},i===labChannel))
  const c=document.createElement('canvas');c.width=560;c.height=342;c.id='curvesEditor'
  c.setAttribute('aria-label','Channel curve. Drag a control vertically.');host.append(c)
  const a=l.rgb[labChannel],ctx=c.getContext('2d')
  let index=0
  function draw(){
   ctx.clearRect(0,0,c.width,c.height)
   ctx.strokeStyle='#ffffff23';ctx.lineWidth=2;ctx.beginPath()
   for(let i=0;i<=4;i++){ctx.moveTo(14+133*i,12);ctx.lineTo(14+133*i,330);ctx.moveTo(14,12+79.5*i);ctx.lineTo(546,12+79.5*i)}
   ctx.moveTo(14,330);ctx.lineTo(546,12);ctx.stroke()
   const f=labCurve(a)
   ctx.strokeStyle=colors[labChannel];ctx.lineWidth=4;ctx.beginPath()
   for(let i=0;i<=255;i++)ctx.lineTo(14+532*i/255,330-318*f(i)/255)
   ctx.stroke()
   for(let i=0;i<5;i++){ctx.beginPath();ctx.arc(14+i*133,330-318*f(i*63.75)/255,9,0,Math.PI*2);ctx.fillStyle='#18191d';ctx.fill();ctx.stroke()}
  }
  const inputs=['Black point','Low tones','Midtones','High tones','White point'].map((name,i)=>labRange(host,name,a,i,Math.max(-100,-i*50),Math.min(100,(4-i)*50),draw))
  trackLab(c,e=>{let r=c.getBoundingClientRect();index=clamp(Math.round(((e.clientX-r.left)/r.width*560-14)/133),0,4)},(x,y)=>{
   a[index]=clamp(Math.round((330-342*y)/318*200-index*50),Math.max(-100,-index*50),Math.min(100,(4-index)*50));inputs[index]();draw()
  });draw()
 }else if(labMode==='Wheels'){
  const row=labRow(host)
  ;['Shadows','Midtones','Highlights'].forEach((name,i)=>toolButton(row,name,()=>{labTone=i;syncLab()},i===labTone))
  let wheel=labRow(host,'wheel'),pin=labRow(wheel,'wheelPin'),a=l.wheels[labTone]
  function draw(){pin.style.left=(50+a[0]*.5)+'%';pin.style.top=(50+a[1]*.5)+'%'}
  let i1=labRange(host,'Cyan – red',a,0,-100,100,draw),i2=labRange(host,'Blue – yellow',a,1,-100,100,draw)
  trackLab(wheel,null,(x,y)=>{let u=x*2-1,v=y*2-1,n=Math.max(1,Math.hypot(u,v));a[0]=Math.round(100*u/n);a[1]=Math.round(100*v/n);i1();i2();draw()})
  draw()
 }else if(labMode==='Film'){
  labSelect(host,'Film stock',['No film','Daylight 160','Tungsten 800','Chrome 100','Silver 400'],l.stock,n=>{remember();l.stock=n;syncLab();render()})
  if(l.stock)labRange(host,'Stock strength',l,'amount',0)
  labRange(host,'Skin protection',l,'protect',0)
  labCopy(host,['Choose a simulation to add a film response and grain.','Warm daylight, gentle highlights and fine grain.','Cool shadows, warm light spill and stronger grain.','Dense color, brighter greens and firmer contrast.','Silver monochrome with a lifted black point.'][l.stock])
 }else{
  labSelect(host,'Target region',regions,labRegion,n=>{labRegion=n;syncLab()})
  labRange(host,'Brightness',fx.zones,labRegion,-100,100,()=>syncFx(document.querySelector('[data-fx=z'+labRegion+']')))
  ;['Warmth','Saturation','Contrast'].forEach((name,i)=>labRange(host,name,l.local[labRegion],i))
  if(vision)labCopy(host,Math.round(vision.counts[labRegion]*100)+'% estimated coverage. Inspect the region in Masks.')
 }
 $('labBody').scrollTop=0
 $('labReset').onclick=()=>{
  remember()
  if(labMode==='Mixer')l.hsl[labHue]=[0,0,0]
  if(labMode==='Curves')l.rgb[labChannel]=[0,0,0,0,0]
  if(labMode==='Film'){l.amount=75;l.stock=0;l.protect=75}
  if(labMode==='Wheels')l.wheels[labTone]=[0,0]
  if(labMode==='Local'){l.local[labRegion]=[0,0,0];fx.zones[labRegion]=0}
  syncFx();render()
 }
}
