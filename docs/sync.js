// A pairing code stays in memory. The database only receives a separate
// bearer token, the slot number, a revision and compressed ciphertext.
const syncURL='https://nxmfxzblmxrzsjzfujka.supabase.co/rest/v1/rpc/lumin_sync'
const syncPublicKey='sb_publishable_anYWGf3SA9mcamZ1sex8Nw_8C5UM2Zd'
const utf8=new TextEncoder()
function binaryText(bytes){
 let s=''
 for(let p=0;p<bytes.length;p+=16384)s+=String.fromCharCode(...bytes.subarray(p,p+16384))
 return btoa(s)
}
function readBinary(s){
 const raw=atob(s),out=new Uint8Array(raw.length)
 for(let i=0;i<out.length;i++)out[i]=raw.charCodeAt(i)
 return out
}
function safeCode(bytes){return binaryText(bytes).replaceAll('+','-').replaceAll('/','_').replace(/=+$/,'')}
function freshCode(){return safeCode(crypto.getRandomValues(new Uint8Array(32)))}
async function deviceKeys(code){
 if(!/^[A-Za-z0-9_-]{43}$/.test(code))throw Error('Paste the full 43-character pairing code.')
 const raw=readBinary(code.replaceAll('-','+').replaceAll('_','/')+'=')
 if(safeCode(raw)!==code)throw Error('Check the last character of the code.')
 const material=await crypto.subtle.importKey('raw',raw,'HKDF',false,['deriveKey','deriveBits'])
 const params=info=>({name:'HKDF',hash:'SHA-256',info:utf8.encode(info),salt:utf8.encode('Lumin sync v1')})
 return {
  token:safeCode(new Uint8Array(await crypto.subtle.deriveBits(params('vault access'),material,256))),
  key:await crypto.subtle.deriveKey(params('contents'),material,{name:'AES-GCM',length:256},false,['encrypt','decrypt'])
 }
}
async function exchange(keys,place,operation,expected=null,body=null){
 const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),45000)
 try{
  const r=await fetch(syncURL,{method:'POST',credentials:'omit',referrerPolicy:'no-referrer',cache:'no-store',
   headers:{'Content-Type':'application/json',apikey:syncPublicKey},
   body:JSON.stringify({token:keys.token,place,operation,expected,body}),signal:controller.signal})
  if(!r.ok)throw Error('Sync unavailable. Your local edits are safe. Try again later.')
  const result=await r.json()
  if(result?.error)throw Error(({size:'This copy is too large. Try a smaller project.',full:'Sync storage is full. Local copies are safe.',wait:'Wait a few seconds before saving again.',conflict:'Another device updated this copy. Check the latest version first.'})[result.error]||'Sync failed.')
  return result
 }finally{clearTimeout(timer)}
}
function serializeEdit(obj){
 return JSON.stringify(obj,(key,value)=>ArrayBuffer.isView(value)?
  {array:value.constructor.name,bytes:binaryText(new Uint8Array(value.buffer,value.byteOffset,value.byteLength))}:value)
}
function parseEdit(text){
 return JSON.parse(text,(key,value)=>{
  if(['__proto__','constructor','prototype'].includes(key))throw Error('Invalid record.')
  if(value?.array&&value.bytes){
   const types={Float32Array,Float64Array,Uint32Array,Uint8Array,Uint8ClampedArray}
   if(!Object.hasOwn(types,value.array))throw Error('Unsupported data format.')
   return new types[value.array](readBinary(value.bytes).buffer)
  }
  return value
 })
}
async function packageData(item){
 if(item&&item.file.size>10500000)throw Error('Choose a smaller project. The photo alone exceeds 10 MB.')
 const meta=item?{version:1,id:item.id,edit:item.edit,name:item.file.name,type:item.file.type}
   :{version:1,custom,lessons,taste}
 const head=utf8.encode(serializeEdit(meta))
 const size=new Uint8Array(4)
 new DataView(size.buffer).setUint32(0,head.length)
 const pack=new Blob(item?[size,head,item.file]:[size,head])
 if(pack.size>20000000)throw Error('This project is too large for sync. Save it locally.')
 return new Uint8Array(await new Response(pack.stream().pipeThrough(new CompressionStream('gzip'))).arrayBuffer())
}
async function unpackData(bytes,place){
 const reader=new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip')).getReader()
 const parts=[]
 let total=0
 for(;;){
  const {value,done}=await reader.read()
  if(done)break
  if((total+=value.length)>20000000){await reader.cancel();throw Error('Oversized sync record.')}
  parts.push(value)
 }
 const raw=new Blob(parts)
 const size=new DataView(await raw.slice(0,4).arrayBuffer()).getUint32(0)
 if(size>total-4)throw Error('Incomplete copy.')
 const meta=parseEdit(await raw.slice(4,4+size).text())
 if(meta.version!==1)throw Error('This version of Lumin cannot open that copy.')
 if(!place)return meta
 if(!meta.edit?.p||!meta.edit.fx||!meta.edit.a||typeof meta.name!=='string'||!/^\d+ /.test(meta.id)||total<=size+4)throw Error('Invalid project.')
 return {id:meta.id,file:new File([raw.slice(4+size)],meta.name,{type:meta.type}),edit:meta.edit}
}
function cipherParams(iv,place){return {name:'AES-GCM',iv,additionalData:utf8.encode('Lumin/v1/'+place)}}
async function sealData(bytes,key,place){
 const iv=crypto.getRandomValues(new Uint8Array(12))
 const encrypted=await crypto.subtle.encrypt(cipherParams(iv,place),key,bytes)
 const out=new Uint8Array(encrypted.byteLength+12);out.set(iv);out.set(new Uint8Array(encrypted),12)
 const body=binaryText(out)
 if(body.length>(place?14000000:2000000))throw Error('Too large for sync. Try a smaller file.')
 return body
}
async function openData(body,key,place){
 const bytes=readBinary(body)
 const data=await crypto.subtle.decrypt(cipherParams(bytes.slice(0,12),place),key,bytes.slice(12))
 return unpackData(data,place)
}
function mergeStyles(data){
 if(!Array.isArray(data.lessons)||!Array.isArray(data.custom)||!data.taste)throw Error('Invalid style profile.')
 const merge=(a,b,key)=>Array.from(new Map([...a,...b].map(v=>[v[key],v])).values())
 const combined=merge(data.lessons,lessons,'key')
 if(combined.length>200)throw Error('Merging would exceed 200 examples. Your local examples are unchanged.')
 const looks=merge(data.custom,custom,'name'),votes={...data.taste,...taste}
 if(Array.isArray(data.taste.pairs))votes.pairs=merge(data.taste.pairs,taste.pairs||[],'id').slice(-200)
 const save={luminEdits:combined,luminLooks:looks,luminTaste:votes}
 const before=Object.fromEntries(Object.keys(save).map(k=>[k,localStorage.getItem(k)]))
 try{for(const k in save)localStorage.setItem(k,JSON.stringify(save[k]))}
 catch(err){for(const k in before)if(before[k]==null)localStorage.removeItem(k);else localStorage.setItem(k,before[k]);throw err}
 lessons=combined;custom=looks;taste=votes;recentAnalysis.clear()
 if(current.adaptive)describeGrade(current)
 if(personal===true)list(true)
}
let pairingCode=''
async function syncDialog(){
 if(!window.crypto?.subtle||!window.CompressionStream||!window.DecompressionStream)return notify('Sync needs a recent browser and HTTPS.')
 const ids=await vaultAction('getAllKeys').catch(()=>[])
 dialog('Sync devices','Use one private code on both devices. Anyone with the code can open or remove the synced copies. Save it securely. Lumin forgets it on reload.',
  '<div class="syncBox"><label>Pairing code<input type="password" autocomplete="off" autocapitalize="off" spellcheck="false" placeholder="Paste a code or create one" id="syncCode"></label>'+
  '<div class="syncActions"><button type="button" id="newCode">New code</button><button type="button" id="revealCode">Show</button><button type="button" id="copyCode">Copy</button></div>'+
  '<label>Sync what<select id="syncSlot"><option value="0">My style and preferences</option><option value="1">Project 1</option><option value="2">Project 2</option><option value="3">Project 3</option></select></label>'+
  '<label id="projectPicker" hidden>Local project to send<select id="sendProject"></select></label><p id="syncNote"></p>'+
  '<div class="syncActions"><button type="button" id="sendCopy">Send</button><button type="button" id="receiveCopy">Receive</button><button type="button" id="clearCopy">Remove copy</button></div>'+
  '<p id="syncStatus" role="status"></p></div>','Done',async()=>{})
 const input=$('syncCode'),slot=$('syncSlot'),picker=$('sendProject'),status=$('syncStatus')
 const say=message=>status.textContent=message
 input.value=pairingCode
 for(const id of ids.reverse())picker.add(new Option(id.slice(id.indexOf(' ')+1),id))
 const refresh=()=>{
  const project=+slot.value>0
  $('projectPicker').hidden=!project||!ids.length
  $('sendCopy').disabled=project&&!ids.length
  $('syncNote').textContent=project?
   (ids.length?'Send includes the original photo, metadata and edit, encrypted on this device. About 10 MB per slot. Receive saves a new local copy.':'Save a project first to send it, or receive one from another device.') :
   'Send copies learned edits, ratings and look profiles to Supabase. Receive merges them with local entries, keeping yours if they conflict. No photos included.'
  say('')
 }
 slot.onchange=refresh;refresh()
 $('newCode').onclick=()=>{
  if(input.value&&!confirm('Create a separate code? Keep the old one to access previous copies.'))return
  pairingCode=input.value=freshCode();say('Copy this code to the second device. No data sent yet.')
 }
 $('revealCode').onclick=e=>{input.type=input.type==='text'?'password':'text';e.target.textContent=input.type==='text'?'Hide':'Show'}
 $('copyCode').onclick=async()=>{
  if(!input.value)return say('Create a code first.')
  try{await navigator.clipboard.writeText(input.value.trim());say('Copied. Keep this code private.')}
  catch{input.type='text';$('revealCode').textContent='Hide';input.select();say('Copy the selected code.')}
 }
 for(const [id,op] of [['sendCopy','write'],['receiveCopy','read'],['clearCopy','remove']]){
  $(id).onclick=async()=>{
   if(busy)return
   busy=true
   const box=status.parentElement
   box.inert=true;$('submit').disabled=true
   const place=Number(slot.value)
   try{
    const keys=await deviceKeys(input.value.trim())
    pairingCode=input.value.trim()
    say('Checking encrypted copy…')
    if(op==='read'){
     const copy=await exchange(keys,place,'read')
     if(!copy.body)throw Error('No saved copy for this code and slot.')
     const data=await openData(copy.body,keys.key,place)
     if(place){
      await vaultAction('put',{...data,id:Date.now()+' '+data.id.slice(data.id.indexOf(' ')+1)})
      say('Received. Open Projects to edit the local copy.')
     }else{
      mergeStyles(data);say('Preferences merged. New photos will use them.')
     }
     return
    }
    const old=await exchange(keys,place,'inspect')
    if(op==='remove'&&!old.revision)return say('No saved copy in this slot.')
    if(old.revision&&!confirm((op==='remove'?'Remove':'Replace')+' the synced copy from '+new Date(old.changed).toLocaleString()+'? Local copies stay on this device.'))return say('No changes made.')
    let body=null
    if(op==='write'){
     const item=place?await vaultAction('get',picker.value):null
     if(place&&!item)throw Error('Select a saved local project.')
     if(place&&!confirm('Send the encrypted original photo and edit to Supabase?'))return say('No photo sent.')
     say('Encrypting on this device…')
     body=await sealData(await packageData(item),keys.key,place)
     say('Sending encrypted copy…')
    }
    const result=await exchange(keys,place,op,old.revision,body)
    if(op==='remove'?!result.removed:!result.revision)throw Error('Transfer was not confirmed.')
    say(op==='remove'?'Cloud copy removed.':'Sent. Choose Receive on the other device.')
   }catch(err){say(err.name==='OperationError'?'Could not verify this copy. Check your code.':err.message||'Sync failed. Check your connection.')}
   finally{box.inert=false;$('submit').disabled=false;busy=false}
  }
 }
}
