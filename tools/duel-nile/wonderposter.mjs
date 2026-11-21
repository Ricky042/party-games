// The Wonder poster tiles (#410): per-Wonder sky bands (WSKY, six top to horizon) and scene extras (WEXTRA) for kit.mjs to
// put beside the mockup's WART. `wArt(id, true)` draws a Wonder's own mood; `wArt(id)` is the mockup's unchanged.
export const WONDER_POSTER_JS = String.raw`
const wrnd=(seed)=>{let a=seed;return()=>{a=(a*1664525+1013904223)>>>0;return a/4294967296}};
const wstars=(n,seed,ymax)=>{const r=wrnd(seed);let o='';for(let i=0;i<n;i++){o+='<circle cx="'+(r()*100).toFixed(1)+'" cy="'+(r()*ymax).toFixed(1)+'" r="'+(.3+r()*.6).toFixed(2)+'" fill="#fff6dc" opacity="'+(.5+r()*.5).toFixed(2)+'"/>'}return o};
const wcloud=(x,y,w,fill,op)=>'<g opacity="'+op+'" fill="'+fill+'"><ellipse cx="'+x+'" cy="'+y+'" rx="'+w+'" ry="'+(w*.28)+'"/><ellipse cx="'+(x+w*.4)+'" cy="'+(y-w*.18)+'" rx="'+(w*.55)+'" ry="'+(w*.26)+'"/><ellipse cx="'+(x-w*.45)+'" cy="'+(y-w*.08)+'" rx="'+(w*.5)+'" ry="'+(w*.22)+'"/></g>';
const WSKY={
 pyramids:['#3a2150','#7a3a62','#c4575a','#ee8650','#f9b55e','#fde19a'],
 library:['#150e1a','#2a1822','#4a2820','#7a4220','#b8702a','#f0a840'],
 colossus:['#3a1a2a','#6a2a30','#a8452e','#d9702e','#f0a040','#ffd070'],
 artemis:['#0a1426','#12304a','#1f5a5c','#35806c','#6ab092','#c4e6cc'],
 gardens:['#1a4a5a','#2a7a68','#58a85a','#9ac85a','#d8e070','#fff2a8'],
 mausoleum:['#2a2848','#4a4670','#7a7098','#a898b8','#d8c0c8','#f6e4dc'],
 circus:['#3a0e16','#6a1620','#a02a2a','#d04a30','#f08040','#ffc060'],
 lighthouse:['#050a1c','#0b1836','#12306a','#1c4a8a','#2c6aa0','#5a9ac0'],
 piraeus:['#0c1646','#183a7a','#2a62a8','#4a8ac8','#8ab8e0','#f0d8b0'],
 sphinx:['#100c34','#241c56','#523a78','#a0527a','#e08a60','#f8c880'],
 zeus:['#5a3a10','#9a6a1c','#d09a30','#f0c050','#fbe090','#fff6cc'],
 appian:['#2a2a50','#5a3a6a','#a0507a','#d8707a','#f0a07a','#ffd6a0']};
const WEXTRA={
 pyramids:()=>'<path d="M62 12q3-3 6 0q3-3 6 0" stroke="#3a2030" fill="none" stroke-width=".7" opacity=".7"/><path d="M0 46Q30 40 55 47T100 44V50H0Z" fill="#c4575a" opacity=".35"/>',
 library:()=>wstars(26,7,22)+'<path d="M0 56Q50 48 100 56V64H0Z" fill="#ffb64d" opacity=".12"/>',
 colossus:()=>wcloud(18,14,12,'#ffd9a8',.35)+wcloud(78,20,10,'#ffd9a8',.3)+'<path d="M0 60H100" stroke="#ffb64d" stroke-width=".6" opacity=".5"/>',
 artemis:()=>wstars(18,3,18)+'<g fill="#0f2a22" opacity=".85"><path d="M0 64V34L5 24L10 36L14 20L20 38L24 64Z"/><path d="M76 64L80 36L86 18L92 34L96 22L100 40V64Z"/></g>'+[[30,50],[64,46],[48,52],[72,54]].map(a=>'<circle cx="'+a[0]+'" cy="'+a[1]+'" r=".7" fill="#e6ff9a" opacity=".9"/><circle cx="'+a[0]+'" cy="'+a[1]+'" r="2" fill="#e6ff9a" opacity=".15"/>').join(''),
 gardens:()=>wcloud(70,12,10,'#fff6c0',.35)+[[12,22],[84,30],[90,14]].map(a=>'<circle cx="'+a[0]+'" cy="'+a[1]+'" r=".8" fill="#fff6a8" opacity=".9"/>').join('')+'<path d="M0 64Q20 56 40 60T100 58V64Z" fill="#2a7a48" opacity=".55"/>',
 mausoleum:()=>wcloud(20,16,11,'#fff0e8',.35)+wcloud(80,12,9,'#fff0e8',.28)+'<path d="M0 60H100" stroke="#fff0e8" stroke-width=".5" opacity=".4"/>',
 circus:()=>'<path d="M0 6L10 12L20 6L30 12L40 6L50 12L60 6L70 12L80 6L90 12L100 6" stroke="#ffc060" stroke-width=".7" fill="none" opacity=".8"/>'+[0,1,2,3,4,5,6,7,8,9].map(i=>'<path d="M'+(i*10+4)+' 8l3 4l-6 0Z" fill="'+(i%2?'#ffd890':'#a02a2a')+'"/>').join('')+'<path d="M0 54Q50 44 100 54V64H0Z" fill="#7a2a20" opacity=".3"/>',
 lighthouse:()=>wstars(22,5,24)+'<path d="M52 16L2 6L2 22Z" fill="#ffe08a" opacity=".16"/><path d="M0 58H100M0 61H100" stroke="#7ab8ff" stroke-width=".4" opacity=".4"/>',
 piraeus:()=>wstars(14,2,20)+'<path d="M0 62H100" stroke="#8ac8ff" stroke-width=".4" opacity=".4"/>',
 sphinx:()=>wstars(34,11,26)+'<path d="M0 54Q30 48 55 54T100 50V64H0Z" fill="#e08a4a" opacity=".25"/>',
 zeus:()=>wcloud(20,12,14,'#fff4cc',.55)+wcloud(64,6,13,'#ffe9a8',.45)+wcloud(88,26,10,'#fff4cc',.5)+wcloud(12,30,9,'#ffe9a8',.4)+'<path d="M60 2L56 14H62L58 26" stroke="#fff" stroke-width=".9" fill="none" opacity=".85"/>',
 appian:()=>wcloud(24,16,11,'#ffd6c0',.35)+[0,1,2,3,4,5,6].map(i=>'<path d="M'+(4+i*5)+' '+(30-(i%3)*3)+'v-6" stroke="#2a1a30" stroke-width=".8"/>').join('')};
function wArt(id,poster){let inner;if(poster&&WSKY[id]){WSKYO=WSKY[id];try{inner=WART[id]()}finally{WSKYO=null}inner+=WEXTRA[id]?WEXTRA[id]():''}else inner=WART[id]();return '<svg viewBox="0 0 100 64" preserveAspectRatio="xMidYMid slice" style="width:100%;height:100%;display:block">'+inner+'</svg>'}
`
