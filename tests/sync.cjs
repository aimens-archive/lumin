const fs=require('node:fs')
const assert=require('node:assert/strict')
const source=fs.readFileSync('docs/sync.js','utf8')
async function test(){
 const code=freshCode(),a=await deviceKeys(code),b=await deviceKeys(code)
 assert.notEqual(code,a.token)
 assert.equal(a.token,b.token)
 const files=[null,{id:'1 Test copy',edit:{p:{tone:new Float32Array([1,22.56,255])},fx:{},a:{Intensity:99}},file:new File([new Uint8Array([1,3,4])],'demo.jpg',{type:'image/jpeg'})}]
 for(const [i,item] of files.entries()){
  const raw=await packageData(item),body=await sealData(raw,a.key,i)
  assert.notEqual(body,await sealData(raw,a.key,i))
  const info=await openData(body,b.key,i)
  if(i){
   assert.deepEqual(info.edit,item.edit)
   assert.deepEqual(await info.file.arrayBuffer(),await item.file.arrayBuffer())
   assert.equal(info.file.name,item.file.name)
  }else{
   assert.deepEqual(Object.keys(info).sort(),['custom','lessons','taste','version'])
   assert.equal(info.lessons[0].settings.Warmth,12)
  }
  await assert.rejects(openData(body,b.key,i+1))
  await assert.rejects(openData(body,(await deviceKeys(freshCode())).key,i))
 }
 console.log('Settings and project round trips passed. Separate keys and slot bindings verified.')
}
new Function('assert',source+'\nconst custom=[],taste={},lessons=[{settings:{Warmth:12}}];return ('+test+')()')(assert).catch(e=>{console.error(e);process.exitCode=1})
