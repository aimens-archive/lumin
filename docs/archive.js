// The original File and the editable recipe share a transaction. Storage is
// opt-in, scoped to this browser and separate from short-lived queue memory.
let vault
function openVault(){
 if(vault)return Promise.resolve(vault)
 return new Promise((resolve,reject)=>{
  const req=indexedDB.open('lumin.projects',1)
  req.onupgradeneeded=()=>req.result.createObjectStore('edits',{keyPath:'id'})
  req.onsuccess=()=>{vault=req.result;resolve(vault)}
  req.onerror=()=>reject(Error('Browser storage is unavailable.'))
 })
}
async function vaultAction(method,param){
 const db=await openVault()
 const run=value=>new Promise((resolve,reject)=>{
  const t=db.transaction('edits',method==='get'||method==='getAllKeys'?'readonly':'readwrite')
  const store=t.objectStore('edits')
  const req=value===undefined?store[method]():store[method](value)
  t.oncomplete=()=>resolve(req.result)
  t.onabort=()=>reject(t.error||Error('Project storage unavailable.'))
 })
 try{
  const item=await run(param)
  if(method==='get'&&item?.file?.bytes instanceof ArrayBuffer){
   const {bytes,name,type,lastModified}=item.file
   item.file=new File([bytes],name,{type,lastModified})
  }
  return item
 }catch(error){
  // Some WebKit storage modes reject File objects in IndexedDB. Retry the
  // same transaction with raw bytes and restore the File when reading it.
  if(method==='put'&&param.file instanceof File&&error.name!=='QuotaExceededError'){
   const {file}=param
   const packed={bytes:await file.arrayBuffer(),name:file.name,type:file.type,lastModified:file.lastModified}
   return run({...param,file:packed})
  }
  throw Error('Could not access projects. Check available browser storage.')
 }
}
async function saveProject(){
 let title=$('projectName').value.trim()
 if(!title)throw Error('Enter a project name.')
 if(!source||stage.classList.contains('working'))throw Error('Wait until the photo opens.')
 const edit=snapshot(),file=editingFile||new File([await (await fetch('sample.jpg')).blob()],'Tokyo dusk.jpg',{type:'image/jpeg'})
 // Keep the fitted curves and spatial corrections for an exact editable restore.
 const id=String(Date.now())+' '+title
 await vaultAction('put',{id,file,edit})
 notify('Project saved on this device.')
}
async function restoreProject(id){
 const item=await vaultAction('get',id);if(!item)throw Error('This project is no longer available.')
 $('modal').close()
 const {file,edit}=item
 sessionEdits.clear();recentAnalysis.clear();editingFile=null;queue=[file];fileIndex=0;updateQueue()
 sessionEdits.set(file,{...edit,p:edit.p})
 enableAuto(edit.auto)
 await openPhoto(file)
 if(editingFile!==file)return
 fx=edit.fx;activeLut=edit.lut
 if(edit.p.adaptive){
  const index=picks.findIndex(p=>p.name===edit.p.name)
  if(index>=0)picks[index]=edit.p
 }
 choose(edit.p);Object.assign(adj,edit.a);syncFx();sliders()
 $('interpreted').textContent=edit.caption||''
 list(edit.p.count?true:edit.p.strength?2:false)
 notify('Project opened.')
}
async function projectList(){
 let host=$('projectList')
 try{
  const ids=await vaultAction('getAllKeys')
  if(host!==$('projectList'))return
  host.replaceChildren()
  if(!ids.length)return labCopy(host,'No projects saved yet.')
  for(const id of ids.reverse()){
   let row=labRow(host,'row')
   const title=id.slice(id.indexOf(' ')+1),date=new Date(+id.split(' ')[0]).toLocaleDateString()
   const open=toolButton(row,'',()=>restoreProject(id).catch(e=>{$('info').textContent=e.message}))
   const name=document.createElement('span');name.textContent=title;open.append(name);open.title=title
   const meta=document.createElement('small');meta.textContent=date;open.append(meta)
   const del=toolButton(row,'Delete',async()=>{
    if(del.textContent==='Delete'){del.textContent='Confirm';setTimeout(()=>del.textContent='Delete',4500);return}
    try{await vaultAction('delete',id);projectList()}catch(e){$('info').textContent=e.message}
   })
   del.setAttribute('aria-label','Delete '+title)
  }
 }catch{host.textContent='Enable browser storage to use projects.'}
}
function wireProjects(){
 $('syncDevices').onclick=syncDialog
 $('projects').onclick=()=>{
  dialog('Projects','Save a new copy with the original photo and editable settings in this browser. Clearing site data removes saved projects.',
   '<label>Project name<input type=text maxlength=64 id=projectName required></label><button type=button id=syncProject>Sync devices</button><div class=projectList id=projectList></div>','Save new project',saveProject)
  $('syncProject').onclick=()=>{$('modal').close();syncDialog()}
  $('projectName').value=$('filename').textContent.replace(/\.[^.]+$/,'')
  projectList()
 }
}
