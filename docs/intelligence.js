// Plain-language requests are mapped to local controls, never sent to a service.
function smartRequest(text){
 const s=text.toLowerCase().normalize('NFD').replace(/\p{Diacritic}/gu,'')
 const noScale=/\b(?:don't|do not|never|no|without) (?:upscal\w*|enlarg\w*)/.test(s)
 const size=noScale||/original size|native size/.test(s)?'0':/\b4\s*k\b|3840/.test(s)?'4k':
  /\bupscal\w*|enlarg\w*|higher resolution|2\s*[x×]|double (?:the )?size|agrandir/.test(s)?'2x':null
 const keep=/original colou?r|keep (?:my |the |its )?(?:original )?colou?rs?(?: the same| unchanged| intact)?|(?:without|don.t|do not|no) (?:changing |change |touching |altering |adjusting )?(?:the |my |its )?colou?r|sans changer les couleurs|only (?:upscale|clean|denoise)/.test(s)
 const mode=/cinema|film still|dramatic|movie/.test(s)?1:/creativ|artistic|bold look/.test(s)?3:
  /profession|editorial|studio quality/.test(s)?2:/natural (?:look|grade)|look natural|subtle/.test(s)?0:null
 const repair=/without (?:denois|sharpen)|no (?:restoration|denois|sharpen)|upscale only/.test(s)?'off':
  /jpeg|compression|blocky|deblock/.test(s)?'jpeg':/deblur|unblur|out of focus|recover detail|sharpen (?:the |this )?(?:photo|image)|less blur/.test(s)?'blur':
  /denois|(?:clean (?:up )?|reduce |remove |fix )(?:the )?noise|grainy|noisy|bruit/.test(s)?'noise':null
 const improve=/enhanc|clean(?:er| up)?\b|restore|make (?:this|it|the (?:image|picture|photo)) (?:look )?(?:better|amazing|stunning)|improve|dehaze|ameliore|nettoi/.test(s)
 const frame=/\bcrop\b|reframe/.test(s)&&!/(?:no |without |don't |do not )crop/.test(s)
 if(!improve&&!size&&!keep&&mode===null&&!repair&&!frame)return null
 return {size,mode,repair,keep:keep||!!(size&&!improve&&mode===null),
  frame,level:/straighten|level (?:the )?horizon/.test(s)}
}
function nativeSamples(img){
 const c=document.createElement('canvas'),cols=Math.max(1,Math.min(3,Math.floor(img.width/96)))
 const rows=Math.max(1,Math.min(3,Math.floor(img.height/96)))
 c.width=Math.min(cols*96,img.width);c.height=Math.min(rows*96,img.height)
 const ctx=c.getContext('2d',{willReadFrequently:true})
 for(let y=0;y<rows;y++)for(let x=0;x<cols;x++){
  const left=8*Math.floor((img.width-96)*(x+.5)/(cols*8))
  const top=8*Math.floor((img.height-96)*(y+.5)/(rows*8))
  ctx.drawImage(img,Math.max(0,left),Math.max(0,top),96,96,x*96,y*96,96,96)
 }
 return ctx.getImageData(0,0,c.width,c.height)
}
function checkSample(im,plan){
 if(!hasRepair(plan))return plan
 return new Promise(resolve=>{
  const worker=new Worker('detail.js?v=15')
  const finish=value=>{clearTimeout(timer);worker.terminate();resolve(value)}
  const timer=setTimeout(()=>finish(plan),3500)
  worker.onmessage=({data})=>finish(data.plan||plan)
  worker.onerror=()=>finish(plan)
  worker.postMessage({audit:true,im,plan},[im.data.buffer])
 })
}
let survey,aiSerial=0,surveyTimer,draft
function surveyPhoto(){
 if(survey?.img===source&&survey.V===vision&&survey.base===picks[0])return survey.promise
 const native=nativeSamples(source)
 const item=survey={img:source,V:vision,base:picks[0]}
 item.promise=compute({type:'enhance',token:'survey'+(++aiSerial),native,
  vision,stats,refBase,tiny,thumb:mini,taste,lessons,grade:item.base})
  .then(async({plan})=>({...plan,grade:item.base||plan.grade,detail:await checkSample(native,plan.detail)}))
  .catch(e=>{if(survey===item)survey=null;throw e})
 return item.promise
}
function scheduleSurvey(){
 clearTimeout(surveyTimer)
 if(!webEnhance||!source)return
 surveyTimer=setTimeout(()=>{
  if(!batching&&!busy&&!stage.classList.contains('working')&&!tracking.size)
   surveyPhoto().catch(()=>{})
 },450)
}
function repairFor(value,detail){
 if(value==='auto')return detail
 if(value==='off')return {}
 return {[value]:Math.max(detail[value]||0,value==='blur'?.46:.75)}
}
function repairNames(plan){
 return [plan.noise?'Denoise':'',plan.jpeg?'Smooth JPEG blocks':'',plan.blur?'Recover fine edges':''].filter(Boolean)
}
function makeRecipe(plan,index,keep,options){
 const choice=plan.attempts[index]
 const edit=keep?initial():copyFX(choice.effects)
 edit.Angle=options.angle
 edit.heals=fx.heals||[];edit.layers=fx.layers||[]
 edit.enhance={...options,mode:index,keep}
 if(keep)return {fx:edit,p:presets.at(-1),a:{...defaults,Intensity:0},auto:false}
 const p={...plan.grade,...choice.look,base:choice.look.blendBase,name:choice.name+' · Enhance',strategy:choice.name+' enhancement',
  start:{...plan.grade.start,values:{...choice.a}}}
 return {fx:edit,p,a:{...choice.a},auto:true}
}
function drawProof(canvas,im,angle=0,frame=null){
 const original=document.createElement('canvas');paint(original,im)
 const w=im.width,h=im.height,a=angle*Math.PI/180,z=Math.cos(a)+Math.abs(Math.sin(a))*Math.max(w/h,h/w)
 const crop=frameBounds(w,h,frame)
 canvas.width=crop.width;canvas.height=crop.height
 const ctx=canvas.getContext('2d')
 ctx.translate(w/2-crop.x,h/2-crop.y);ctx.rotate(a);ctx.scale(z,z)
 ctx.drawImage(original,-w/2,-h/2)
 original.width=1
}
function paintProof(){
 const s=draft
 if(!s)return
 const full=s.before?s.original:s.frames?.[s.keep?4:s.mode]
 const view=s.zoom?s.patch?.[+!s.before]:full
 if(!view)return
 const opts=s.opts||{}
 drawProof($('aiCanvas'),view,s.zoom||s.before?0:opts.angle,s.zoom||s.before?null:opts.frame)
 $('aiBefore').setAttribute('aria-pressed',s.before)
 $('aiBefore').lastChild.textContent=s.before?'Show result':'Original'
 $('aiZoom').setAttribute('aria-pressed',s.zoom)
 $('aiZoom').textContent=s.zoom?'Full photo':'Detail'
 $('aiImage').classList.toggle('detail',s.zoom)
}
function planOptions(){
 const s=draft,plan=s.plan,repair=$('aiRepair').value
 return {...repairFor(repair,plan.detail),repair,size:$('aiSize').value,frame:$('aiCrop').checked?plan.crop:null,
  angle:$('aiLevel').checked?vision.angle:0}
}
function explainEnhancement(){
 const {plan,mode,keep,opts}=draft
 let pic=exportGeometry(source,opts.size,opts.frame)
 const large=pic.capped&&opts.size==='2x'&&typeof CompressionStream==='function'&&typeof WritableStream==='function'
 if(large)pic=exportGeometry(source,opts.size,opts.frame,true)
 const message=keep?[]:plan.notes.slice(0,2)
 if(!keep&&mode===1)message.push('Cool shadows and warm highlights')
 if(!keep&&mode===3)message.push('Boost color separation')
 const repair=repairNames(opts)
 if(!keep&&plan.attempts[mode].change<.5)message.splice(0,message.length,'Keep existing light and color')
 if(!message.length&&!keep)message.push('Balance light and color')
 message.push(...repair)
 if(pic.enlarge)message.push('Enlarge for export')
 $('aiNotes').textContent=message.join(' · ')||'No extra corrections needed.'
 $('aiResolution').textContent=pic.frame.width+' × '+pic.frame.height+(pic.interpolated?' · AI 4× + resize':pic.capped?' · Size limited':large?' · 16-bit PNG':pic.enlarge?' · AI upscale':' px')
 $('aiPick').textContent=keep?'Original color':plan.attempts[plan.suggested].name+' suggested'
 for(const [i,b] of [...$('aiModes').children].entries())b.setAttribute('aria-pressed',!keep&&mode===i)
 $('aiZoom').hidden=!hasRepair(opts)&&!pic.enlarge
 if($('aiZoom').hidden)draft.zoom=false
}
async function detailProof(s){
 const w=Math.min(source.width,192),h=Math.min(source.height,192)
 const c=document.createElement('canvas');c.width=w;c.height=h
 const x=clamp(Math.floor(source.width*s.point[0]-w/2),0,source.width-w)
 const y=clamp(Math.floor(source.height*s.point[1]-h/2),0,source.height-h)
 const ctx=c.getContext('2d',{willReadFrequently:true});ctx.drawImage(source,-x,-y)
 const input=ctx.getImageData(0,0,w,h),out=document.createElement('canvas')
 const ratio=exportGeometry(source,s.opts.size,s.opts.frame,true).enlarge?2:1
 out.width=w*ratio;out.height=h*ratio
 const guard=Float32Array.from({length:w*h},(_,i)=>{
  const col=Math.floor((x+i%w)*vision.w/source.width),row=Math.floor((y+Math.floor(i/w))*vision.h/source.height)
  return vision.guard[row*vision.w+col]
 })
 await drawEnhanced(c,out,s.opts,{w,h,guard},null,s.job.signal)
 return [input,out.getContext('2d').getImageData(0,0,out.width,out.height)]
}
async function updateProof(){
 const s=draft
 if(!s?.plan)return
 s.opts=planOptions();s.keep=$('aiKeep').checked;s.before=false
 explainEnhancement()
 const {noise,jpeg,blur}=s.opts,key=[noise,jpeg,blur].join(',')
 const patchKey=[key,s.opts.size,...s.point].join(',')
 const request=++aiSerial
 const current=()=>draft===s&&s.request===request
 s.request=request
 s.job?.abort();s.job=new AbortController()
 $('aiApply').disabled=true
 $('aiProgress').hidden=false;$('aiProgress').textContent='Checking previews…'
 try{
  if(key!==s.key){
   const c=document.createElement('canvas')
   c.width=s.original.width;c.height=s.original.height
   await drawEnhanced(source,c,s.opts,vision,null,s.job.signal)
   if(!current())return
   const im=c.getContext('2d').getImageData(0,0,c.width,c.height)
   const recipes=Array.from({length:5},(_,i)=>makeRecipe(s.plan,i%4,i===4,s.opts))
   const {frames}=await compute({type:'enhanceView',token:'ai'+request,vision,stats,refBase,im,recipes})
   if(!current())return
   s.frames=frames;s.key=key
  }
  for(const [i,btn] of [...$('aiModes').children].entries())drawProof(btn.firstChild,s.frames[i],s.opts.angle,s.opts.frame)
  if(s.zoom&&s.patchKey!==patchKey){
   const patch=await detailProof(s)
   if(!current())return
   s.patch=patch;s.patchKey=patchKey
  }
  paintProof()
  $('aiProgress').hidden=true;$('aiApply').disabled=false
 }catch(error){
  if(current())$('aiProgress').textContent='Could not prepare detail. Try turning restoration off.'
 }
}
function requestIntent(text){
 const intent=smartRequest(text)
 if(!intent){$('aiResponse').textContent='Try “cinematic lighting” or “upscale to 4K”. Use Creative direction for individual color changes.';return false}
 const s=draft
 if(intent.mode!==null)s.mode=intent.mode
 $('aiKeep').checked=intent.keep
 if(intent.size)$('aiSize').value=intent.size
 if(intent.repair)$('aiRepair').value=intent.repair
 $('aiCrop').checked=!!(s.plan.crop&&intent.frame)
 if(intent.level&&vision.angle)$('aiLevel').checked=true
 $('aiResponse').textContent=[intent.keep?'Keep original colors':s.plan.attempts[s.mode].name,
  intent.repair?$('aiRepair').selectedOptions[0].text:'Automatic restoration',
  intent.size?$('aiSize').selectedOptions[0].text:'',intent.frame&&!s.plan.crop?'No safe crop found':''].filter(Boolean).join(' · ')
 return true
}
async function openIntelligence(text=''){
 if(!webEnhance||!source||busy||batching||stage.classList.contains('working'))return
 if($('intelligence').open)return
 const s=draft={original:pixels(source,smallDevice?560:820),before:false,zoom:false,point:[.5,.5]}
 const last=fx.enhance
 $('aiDevice').textContent=(smallDevice?'Light mode':'On device')+'  /  '+(liveGPU?'GPU editor':'CPU editor')
 $('aiResponse').textContent='';$('aiText').value=text
 $('aiOptions').inert=true;$('aiOptions').scrollTop=0
 $('aiApply').disabled=true;$('aiResolution').textContent='';$('aiNotes').textContent=''
 $('aiPick').textContent='';$('aiScene').textContent='Analyzing photo'
 $('aiProgress').hidden=false;$('aiProgress').textContent='Comparing edits…'
 $('aiModes').replaceChildren()
 $('aiBar').hidden=true
 paint($('aiCanvas'),s.original)
 $('intelligence').showModal()
 try{
  const plan=await surveyPhoto()
  if(draft!==s)return
  s.plan=plan;s.mode=last?.mode??plan.suggested
  $('aiScene').textContent=plan.tag
  for(const [i,choice] of plan.attempts.entries()){
   const b=document.createElement('button'),span=document.createElement('span')
   span.textContent=choice.name
   b.append(document.createElement('canvas'),span)
   if(i===plan.suggested)b.className='suggested'
   b.onclick=()=>{s.mode=i;$('aiKeep').checked=false;$('aiResponse').textContent='';updateProof()}
   $('aiModes').append(b)
  }
  const edge=Math.max(source.width,source.height)
  $('aiSize').replaceChildren(new Option('Original size','0'),new Option('AI 2×','2x'),
   new Option(edge<3840?'AI 4K · 3840 px':'4K · 3840 px','4k'))
  $('aiSize').value=last?.size??(edge<1600?'2x':'0')
  $('aiRepair').value=last?.repair||'auto'
  $('aiRepair').options[0].text=hasRepair(plan.detail)?'Automatic':'Auto · No repair'
  $('aiKeep').checked=last?.keep||false
  $('aiCropLine').hidden=!plan.crop;$('aiCrop').checked=!!(last?.frame&&plan.crop)
  $('aiCropLine').firstChild.textContent='Suggested crop · '+Math.round(100*(plan.crop?.side||1))+'%'
  $('aiLevelLine').hidden=!vision.angle;$('aiLevel').checked=!!(last?last.angle:plan.angle)
  $('aiLevelLine').firstChild.textContent='Level horizon · '+vision.angle+'°'
  if(text)requestIntent(text)
  $('aiOptions').inert=false;$('aiBar').hidden=false
  updateProof()
 }catch(error){
  if(draft===s)$('aiProgress').textContent='Analysis unavailable. Close and retry after reloading.'
 }
}
function commitEnhancement(){
 const s=draft
 if(!s?.frames||$('aiApply').disabled)return
 const recipe=makeRecipe(s.plan,s.mode,s.keep,s.opts)
 const frame=s.frames[s.keep?4:s.mode]
 if(!s.keep){
  recipe.p.result=analyze(frame);recipe.p.pal=recipe.p.result.pal
 }
 remember()
 activeLut=null;fx=recipe.fx;enableAuto(recipe.auto)
 if(!picks.length)picks=[s.plan.grade]
 choose(recipe.p);Object.assign(adj,recipe.a)
 syncFx();sliders();list(2)
 $('interpreted').textContent=$('aiNotes').textContent
 $('intelligence').close()
 notify((s.keep?'Original color':s.plan.attempts[s.mode].name)+' · '+$('aiResolution').textContent)
}
if(webEnhance){
 $('enhance').hidden=false
 $('enhance').onclick=()=>openIntelligence()
 $('aiClose').onclick=()=>$('intelligence').close()
 $('intelligence').onclose=()=>{draft?.job?.abort();draft=null}
 $('aiBefore').onclick=()=>{draft.before=!draft.before;paintProof()}
 $('aiZoom').onclick=()=>{draft.zoom=!draft.zoom;updateProof()}
 $('aiCanvas').onclick=e=>{
  if(!draft?.plan||$('aiZoom').hidden)return
  if(draft.zoom){draft.zoom=false;updateProof();return}
  const b=e.target.getBoundingClientRect(),s=draft
  const frame=s.before?null:s.opts.frame,angle=s.before?0:s.opts.angle
  const a=angle*Math.PI/180,w=source.width,h=source.height
  const scale=Math.cos(a)+Math.abs(Math.sin(a))*Math.max(w/h,h/w)
  const x=((e.clientX-b.left)/b.width*(frame?.side||1)+(frame?.left||0)-.5)*w/scale
  const y=((e.clientY-b.top)/b.height*(frame?.side||1)+(frame?.top||0)-.5)*h/scale
  s.point=[.5+(Math.cos(a)*x+Math.sin(a)*y)/w,.5+(-Math.sin(a)*x+Math.cos(a)*y)/h]
  s.zoom=true;updateProof()
 }
 for(const id of ['aiSize','aiRepair','aiKeep','aiCrop','aiLevel'])$(id).onchange=()=>{$('aiResponse').textContent='';updateProof()}
 $('aiRequest').onsubmit=e=>{e.preventDefault();if(requestIntent($('aiText').value))updateProof()}
 $('aiApply').onclick=commitEnhancement
 document.addEventListener('sceneReady',scheduleSurvey)
 if(source)scheduleSurvey()
}
