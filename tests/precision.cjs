const fs=require('node:fs'),assert=require('node:assert/strict'),zlib=require('node:zlib')
const code=fs.readFileSync('docs/print.js','utf8').split('async function exportPhoto')[0]
const exercise=async()=>{
 const p=pngStream(2,2)
 const data=new Float32Array([.25,45.3,255,255,140.75,32.2,121,255])
 await p.write(data,1);await p.write(data,1)
 const buf=Buffer.from(await (await p.close()).arrayBuffer())
 let parts=[]
 for(let i=8;i<buf.length;){
  let count=buf.readUInt32BE(i),tag=buf.toString('ascii',i+4,i+8)
  if(tag==='IHDR')assert.equal(buf[i+16],16)
  if(tag==='IDAT')parts.push(buf.slice(i+8,i+8+count))
  i+=count+12
 }
 const raw=zlib.inflateSync(Buffer.concat(parts))
 assert.equal(raw.length,34)
 for(let row=0;row<2;row++){
  const line=raw.slice(row*17+1,row*17+17)
  for(let k=8;k<16;k++)line[k]+=line[k-8]
  for(let k=0;k<8;k++)assert.equal(line.readUInt16BE(k*2),Math.round(data[k]*257))
 }
 const wide=pngStream(2,1,true)
 const input=new Float32Array([255,0,0,255,90.5,90.5,90.5,255])
 const mapped=input.slice()
 mapDisplayP3(mapped,input,null,0)
 assert.ok(mapped[0]>233&&mapped[0]<235&&mapped[1]>50&&mapped[1]<52&&mapped[2]>34&&mapped[2]<37)
 assert.ok(Math.abs(mapped[6]-90.5)<.001)
 const original=input.slice()
 mapDisplayP3(original,input,input,1)
 assert.equal(original[0],255)
 assert.equal(original[1],0)
 await wide.write(mapped,1)
 const encoded=Buffer.from(await (await wide.close()).arrayBuffer())
 const at=encoded.indexOf('iCCP'),size=encoded.readUInt32BE(at-4)
 assert.ok(at>0&&encoded.indexOf('sRGB')===-1)
 const icc=zlib.inflateSync(encoded.subarray(at+16,at+4+size))
 assert.equal(icc.length,icc.readUInt32BE(0))
 assert.equal(icc.toString('ascii',36,40),'acsp')
 assert.equal(icc.toString('ascii',16,20),'RGB ')
 console.log('16-bit PNG streaming, fractional samples and embedded Display P3 profile passed.')
}
new Function('assert','zlib','clamp',code+'\nreturn ('+exercise+')()')(assert,zlib,x=>Math.max(0,Math.min(255,x)))
