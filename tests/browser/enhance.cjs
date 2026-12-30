const {chromium,webkit}=require('playwright')
const assert=require('node:assert/strict')
const fs=require('node:fs')
async function run(){
 const safari=process.env.BROWSER==='webkit'
 const browser=await (safari?webkit:chromium).launch(safari?{}:{
  executablePath:process.env.CHROME_PATH||undefined,args:['--enable-unsafe-swiftshader']})
 try{
  const page=await browser.newPage({isMobile:true,hasTouch:true,serviceWorkers:'block',viewport:{width:320,height:568}})
  const errors=[]
  page.on('pageerror',e=>errors.push(e.message))
  await page.goto('http://127.0.0.1:8275/')
  await page.waitForFunction(()=>source&&!!preview&&!stage.classList.contains('working'))
  assert.ok(await page.evaluate(()=>$('save').getBoundingClientRect().right<=innerWidth+1))
  const fixture=await page.evaluate(()=>{
   const c=document.createElement('canvas')
   c.width=360;c.height=240
   const g=c.getContext('2d'),im=g.createImageData(360,240)
   let seed=14569
   for(let i=0;i<im.data.length;i+=4){
    const x=i/4%360,y=i/1440|0
    seed=seed*16807%2147483647
    const value=72+43*x/360+seed/2147483647*48+(x>110&&x<250&&y>35&&y<160?32:0)
    im.data.set([value-18,value,value+6,255],i)
   }
   g.putImageData(im,0,0)
   return c.toDataURL().split(',')[1]
  })
  await page.setInputFiles('#file',{name:'test.png',mimeType:'image/png',buffer:Buffer.from(fixture,'base64')})
  await page.waitForFunction(()=>source.width===360&&$('mapping').hidden&&vision.semantic)
  const ready=()=>page.waitForSelector('#aiApply:enabled')
  await page.tap('#enhance');await ready()
  assert.deepEqual(await page.locator('#aiModes span').allTextContents(),['Natural','Cinematic','Professional','Creative'])
  assert.ok(await page.evaluate(()=>draft.plan.detail.noise>.2))
  assert.equal(await page.inputValue('#aiSize'),'2x')
  await page.tap('#aiZoom');await ready()
  assert.equal(await page.getAttribute('#aiZoom','aria-pressed'),'true')
  await page.tap('#aiBefore')
  assert.equal(await page.getAttribute('#aiBefore','aria-pressed'),'true')
  await page.tap('#aiZoom');await ready()
  await page.fill('#aiText','Make the lighting more dramatic but keep my face natural.')
  await page.tap('#aiRequest button');await ready()
  assert.equal(await page.evaluate(()=>draft.mode),1)
  await page.fill('#aiText','Upscale this to 4K while preserving natural details.')
  await page.tap('#aiRequest button');await ready()
  assert.equal(await page.inputValue('#aiSize'),'4k')
  assert.equal(await page.isChecked('#aiKeep'),true)
  await page.selectOption('#aiSize','2x')
  await page.tap('#aiApply')
  await page.waitForFunction(()=>fx.enhance?.keep&&!!detailState.cache&&preview.width===720)
  assert.equal(await page.evaluate(()=>historyList.length),1)
  await page.tap('#undo')
  assert.ok(await page.evaluate(()=>!fx.enhance&&preview.width===360))
  await page.tap('#redo')
  assert.ok(await page.evaluate(()=>preview.width===720))
  await page.setViewportSize({width:1280,height:790})
  async function download(format,size,depth,width,height){
   await page.click('#save')
   if(!size)assert.equal(await page.inputValue('#outputSize'),'2x')
   await page.selectOption('#format',format)
   if(size)await page.selectOption('#outputSize',size)
   const expected=await page.textContent('#info')
   const file=page.waitForEvent('download',{timeout:90000})
   await page.click('#submit')
   const buf=fs.readFileSync(await (await file).path())
   assert.equal(buf.readUInt32BE(16),width,expected)
   assert.equal(buf.readUInt32BE(20),height,expected)
   assert.equal(buf[24],depth)
  }
  await download('png',null,8,720,480)
  await download('png16','0',16,360,240)
  await page.click('#enhance');await ready()
  await page.locator('#aiModes button').nth(2).click()
  await page.selectOption('#aiRepair','blur');await ready()
  await page.check('#aiCrop')
  const dims=await page.evaluate(()=>frameBounds(720,480,draft.plan.crop))
  await page.click('#aiApply')
  await page.waitForFunction(()=>!!fx.enhance?.frame&&$('restoreProgress').hidden)
  await download('png16',null,16,dims.width,dims.height)
  await download('png',null,8,dims.width,dims.height)
  assert.deepEqual(errors,[])
  console.log(safari?'WebKit':'Chromium','enhancement, detail comparison, commands, history, crop and neural PNG exports passed')
 }finally{await browser.close()}
}
run().catch(e=>{console.error(e);process.exitCode=1})
