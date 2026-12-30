// Specialize a small SIMD dense kernel to each of our four fixed network
// shapes. Pack output channels in groups of four. Weights remain data.
// Unsupported browsers use the identical scalar network in detail.js.
function vectorModel(layers){
 const u=n=>n<128?[n]:[(n&127)|128,...u(n>>>7)]
 const section=(id,data)=>[id,...u(data.length),...data]
 const bytes=new WebAssembly.Memory({initial:1})
 const arena=new Float32Array(bytes.buffer)
 let cursor=32,inputs=25,start=0
 // 8 accumulators and one broadcast input, all v128.
 const body=[1,9,0x7b]
 const simd=op=>body.push(0xfd,...u(op))
 const address=(op,at)=>{body.push(0x41,0);simd(op);body.push(2,...u(4*at))}
 const read=j=>body.push(0x20,j)
 const write=j=>body.push(0x21,j)
 for(let k=0;k<layers.length;k++){
  const [matrix,bias]=layers[k],n=bias.length,groups=Math.ceil(n/4)
  for(let j=0;j<groups;j++){
   arena.set(bias.slice(j*4,j*4+4),cursor)
   address(0,cursor);cursor+=4;write(j)
  }
  for(let i=0;i<inputs;i++){
   address(9,start+i);write(8) // v128.load32_splat
   for(let j=0;j<groups;j++){
    for(let lane=0;lane<4;lane++)arena[cursor+lane]=matrix[i*n+j*4+lane]||0
    read(j);read(8);address(0,cursor);cursor+=4
    simd(0xe6);simd(0xe4);write(j) // f32x4.mul, f32x4.add
   }
  }
  start=cursor;inputs=n
  for(let j=0;j<groups;j++){
   body.push(0x41,0);read(j)
   if(k<2){simd(12);body.push(...Array(16).fill(0));simd(0xeb)} // max(x,0)
   simd(11);body.push(2,...u(4*cursor));cursor+=4
  }
 }
 body.push(11)
 const code=new Uint8Array([0,97,115,109,1,0,0,0,
  ...section(1,[1,96,0,0]),
  ...section(2,[1,1,109,1,98,2,0,1]), // import m.b, one page
  ...section(3,[1,0]),...section(7,[1,1,102,0,0]),
  ...section(10,[1,...u(body.length),...body])])
 const run=new WebAssembly.Instance(new WebAssembly.Module(code),{m:{b:bytes}}).exports.f
 const result=arena.subarray(start,start+inputs)
 return patch=>{arena.set(patch,0);run();return result}
}
