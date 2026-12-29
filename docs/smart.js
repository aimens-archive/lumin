// Separate color casts from brightness by subtracting each swatch's luminance.
const recipes=[
 ['Golden hour','gold','29223a 564250 96705a e39550 ffc275 fff3d2',1.15,1.08,5],
 ['Coastal light','sky','092c40 166678 4f9caa 94c7bb f4cf99 fff8df',1.12,1.05,6],
 ['Forest chrome','green','0f2020 224a40 53764e aca659 eeca84 fff4d7',1.14,1.14,5],
 ['Copper & slate','warm','0d1c30 2b485f 6d7577 d38551 f8bc87 fff4e6',1.08,1.15,3],
 ['Soft portrait','skin','1a1726 534754 9c726b e8a889 f8cdb7 fff9ef',1.01,1.04,9],
 ['Night bloom','night','100f28 28367d 896494 e97e85 f6b98f fff5dd',1.24,1.08,4],
 ['Alpine air','sky','102135 2b5167 577e88 93aaa1 d4d7c8 fffdf1',.96,1.18,1],
 ['Silver gelatin','mono','090909 393939 686868 979797 cacaca fdfdfd',0,1.2,3],
 ['Sunlit negative','skin','1b2030 464555 947576 d29474 eec89b fff5e4',1.08,1.06,12],
 ['Velvet dusk','night','151125 433557 86567c cb7782 faa56c ffe3b5',1.09,1.14,6],
 ['Clean editorial','clean','11151a 35404d 62676a a89f98 d9c9b8 fffdf9',1.09,1.08,1],
 ['Bleach bypass','muted','091112 334244 67706f 989792 c9c5b7 fffbf3',.48,1.28,0],
 ['Autumn print','green','101e20 485241 928244 d4843d f6b166 fff2cd',1.18,1.14,7],
 ['High key','bright','312d42 756576 a39399 e7b8a5 f8dfc9 fff9f2',.94,.96,13],
 ['Electric blue','night','050e25 074890 1480c8 a670ab f89b59 ffe5ab',1.3,1.18,0]
].map(([name,kind,s,sat,contrast,lift])=>({name,kind,sat,contrast,lift,pal:s.split(' ').map(h=>h.match(/../g).map(x=>parseInt(x,16))),description:'Adaptive color study'}))
const unit=v=>clamp(v,0,1)
function complexion(r,g,b){
 let range=r-b
 return unit((range-6)/18)*unit((175-range)/60)*unit((r-g)/12)*unit((g-b+6)/14)*unit((b-6)/20)*unit((.41-Math.abs((r-g)/(range||1)-.56))*5)
}
function scene(im,s){
 let {width:w,height:h,data:d}=im, stride=w+1,integral=new Float64Array(stride*(h+1)),local=new Float32Array(w*h)
 let R=0,B=0,gray=0,skin=0,green=0,blue=0,warm=0,n=0,bright=0,dark=0,mx=0,my=0
 for(let y=0;y<h;y++)for(let x=0;x<w;x++){
 let i=(y*w+x)*4,r=d[i],g=d[i+1],b=d[i+2],l=lum(r,g,b),k=(y+1)*stride+x+1
 integral[k]=integral[k-1]+integral[k-stride]-integral[k-stride-1]+(d[i+3]<100?s.mid:l)
 if(d[i+3]<100)continue
 n++;let c=Math.max(r,g,b)-Math.min(r,g,b)
 if(c<30&&l>50&&l<224){gray++;R+=r-l;B+=b-l}
 skin+=complexion(r,g,b)*(1-Math.abs(x/w-.5))
 green+=g>r+9&&g>b+9;blue+=b>r+16&&b>=g-10;warm+=r>b+25&&r>g+6
 bright+=l>200;dark+=l<50;mx+=r-g;my+=(r+g-2*b)*.577
 }
 let radius=Math.max(2,Math.round(Math.min(w,h)*.05))
 for(let y=0;y<h;y++)for(let x=0;x<w;x++){
 let a=Math.max(0,x-radius),b=Math.min(w,x+radius+1),c=Math.max(0,y-radius)*stride,e=Math.min(h,y+radius+1)*stride
 local[y*w+x]=(integral[e+b]-integral[e+a]-integral[c+b]+integral[c+a])/((b-a)*(e-c)/stride)
 }
 const span=s.hi-s.lo,flat=unit((222-span)/120),night=unit((dark/n-.18)*2.4)*unit(bright/n*30),pale=unit((47-s.chroma)/40)
 let balance=gray>n*.05?.48/gray:0,red=R*balance,bl=B*balance
 let features={night,sky:unit(blue/n*3),green:unit(green/n*4),gold:unit(warm/n*2),warm:unit((warm+blue)/n*1.6),skin:unit(skin/n*6),bright:unit((s.mid-133)/65),mono:unit((17-s.chroma)/16),clean:unit(s.chroma/95),muted:pale}
 let tag=night>.55?'Low light':flat>.5?'Low contrast':features.bright>.5?'Bright light':features.green>.55?'Leafy greens':features.sky>.5?'Cool tones':features.gold>.55?'Warm tones':pale>.55?'Muted color':'Mixed light'
 return {w,h,local,features,tag,angle:Math.atan2(my,mx),flat,night,pale,wb:[red,-(.299*red+.114*bl)/.587,bl],gain:clamp(222/Math.max(span,1),.96,1.68),bias:clamp((121-s.mid)*.53,-27,52)*(1-night*.65)}
}
function harmony(angle){
 let pal=[9,49,96,150,204,249].map((v,i)=>{
 let a=angle+(i<3?Math.PI:0),amount=[13,36,24,29,34,9][i]
 return [0,2.0944,-2.0944].map(phi=>clamp(v+amount*Math.cos(a-phi)))
 })
 return {name:'Color echo',kind:'warm',pal,sat:1.12,contrast:1.1,lift:3,description:'Complementary colors built from this photo.'}
}
function quality(im,original){
 let tones=new Uint32Array(256),difference=0,red=0,green=0,blue=0,dark=0,bright=0
 let d=im.data,base=original.data,n=0,sum=0,sq=0,sat=0,clip=0,crush=0,shift=0,skin=0,texture=0,hist=new Float32Array(32),opp=0,oa=0,ob=0
 for(let i=0;i<d.length;i+=4){
 if(d[i+3]<100)continue
 let r=d[i],g=d[i+1],b=d[i+2],l=lum(r,g,b),c=Math.max(r,g,b)-Math.min(r,g,b)
 n++;sum+=l;sq+=l*l;sat+=c;hist[l>>3]++
 difference+=Math.abs(r-base[i])+Math.abs(g-base[i+1])+Math.abs(b-base[i+2])
 tones[Math.round(l)]++;red+=r-l;green+=g-l;blue+=b-l;dark+=l<16.575;bright+=l>239.7
 clip+=(r===255||!r)+(g===255||!g)+(b===255||!b);crush+=l<6||l>250
 if(i>=4)texture+=Math.min(24,Math.abs(l-lum(d[i-4],d[i-3],d[i-2])))
 let t=complexion(base[i],base[i+1],base[i+2]);skin+=t
 shift+=t*(Math.abs(r-b-base[i]+base[i+2])+Math.abs(g-b-base[i+1]+base[i+2]))
 let x=r-g,y=(r+g-2*b)*.577
 opp+=x*x+y*y;oa+=x;ob+=y
 }
 let entropy=0;for(let v of hist)if(v)entropy-=v/n*Math.log2(v/n)
 n=Math.max(n,1)
 const sd=Math.sqrt(Math.max(0,sq/n-(sum/n)**2))
 const quantile=f=>{let count=0;return tones.findIndex(x=>(count+=x)>=f*n)/255}
 const features=[...[.05,.25,.5,.75,.95].map(quantile),sd/255,...[sat,red,green,blue].map(x=>x/n/255),dark/n,bright/n]
 const merit=gradeLikelihood(features)
 return {merit,features,change:difference/(3*n),mean:sum/n,sd,color:sat/n,clip:clip/n,crush:crush/n,shift:shift/(skin+n*.035),texture:texture/n,entropy,separation:Math.sqrt(Math.max(0,opp/n-(oa/n)**2-(ob/n)**2))}
}
let taste={}
try{taste=JSON.parse(localStorage.luminTaste||'{}')}catch{}
function tasteKey(p){return JSON.stringify([p.name,!!p.count])}
function recordTaste(key,dislike){
 const before=taste[key]
 const recent=before?[{features:before.features||Object.fromEntries(Object.keys(stats.scene.features).map(k=>[k,before[k]])),context:before.context,dislike:before.dislike},...(before.recent||[])]:[]
 taste[key]={features:stats.scene.features,context:sceneVector(vision),dislike,recent:recent.slice(0,11)}
}
function tasteScore(pref,F,context){
 if(!pref)return 0
 let votes=0,total=0,age=1
 for(const entry of [pref,...(pref.recent||[])]){
  const features=entry.features||entry
  const distance=Object.keys(F).reduce((s,k)=>s+(F[k]-(features[k]??0))**2,0)
  const local=context&&entry.context?context.reduce((s,x,i)=>s+(x-entry.context[i])**2,0):0
  const weight=age*Math.exp(-1.4*distance-.94*local)
  votes+=(entry.dislike?-10:5)*weight;total+=weight;age*=.75
 }
 return votes/Math.max(1,total)
}
function rank(test){
 let S=stats.scene,F=S.features,base=quality(test,test)
 let looks=[...recipes,harmony(S.angle),...presets.slice(0,-1).map((p,i)=>({...p,kind:['night','gold','warm','bright','green','mono','sky','skin','gold','muted','warm','sky','green','night','mono','bright'][i]})),...custom]
 let results=looks.map(p=>{
 let best
 for(let strength of [48,73,100]){
 let q=quality((p.match?finish:grade)(test,p,{...defaults,Intensity:strength}),test)
 let mono=p.sat===0,match=p.count?.32:F[p.kind]||0
 let desired=base.color<6?base.color:clamp(base.color*1.08+10,22,84)
 let pref=taste[tasteKey(p)]
 let score=4*(q.merit-base.merit)+match*8+strength*.018+tasteScore(pref,F,sceneVector(vision))
 if(p.kind==='green'&&F.green>.5)score+=2
 if(p.kind==='skin')score+=F.skin*2
 if(p.kind==='bright')score-=3*(1-F.bright)
 if(F.bright>.8&&S.flat>.65)score+=q.sd*.7+q.entropy*1.4
 if(p.kind==='mono'&&base.color>5)score-=2
 score-=Math.abs(q.mean-(126-S.night*32+F.bright*29))*.073+Math.abs(q.sd-clamp(base.sd+16,48,74))*.09
 score-=Math.abs(q.color-desired)*.054+Math.max(0,q.clip-base.clip)*29+Math.max(0,q.crush-base.crush)*60+q.shift*.07
 score+=(q.entropy-base.entropy)*3+(q.texture-base.texture)*.85+clamp(q.separation-base.separation,-16,18)*.095
 if(mono)score+=F.mono*4-(1-F.mono)*3
 if(!best||best.score<score)best={...p,score,strength,metrics:q}
 }
 return best
 }).sort((a,b)=>b.score-a.score)
 let picks=[]
 for(let p of results){
 if(picks.some(t=>(t.kind&&t.kind===p.kind)||t.pal.reduce((sum,c,i)=>sum+c.reduce((v,x,j)=>v+Math.abs(x-p.pal[i][j]),0),0)<280))continue
 picks.push(p);if(picks.length===6)break
 }
 return picks
}
