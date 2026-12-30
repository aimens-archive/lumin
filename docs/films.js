// Original six-stop palette studies, from shadows through highlights.
// Each stop supplies chroma. Contrast and the black floor are independent.
const cinema=[
 ['Neon','Drive','100d29 34215e 823984 c95186 f38787 ffe6c1',1.19,1.21,2],
 ['Neon','Fallen Angels','03131e 00535b 00876e 7ba45c e5bf50 fff0a6',1.12,1.27,0],
 ['Neon','Good Time','0c0b35 1a3287 5147cb cd3b7e fb784c fff8dc',1.37,1.24,1],
 ['Neon','Only God Forgives','190523 410c49 87275b d8424d ff8249 ffd8af',1.33,1.28,0],
 ['Neon','Collateral','121c2e 203c59 48637f 897681 cca67b ffeab7',.68,1.09,6],
 ['Neon','Tron Legacy','051322 0a325a 0c7799 50b6c8 87ecf6 f2ffff',.78,1.28,1],
 ['Neon','Suspiria','160723 3c1264 862087 dc3737 ff8449 fff6cb',1.5,1.22,3],
 ['Neon','John Wick','041529 063d6c 157299 946389 d99d7e fff4dd',.93,1.25,1],
 ['Warm','The Godfather','0b0707 301c15 64432c ac6c37 e0a654 fff1ba',.71,1.29,0],
 ['Warm','The Last Emperor','200f0c 632613 9a4a20 c38432 eebc61 fff8ca',1.22,1.12,2],
 ['Warm','Days of Heaven','261c2a 564146 93654a ce884f eec77b fff6d1',.83,1.12,6],
 ['Warm','The Royal Tenenbaums','271d23 633a3a ac5142 d99b60 f5cd88 fff6d5',1.17,1.04,9],
 ['Warm','Call Me by Your Name','1e241a 3c543c 8c8754 cda167 f2d593 fffce1',1.07,1.03,7],
 ['Warm','The Darjeeling Limited','181b2a 36567a a0653e e89539 f7cd64 fff9d3',1.28,1.1,4],
 ['Warm','The Assassination of Jesse James','17120f 433329 715133 a58757 ddc691 fffedc',.57,1.14,7],
 ['Warm','Paris, Texas','260f22 63304a 9a3e35 e67144 fdae55 fff3c8',1.29,1.16,4],
 ['Cool','Arrival','161e22 384342 636c66 8c9589 b7bdb7 e8efe9',.57,.99,9],
 ['Cool','Dunkirk','071a2c 2b465b 5c7376 919084 cca87b fffadf',.66,1.21,1],
 ['Cool','The Dark Knight','030c1b 112c4b 324b6b 627d97 a4b6c6 e6f4ff',.63,1.29,0],
 ['Cool','Heat','0c1527 203c65 486699 79899e a7c8dc f9ffff',.86,1.17,4],
 ['Cool','The Shape of Water','071914 124f49 25837c 5fa396 a6c38a f7edbf',.9,1.15,3],
 ['Cool','Three Colors Blue','030a29 0b289d 344ca5 526eaa a7c5d9 f8feff',1.14,1.19,0],
 ['Cool','Ex Machina','141722 383f54 686e82 969a9c c8ccbd fffbf3',.79,1.09,2],
 ['Cool','Let the Right One In','121c24 293e56 627791 929eb4 c8d7e9 f4fcff',.54,1.05,10],
 ['Pastel','Marie Antoinette','362c42 636181 a17b9d eeb2bd fbd6cf fff9ec',.83,.92,17],
 ['Pastel','The Florida Project','362961 704792 ae6aaf e69fb5 fbcbb0 fff5d9',1.19,1,12],
 ['Pastel','Barbie','3d173f 9a3073 e55f9d ff8baa ffc8c7 fff7f0',1.38,1.04,10],
 ['Pastel','The Umbrellas of Cherbourg','23264d 3f709a 8b98b0 e78f99 ffc1a3 fffff3',1.25,.97,11],
 ['Pastel','Asteroid City','203954 407b91 7aafbe e8a96f ffd59c fffff0',.98,.96,16],
 ['Pastel','The Virgin Suicides','343043 625369 9f8181 d7ae8f f2d694 fffdd8',.74,.93,19],
 ['Pastel','The Dreamers','34252c 6c3e4e 98655e d99785 f2c5a2 fff6e9',1.1,1.06,11],
 ['Pastel','The Young Girls of Rochefort','272951 476e98 969ebb e2a48d fed791 fffdf4',1.33,1.02,13],
 ['Nature','The Tree of Life','152823 324e45 69866e b1a972 e4cc91 fffce2',.91,1.03,5],
 ['Nature','A Hidden Life','11201c 295443 578c57 99ad66 d2d99e f5fff5',1.15,1.09,6],
 ['Nature','The Green Knight','08130f 293821 676537 a69339 e0b94a f9edaf',.8,1.25,0],
 ['Nature','The Thin Red Line','0a1613 27472b 556f34 9dad58 ebda85 fffbe0',1.17,1.16,2],
 ['Nature','Into the Wild','111e31 244558 637b62 a99860 e6c76d fff9d7',.97,1.15,7],
 ['Nature','Portrait of a Lady on Fire','0e2124 1c5550 5c7a6d b37247 efaa76 fff6dd',1.16,1.18,0],
 ['Nature','The Secret Life of Walter Mitty','0d2439 2f5667 548c96 9ab4a4 e2cc9b fffbe9',1.21,1.08,4],
 ['Nature','Minari','201c18 454930 86803f b9a449 e6cb7e fffad0',.94,1,10],
 ['Drama','Se7en','0b100b 2f3217 686025 97833e b9a763 f4e6bb',.59,1.34,0],
 ['Drama','Fight Club','081815 20382a 526143 95804a d4ad70 fff3c8',.76,1.27,1],
 ['Drama','Sicario','141322 363249 615768 a27958 dba560 ffe5aa',.72,1.22,2],
 ['Drama','Joker','071b23 114c51 496a5a a47e43 dfac47 fff1ad',1.13,1.2,1],
 ['Drama','The Batman','090810 251622 5b2820 ae4030 ef7337 f8c580',.86,1.36,0],
 ['Drama','Prisoners','0a1013 29332f 4b5859 7e8477 b4b29e e2e5d8',.49,1.2,2],
 ['Drama','Parasite','111614 2d3e3a 4b6662 8b9481 cac192 f9fadd',.79,1.13,4],
 ['Drama','No Country for Old Men','150f0f 483b2e 796143 b59365 dfbf85 fff7d9',.76,1.21,1],
 ['Vivid','The Red Shoes','1f112c 463066 8c3973 d7373c fb8449 fff1ba',1.39,1.18,1],
 ['Vivid','Ran','151728 243a5e 783655 da5331 f7bd37 fffce8',1.35,1.14,1],
 ['Vivid','Hero','220708 690b11 a92419 de4928 f58b36 ffeaad',1.46,1.23,0],
 ['Vivid','The Fall','141f44 0f5e9a 437eae d3523d f4b117 fffad8',1.45,1.24,2],
 ['Vivid','Life of Pi','161541 283e83 4785b1 d48365 ffb65d fff0c6',1.25,1.11,6],
 ['Vivid','The Wizard of Oz','160d1f 154c3f 287845 bab031 f6d837 fffdeb',1.48,1.15,0],
 ['Vivid','Moulin Rouge!','1c0728 4d1d4e 98234b d63b52 f59a63 fff4ce',1.34,1.24,1],
 ['Vivid','The Great Gatsby','031421 063653 1d7770 a89242 f8c354 fff8d7',1.28,1.19,2],
 ['Mono','Roma','080808 323232 636363 949494 bdbdbd fcfcfc',0,1.09,6],
 ['Mono','Ida','191919 363636 686868 969696 cfcfcf f7f7f7',0,.95,11],
 ['Mono','The Third Man','000000 232323 595959 a0a0a0 dcdcdc ffffff',0,1.43,0],
 ['Mono','The Artist','181617 373333 696665 9d9996 d2ccc5 fffcf1',0,1.13,12],
 ['Mono','Cold War','050810 292d33 565e64 959ca2 c8cfd3 f8fcff',0,1.24,2],
 ['Mono','Metropolis','0c1112 313838 636d6e 939f9e c2cecb f8ffff',0,1.32,6],
 ['Mono','The Seventh Seal','0a0a0a 353535 707070 9c9c9c c8c8c8 ffffff',0,1.2,0],
 ['Mono','The Elephant Man','131313 353535 656565 8e8e8e bfbfbf f7f7f7',0,1.04,19]
].map(([nameGroup,name,colors,sat,contrast,lift])=>({
 name,group:nameGroup,sat,contrast,lift,
 pal:colors.split(' ').map(s=>s.match(/../g).map(x=>parseInt(x,16))),
 description:nameGroup+' · Film-inspired palette'
}))
function filmChoices(){
 const all=[...presets.slice(0,-1),...cinema,...recipes,presets.at(-1)]
 if(!stats?.scene||!vision)return all
 const context=sceneVector(vision),features=stats.scene.features
 const scored=all.map(p=>({p,score:tasteScore(taste[tasteKey(p)],features,context)}))
 return scored.sort((a,b)=>b.score-a.score).map(({p})=>p)
}
const filmStars=new Set()
try{for(const name of JSON.parse(localStorage.luminStars||'[]'))filmStars.add(name)}catch{}
$('browseFilms').onclick=()=>{
 const all=filmChoices()
 dialog('Film library',all.length+' looks · Previewed on your photo',
  '<input type=search id=filmSearch aria-label="Search films" placeholder="Search films or moods" autocomplete=off><div class=chipTrack id=genres></div><div id=filmGrid></div>','Close',()=>{})
 const modal=$('modal'),grid=$('filmGrid'),search=$('filmSearch')
 modal.classList.add('library')
 $('form').onsubmit=e=>{e.preventDefault();if(e.submitter&&document.activeElement!==search)modal.close();else search.blur()}
 const observer=typeof IntersectionObserver!=='undefined'&&new IntersectionObserver(entries=>{
  for(let e of entries)if(e.isIntersecting&&e.target.isConnected){
   observer.unobserve(e.target);thumbTasks.push(e.target)
  }
  if(thumbTasks.length&&!nextThumb)nextThumb=requestAnimationFrame(paintNextThumbnail)
 },{root:grid,rootMargin:'140px'})
 modal.addEventListener('close',()=>{observer?.disconnect();modal.classList.remove('library');grid.replaceChildren()},{once:true})
 const groups='Neon Warm Drama Pastel Cool Mono Cool Warm Vivid Cool Vivid Cool Warm Neon Mono Pastel'.split(' ')
 const category=p=>p.group||groups[presets.indexOf(p)]||'Studio'
 const simplify=t=>t.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[^a-z0-9]/g,'')
 let filter='All'
 function draw(){
  const query=simplify(search.value)
  if(observer)observer.disconnect()
  grid.replaceChildren();grid.scrollTop=0
  for(const p of all){
   if(filter==='Starred'?!filmStars.has(p.name):filter!=='All'&&filter!==category(p))continue
   if(query&&!simplify(p.name+' '+category(p)+' '+p.description).includes(query))continue
   const cell=labRow(grid,'filmCell')
   const b=toolButton(cell,'',()=>{
    remember();choose(p);modal.close();revealInspector()
    const strip=$('strip'),tile=Array.from(strip.children).find(el=>el.profile===p)
    if(tile)strip.scrollLeft+=tile.getBoundingClientRect().left-strip.getBoundingClientRect().left+(tile.clientWidth-strip.clientWidth)/2
   },current.name===p.name&&!current.count)
   const c=document.createElement('canvas'),title=document.createElement('span')
   title.textContent=p.name;b.append(c,title)
   c.drawThumb=()=>paint(c,grade(thumbImage,p,{...defaults,Intensity:defaults.Intensity}))
   if(observer)observer.observe(c);else c.drawThumb()
   const star=toolButton(cell,'★',()=>{
    if(filmStars.has(p.name))filmStars.delete(p.name);else filmStars.add(p.name)
    try{localStorage.luminStars=JSON.stringify([...filmStars])}catch{}
    star.setAttribute('aria-pressed',filmStars.has(p.name))
    if(filter==='Starred')draw()
   },filmStars.has(p.name))
   star.className='star';star.setAttribute('aria-label','Favorite '+p.name)
  }
  if(!grid.childElementCount)grid.textContent=filter==='Starred'&&!query?'Tap a star on a look to keep it here.':'No matches. Try another title or mood.'
 }
 for(let name of ['All','Starred',...new Set(all.map(category))]){
  const b=toolButton($('genres'),name,()=>{
   filter=name
   for(const tab of $('genres').children)tab.setAttribute('aria-pressed',tab===b)
   draw()
  },filter===name)
 }
 search.oninput=draw;draw()
}
