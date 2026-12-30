function lessonFromEdit(){
 const settings={}
 for(const k in adj)settings[k]=adj[k]-(current.base?.[k]??(k==='Intensity'?100:0))+(k==='Intensity'?100:0)
 return {key:current.key,features:current.features,context:sceneVector(vision),settings}
}
function saveLessons(updates){
 const keyed=new Map()
 for(const e of [...updates,...lessons])if(!keyed.has(e.key))keyed.set(e.key,e)
 const next=Array.from(keyed.values()).slice(0,200)
 localStorage.luminEdits=JSON.stringify(next);lessons=next;recentAnalysis.clear()
 if(current.adaptive)describeGrade(current)
}
function rateLook(value){
 const key=tasteKey(current)
 if(value===0)delete taste[key]
 else recordTaste(key,value<0)
 localStorage.luminTaste=JSON.stringify(taste);recentAnalysis.clear()
 $('prefer').textContent=value===1?'♥ Preferred':'♡ Prefer this'
 notify(value===1?'Preferred for similar photos.':value<0?'Less likely to be suggested.':'Rating removed.')
}
// Optional local check of the first export per open photo. Keep no image
// identifiers, metadata or filenames in the saved history.
let countedExports=new WeakSet()
function autoResults(){
 try{
  const data=JSON.parse(localStorage.luminResults||'[]')
  return Array.isArray(data)?data.filter(x=>typeof x==='boolean').slice(-100):[]
 }catch{return []}
}
function recordExport(){
 if(!editingFile||countedExports.has(editingFile)||localStorage.luminCount!=='yes')return
 const options=initial()
 options.Angle=autoAngle(vision)
 const untouched=!fx.heals?.length&&automatic&&current.adaptive&&current.name==='Auto grade'&&!activeLut&&
  Object.keys(defaults).every(k=>adj[k]===current.start.values[k])&&JSON.stringify(options)===JSON.stringify(fx)
 localStorage.luminResults=JSON.stringify([...autoResults(),!!untouched].slice(-100))
 countedExports.add(editingFile)
}
function showReport(){
 const reviewed=reviewHistory(),ready=reviewed.filter(Boolean).length
 const list=autoResults(),kept=list.filter(Boolean).length
 const total=list.length,percent=total?Math.round(100*kept/total):0
 const subtitle=total?kept+' of '+total+' first exports kept Auto unchanged ('+percent+'%).':'No exports recorded yet.'
 dialog('My Auto results',subtitle,'<div id=reportPlot><progress max=100 value="'+percent+'"></progress>'+
  '<p>Goal · 80 of 100 photos ready to export without changes.</p></div>'+
  '<p>'+(reviewed.length?ready+' of '+reviewed.length+' photos marked ready in saved reviews.':'Test your whole set, including photos you would reject.')+'</p>'+
  '<button type=button id=testReady>Review a set of photos</button>'+
  '<label class=checkline><input id=trackAuto type=checkbox> Count future exports</label>'+
  '<p>Counts the first export per opened photo. Excludes the demo and batch ZIPs. Only yes or no stays in this browser.</p>'+
  '<label class=checkline><input id=clearResults type=checkbox> Clear my results</label>','Save',async()=>{
   localStorage.luminCount=$('trackAuto').checked?'yes':'no'
   if($('clearResults').checked){localStorage.removeItem('luminResults');localStorage.removeItem('luminReview');countedExports=new WeakSet()}
  })
 $('testReady').onclick=()=>{$('modal').close();setTimeout(()=>blindReview('ready'),0)}
 try{$('trackAuto').checked=localStorage.luminCount==='yes'}catch{}
}
function learnedExport(){
 try{recordExport()}catch{}
 if(!$('learnOnSave').checked)return
 try{
  if(current.adaptive)saveLessons([lessonFromEdit()])
  else rateLook(1)
 }catch{notify('Export completed. Learning needs more browser storage.')}
}
async function fitExamples(){
 let before=Array.from($('befores').files),after=Array.from($('afters').files)
 if(before.length!==after.length||before.length>200)throw Error('Choose equal sets of up to 200 images.')
 let updates=[]
 const sortByName=(a,b)=>a.name.localeCompare(b.name,undefined,{numeric:true})
 before.sort(sortByName);after.sort(sortByName)
 for(let i=0;i<before.length;i++){
  $('submit').textContent='Fitting '+(i+1)+' of '+before.length
  const left=await readFile(before[i]),right=await readFile(after[i])
  if(Math.abs(Math.log(left.width*right.height/(left.height*right.width)))>.045)throw Error('The cropping differs for '+before[i].name+' and '+after[i].name+'. Use matching originals and edits.')
  const input=pixels(left,180),test=pixels(left,72),goal=pixels(right,72)
  const [person,faces]=await Promise.all([personMap(input),detectFaces(input,-9).catch(()=>[])])
  const e=await compute({type:'fitPair',token:-4,input,test,goal,person,faces})
  updates.push(e.lesson)
 }
 saveLessons(updates)
 notify('Learned from '+updates.length+' paired edits. New photos will use similar examples.')
}
function browsePairs(){
 dialog('Learn from photo pairs','Select the same scenes before and after editing, with matching crops. Each list is sorted by filename. Only the fitted corrections and image statistics are saved locally, up to 200 examples.',
 '<label>Originals<input type=file accept="image/*" id=befores multiple required></label><label>Finished edits<input type=file accept="image/*" id=afters multiple required></label><div id=matches></div>','Learn edits',fitExamples)
 function names(){
  const a=el=>Array.from(el.files,f=>f.name).sort((x,y)=>x.localeCompare(y,undefined,{numeric:true}))
  let left=a($('befores')),right=a($('afters'))
  $('matches').replaceChildren()
  for(let i=0;i<Math.max(left.length,right.length);i++)labCopy($('matches'),(left[i]||'Missing original')+'  /  '+(right[i]||'Missing edit'))
 }
 $('befores').onchange=$('afters').onchange=names
}
function reviewHistory(){
 try{
  const data=JSON.parse(localStorage.luminReview||'[]')
  return Array.isArray(data)?data.filter(x=>typeof x==='boolean').slice(-100):[]
 }catch{return []}
}
function blindReview(mode='original'){
 dialog('Review Auto','Choose photos from this device. Your current edit stays open.',
 '<label>Review mode<select id=reviewMode><option value=original>Blind · Auto vs original</option><option value=ready>Would I export this?</option><option value=editor>Blind · Auto vs another editor</option></select></label>'+
 '<label>Originals<input id=blindBefore type=file accept="image/*" multiple required></label>'+
 '<div id=otherEditor hidden><label>Editor name<input id=editorName type=text maxlength=40></label><label>Edited photos<input id=blindAfter type=file accept="image/*" multiple></label><p>Use matching crops. Each set is sorted by filename.</p></div>'+
 '<label id=keepVotes class=checkline hidden><input id=logVotes type=checkbox> Save yes or no answers on this device</label>'+
 '<p id=reviewHelp></p>','Start review',async()=>{
  const files=id=>Array.from($(id).files).sort((x,y)=>x.name.localeCompare(y.name,undefined,{numeric:true}))
  const a=files('blindBefore'),b=files('blindAfter'),name=$('editorName').value.trim()
  const kind=$('reviewMode').value,other=kind==='editor',log=$('logVotes').checked
  if(!a.length||other&&(a.length!==b.length||!name))throw Error('Enter an editor name and select the same number of images.')
  setTimeout(()=>compareSets(a,other?b:null,other?name:'Original',kind==='ready',log),0)
 })
 $('reviewMode').value=mode
 $('reviewMode').onchange=()=>{
  const k=$('reviewMode').value
  $('otherEditor').hidden=k!=='editor';$('keepVotes').hidden=k!=='ready'
  $('reviewHelp').textContent=k==='ready'?'See the finished Auto result alone. Mark every photo, including the ones you would skip. This test does not train Auto.':'Each pair is shuffled and the labels stay hidden until the end.'
 }
 $('reviewMode').onchange()
}
let reviewJob=-100
function compareSets(before,after,name,ready=false,log=false){
 const results=[],reasons=[]
 let cancel=false,roundId=0
 dialog(ready?'Would I export this?':'Blind comparison','','<div id=pair class=blind></div>','End review',async()=>{cancel=true})
 $('modal').addEventListener('close',()=>cancel=true,{once:true})
 const host=$('pair')
 if(ready)host.classList.add('one')
 function progress(){
  const count=v=>results.filter(x=>x===v).length
  const errors=count('Skipped'),total=results.length-errors
  return ready?count('Ready')+' of '+total+' reviewed photos ready to export. '+count('Adjust')+' need adjustments. '+count('Pass')+' rejected.':
   'Auto won '+count('Lumin')+' of '+total+' rounds. '+name+' won '+count('Other')+'. Ties · '+count('Tie')+'.'
 }
 function next(){round().catch(fail)}
 function end(){
  host.replaceChildren();$('heading').textContent='Review results'
  $('info').textContent=progress()+' Skipped · '+results.filter(v=>v==='Skipped').length+'.'
  toolButton(host,'Save results',()=>downloadBlob(new Blob([JSON.stringify({mode:ready?'Export readiness':'Blind comparison',opponent:ready?null:name,results,reasons},null,2)],{type:'application/json'}),'Lumin-review.json'))
  $('submit').textContent='Done'
 }
 async function round(){
  if(cancel)return
  const i=results.length,job=++roundId
  host.replaceChildren()
  if(i===before.length)return end()
  $('info').textContent='Preparing '+(i+1)+' of '+before.length+'…'
  let input=await readFile(before[i])
  if(cancel)return
  const other=after?await readFile(after[i]):input
  if(cancel)return
  if(Math.abs(Math.log(input.width*other.height/(input.height*other.width)))>.045)throw Error('Crops differ')
  const thumb=pixels(input,300),t=pixels(input,72)
  const [person,faces]=await Promise.all([personMap(thumb),detectFaces(thumb,-5).catch(()=>[])])
  if(cancel)return
  const res=await compute({type:'blind',token:--reviewJob,thumb,tiny:t,person,faces,custom,taste,lessons,im:pixels(input,860)})
  if(cancel||job!==roundId)return
  $('info').textContent=(i+1)+' of '+before.length+(ready?' · Would you export Auto as it is?':' · Choose the image you prefer.')
  const reason=document.createElement('select')
  reason.setAttribute('aria-label',ready?'Main reason for decision':'Main reason for choice')
  for(const label of ['Overall','Light','Color','Skin','Detail','Mood'])reason.add(new Option(label,label))
  const vote=value=>{
   if(cancel||job!==roundId||results.length!==i)return
   results.push(value);reasons.push(reason.value)
   if(ready&&log)try{localStorage.luminReview=JSON.stringify([...reviewHistory(),value==='Ready'].slice(-100))}
   catch{log=false;notify('Storage full. Save results at the end.')}
   next()
  }
  if(ready){
   const preview=document.createElement('canvas')
   paint(preview,res.img);host.append(preview,reason)
   const votes=labRow(host,'reviewVotes')
   for(const [label,key] of [['Ready to export','Ready'],['Needs work','Adjust'],['Reject','Pass']])
    toolButton(votes,label,()=>vote(key))
  }else{
   const flip=Math.random()>.5
   for(let j=0;j<2;j++){
    const own=!!j===flip,canvas=document.createElement('canvas')
    paint(canvas,own?res.img:pixels(other,860))
    toolButton(host,j?'B':'A',()=>vote(own?'Lumin':'Other')).prepend(canvas)
   }
   host.append(reason);toolButton(host,'Tie',()=>vote('Tie'))
  }
  if(i)toolButton(host,'Finish with these results',end)
 }
 function fail(){
  if(cancel)return
  host.replaceChildren()
  $('info').textContent='Could not compare photo '+(results.length+1)+'. Check the format and crop.'
  toolButton(host,'Retry',next)
  toolButton(host,'Skip photo',()=>{results.push('Skipped');reasons.push('File or crop');next()})
 }
 next()
}
function wireLearning(){
 $('pickStyle').onclick=autoStyleDialog
 $('reportCard').onclick=showReport
 $('pairs').onclick=browsePairs;$('compareApps').onclick=()=>blindReview()
 $('feedback').onclick=()=>dialog('Rate this look',current.name+' · This changes future suggestions for photos with similar lighting and color.','<label>Preference<select id=vote><option value=1>Show more like this</option><option value=-1>Show less like this</option><option value=0>Remove rating</option></select></label>','Save rating',async()=>rateLook(+$('vote').value))
 try{$('learnOnSave').checked=localStorage.luminExportLearning==='yes'}catch{}
 $('learnOnSave').onchange=()=>{try{localStorage.luminExportLearning=$('learnOnSave').checked?'yes':'no'}catch{notify('Learning choice only applies in this session.')}}
}

// The preview worker fits each choice from the source. Only a confirmed
// choice changes the live grade and creates a single undo step.
function autoStyleDialog(){
 if(!current.adaptive||!mini||batching)return
 const image=sequence,choices=[['subtle','Subtle'],['balanced','Balanced'],['bold','Bold']]
 const previews=new Map(),optionsByStyle=new Map()
 let selected=current.autoStyle||'balanced'
 dialog('Auto style','Each style adapts to this photo. Applying one replaces your current edit. You can undo it.',
  '<div id=styleCards></div><label class=checkline><input type=checkbox id=keepStyle> Use this style for future photos</label><p id=styleDetail role=status></p>',
  'Apply to this photo',async()=>{
   const grade=previews.get(selected)
   if(!grade||sequence!==image)throw Error('Please wait for the previews.')
   if($('keepStyle').checked){
    const updated={...taste,autoStyle:selected}
    try{localStorage.luminTaste=JSON.stringify(updated)}catch{throw Error('Allow storage, or uncheck the setting for future photos.')}
    taste=updated;recentAnalysis.clear()
   }
   remember()
   enableAuto(true);fx=resetGradeFx();fx.Angle=autoAngle(vision);activeLut=null;syncFx();$('interpreted').textContent=''
   picks=[grade,...optionsByStyle.get(selected)]
   list(2);choose(grade)
   if($('keepStyle').checked)notify('Auto will use this style on new photos.')
  })
 const host=$('styleCards')
 const select=style=>{
  selected=style
  for(const card of host.children)card.setAttribute('aria-pressed',String(card.dataset.key===style))
  const p=previews.get(style)
  $('styleDetail').textContent=p?p.strategy+' · '+p.tried+' trials'+((taste.autoStyle||'balanced')===style?' · Current default':''):'Comparing edits…'
  $('submit').disabled=!p
 }
 $('modal').addEventListener('close',()=>{$('submit').disabled=false},{once:true})
 for(const [style,label] of choices){
  const btn=toolButton(host,label,()=>select(style))
  btn.dataset.key=style;btn.disabled=true
  const c=document.createElement('canvas');btn.prepend(c)
  compute({type:'stylePreview',token:--reviewJob,style,stats,vision,thumb:mini,tiny,lessons,taste,refBase})
   .then(({img,grade,options})=>{
    if(!host.isConnected||image!==sequence)return
    paint(c,img);previews.set(style,grade);optionsByStyle.set(style,options);btn.disabled=false;select(selected)
   }).catch(()=>{if(host.isConnected)$('styleDetail').textContent='Preview unavailable. Close and try again.'})
 }
 select(selected)
}
