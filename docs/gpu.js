// Trilinear sampling of a 3D color cube in the worker. The final pass always
// evaluates the analytic transform directly so exports don't depend on the GPU.
let accelerator,gpuNote=""
function makeGPU(){
 const canvas=new OffscreenCanvas(1,1)
 const gl=canvas.getContext('webgl2',{antialias:false,alpha:true,premultipliedAlpha:false,preserveDrawingBuffer:true})
 if(!gl)throw Error('No WebGL 2')
 const program=gl.createProgram()
 function shader(type,code){
  let s=gl.createShader(type);gl.shaderSource(s,'#version 300 es\n'+code)
  gl.compileShader(s);if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(s))
  gl.attachShader(program,s)
 }
 shader(gl.VERTEX_SHADER,'void main(){gl_Position=vec4(float((gl_VertexID<<1)&2)*2.-1.,float(gl_VertexID&2)*2.-1.,0.,1.);}')
 shader(gl.FRAGMENT_SHADER,`precision highp float;
 uniform highp sampler2D source;uniform highp sampler3D cube;out vec4 o;
 void main(){vec4 c=texelFetch(source,ivec2(gl_FragCoord.xy),0);o=vec4(texture(cube,(c.rgb*16.+.5)/17.).rgb,c.a);}`)
 gl.linkProgram(program);if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error('Link')
 gl.useProgram(program);gl.disable(gl.DITHER)
 function setup(id,target,name){
  gl.activeTexture(gl.TEXTURE0+id);gl.bindTexture(target,gl.createTexture())
  gl.texParameteri(target,gl.TEXTURE_MIN_FILTER,gl.LINEAR)
  gl.texParameteri(target,gl.TEXTURE_MAG_FILTER,gl.LINEAR)
  for(const mode of target===gl.TEXTURE_2D?[gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T]:[gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T,gl.TEXTURE_WRAP_R])gl.texParameteri(target,mode,gl.CLAMP_TO_EDGE)
  gl.uniform1i(gl.getUniformLocation(program,name),id)
 }
 setup(0,gl.TEXTURE_2D,'source');setup(1,gl.TEXTURE_3D,'cube')
 let last='',buffer
 return (im,key,op)=>{
  if(gl.isContextLost())throw Error('Context lost')
  if(last!==key){
   const cube=new Uint8Array(17**3*4),pixel=new Float32Array(3)
   for(let i=0;i<17**3;i++){
    pixel[0]=i%17*255/16;pixel[1]=(Math.floor(i/17)%17)*255/16;pixel[2]=Math.floor(i/289)*255/16
    op(pixel,0);for(let k=0;k<3;k++)cube[i*4+k]=Math.round(pixel[k])
    cube[4*i+3]=255
   }
   gl.activeTexture(gl.TEXTURE1);gl.texImage3D(gl.TEXTURE_3D,0,gl.RGBA8,17,17,17,0,gl.RGBA,gl.UNSIGNED_BYTE,cube);last=key
  }
  let w=im.width,h=im.height
  if(canvas.width!==w||canvas.height!==h||!buffer){canvas.width=w;canvas.height=h;gl.viewport(0,0,w,h);buffer=new Uint8ClampedArray(w*h*4)}
  buffer.set(im.data)
  const bytes=new Uint8Array(buffer.buffer)
  gl.activeTexture(gl.TEXTURE0);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA8,w,h,0,gl.RGBA,gl.UNSIGNED_BYTE,bytes)
  gl.drawArrays(gl.TRIANGLES,0,3);gl.readPixels(0,0,w,h,gl.RGBA,gl.UNSIGNED_BYTE,bytes)
  if(gl.isContextLost()||gl.getError()!==gl.NO_ERROR)throw Error('GPU unavailable')
  im.data.set(buffer);return true
 }
}
function previewGPU(im,key,op){
 if(accelerator===null)return false
 try{accelerator??=makeGPU();return accelerator(im,key,op)}
 catch(err){gpuNote=String(err.message).slice(0,160);accelerator=null;return false}
}
