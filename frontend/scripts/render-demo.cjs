const fs=require('fs'),{Resvg}=require('@resvg/resvg-js'),{spawn}=require('child_process')
const logo=fs.readFileSync('frontend/public/bims.svg','utf8').replace('width="183" height="62"','width="163" height="55" x="50" y="31"')
const blue='#0D47A1',ink='#132f59',sky='#e9f3ff',muted='#486389',white='#fff'
const clamp=x=>Math.min(1,Math.max(0,x)),smooth=x=>(x=clamp(x),x*x*(3-2*x)),ease=x=>1-(1-clamp(x))**3
const rect=(x,y,w,h,r,c)=>`<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" fill="${c}"/>`
const dot=(x,y,r,c)=>`<circle cx="${x}" cy="${y}" r="${r}" fill="${c}"/>`
const path=(d,c,w=0)=>`<path d="${d}" ${w?'stroke="'+c+'" stroke-width="'+w+'" stroke-linecap="round" stroke-linejoin="round" fill="none"':'fill="'+c+'"'} />`
const text=(x,y,v,size=32,c=ink,a='start',weight=700)=>`<text x="${x}" y="${y}" fill="${c}" font-family="Segoe UI" font-size="${size}" font-weight="${weight}" text-anchor="${a}">${v}</text>`
const group=(x,y,s,o=1)=>`<g opacity="${o}" transform="translate(${x} ${y})">${s}</g>`
const card=(x,y,w,h,c=white)=>rect(x,y+9,w,h,30,'#d7e6fa')+rect(x,y,w,h,30,c)
const nums=(n,f)=>Array.from({length:n},(_,i)=>f(i)).join('')
const check=(x,y)=>dot(x,y,21,'#188870')+path('M'+(x-9)+' '+y+'l6 7 13-14',white,4)
function train(t){
 const x=1680*t/12-135
 const wheels=nums(2,i=>group(25+62*i,0,dot(0,0,18,ink)+dot(0,0,12,'#96cafa')+`<g transform="rotate(${t*430})">${dot(0,6,4,blue)}</g>`))
 return group(x,750,nums(2,i=>group(-120*(i+1),0,rect(5,-14,130,7,3,ink)+nums(4,j=>rect(12+j*23,-54-(j%3)*7,20,51,4,['#74baf4','#f6b551',blue,'#5dbeb2'][j]))+rect(0,-32,110,29,7,blue)+wheels))+
 rect(0,-82,56,72,8,blue)+rect(-6,-88,68,11,5,ink)+rect(11,-71,32,32,6,'#e1f4ff')+rect(77,-71,16,35,4,ink)+rect(72,-75,26,10,4,blue)+rect(51,-52,60,43,12,'#3b87d8')+rect(0,-22,120,14,5,'#ffbb52')+dot(108,-36,8,'#ffe398')+wheels+
 nums(3,i=>{let q=(t*.95+i/3)%1;return group(85-60*q,-85-65*q,dot(0,0,6+12*q,white),1-q)}))
}
function scene(i,u){
 const p=ease(u/.7)
 let body=''
 if(!i){
 body=nums(3,j=>{
 const a=ease((u-.13*j)/.65)
 const icon=[path('M-38 -23Q-18 -30 0 -18Q18 -30 38 -23V26Q18 19 0 31Q-18 19 -38 26Z M0 -18V31',white,6),path('M-28 30L5 -31L37 30Z M-38 30H43',white,6)+dot(-25,-18,10,'#ffcb6a'),path('M-35 -26H35V24H0L-20 38V24H-35Z',white,6)+text(0,12,'Aa',32,white,'middle')][j]
 return group(48+j*400,243+50*(1-a)-9*Math.sin(clamp((u-1.2-j*.3)/.7)*Math.PI),card(0,0,384,316)+(j===1?group(0,0,'<rect x="2" y="2" width="380" height="312" rx="30" fill="#eef6ff" stroke="#3974bc" stroke-width="4"/>'+check(337,46),smooth((u-2.2)/.3)):'')+dot(192,103,64,[blue,'#327bc8','#146c92'][j])+group(192,103,icon)+text(192,225,['Biologi','Matematika','Bahasa Inggris'][j],36,ink,'middle')+text(192,273,['2 materi','4 materi','3 materi'][j],28,muted,'middle',500),a)})
 }else if(i===1){
 body=card(70,230,1140,340)+text(116,295,'Matematika',36)+text(116,368,'12 × 8 = …',52)+rect(915,264,244,68,22,sky)+text(1037,311,'00 : '+(59-Math.floor(u)),36,blue,'middle')
 body+=nums(4,j=>{const a=smooth((u-1.25)/.25),yes=j===2&&a>0
 return group(116+j*266,414,rect(0,0,248,100,20,yes?'#ddf5ee':sky)+text(30,63,'ABCD'[j],34,yes?'#167760':blue)+text(109,64,[84,88,96,98][j],38,ink,'middle')+(yes?group(205,50,check(0,0),a):''))})
 let m=smooth((u-.35)/.96)
 body+=group(1140-330*m,546-80*m+10*Math.sin(clamp((u-1.25)/.28)*Math.PI),path('M0 0L7 47L19 34L30 54L41 48L29 28L48 26Z',ink),smooth(u/.3)*(1-smooth((u-1.7)/.3)))
 }else{
 const q=smooth((u-.15)/1.55)
 body=card(70,230,1140,340)+text(125,304,'Hasil ujian',36)+text(125,357,'Matematika',29,muted,'start',500)+dot(515,400,104,'#e6effd')+`<circle cx="515" cy="400" r="90" stroke="${blue}" stroke-width="22" fill="none" stroke-linecap="round" stroke-dasharray="${480.66*q} 600" transform="rotate(-90 515 400)"/>`+dot(515,400,78,white)+text(515,422,Math.round(85*q),64,blue,'middle')+text(125,475,'Nilai CBT',32,blue)
 body+=nums(5,j=>{const h=[85,112,100,144,175][j]*ease((u-.18*j)/.95);return rect(722+j*85,492-h,54,h,10,j===4?blue:'#99c9fc')})+text(917,299,'Perkembangan nilai',30,ink,'middle')
 }
 return text(640,177,['Pilih kelasmu','Kerjakan kuis','Pantau hasil belajar'][i],57,ink,'middle')+body
}
function frame(n){
 const t=n/30,i=Math.floor(t/4),u=t%4,k=smooth((u-3.38)/.62)
 const panel=(j,v,offset,alpha)=>group(offset,0,scene(j,v),alpha)+group(offset,0,rect(925,35,306,52,26,white)+text(1078,70,['01   /   Kelas','02   /   Kuis','03   /   Nilai'][j],26,blue,'middle'),alpha)
 const hills=path('M0 663Q140 540 370 678T800 677T1280 650V800H0Z','#dfedff')+path('M0 704Q200 625 465 723T900 709T1280 700V800H0Z','#c9e2fb')
 const s='<svg xmlns="http://www.w3.org/2000/svg" width="1280" height="800"><defs><linearGradient id="bg" x2="0" y2="1"><stop stop-color="#f6faff"/><stop offset="1" stop-color="#e3efff"/></linearGradient></defs>'+rect(0,0,1280,800,0,'url(#bg)')+hills+logo+panel(i,u+.62,-340*k,1-k)+(k?panel((i+1)%3,u-3.38,340*(1-k),k):'')+nums(3,j=>rect(580+j*44,615,32,8,4,j===((i+(k>.5?1:0))%3)?blue:'#afc9ea'))+nums(40,j=>rect(j*32,770,16,13,3,'#7d9dc1'))+rect(0,765,1280,7,3,'#527ca8')+train(t)+'</svg>'
 return new Resvg(s,{font:{loadSystemFonts:false,fontFiles:['C:/Windows/Fonts/segoeui.ttf','C:/Windows/Fonts/segoeuib.ttf']}}).render().asPng()
}
async function run(){
const ff=spawn(process.argv[2],['-loglevel','error','-y','-f','image2pipe','-framerate','30','-vcodec','png','-i','-','-an','-c:v','libopenh264','-b:v','2600k','-pix_fmt','yuv420p','-movflags','+faststart','frontend/public/bims-demo.mp4'],{stdio:['pipe','inherit','inherit']})
for(let n=0;n<360;n++){const data=frame(n);if(n===45)fs.writeFileSync('frontend/public/bims-poster.png',data);if(!ff.stdin.write(data))await require('events').once(ff.stdin,'drain')}
ff.stdin.end()
}
run()
