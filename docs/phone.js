(()=>{
const mq=matchMedia('(max-width:900px), (max-width:1000px) and (max-height:540px)')
const section=document.querySelector('main section'),aside=document.querySelector('aside')
const names={
 Looks:'M3 5h18v14H3zM8 5v14M16 5v14M3 10h5m8 4h5',
 Light:'M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5M17.5 17.5 19 19M5 19l1.5-1.5M17.5 6.5 19 5M17 12a5 5 0 1 1-10 0 5 5 0 1 1 10 0',
 Color:'M17 8a5 5 0 1 1-10 0 5 5 0 1 1 10 0M12 15a5 5 0 1 1-10 0 5 5 0 1 1 10 0M22 15a5 5 0 1 1-10 0 5 5 0 1 1 10 0',
 Tools:'M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z',Effects:icons.spark,
 More:'M5 10.6a1.4 1.4 0 1 1 0 2.8 1.4 1.4 0 1 1 0-2.8M12 10.6a1.4 1.4 0 1 1 0 2.8 1.4 1.4 0 1 1 0-2.8M19 10.6a1.4 1.4 0 1 1 0 2.8 1.4 1.4 0 1 1 0-2.8'
}
const groups={Light:['Exposure','Relight','Separation','Contrast','Highlights','Shadows','Whites','Blacks','Intensity'],Color:['Warmth','Tint','Vibrance','Saturation','Intensity'],Effects:['Clarity','Sharpen','Fade','Grain','Bloom','Halation','Diffusion','Denoise','Lens','Vignette'],Masks:['z8','z0','z1','z7','z2','z3','z4','z5','z6'],Frame:['Angle'],LUT:['Mix']}
const controls=new Map()
document.querySelectorAll('input[type=range]').forEach(el=>controls.set(el.id||el.dataset.fx,el))
const dock=document.createElement('div');dock.id='phoneDock'
dock.innerHTML=`<div id="phoneMain"><div id="phoneLooks"></div><div id="phoneSliders"><div id="phoneChoice"></div>
<div id="phoneReadout"><div id="phoneRange"></div><button id="phoneReset" class="plain" aria-label="Reset selected adjustment"><svg viewBox="0 0 24 24"><path d="${icons.reset}"/></svg></button></div>
<div id="nudge"><button id="less" aria-label="Decrease">−</button><button id="plus" aria-label="Increase">+</button></div></div>
<div id="phoneMore"><div id="phoneActions"><button id="phoneFrame">Straighten</button><button id="phoneLut">LUT strength</button></div></div></div><nav id="phoneNav" aria-label="Editing sections"></nav>`
document.querySelector('main').append(dock)
let mobile=false,active='Looks',moved=[],restoreRange=null,activeKey
const last={}
function move(el,dest,before=null){
 const mark=document.createComment('dock')
 el.before(mark);dest.insertBefore(el,before)
 moved.push(()=>mark.replaceWith(el))
}
function release(){
 restoreRange?.();restoreRange=null;activeKey=null
}
function clearMask(){
 if($('maskImage').parentNode===viewport){$('maskImage').hidden=true;$('mapPreview').value=''}
}
function control(k){
 release();clearMask()
 const input=controls.get(k),label=input.closest('label'),mark=document.createComment('range')
 label.before(mark);$('phoneRange').append(label)
 restoreRange=()=>mark.replaceWith(label);activeKey=last[active]=k
 for(let btn of $('phoneChoice').children){
  if(!btn.dataset.key)continue
  btn.setAttribute('aria-pressed',String(btn.dataset.key===k))
  if(btn.dataset.key===k){
   const tray=$('phoneChoice'),pos=btn.getBoundingClientRect(),bounds=tray.getBoundingClientRect()
   if(pos.right>bounds.right-8||pos.left<bounds.left+8)tray.scrollLeft+=pos.left-bounds.left+(pos.width-bounds.width)/2
  }
 }
}
function action(text,fn){
 const btn=document.createElement('button');btn.textContent=text;btn.onclick=fn;$('phoneChoice').append(btn);return btn
}
function openTab(name){
 if(!mobile)return
 release();clearMask();active=name;dock.dataset.mode=name
 $('phoneLooks').hidden=name!=='Looks';$('phoneMore').hidden=name!=='More';$('phoneSliders').hidden=!groups[name]
 for(let b of $('phoneNav').children)b.setAttribute('aria-pressed',String(b.dataset.section===(name==='Masks'?'Tools':['Frame','LUT'].includes(name)?'More':name)))
 $('phoneLut').hidden=!activeLut
 $('lab').hidden=name!=='Lab'
 $('mobileLab').classList.toggle('on',name==='Lab')
 if(name==='Lab')syncLab()
 if(name==='More'){$('phoneMore').scrollTop=0;$('extras').hidden=false;$('develop').hidden=false;$('maskTools').hidden=true}
 if(!groups[name])return
 $('phoneChoice').replaceChildren()
 if(name==='Frame'){
  action('Back',()=>openTab('More'));action('Grid',()=>$('grid').click())
  let level=action(vision?.angle?'Auto '+vision.angle+'°':'Level',()=>{if(vision?.angle)$('level').click();else notify('No clear horizon tilt detected.')})
  level.disabled=!vision?.angle
 }else if(name==='LUT')action('Back',()=>openTab('More'))
 if(name==='Masks')action('Show mask',function(){
  let hidden=$('maskImage').hidden
  $('mapPreview').value=hidden?activeKey.slice(1):'';$('mapPreview').onchange()
  this.textContent=hidden?'Hide mask':'Show mask'
 }).id='showMask'
 if(name==='Masks')action('Color',()=>{labRegion=Number(activeKey.slice(1));labMode='Local';openTab('Lab')})
 for(let key of groups[name]){
  const input=controls.get(key)
  let btn=action(input.getAttribute('aria-label'),()=>control(key));btn.dataset.key=key
 }
 $('phoneChoice').scrollLeft=0;control(last[name]||groups[name][0])
}
for(let [name,path] of Object.entries(names)){
 const b=document.createElement('button');b.dataset.section=name
 b.innerHTML='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="'+path+'"/></svg>'+name
 b.onclick=()=>name==='Tools'?$('openTools').click():openTab(name);$('phoneNav').append(b)
}
document.addEventListener('roomTool',e=>openTab(e.detail))
document.addEventListener('showGrades',()=>openTab('Looks'))
document.addEventListener('showMasks',()=>openTab('Masks'))
function nudge(dir,repeating=false){
 let el=controls.get(activeKey);if(!el)return
 if(!repeating)remember()
 if(dir>0)el.stepUp();else if(dir<0)el.stepDown()
 else el.value=baseline(activeKey)
 el.dispatchEvent(new Event('input',{bubbles:true}))
}
$('phoneReset').onclick=()=>nudge(0)
$('mobileLab').onclick=()=>openTab(active==='Lab'?'Color':'Lab')
$('phoneFrame').onclick=()=>openTab('Frame');$('phoneLut').onclick=()=>openTab('LUT')
$('phoneRange').addEventListener('input',clearMask)
$('phoneRange').addEventListener('pointerdown',clearMask)
$('direction').addEventListener('submit',()=>{if(mobile)$('prompt').blur()})
new MutationObserver(()=>{
 if(mobile){$('phoneLut').hidden=!activeLut;if(active==='LUT'&&!activeLut)openTab('More')}
}).observe($('clearLut'),{attributes:true,attributeFilter:['hidden']})
new MutationObserver(()=>{
 if($('showMask'))$('showMask').textContent=$('maskImage').hidden?'Show mask':'Hide mask'
}).observe($('maskImage'),{attributes:true,attributeFilter:['hidden']})
new MutationObserver(()=>{
 if(!mobile)return
 dock.inert=stage.classList.contains('working')
 if(!dock.inert&&groups[active])openTab(active)
}).observe(stage,{attributes:true,attributeFilter:['aria-busy']})
// Keep the current slider within thumb reach in full screen.
const focusButton=document.createElement('button')
focusButton.id='focusAdjust';focusButton.className='plain'
focusButton.setAttribute('aria-label','Edit full screen')
focusButton.innerHTML='<svg aria-hidden="true" viewBox="0 0 24 24"><path d="'+icons.expand+'"/></svg>'
$('phoneReadout').append(focusButton)
function focusMode(on){
 document.body.classList.toggle('focusEdit',!!(mobile&&on&&groups[active]))
 resizePhoto()
}
focusButton.onclick=()=>$('expand').click()
$('expand').addEventListener('click',()=>focusMode(true))
$('exitZoom').addEventListener('click',()=>focusMode(false))
$('sceneChip').onclick=()=>{
 if(!vision||!source||stage.classList.contains('working'))return
 const p=current
 dialog(vision.tag,$('desc').textContent,'<div id="brief"></div>','Done',async()=>{})
 const host=$('brief')
 const swatch=labRow(host,'gradeSwatch')
 for(const rgb of p.pal){
  const sw=document.createElement('i');sw.style.background='rgb('+rgb.map(Math.round).join(',')+')';swatch.append(sw)
 }
 if(p.adaptive){
  labCopy(host,$('profile').textContent)
  const metrics=labRow(host,'briefMetrics')
  for(const [name,x,y] of [['Shadows',stats.lo,p.result.lo],['Midtones',stats.mid,p.result.mid],['Highlights',stats.hi,p.result.hi]]){
   const h=document.createElement('div');h.textContent=name
   const value=document.createElement('strong');value.textContent=x+' → '+y;h.append(value);metrics.append(h)
  }
  labCopy(host,'Light levels before and after the automatic grade, before manual changes.')
  toolButton(host,'Choose Auto style',()=>{$('modal').close();setTimeout(autoStyleDialog,0)})
  toolButton(host,'Learn my edits',()=>{$('modal').close();$('teach').click()})
  toolButton(host,'Compare two edits',()=>{$('modal').close();$('duel').click()})
 }else if(p.count&&p.areas&&p.parts?.areas!==false){
  const names=['skin','sky','foliage','water','background','shadows']
  const shared=names.filter((_,i)=>p.areas[i][0]>.006&&vision.areas[i][0]>.006)
  labCopy(host,shared.length?'Regions in common · '+shared.join(', '):'Using the overall palette.')
 }else if($('why').textContent&&!$('why').hidden)labCopy(host,$('why').textContent)
 if(vision.objects?.length)labCopy(host,'Detected · '+vision.objects.join(', '))
 labCopy(host,vision.tip)
}
// Hold a nudge button for fine adjustments. Undo the gesture in one step.
for(const [id,direction] of [['plus',1],['less',-1]]){
 const button=$(id)
 let delay,repeat,pointer=null,repeated=false
 const stop=()=>{
  clearTimeout(delay);clearInterval(repeat)
  if(pointer!==null){tracking.delete(pointer);pointer=null;if(!tracking.size&&!raf)refine()}
 }
 button.onpointerdown=e=>{
  if(e.button||pointer!==null)return
  pointer=e.pointerId;repeated=false;button.setPointerCapture(pointer)
  delay=setTimeout(()=>{
   if(pointer===null)return
   repeated=true;tracking.add(pointer);remember()
   repeat=setInterval(()=>nudge(direction,true),72)
   nudge(direction,true)
  },340)
 }
 for(const type of ['pointerup','pointercancel','lostpointercapture'])button.addEventListener(type,stop)
 window.addEventListener('blur',stop)
 button.onclick=e=>{if(!repeated||!e.detail)nudge(direction);repeated=false}
}
function layout(){
 if(mobile===mq.matches)return
 mobile=mq.matches;document.body.classList.toggle('phoneMode',mobile)
 if(!mobile){
  focusMode(false);release();clearMask();while(moved.length)moved.pop()()
  if(stage.classList.contains('zoom'))$('exitZoom').click();$('lab').hidden=true;switchPanel('develop')
  return
 }
 window.scrollTo(0,0)
 move($('lab'),$('phoneMain'));move(document.querySelector('.tabs'),$('phoneLooks'));move($('strip'),$('phoneLooks'))
 move($('direction'),$('phoneMore'),$('phoneActions'));move($('interpreted'),$('phoneMore'),$('phoneActions'))
 move(aside,$('phoneMore'));move($('maskImage'),viewport,$('guides'))
 move($('filmStock'),$('phoneMore'),aside)
 $('mapPreview').value='';$('maskImage').hidden=true;switchPanel('develop')
 dock.inert=stage.classList.contains('working')
 openTab(active==='LUT'&&!activeLut?'More':active)
}
mq.addEventListener('change',layout);layout()
})()
