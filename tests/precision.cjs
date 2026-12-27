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
 console.log('16-bit PNG streaming and fractional samples passed.')
}
new Function('assert','zlib','clamp',code+'\nreturn ('+exercise+')()')(assert,zlib,x=>Math.max(0,Math.min(255,x)))
