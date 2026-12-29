const presets=[
['Blade Runner 2049','Teal shadows and luminous amber highlights.','071720 104757 36747a cb7847 f2af65 ffe4be',1.12,1.12,2],
['Dune','Sun-bleached ochre and dusty bronze.','281912 704326 ac7846 d5a770 eec68b fff1d4',.61,1.09,4],
['In the Mood for Love','Deep jade, rich reds and golden light.','0a130b 1c392a 733631 b7492a e6a343 fff2c2',1.23,1.19,0],
['The Grand Budapest Hotel','Soft pastels and rose-tinted whites.','38253f 814e69 c57685 f4ac9e f8c4aa fff2de',.88,.93,18],
['The Matrix','Cool black and a green fluorescent cast.','030d09 12351e 356042 659465 96c589 e5ffd4',.54,1.22,0],
['Oppenheimer','Silver monochrome and dense contrast.','070707 303030 606060 949494 c9c9c9 ffffff',0,1.26,0],
['Moonlight','Indigo shadows and cool ocean blues.','06152d 103988 157f9b 5773b7 96bfdc d5ffff',1.13,1.08,3],
['Her','Warm reds and gentle peach tones.','391c21 943931 da6550 eb8b73 f8cb9f fff2df',1.02,.97,11],
['Mad Max: Fury Road','Blazing orange against cyan shadows.','071d26 086677 aa5423 f98121 ffc351 fff4c3',1.42,1.26,0],
['Interstellar','Muted earth tones and cool steel.','111922 344555 657479 928679 c3af99 fff1d9',.65,1.06,6],
['La La Land','Violet nights and vivid golden light.','140c35 393279 783e9d d57979 f5b457 fff1bd',1.32,1.11,3],
['The Revenant','Frosted blues and silvery daylight.','091720 284353 48667c 819baa b4c9cc eefaff',.48,1.13,2],
['Amélie','Olive greens and honeyed warmth.','101509 435118 8c6b18 b7892c e3b840 fff5b2',1.19,1.14,4],
['Chungking Express','Emerald shadows and electric yellow.','031815 006453 269d79 98b437 f3d439 fff9cb',1.3,1.24,2],
['The Lighthouse','Soft black and white with lifted shadows.','171717 393939 676767 898989 bbbbbb eaeaea',0,1.03,14],
['Lost in Translation','Hazy lilacs and muted neon pink.','221d37 484363 8d719d bc90ac dfb6bf fff3ec',.78,.94,14],
['Natural','Balanced color with no creative tint.','000000 333333 666666 999999 cccccc ffffff',1,1,0]
].map(([name,description,colors,sat,contrast,lift])=>({name,description,pal:colors.split(' ').map(h=>h.match(/../g).map(x=>parseInt(x,16))),sat,contrast,lift}))
let custom=[],current=presets[0],personal=false,automatic=true,source,stats,preview,mini,raf,split=false,busy=false
try{custom=JSON.parse(localStorage.luminLooks||'[]')}catch{}
const clamp=(v,min=0,max=255)=>Math.max(min,Math.min(max,v)),lum=(r,g,b)=>r*.299+g*.587+b*.114
function pixels(img,max){
 let s=Math.min(1,max/Math.max(img.width,img.height)),c=document.createElement('canvas'),w=c.width=Math.max(1,Math.round(img.width*s)),h=c.height=Math.max(1,Math.round(img.height*s)),ctx=c.getContext('2d')
 ctx.drawImage(img,0,0,w,h);let im=ctx.getImageData(0,0,w,h);c.width=1;return im
}
function analyze(img){
 const bins=Array.from({length:256},()=>[0,0,0,0]),d=img.data
 let count=0,chroma=0,warm=0
 for(let i=0;i<d.length;i+=4){
 if(d[i+3]<100)continue
 const r=d[i],g=d[i+1],b=d[i+2],v=bins[Math.round(lum(r,g,b))]
 v[0]+=r;v[1]+=g;v[2]+=b;v[3]++;count++;chroma+=Math.max(r,g,b)-Math.min(r,g,b);warm+=r-b
 }
 if(!count)throw Error('No visible pixels')
 function quantile(q){let n=0;return bins.findIndex(v=>(n+=v[3])>=count*q)}
 const pal=Array.from({length:6},(_,k)=>{
 let start=quantile(k/6+.01),end=quantile((k+1)/6-.01),v=[0,0,0,0]
 for(let j=start;j<=end;j++)v=v.map((x,t)=>x+bins[j][t])
 return v.slice(0,3).map(x=>x/v[3])
 })
 return {pal,lo:quantile(.02),mid:quantile(.5),hi:quantile(.98),chroma:chroma/count,warm:warm/count}
}
const defaults={Intensity:85,Exposure:0,Contrast:0,Highlights:0,Shadows:0,Whites:0,Blacks:0,Warmth:0,Tint:0,Vibrance:0,Saturation:0,Clarity:0,Fade:0,Grain:0,Vignette:0},adj={...defaults}
// Shared by the display shader and the full-resolution renderer.
function lookTable(p,a){
 const mix=a.Intensity/100,exp=2**(a.Exposure/50)
 const bands=toneOffsets(a)
 const S=stats.scene,gain=automatic?S.gain:1,bias=automatic?S.bias:0
 // A reference already supplies tone, regional hue, grain and illuminant.
 // Start from the source, otherwise it receives a second unrelated look.
 if(p.match){
  const ratio=p.parts?.color===false?1:clamp((p.chroma+4)/(stats.chroma+4),.05,2)
  const sat=(1+a.Saturation/100)*(1+mix*.26*(ratio-1))
  const table=Array.from({length:256},(_,i)=>{
   const value=(exposureRoll(i+(bands?bands[i]:0),exp)-128)*(1+a.Contrast/100)+128
   const v=value*(1-a.Fade*.004)+a.Fade*.57
   return [v,0,0,0]
  })
  return {table,sat}
 }
 const sat=(1+a.Saturation/100)*(1+mix*((p.count?p.parts?.color===false?1:clamp((p.chroma+4)/(stats.chroma+4),.05,2):p.sat)-1))
 let table=[]
 for(let i=0;i<256;i++){
 let u=i/255,weight=4*u*(1-u),y=exposureRoll(i+weight*bias+weight*46*Math.tanh((i-stats.mid)*(gain-1)/46)+(bands?bands[i]:0),exp),t=clamp(y/255*5,0,5),k=Math.min(4,Math.floor(t)),f=t-k
 let rgb=p.pal[k].map((v,j)=>v*(1-f)+p.pal[k+1][j]*f),l=lum(...rgb)
 let target=p.count?p.parts?.tone===false?y:y*.32+l*.68:(y-128)*p.contrast+128+p.lift*(1-y/255)
 let v=((y+(target-y)*mix)-128)*(1+a.Contrast/100)+128
 if(automatic&&!p.match){
 let lift=unit((64-stats.lo)/64)*unit((110-stats.mid)/110)
 v+=lift*12*Math.sin(Math.PI*Math.sqrt(u)) + (S.flat*8+3)*Math.sin((u-.5)*Math.PI*2)
 if(v>226)v=226+29*(1-Math.exp((226-v)/29))
 if(v<20)v=20*Math.exp((v-20)/20)
 }
 v=v*(1-a.Fade*.004)+a.Fade*.57
 if(automatic&&i>0)v=Math.max(v,table[i-1][0]+.01)
 table.push([v,...rgb.map((c,j)=>(c-l)*mix*(p.count?(p.parts?.color===false?0:.88):.58)*(automatic?.35+.65*weight:1))])
 }
 return {table,sat}
}
function grade(img,p,a=adj,offset=0,total=img.height){
 if(p.adaptive)return adaptivePixels(img,p,a,offset,total)
 const d=img.data,out=allocateColorImage(img),o=out.data,S=stats.scene
 const {table,sat}=lookTable(p,a)
 for(let i=0;i<d.length;i+=4){
 let y=lum(d[i],d[i+1],d[i+2]),c=table[Math.round(y)],n=i/4,x=(n%img.width+.5)/img.width-.5,h=(Math.floor(n/img.width)+offset+.5)/total-.5
 let vig=1-a.Vignette*.03*(x*x+h*h)**2,noise=a.Grain?grainAt((i>>2)+offset*img.width,img.width,y)*a.Grain*.74:0
 let value=c[0],vibrance=sat,protect=1
 if(a.Vibrance)vibrance*=1+a.Vibrance*.009*smooth(1-(Math.max(d[i],d[i+1],d[i+2])-Math.min(d[i],d[i+1],d[i+2]))/177)*(1-.75*complexion(d[i],d[i+1],d[i+2]))
 if(automatic&&!p.match){
 let avg=S.local[Math.floor((h+.5)*S.h)*S.w+Math.floor((x+.5)*S.w)]
 let detail=clamp(y-avg,-36,36)
 let color=Math.max(d[i],d[i+1],d[i+2])-Math.min(d[i],d[i+1],d[i+2])
 let skin=complexion(d[i],d[i+1],d[i+2])*(fx.lab.protect/75)
 value+=detail*(.12+.22*S.flat)*(1-.68*skin)*unit(y/35)*unit((255-y)/36)
 protect=1-.68*skin
 vibrance*=1+(.22+.35*S.pale)*unit(1-color/115)*protect-.14*unit((color-120)/100)
 }
 for(let j=0;j<3;j++){
 let z=value+(d[i+j]-y)*vibrance+c[j+1]*protect*Math.min(1,1+a.Saturation/100)+(1-j)*a.Warmth*.57+a.Tint*(j===1?-.27:.255)
 if(automatic&&!p.match){
 z-=S.wb[j]*protect*Math.min(1,vibrance)
 if(z>238)z=238+17*(1-Math.exp((238-z)/17))
 if(z<12)z=12*Math.exp((z-12)/12)
 }
 o[i+j]=z*vig+noise
 }
 o[i+3]=d[i+3]
 }
 return out
}
