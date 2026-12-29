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
 const untouched=automatic&&current.adaptive&&current.name==='Auto grade'&&!activeLut&&
  Object.keys(defaults).every(k=>adj[k]===current.start.values[k])&&JSON.stringify(options)===JSON.stringify(fx)
 localStorage.luminResults=JSON.stringify([...autoResults(),!!untouched].slice(-100))
 countedExports.add(editingFile)
}
function showReport(){
 const list=autoResults(),kept=list.filter(Boolean).length
 const total=list.length,percent=total?Math.round(100*kept/total):0
 const subtitle=total?kept+' of '+total+' first exports kept Auto unchanged ('+percent+'%).':'No exports recorded yet.'
 dialog('My Auto results',subtitle,'<div id=reportPlot><progress max=100 value="'+percent+'"></progress>'+
  '<p>Personal target · Keep Auto unchanged in 80 of your last 100 photo exports.</p></div>'+
  '<label class=checkline><input id=trackAuto type=checkbox> Count future exports</label>'+
  '<p>Counts the first export per opened photo. Excludes the demo and batch ZIPs. Only yes or no stays in this browser.</p>'+
  '<label class=checkline><input id=clearResults type=checkbox> Clear my results</label>','Save',async()=>{
   localStorage.luminCount=$('trackAuto').checked?'yes':'no'
   if($('clearResults').checked){localStorage.removeItem('luminResults');countedExports=new WeakSet()}
  })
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
function blindReview(){
 dialog('Blind comparison','Compare Lumin with edits from another app. Use the same photo and crop. For a set, match filenames in sorted order. Each round hides and shuffles the labels.',
 '<label>Other editor<input id=editorName type=text maxlength=40 value="Lightroom Auto" required></label><label>Originals<input id=blindBefore type=file accept="image/*" multiple required></label><label>Other editor’s results<input id=blindAfter type=file accept="image/*" multiple required></label>','Start comparison',async()=>{
  const files=id=>Array.from($(id).files).sort((x,y)=>x.name.localeCompare(y.name,undefined,{numeric:true}))
  const a=files('blindBefore'),b=files('blindAfter'),name=$('editorName').value.trim()
  if(a.length!==b.length||!name)throw Error('Enter a name and select the same number of images.')
  setTimeout(()=>compareSets(a,b,name),0)
 })
}
function compareSets(before,after,name){
 let results=[],reasons=[],cancel=false
 dialog('Blind comparison','','<div id=pair class=blind></div>','End comparison',async()=>{cancel=true})
 $('modal').addEventListener('close',()=>cancel=true,{once:true})
 async function round(){
  if(cancel)return
  const i=results.length
  $('pair').replaceChildren()
  if(i===before.length){
   $('heading').textContent='Comparison results'
   $('info').textContent='Lumin won '+results.filter(v=>v==='Lumin').length+' of '+i+' rounds. '+name+' won '+results.filter(v=>v==='Other').length+'. Ties · '+results.filter(v=>v==='Tie').length+'.'
   toolButton($('pair'),'Save results',()=>downloadBlob(new Blob([JSON.stringify({editor:name,results,reasons},null,2)],{type:'application/json'}),'Lumin-comparison.json'))
   $('submit').textContent='Done';return
  }
  $('info').textContent='Preparing '+(i+1)+' of '+before.length+'…'
  let input=await readFile(before[i]),other=await readFile(after[i])
  if(cancel)return
  if(Math.abs(Math.log(input.width*other.height/(input.height*other.width)))>.045){
   $('info').textContent='These two photos have different crops. Select matching originals and edits for round '+(i+1)+'.'
   return
  }
  let thumb=pixels(input,300),t=pixels(input,72)
  let [person,faces]=await Promise.all([personMap(thumb),detectFaces(thumb,-5)])
  if(cancel)return
  const res=await compute({type:'blind',token:-5,thumb,tiny:t,person,faces,custom,taste,lessons,im:pixels(input,860)})
  if(cancel)return
  const flip=Math.random()>.5
  $('info').textContent='Round '+(i+1)+' of '+before.length+' · Choose the image you prefer.'
  const vote=value=>{
   results.push(value);reasons.push(reason.value)
   round().catch(fail)
  }
  for(let j=0;j<2;j++){
   let own=!!j===flip,canvas=document.createElement('canvas')
   paint(canvas,own?res.img:pixels(other,860))
   toolButton($('pair'),j?'B':'A',()=>vote(own?'Lumin':'Other')).prepend(canvas)
  }
  const reason=document.createElement('select')
  reason.setAttribute('aria-label','Main reason for choice')
  for(const label of ['Overall','Light','Color','Skin','Detail','Mood'])reason.add(new Option(label,label))
  $('pair').append(reason)
  toolButton($('pair'),'Tie',()=>vote('Tie'))
 }
 function fail(e){if(!cancel)$('info').textContent='Unable to finish round '+(results.length+1)+'. Check both image files.'}
 round().catch(fail)
}
function wireLearning(){
 $('reportCard').onclick=showReport
 $('pairs').onclick=browsePairs;$('compareApps').onclick=blindReview
 $('feedback').onclick=()=>dialog('Rate this look',current.name+' · This changes future suggestions for photos with similar lighting and color.','<label>Preference<select id=vote><option value=1>Show more like this</option><option value=-1>Show less like this</option><option value=0>Remove rating</option></select></label>','Save rating',async()=>rateLook(+$('vote').value))
 try{$('learnOnSave').checked=localStorage.luminExportLearning==='yes'}catch{}
 $('learnOnSave').onchange=()=>{try{localStorage.luminExportLearning=$('learnOnSave').checked?'yes':'no'}catch{notify('Learning choice only applies in this session.')}}
}
