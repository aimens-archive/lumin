// Draw straight into a second canvas under the original/compare layer.
// The source and scene analysis stay on the GPU across slider movements.
const previewVertex = `#version 300 es
void main(){
 vec2 p = vec2((gl_VertexID << 1) & 2, gl_VertexID & 2);
 gl_Position = vec4(p * 2.0 - 1.0, 0.0, 1.0);
}`

const previewFragment = `#version 300 es
precision highp float;
precision highp int;
precision highp sampler2D;
precision highp sampler3D;
uniform sampler2D source, layers, scene, masks0, masks1, masks2, tables, depthField;
uniform sampler2D fieldA, fieldB, fieldC;
uniform int layerCount;
uniform vec4 layerTone[12], layerTint[12];
uniform vec3 detailControls;
uniform sampler3D cube;
uniform vec2 resolution, turn;
uniform vec4 light, color, finishers, effects, grading, style, sceneGrade;
uniform vec3 balance, offsetRGB, splitTint, stockSlope, stockCold, stockHot;
uniform vec3 domainMin, domainSpan, hsl[8], wheels[3];
uniform vec4 local[9], stock;
uniform vec2 matches[12];
uniform bool regionMatch;
uniform vec3 areaRGB[6], lightRGB[3];
uniform bool lightMatch;
uniform float localWeight, relight, gains[12], saturation, mixLUT, lens, protection, textureAmount;
uniform bvec4 curveOn;
uniform bool adaptive, autoLight, matchTone, matchColor, guardSkin, floatLab, useHsl, useCurves;
out vec4 pixel;

float luma(vec3 c){return dot(c,vec3(.299,.587,.114));}
float sat(float x){return clamp(x,0.,1.);}
float ramp(float x){return smoothstep(0.,1.,x);}
float hi(vec3 c){return max(c.x,max(c.y,c.z));}
float skinWeight(vec3 c){
 float t=c.r-c.b, red=c.r-c.g;
 return sat((t-6.)/18.)*sat((175.-t)/60.)*sat(red/12.)*sat((c.g-c.b+6.)/14.)*
        sat((c.b-6.)/20.)*sat((.41-abs(red/(t==0.?1.:t)-.56))*5.);
}
float noiseAt(uint n){
 uint s=(n+5381u)*0x9e3779b1u;
 s=(s^(s>>16u))*0x21f0aaadu;
 return float(s^(s>>15u))/4294967296.-.5;
}
float grain(ivec2 p,float y){
 uint n=uint(p.y)*uint(resolution.x)+uint(p.x);
 uint k=uint(p.x/2)+uint(p.y/2)*65537u;
 return (.78*noiseAt(n)+.42*noiseAt(k))*(.38+.62*sin(3.14159265*sat(y/255.)));
}
float expose(float v){
 float gain=light.x;
 float x=v*gain;
 if(gain<=1.)return x;
 float width=(78.-32./gain)*min(1.,(gain-1.)*5.);
 float knee=255.-width;
 return x<=knee?x:knee+width*(1.-exp((knee-x)/width));
}
float hue(vec3 c){
 vec2 t=vec2(c.r-(c.g+c.b)*.5,.8660254*(c.g-c.b));
 return (t.x==0.&&t.y==0.)?0.:atan(t.y,t.x);
}
vec3 limited(vec3 c){
 return floatLab?c:roundEven(clamp(c,0.,255.));
}
float curveAt(float value,int channel){
 float f=clamp(value,0.,255.);
 int i=int(f);
 return mix(texelFetch(tables,ivec2(i,2),0)[channel],
            texelFetch(tables,ivec2(min(255,i+1),2),0)[channel],fract(f));
}
vec3 labColor(vec3 c){
 c=clamp(c,0.,255.);
 float y=luma(c),u=y/255.;
 if(useHsl){
  float h=mod(degrees(hue(c))+360.,360.);
  const float stops[9]=float[9](0.,30.,60.,120.,180.,230.,275.,320.,360.);
  int k=0;
  for(int i=1;i<8;i++)if(h>=stops[i])k=i;
  vec3 a=mix(hsl[k],hsl[(k+1)%8],smoothstep(stops[k],stops[k+1],h));
  float angle=a.x*.006981317;
  vec2 uv=vec2(c.r-(c.g+c.b)*.5,.8660254*(c.g-c.b));
  float base=y+a.z*.62*ramp(length(uv)/68.);
  uv=mat2(cos(angle),sin(angle),-sin(angle),cos(angle))*uv*(1.+a.y*.01);
  float r=uv.x*2./3.;
  vec3 diff=vec3(r,-.5*r+.57735027*uv.y,-.5*r-.57735027*uv.y);
  c=base+diff-luma(diff);
 }
 if(stock.x>0.){
  float neutral=luma(c);
  vec3 e=clamp((neutral+(c-neutral)*stock.z)*stockSlope/255.,.0001,.9999);
  vec3 density=1./(1.+exp(-stock.y*log(e/(1.-e))));
  vec3 v=stock.w+(250.-stock.w)*density+mix(stockCold,stockHot,u)*sin(3.14159265*u);
  c=mix(c,v,stock.x);
 }
 float lo=1.-ramp((u-.05)/.47), hiWeight=ramp((u-.48)/.47);
 c+=lo*wheels[0]+(1.-lo-hiWeight)*wheels[1]+hiWeight*wheels[2];
 if(useCurves){
  for(int j=0;j<3;j++){
   if(curveOn.x)c[j]=curveAt(c[j],0);
   if(curveOn[j+1])c[j]=curveAt(c[j],j+1);
  }
 }
 return c;
}

void main(){
 vec2 pos=vec2(gl_FragCoord.x,resolution.y-gl_FragCoord.y)-resolution*.5;
 vec2 uv=mat2(turn.x,-turn.y,turn.y,turn.x)*pos/resolution+.5;
 vec4 src=texture(source,uv);
 vec3 c=src.rgb*255.;
 float y=luma(c),chroma=hi(c)+hi(-c),skin=skinWeight(c);
 float intensity=grading.x;
 float radius=dot(uv-.5,uv-.5);
 ivec2 point=ivec2(uv*resolution);
 int index=int(clamp(floor(y+.5),0.,255.));
 vec4 band=texelFetch(tables,ivec2(index,1),0);
 vec4 meta=texture(masks2,uv);
 float vibrance=1.+color.y*ramp(1.-chroma/177.)*(1.-.75*skin);
 float angle=hue(c)*1.909859317+12.;
 int k=int(angle)%12;
 vec3 outColor;
 if(adaptive){
  vec4 ab=texture(layers,uv);
  float broad=ab.x*y+ab.y,fine=ab.z*y+ab.w;
  float protect=1.-.78*skin,window=4.*(y/255.)*(1.-y/255.);
  float detail=clamp(fine-broad,-24.,24.)*(.23+.29*style.x)
              +clamp(y-fine,-12.,12.)*(.13-.32*style.y);
  int i=int(clamp(y,0.,255.));
  float tone=mix(texelFetch(tables,ivec2(i,0),0).x,
                 texelFetch(tables,ivec2(min(i+1,255),0),0).x,fract(y));
  tone+=window*(localWeight*(detail*protect+(127.-broad)*.065*(1.-style.w))+skin*style.z*17.);
  float v=(expose(mix(y,tone,intensity)+band.r)-128.)*light.y+128.;
  v=v*light.z+light.w;
  float shift=mix(gains[k],gains[(k+1)%12],fract(angle));
  float factor=protect*(shift*grading.y+grading.z*ramp(1.-chroma/147.)-.13*ramp((chroma-152.)/85.));
  vec3 bias=window*protect*(splitTint*tanh((y-grading.w)/61.)-balance);
  vec3 d=(c-y)*color.x*(1.+intensity*factor)*vibrance+min(color.x,1.)*intensity*bias+offsetRGB;
  float scale=sat(min((255.-v)/max(.001,hi(d)),v/max(.001,hi(-d))));
  outColor=v+d*scale;
 }else{
  vec4 t=texelFetch(tables,ivec2(index,0),0);
  float safe=1.;
  vibrance*=saturation;
  if(autoLight){
   safe=1.-.68*skin*protection/.75;
   float avg=texelFetch(masks2,clamp(ivec2(uv*vec2(textureSize(masks2,0))),ivec2(0),textureSize(masks2,0)-1),0).z;
   t.x+=clamp(y-avg,-36.,36.)*(.12+.22*sceneGrade.x)*safe*sat(y/35.)*sat((255.-y)/36.);
   vibrance*=1.+(.22+.35*sceneGrade.y)*sat(1.-chroma/115.)*safe-.14*sat((chroma-120.)/100.);
  }
  outColor=t.x+(c-y)*vibrance+t.yzw*safe*min(color.x,1.)+offsetRGB;
  if(autoLight){
   outColor-=balance*safe*min(1.,vibrance);
   for(int j=0;j<3;j++){
    float z=outColor[j];
    if(z>238.)outColor[j]=255.-17.*exp((238.-z)/17.);
    if(z<12.)outColor[j]=12.*exp((z-12.)/12.);
   }
  }
 }
 float dust=finishers.y>0.?grain(point,y)*finishers.y:0.;
 outColor=limited(outColor*(1.-finishers.x*radius*radius)+dust);
 float v=luma(outColor);
 if(matchTone||matchColor||textureAmount>0.){
  float shade=matchTone?intensity*.77*(band.g-float(index)):0.;
  shade+=textureAmount*noiseAt(uint(point.y)*uint(resolution.x)+uint(point.x));
  vec2 change=mix(matches[k],matches[(k+1)%12],fract(angle));
  float amount=matchColor?intensity*(1.-.65*skin):0.;
  outColor=limited(outColor+shade+amount*((c-y)*(change.x-1.)+(c.brg-c.gbr)*change.y*.577));
 }
 vec4 data=texture(scene,uv);
 vec4 x=texture(masks0,uv),z=texture(masks1,uv);
 if(regionMatch){
  float bg=sat(z.w-meta.y-x.z-x.w-z.x);
  float shade=ramp((106.-y)/88.)*(1.-meta.y);
  vec3 delta=meta.y*areaRGB[0]+x.z*areaRGB[1]+x.w*areaRGB[2]+z.x*areaRGB[3]+bg*areaRGB[4]+shade*areaRGB[5];
  outColor=limited(outColor+delta*intensity*ramp(y/32.)*ramp((255.-y)/38.));
 }
 if(lightMatch){
  float low=ramp((139.-y)/98.),high=ramp((y-113.)/99.);
  vec3 tint=low*lightRGB[0]+(1.-low-high)*lightRGB[1]+high*lightRGB[2];
  outColor=limited(outColor+tint*intensity*(1.-meta.y*.85)*ramp(y/32.)*ramp((255.-y)/36.));
 }
 if(lightMatch||regionMatch||matchTone||matchColor||textureAmount>0.)v=luma(outColor);
 vec4 region=x.x*local[0]+x.y*local[1]+x.z*local[2]+x.w*local[3]
             +z.x*local[4]+z.y*local[5]+z.z*local[6]+z.w*local[7]+meta.x*local[8];
 float correction=region.x+region.w*(v-120.)+relight*meta.w;
 if(detailControls.z!=0.)correction+=detailControls.z*(texture(depthField,uv).x-.46)*48.*ramp(y/36.)*ramp((255.-y)/54.);
 float warm=region.y;
 if(adaptive){correction+=intensity*data.x*localWeight;warm+=intensity*data.y*localWeight;}
 outColor=limited(outColor+vec3(warm,0.,-warm)+(outColor-v)*region.z);
 if(guardSkin&&meta.y*protection>.01){
  float over=sat((max(abs(outColor.r-outColor.b-c.r+c.b),abs(2.*outColor.g-outColor.r-outColor.b-2.*c.g+c.r+c.b)*.7)-6.)/29.)*meta.y*protection*color.w;
  outColor=limited(mix(outColor,v+c-y,over));
 }
 float delta=data.w-y;
 float denoise=(effects.x+(adaptive?intensity*style.y*.48:0.))*ramp(1.-abs(delta)/30.);
 float diff=delta*(effects.y+denoise)-clamp(delta,-28.,28.)*color.z*(1.-.62*skin);
 if(detailControls.x>0.||detailControls.y>0.){
  vec3 sum=vec3(0.);
  float total=1.;
  for(int dy=-1;dy<=1;dy++)for(int dx=-1;dx<=1;dx++){
   ivec2 neighbor=point+ivec2(dx,dy);
   if((dx==0&&dy==0)||any(lessThan(neighbor,ivec2(0)))||any(greaterThanEqual(neighbor,ivec2(resolution))))continue;
   vec4 sampleColor=texelFetch(source,neighbor,0);
   if(sampleColor.a<.392)continue;
   vec3 deltaRGB=sampleColor.rgb*255.-c;
   if(dot(deltaRGB,deltaRGB)>9600.)continue;
   float lightDelta=luma(deltaRGB);
   float weight=(dx!=0&&dy!=0?.7:1.)/(1.+lightDelta*lightDelta/260.+dot(deltaRGB,deltaRGB)/3200.);
   total+=weight;sum+=weight*deltaRGB;
  }
  float value=luma(sum)/total;
  float edge=value*(detailControls.x*.72-detailControls.y*1.7*ramp((abs(value)-.7)/3.8))*(1.-.48*skin);
  outColor=limited(outColor+edge+detailControls.x*(sum/total-value));
 }
 float halo=effects.z*max(0.,data.z-z.y);
 float base=correction*(.25+3.*(v/255.)*(1.-v/255.))+diff+data.z*effects.w-lens*radius*radius*1.45;
 outColor=limited(outColor+base+vec3(halo+lens*radius*.23,halo*.26,-lens*radius*.18));
 if(mixLUT>0.){
  float n=float(textureSize(cube,0).x);
  vec3 q=clamp((outColor/255.-domainMin)/domainSpan,0.,1.);
  outColor=mix(outColor,texture(cube,(q*(n-1.)+.5)/n).rgb*255.,mixLUT);
 }
 if(floatLab)outColor=labColor(outColor);
 if(finishers.z>0.)outColor+=grain(point,luma(outColor))*finishers.z;
 if(layerCount>0){
  vec4 field=texture(fieldA,uv);
  for(int i=0;i<12;i++){
   if(i>=layerCount)break;
   if(i==4)field=texture(fieldB,uv);
   if(i==8)field=texture(fieldC,uv);
   vec4 tone=layerTone[i],tint=layerTint[i];
   vec3 mid=vec3(luma(outColor));
   vec3 adjusted=(mix(mid,outColor,tone.z)*tone.x-128.)*tone.y+128.+vec3(tone.w,0.,-tone.w);
   outColor=clamp(mix(outColor,adjusted+(255.-adjusted)*tint.rgb,field[i%4]*tint.w),0.,255.);
  }
 }
 pixel=vec4(outColor/255.,src.a);
}`

function createLivePreview(canvas){
 const gl=canvas.getContext('webgl2',{antialias:false,depth:false,stencil:false,premultipliedAlpha:false})
 if(!gl)return null
 const program=gl.createProgram()
 const shaders=[previewVertex,previewFragment].map((text,i)=>{
  const shader=gl.createShader(i?gl.FRAGMENT_SHADER:gl.VERTEX_SHADER)
  gl.shaderSource(shader,text)
  gl.compileShader(shader)
  gl.attachShader(program,shader)
  return shader
 })
 const parallel=gl.getExtension('KHR_parallel_shader_compile')
 gl.linkProgram(program)

 const locs=new Map()
 function loc(name){
  if(!locs.has(name))locs.set(name,gl.getUniformLocation(program,name))
  return locs.get(name)
 }
 const scalar=(name,value)=>gl.uniform1f(loc(name),value)
 const flag=(name,value)=>gl.uniform1i(loc(name),value?1:0)
 const vec=(name,...v)=>gl.uniform4f(loc(name),...v)
 const rgb=(name,v)=>gl.uniform3fv(loc(name),v)
 const shape=gl.TEXTURE_2D
 const table=new Float32Array(256*4*3)
 let ready=false,photo,analysis,recipeLayers,lut,curveKey
 function bind(slot){
  gl.activeTexture(gl.TEXTURE0+slot)
 }
 function prepare(){
  if(parallel&&!gl.getProgramParameter(program,parallel.COMPLETION_STATUS_KHR))return false
  if(!gl.getProgramParameter(program,gl.LINK_STATUS)){
   throw Error(shaders.map(s=>gl.getShaderInfoLog(s)).join(' ')+gl.getProgramInfoLog(program))
  }
  gl.useProgram(program)
  for(const shader of shaders)gl.deleteShader(shader)
  gl.disable(gl.DITHER)
  const names=['source','layers','scene','masks0','masks1','masks2','tables','cube','depthField','fieldA','fieldB','fieldC']
  names.forEach((name,i)=>{
   const target=name==='cube'?gl.TEXTURE_3D:shape
   bind(i)
   gl.bindTexture(target,gl.createTexture())
   for(const param of [gl.TEXTURE_MIN_FILTER,gl.TEXTURE_MAG_FILTER]){
    gl.texParameteri(target,param,name==='tables'?gl.NEAREST:gl.LINEAR)
   }
   for(const param of [gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T])gl.texParameteri(target,param,gl.CLAMP_TO_EDGE)
   if(target!==shape)gl.texParameteri(target,gl.TEXTURE_WRAP_R,gl.CLAMP_TO_EDGE)
   gl.uniform1i(loc(name),i)
   if(i>=9)gl.texImage2D(shape,0,gl.RGBA8,1,1,0,gl.RGBA,gl.UNSIGNED_BYTE,null)
  })
  bind(1)
  gl.texImage2D(shape,0,gl.RGBA16F,1,1,0,gl.RGBA,gl.FLOAT,null)
  bind(6)
  gl.texImage2D(shape,0,gl.RGBA32F,256,3,0,gl.RGBA,gl.FLOAT,null)
  bind(7)
  gl.texImage3D(gl.TEXTURE_3D,0,gl.RGB16F,1,1,1,0,gl.RGB,gl.FLOAT,null)
  ready=true
  return true
 }
 function planes(slot,w,h,a,b,c,d){
  const pixels=new Float32Array(w*h*4)
  for(let i=0,j=0;i<w*h;i++,j+=4){
   pixels[j]=a[i];pixels[j+1]=b[i];pixels[j+2]=c[i];pixels[j+3]=d?d[i]:0
  }
  bind(slot)
  gl.texImage2D(shape,0,gl.RGBA16F,w,h,0,gl.RGBA,gl.FLOAT,pixels)
 }
 function upload(im,v,p){
  let changed=false
  if(photo!==im){
   canvas.width=im.width
   canvas.height=im.height
   gl.viewport(0,0,im.width,im.height)
   gl.uniform2f(loc('resolution'),im.width,im.height)
   bind(0)
   gl.texImage2D(shape,0,gl.RGBA8,im.width,im.height,0,gl.RGBA,gl.UNSIGNED_BYTE,
     new Uint8Array(im.data.buffer,im.data.byteOffset,im.data.byteLength))
   photo=im;changed=true
  }
  if(analysis!==v){
   const {w,h,maps}=v
   planes(2,w,h,v.lift,v.warmth,v.glow,v.soft)
   planes(3,w,h,...maps.slice(0,4))
   planes(4,w,h,...maps.slice(4,8))
   planes(5,w,h,maps[8],v.guard,stats.scene.local,v.relight)
   planes(8,w,h,v.near||maps[0],maps[0],maps[0])
   analysis=v;changed=true
  }
  if(p.adaptive&&p.layers!==recipeLayers){
   planes(1,p.w,p.h,...p.layers)
   recipeLayers=p.layers;changed=true
  }
  if(activeLut!==lut){
   if(activeLut){
    const {size,data,low,high}=activeLut
    bind(7)
    gl.texImage3D(gl.TEXTURE_3D,0,gl.RGB16F,size,size,size,0,gl.RGB,gl.FLOAT,data)
    rgb('domainMin',low)
    rgb('domainSpan',high.map((n,i)=>n-low[i]))
   }
   lut=activeLut;changed=true
  }
  return changed
 }
 function updateTables(p,a,l){
  const reference=p.match?matchTable(p.match,refBase):null
  const bands=p.adaptive?toneOffsets(a):null
  const look=p.adaptive?null:lookTable(p,a)
  scalar('saturation',look?.sat??1)
  flag('matchTone',reference&&p.parts?.tone!==false)
  flag('matchColor',reference&&p.parts?.color!==false)
  const light=reference&&lightCorrections(p,analysis)
  flag('lightMatch',light)
  if(light)rgb('lightRGB[0]',light.flat())
  const areas=reference&&regionCorrections(p,analysis)
  flag('regionMatch',areas)
  if(areas)rgb('areaRGB[0]',areas.flat())
  if(reference)gl.uniform2fv(loc('matches[0]'),reference.colors.flat())
  scalar('textureAmount',reference&&p.parts?.grain!==false?
    clamp((p.match.at(-1)-refBase.at(-1))*1.5,0,10)*a.Intensity*.01:0)
  for(let i=0;i<256;i++){
   if(p.adaptive)table[i*4]=p.tone[i]
   else table.set(look.table[i],i*4)
   table[1024+i*4]=bands?bands[i]:0
   table[1025+i*4]=reference?reference.table[i]:0
  }
  const key=JSON.stringify(l.rgb)
  const newCurves=key!==curveKey
  if(newCurves){
   const curves=l.rgb.map(labCurve)
   const enabled=l.rgb.map(points=>+points.some(Boolean))
   flag('useCurves',enabled.some(Boolean))
   gl.uniform4iv(loc('curveOn'),enabled)
   for(let j=0;j<4;j++)if(enabled[j]){
    for(let i=0;i<256;i++)table[2048+i*4+j]=curves[j](i)
   }
   curveKey=key
  }
  bind(6)
  gl.texSubImage2D(shape,0,0,0,256,newCurves?3:2,gl.RGBA,gl.FLOAT,table)
 }
 // Pack four independent fields in each texture. A tone or light slider
 // only updates uniforms. Moving a pin only uploads its group of four.
 const uploaded=[]
 function uploadLayers(V){
  const edits=(fx.layers||[]).slice(0,12).filter(l=>!l.disabled)
  gl.uniform1i(loc('layerCount'),edits.length)
  if(!edits.length){uploaded.length=0;return}
  const tones=[],tints=[]
  for(const edit of edits){
   const {tone,tint}=layerParameters(edit)
   tones.push(...tone);tints.push(...tint)
  }
  gl.uniform4fv(loc('layerTone[0]'),tones)
  gl.uniform4fv(loc('layerTint[0]'),tints)
  for(let i=0;i<edits.length;i+=4){
   const group=edits.slice(i,i+4),edge=group.some(l=>l.id===fx.movingLayer)?384:1024
   const fields=group.map(l=>layerMask(l,V,edge))
   if(fields.every((m,j)=>uploaded[i+j]===m))continue
   const {w,h}=fields[0],pixels=new Uint8Array(w*h*4)
   fields.forEach(({d},j)=>{
    for(let k=0;k<d.length;k++)pixels[4*k+j]=d[k]
   })
   bind(9+i/4)
   gl.texImage2D(shape,0,gl.RGBA8,w,h,0,gl.RGBA,gl.UNSIGNED_BYTE,pixels)
   for(let j=0;j<4;j++)uploaded[i+j]=fields[j]
  }
  uploaded.length=edits.length
 }
 function draw(im,v,p,adjustments){
  if(gl.isContextLost()||(!ready&&!prepare()))return false
  const changed=upload(im,v,p)
  const a=effectiveAdjustments(p,adjustments),l=fx.lab,s=stats.scene
  const [angle,scale]=rotation(im.width,im.height)
  gl.uniform2f(loc('turn'),Math.cos(angle)/scale,Math.sin(angle)/scale)
  const warmth=a.Warmth*(p.adaptive?.54:.57)
  rgb('offsetRGB',[warmth+.255*a.Tint,-.27*a.Tint,-warmth+.255*a.Tint])
  vec('light',2**(a.Exposure/50),1+a.Contrast*.01,1-a.Fade*.004,a.Fade*.57)
  vec('color',1+a.Saturation*.01,a.Vibrance*.009,a.Clarity*.0075,unit(1-Math.abs(a.Saturation)/80))
  vec('grading',a.Intensity*.01,p.mono??0,p.vibrance??0,p.qs?.[3]??0)
  flag('adaptive',p.adaptive)
  flag('autoLight',automatic&&!p.match)
  if(p.adaptive){
   const x=p.tint*p.tintX,y=p.tint*p.tintY
   const tint=[x,-x*.5+.866*y,-x*.5-.866*y],neutral=lum(...tint)
   rgb('splitTint',tint.map(z=>z-neutral))
   gl.uniform1fv(loc('gains[0]'),p.gains)
   vec('style',p.flat,p.grain,p.faceLift,p.night)
  }else vec('sceneGrade',s.flat,s.pale,0,0)
  rgb('balance',p.adaptive?p.wb:s.wb)
  scalar('protection',l.protect*.01)
  scalar('localWeight',p.localWeight??1)
  scalar('relight',(fx.Relight||0)*.01+(p.adaptive?(p.keyFill||0)*a.Intensity*.01:0))
  flag('guardSkin',a.Intensity&&(p.adaptive||p.match||p.sat!==0)&&!p.monochrome)
  gl.uniform4fv(loc('local[0]'),l.local.flatMap(([w,s,c],i)=>[fx.zones[i]*.85,w*.48,s*.01,c*.006]))
  const spill=fx.Halation+(l.stock===2?l.amount*.28:0)
  rgb('detailControls',[(fx.Denoise||0)*.01,(fx.Sharpen||0)*.01,(fx.Separation||0)*.01+(p.adaptive?(p.separation||0)*a.Intensity*.01:0)])
  vec('effects',fx.Denoise*.0014,fx.Diffusion*.0026,spill*.68,fx.Bloom*.53)
  scalar('lens',fx.Lens)
  scalar('mixLUT',activeLut?fx.Mix*.01:0)
  flag('floatLab',labEnabled(l))
  flag('useHsl',l.hsl.some(row=>row.some(Boolean)))
  rgb('hsl[0]',l.hsl.flat())
  rgb('wheels[0]',l.wheels.flatMap(([x,y])=>[x*.45,-x*.225+y*.39,-x*.225-y*.39]))
  const film=negatives[l.stock]
  if(film){
   const [slopes,contrast,floor,sat,cold,hot]=film
   vec('stock',l.amount*.01,contrast,sat,floor)
   rgb('stockSlope',slopes);rgb('stockCold',cold);rgb('stockHot',hot)
  }else vec('stock',0,0,0,0)
  const texture=film?l.amount*.01*(l.stock===4?18:l.stock===2?13:8):0
  vec('finishers',a.Vignette*.03,a.Grain*.74,texture,0)
  uploadLayers(v)
  updateTables(p,a,l)
  gl.drawArrays(gl.TRIANGLES,0,3)
  if(changed&&gl.getError()!==gl.NO_ERROR)throw Error('Preview texture unavailable')
  return true
 }
 function release(){
  uploaded.length=0
  photo=analysis=recipeLayers=lut=null
 }
 return {draw,release}
}
