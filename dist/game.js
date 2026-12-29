const $=id=>document.getElementById(id),canvas=document.querySelector('canvas'),c=canvas.getContext('2d')
const defaults=[50,30,30],settings=[...defaults]
;['Speed limit','East–west green','North–south green'].forEach((name,i)=>{
 const min=i?10:30,max=i?60:80,unit=i?' s':' km/h'
 $('sliders').insertAdjacentHTML('beforeend','<label style="display:block;margin-top:20px"><span class="line">'+name+'<output></output></span><input type="range" step="5" min="'+min+'" max="'+max+'"><small class="line"><span>'+min+unit+'</span><span>'+max+unit+'</span></small></label>')
 const el=document.querySelectorAll('input')[i]
 el.oninput=()=>{settings[i]=+el.value;el.previousSibling.lastChild.textContent=el.value+unit}
})
$('defaults').onclick=()=>document.querySelectorAll('input').forEach((el,i)=>{el.value=defaults[i];el.oninput()})
$('defaults').click()
// One step represents 0.1 seconds. Road scale is 4 pixels per metre.
function model(){
 let seed=401
 const random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
 const lanes=Array.from({length:4},(_,i)=>Array.from({length:5},(_,j)=>({x:-105-j*69-i*12,v:0,color:(j+i*3)%8})))
 const rates=[[.47,.38,.19,.16],[.22,.22,.22,.22],[.18,.21,.4,.43],[.09,.07,.06,.08]][$('period').selectedIndex]
 const m={lanes,t:0,wait:0,count:0,q:0,phase:0,age:0}
 m.step=rules=>{
  m.t++;m.age++;m.q=0
  // A clearance interval lets the slowest legal crossing clear the box.
  if(m.age>=10*(m.phase%2?7:rules[1+m.phase/2])){m.phase=(m.phase+1)%4;m.age=0}
  lanes.forEach((lane,i)=>{
   const r=random(),color=Math.floor(random()*8)
   if(r<rates[i]/10)lane.push({x:Math.min(i<2?-470:-290,(lane.at(-1)?.x??0)-32),v:0,color})
   let front=Infinity
   for(const car of lane){
    const stop=m.phase===2*(i>>1)||car.x> -93?Infinity:-93
    const gap=Math.min(front-31,stop)-car.x
    car.v=Math.max(0,Math.min(car.v+1.1,rules[0]/.9,gap*10,(front-31-car.x)/1.05,Math.sqrt(Math.max(0,32*gap))))
    let old=car.x;car.x+=car.v/10;front=car.x
    if(old<90&&car.x>=90)m.count++
    if(car.v<1){m.q++;m.wait++}
   }
   while(lane[0]?.x>500)lane.shift()
  })
 }
 return m
}
const rect=(x,y,w,h,f,r=0)=>{c.fillStyle=f;c.beginPath();c.roundRect(x,y,w,h,r);c.fill()}
function circle(x,y,r,f){c.fillStyle=f;c.beginPath();c.arc(x,y,r,0,7);c.fill()}
function tree(x,y,r){
 circle(x+6,y+8,r,'#38583750');circle(x,y,r,'#38734f');circle(x-2,y-4,r*.9,'#509b59');circle(x-6,y-8,r*.58,'#79b960')
}
function roof(x,y,w,h,col){
 rect(x+10,y+15,w,h,'#32483b55',4);rect(x,y,w,h+9,'#746961',3);rect(x,y,w,h,'#fff5df',3);rect(x+5,y+5,w-10,h-10,col)
 for(let j=12;j<w-30;j+=36){rect(x+j,y+14,24,17,'#0002');rect(x+j,y+11,22,16,'#edf0e9');rect(x+j+3,y+14,16,9,'#85939a')}
 for(let j=12;j<w-15;j+=24)rect(x+j,y+h,14,6,'#394953')
}
const colors=['#ef6449','#fffaf0','#56b6e9','#ffd05d','#bdbed0','#fafafa','#264b6a','#77d8b8']
function auto(x,y,k){
 rect(x-10,y-4,24,13,'#15212688',4);rect(x-12,y-6,24,12,colors[k],3);rect(x-8,y-5,14,10,'#294150',2);rect(x-5,y-5,7,10,colors[k],1)
 for(let a of [-5,3]){rect(x+10,y+a,2,2,'#fffbd6');rect(x-12,y+a,2,2,'#ec473d')}
}
rect(0,0,900,540,'#a8cf83')
for(let x=0;x<900;x+=38)for(let y=0;y<540;y+=38)rect(x,y,38,38,(x+y)%76?'#ffffff08':'#00000003')
for(let w of [148,121,114]){
 let color=w===148?'#dadac9':w===121?'#788185':'#46505b'
 rect(450-w/2,0,w,540,color);rect(0,270-w/2,900,w,color)
}
roof(-16,14,192,110,'#c5c6bf');roof(712,405,210,122,'#d1b49c');roof(19,389,137,95,'#baa999')
for(let [x,y] of [[554,12],[181,370]]){
 rect(x,y,155,105,'#818c8c',6)
 for(let j=0;j<7;j++){
 rect(x+9+j*22,y+6,2,35,'#eeeada');rect(x+9+j*22,y+65,2,35,'#eeeada')
 c.save();c.translate(x+20+j*22,y+24);c.rotate(Math.PI/2);if(j%3===0)auto(0,0,j);if(j===1||j===4)auto(57,0,j);c.restore()
 }}
for(let [x,y] of [[224,38],[304,98],[254,129],[323,18],[755,65],[833,112],[877,35],[580,415],[629,477],[35,515],[286,510]])tree(x,y,30)
for(let x=15;x<900;x+=51)if(Math.abs(x-450)>100)for(let y of [168,363])tree(x,y,15+(x%9))
for(let y of [26,80,134,402,456,510])for(let x of [350,550])tree(x,y,17)
function rotate(i){c.save();c.translate(450,270);c.rotate([0,Math.PI,Math.PI/2,-Math.PI/2][i])}
for(let i=0;i<4;i++){
 rotate(i)
 rect(-460,1,405,2,'#ffcf65');rect(-460,53,405,2,'#d8ded9')
 rect(-460,42,375,1,"#b6bec5")
 for(let y=-50;y<53;y+=10)rect(-77,y,15,5,'#e4e8df')
 rect(-82,4,3,49,'#fff')
 c.restore()
}
rect(63,201,142,32,'#126d57',5);rect(67,205,134,24,'#f6fff7',3);rect(68,206,132,22,'#126d57',3)
c.fillStyle='white';c.font='bold 15px Arial';c.fillText('TO  401    EAST',81,222)
const bg=document.createElement('canvas');bg.width=900;bg.height=540;bg.getContext('2d').drawImage(canvas,0,0)
let m,baseline,playing=true,challenge=false,speed=1
function restart(run=false){
 challenge=run;playing=true;m=model();baseline=model()
 for(let n=0;n<3000;n++)baseline.step(defaults)
 $('start').textContent=run?'End challenge':'Start challenge'
 $('goal').innerHTML='<strong style="font-size:16px;letter-spacing:0">'+(run?'Challenge in progress':'Practice mode')+'</strong><br>Beat '+seconds(baseline.wait)+' car-seconds of stopped time with the same arrivals.'
 $('pause').textContent='Ⅱ'
}
const seconds=v=>(v/10).toFixed(1)
function draw(){
 c.drawImage(bg,0,0)
 m.lanes.forEach((lane,i)=>{
 rotate(i)
 for(let car of lane)auto(car.x+car.v*elapsed/1000,22,car.color)
 rect(-112,62,44,20,'#263134',6)
 for(let j=0;j<3;j++)circle(-103+j*13,72,5,(m.phase===2*(i>>1)?2:m.phase===2*(i>>1)+1&&m.age<20?1:0)===j?['#ff5449','#ffcb44','#49fa8b'][j]:'#101c21')
 c.restore()
 })
 const pad=n=>String(Math.floor(n)).padStart(2,'0')
 $('clock').textContent=[8,12,5,10][$('period').selectedIndex]+':'+pad(m.t/600)+':'+pad(m.t/10%60)+($('period').selectedIndex?' PM':' AM')
 $('count').textContent=m.count;$('queue').textContent=m.q;$('delay').textContent=seconds(m.wait)+' s'
 $('timer').textContent=(m.phase%2?'Clear':m.phase?'N–S':'E–W')+' · '+Math.max(0,Math.ceil((m.phase%2?7:settings[1+m.phase/2])-m.age/10))+'s'
}
function show(title,msg){$('heading').textContent=title;$('message').textContent=msg;$('modal').showModal()}
$('start').onclick=()=>restart(!challenge)
$('period').onchange=()=>restart()
$('reset').onclick=()=>restart(challenge)
$('pause').onclick=()=>{if(m.t>=3000){restart();return}playing=!playing;$('pause').textContent=playing?'Ⅱ':'▶'}
document.querySelectorAll('.rate').forEach(btn=>btn.onclick=()=>{document.querySelector('.active').classList.remove('active');btn.classList.add('active');speed=parseInt(btn.textContent)})
$('closeBtn').onclick=()=>$('modal').close()
$('help').onclick=()=>show('How to play','Pick a time of day. Morning traffic favours east–west travel. Evening traffic favours north–south. Try longer greens on the busier road.\n\nStart a challenge to replay the same five minutes as the baseline (50 km/h, 30 seconds each way). Change settings live. Shortening an active green can end it immediately. Each change adds two seconds of amber and five of all-red clearance. Cars stop entering on amber.\n\nOne car stopped for ten seconds costs ten car-seconds. Queues beyond the map count too. Lowest total wins. Restart replays your mode. Changing scenario returns to practice.\n\nThis simplified model has one through lane per approach, no turns or pedestrians, and synthetic arrivals.')
restart()
let last=performance.now(),elapsed=0
function frame(now){
 if(playing&&!$('modal').open)elapsed+=Math.min(200,now-last)*speed
 last=now
 while(elapsed>=100){
 elapsed-=100;m.step(settings)
 if(m.t===3000){
 if(challenge){
 const d=baseline.wait-m.wait
 show(d>0?'Baseline beaten!':d===0?'A perfect tie':'Try another timing plan','Your stopped time was '+seconds(m.wait)+' car-seconds. The baseline scored '+seconds(baseline.wait)+'.\n\nYou cleared '+m.count+' cars against '+baseline.count+' for the baseline. Your stopped time was '+Math.abs(100*d/baseline.wait).toFixed(1)+'% '+(d>0?'lower':d<0?'higher':'different')+'.')
 playing=false;challenge=false;$('start').textContent='Play again';$('goal').textContent='Round complete · '+seconds(m.wait)+' vs '+seconds(baseline.wait)+' car-seconds.';$('pause').textContent='▶';elapsed=0
 }else restart()
 }
 }
 draw();requestAnimationFrame(frame)
}
requestAnimationFrame(frame)
