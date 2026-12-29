import {carStreet,kmh,City,DT,W,H,defaults,phaseLength,position,signal} from './simulation.js'
import {View} from './view.js'
const $=id=>document.getElementById(id)
const shapes={
  shield:'M12 2 3 6v5q0 7 9 11 9-4 9-11V6zM12 7l1.4 2.8 3.1.5-2.3 2.2.6 3.1-2.8-1.5-2.8 1.5.6-3.1-2.3-2.2 3.1-.5z',
  car:'M3 10l2.5-6h13L21 10M3 10h18v8H3zM5 18v2m14-2v2M6 14h2m8 0h2M1 9h2m18 0h2',
  queue:'M4 4v16m8-16v16m8-16v16',
  walk:'M12 4a1.6 1.6 0 1 0 3.2 0 1.6 1.6 0 1 0-3.2 0M6 14l1-5 5-2 4 5 4 1m-8-6-2 7 5 3 1 5m-6-8-2 5-4 3',
  watch:'M3 13.5a9 9 0 1 0 18 0 9 9 0 1 0-18 0M12 9v5l3 1M9 1h6m4 6 2-2',
  help:'M2 12a10 10 0 1 0 20 0 10 10 0 1 0-20 0M9 9a3 3 0 1 1 4 3q-1 .5-1 2m0 3h.01',
  tune:'M3 6h3m4 0h11M3 12h11m4 0h3M3 18h5m4 0h9M6 6a2 2 0 1 0 4 0 2 2 0 1 0-4 0M14 12a2 2 0 1 0 4 0 2 2 0 1 0-4 0M8 18a2 2 0 1 0 4 0 2 2 0 1 0-4 0',
  up:'M6 15l6-6 6 6',down:'M6 9l6 6 6-6',
  pin:'M12 22S4 14 4 9a8 8 0 1 1 16 0c0 5-8 13-8 13M9 9a3 3 0 1 0 6 0 3 3 0 1 0-6 0',
  hazard:'M2 20 12 3l10 17zM12 9v5m0 3h.01',
  alert:'M5 17v-6a7 7 0 0 1 14 0v6M3 17h18v4H3zM2 4l2 2m16 0 2-2M12 1v1',
  flag:'M5 22V3q4-3 8 0t7 0v11q-3 3-7 0t-8 0',
  map:'M3 5l6-2 6 2 6-2v16l-6 2-6-2-6 2zM9 3v16M15 5v16',
  full:'M3 9V3h6m6 0h6v6m0 6v6h-6m-6 0H3v-6',
  target:'M4 12a8 8 0 1 0 16 0 8 8 0 1 0-16 0M12 1v4m0 14v4M1 12h4m14 0h4M10 12a2 2 0 1 0 4 0 2 2 0 1 0-4 0',
  plus:'M4 12h16M12 4v16',minus:'M4 12h16',close:'M6 6l12 12M6 18 18 6',
  sun:'M7 12a5 5 0 1 0 10 0 5 5 0 1 0-10 0M12 1v2m0 18v2M1 12h2m18 0h2M4 4l1.5 1.5m13 13L20 20M4 20l1.5-1.5m13-13L20 4',
  moon:'M19 16A10 10 0 0 1 8 3a10 10 0 1 0 13 12z',
  reset:'M3 11a9 9 0 1 1 2 7M3 4v7h7',pause:'M8 5v14M16 5v14',play:'M6 4l13 8-13 8z'
}
const icon=name=>'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="'+shapes[name]+'"/></svg>'
for(const i of document.querySelectorAll('[data-icon]'))i.innerHTML=icon(i.dataset.icon)
const canvas=$('city'),view=new View(canvas,$('mini'))
let city=new City(8),rules=defaults(),selected=0,running=true,rate=1,challenge=false,finished=false
let elapsed=0,last=performance.now(),baseline=0,daylight=true
const mobile=()=>window.innerWidth<=760
const value=(id,txt)=>{if($(id).textContent!==String(txt))$(id).textContent=txt}
const fmt=n=>Math.round(n).toLocaleString('en-CA')
function dialog(title,html){
  value('heading',title);$('info').innerHTML=html;$('modal').showModal()
}
$('dismiss').onclick=$('ok').onclick=()=>$('modal').close()
$('help').onclick=()=>dialog('How to play',`
<p><b>Keep Waterloo moving.</b> The 24 junctions around the University of Waterloo share traffic. A longer green can empty one queue and fill the next. Each car stopped for a second adds one car-second, including queues outside town.</p>
<p><b>Explore.</b> Drag or use arrow keys to pan. Scroll, pinch or use + and − to zoom. Tap a moving car to follow its speed. Drag to release it.</p>
<p><b>Set a street limit.</b> Choose a street at the junction or tap a map label. The slider sets both directions along that entire street. Apply citywide copies it to every simulated street. Live speeds keeps the km/h labels on. A car at 50 km/h covers about 139 metres in ten simulated seconds. Cars accelerate over time and brake for queues, signals and turns.</p>
<p><b>Time the lights.</b> Tap a numbered marker or choose a street. Set each direction’s green time. Sync copies both timings across town. Every cycle includes amber, clearance and a 17-second pedestrian phase. Cars use the outside lane for right turns.</p>
<p><b>Police dispatch.</b> In practice, look for amber exclamation marks. Follow a weaving driver, note the junction ahead, then choose Police and report that junction. A wrong call ties up dispatch for nine seconds. Use the two-driver drill to try it immediately.</p>
<p><b>Practice.</b> Change the clock to jump to a time of day. One minute advances the city by an hour. Random crashes are several minutes apart. Crash drill triggers a response on demand. Tap the alert to find it.</p>
<p><b>Challenge.</b> Beat the default street limits and 30-second green plan on the same five minutes of traffic. Incidents are disabled and the clock runs at simulation time. Time selection returns to practice.</p>
<p>The map uses simplified <a target="_blank" href="https://www.openstreetmap.org/copyright" rel="noopener">OpenStreetMap</a> geometry in Waterloo, Ontario. The <a href="waterloo.js" download>adapted map data</a> is available under the ODbL. Traffic, speed settings, lanes, signals and emergency events are simulated. Smaller streets are shown for context.</p>`)
for(const n of city.nodes)$('junction').add(new Option((n.id+1)+' · '+n.name,n.id))
let axis=0
const street=()=>city.nodes[selected].streets[axis]
function previewSpeed(){
  view.showUntil=performance.now()+11000
}
function chooseStreet(d){
  axis=d
  controls()
  previewSpeed()
}
$('east').onclick=()=>chooseStreet(0)
$('north').onclick=()=>chooseStreet(1)
$('third').onclick=()=>chooseStreet(2)
$('citywide').onclick=()=>{
  for(const name in rules.limits)rules.limits[name]=rules.limits[street()]
  controls()
  previewSpeed()
}
function controls(){
  const n=city.nodes[selected]
  if(!street())axis=0
  value('ewStreet',(n.id===19?'Ring Rd spur':n.axes[0])+' green')
  value('nsStreet',(n.id===19?'Ring Rd loop':n.axes[1])+' green')
  view.street=street()
  view.limits=rules.limits
  for(const [d,id] of ['east','north','third'].entries()){
    $(id).hidden=!n.streets[d]
    if(n.streets[d])value(id,n.streets[d])
    $(id).setAttribute('aria-pressed',d===axis)
  }
  $('limit').setAttribute('aria-label',street()+' speed limit')
  const same=Object.values(rules.limits).every(v=>v===rules.limits[street()])
  $('citywide').disabled=same
  value('citywide',same?'Citywide':'Apply citywide')
  $('junction').value=selected
  for(const [id,val] of [['limit',rules.limits[street()]],['ew',rules.greens[selected][0]],['ns',rules.greens[selected][1]]]){
    const input=$(id)
    input.value=val
    input.style.setProperty('--pct',(val-input.min)*100/(input.max-input.min)+'%')
    value(id+'Val',val+(id==='limit'?' km/h':' s'))
  }
}
function sync(){
  if($('all').checked)rules.greens=rules.greens.map(()=>[...rules.greens[selected]])
}
$('all').onchange=sync
$('speeds').onchange=()=>{
  view.showSpeeds=$('speeds').checked
  view.showUntil=0
}
for(const id of ['limit','ew','ns'])$(id).oninput=()=>{
  if(id==='limit'){rules.limits[street()]=+$(id).value;previewSpeed()}
  else rules.greens[selected][id==='ew'?0:1]=+$(id).value
  sync();controls()
}
$('defaults').onclick=()=>{rules=defaults();controls()}
function select(id,focus=true){
  if(selected!==id)axis=0
  selected=id;controls()
  view.follow=null
  const n=city.nodes[id]
  if(focus)view.move(n.x,n.y)
}
$('junction').onchange=()=>{
  view.zoom=Math.max(view.zoom,.48)
  select(+$('junction').value)
  if(mobile())fold(true)
}
$('campus').onclick=()=>{
  view.follow=null
  if(mobile())fold(true)
  view.move(1375*5,1710*5,Math.max(view.min,Math.min((view.w-view.offset*2)/7300,view.h/6400)))
}
function layout(){
  view.resize()
  document.documentElement.style.setProperty('--middle',mobile()?'50%':'calc(50% + '+Math.min(view.offset,Math.max(0,window.innerWidth/2-280))+'px)')
}
function fold(hide){
  $('panel').classList.toggle('collapsed',hide)
  $('fold').setAttribute('aria-expanded',String(!hide))
  layout()
}
$('fold').onclick=()=>fold(!$('panel').classList.contains('collapsed'))
window.addEventListener('resize',layout)
function play(state){
  running=state
  $('pause').innerHTML='<i>'+icon(running?'pause':'play')+'</i>'
  $('pause').setAttribute('aria-label',running?'Pause':'Resume')
}
function restart(run){
  challenge=run;finished=false
  $('fold').childNodes[1].textContent='Traffic controls'
  city=new City(+$('period').value,!run,Math.floor(Math.random()*4294967296))
  elapsed=0
  play(true)
  $('drill').hidden=run
  $('police').hidden=run
  if(run){
    const base=new City(city.start,false),set=defaults()
    for(let k=0;k<300/DT;k++)base.step(set)
    baseline=base.wait
    value('goal','Beat '+fmt(baseline)+' car-seconds of stopped time across town.')
  }else{
    value('mode','Practice')
    value('goal','Keep cars moving and give pedestrians time to cross.')
  }
  $('start').querySelector('span').textContent=run?'End challenge':'Start 5-min challenge'
  select(selected)
  if(mobile())fold(true)
}
$('period').onchange=()=>{
  if(challenge)restart(false)
  else city.start=+$('period').value-city.t/60%24
}
$('mapToggle').onclick=()=>{
  const expanded=$('minimap').classList.toggle('shown')
  $('mapToggle').setAttribute('aria-expanded',String(expanded))
}
$('restart').onclick=()=>restart(challenge)
$('start').onclick=()=>restart(!challenge||finished)
$('pause').onclick=()=>finished?restart(true):play(!running)
document.querySelectorAll('.rate').forEach(btn=>btn.onclick=()=>{
  document.querySelector('.rate.active').classList.remove('active')
  btn.classList.add('active');rate=parseInt(btn.textContent)
})
function finish(){
  play(false);finished=true
  $('fold').childNodes[1].textContent='Traffic controls'
  const diff=baseline-city.wait
  const title=Math.abs(diff)<.1?'Tied with the baseline':diff>0?'Baseline beaten!':'Try another signal plan'
  dialog(title,'<p>You recorded <b>'+fmt(city.wait)+' car-seconds</b> of stopped time against '+fmt(baseline)+' for the default plan.</p><p>'+fmt(city.cleared)+' trips finished and '+fmt(city.crossed)+' pedestrians crossed. Your stopped time was '+(Math.abs(diff)*100/baseline).toFixed(1)+'% '+(diff>=0?'below':'above')+' the baseline.</p>')
  value('mode','Round complete')
  value('goal','Your time was '+fmt(city.wait)+' s. The baseline was '+fmt(baseline)+' s.')
  $('start').querySelector('span').textContent='Play again'
}
function focusIncident(){
  if(!city.incident)return
  const {r,a}=city.incident,p=position(a)
  select(r.node.id,false)
  if(mobile())fold(true)
  view.move(p.x,p.y,Math.max(1.45,view.zoom))
}
$('focus').onclick=focusIncident
$('drill').onclick=()=>{
  if(!city.incident&&!city.drill(selected)){
    dialog('Waiting for traffic','<p>No two cars are close enough for a drill yet. Let traffic build for a few more seconds.</p>')
    return
  }
  focusIncident();play(true)
}
$('plus').onclick=()=>view.zoomAt(1.25)
$('minus').onclick=()=>view.zoomAt(.8)
$('centre').onclick=()=>{view.zoom=Math.max(.72,view.defaultZoom);select(selected)}
$('unfollow').onclick=()=>{view.follow=null}
$('full').onclick=async()=>{
  try{
    if(document.fullscreenElement)await document.exitFullscreen()
    else await document.documentElement.requestFullscreen()
  }catch{fold(!$('panel').classList.contains('collapsed'))}
}
if(!document.fullscreenEnabled)$('full').hidden=true
const pointers=new Map()
let dragged=false,down
const distance=()=>{
  const [a,b]=pointers.values()
  return Math.hypot(a.x-b.x,a.y-b.y)
}
const relative=e=>({x:e.clientX-canvas.getBoundingClientRect().left,y:e.clientY-canvas.getBoundingClientRect().top})
function pan(dx,dy){
  view.follow=null
  view.camera.x-=dx/view.zoom;view.camera.y-=dy/view.zoom
  view.adjust()
}
canvas.onpointerdown=e=>{
  canvas.setPointerCapture(e.pointerId)
  down=relative(e);pointers.set(e.pointerId,down)
  dragged=pointers.size>1
  canvas.classList.add('drag')
}
canvas.onpointermove=e=>{
  const old=pointers.get(e.pointerId)
  if(!old)return
  const p=relative(e),dist=pointers.size===2?distance():0
  pointers.set(e.pointerId,p)
  if(Math.hypot(p.x-down.x,p.y-down.y)>4)dragged=true
  if(dist>0){
    const [a,b]=pointers.values()
    view.zoomAt(distance()/dist,(a.x+b.x)/2,(a.y+b.y)/2)
  }else if(dragged)pan(p.x-old.x,p.y-old.y)
}
canvas.onpointercancel=canvas.onlostpointercapture=e=>{
  pointers.delete(e.pointerId)
  if(!pointers.size)canvas.classList.remove('drag')
}
canvas.onpointerup=e=>{
  pointers.delete(e.pointerId)
  if(dragged||pointers.size)return
  const pt=relative(e),p=view.world(pt.x,pt.y)
  const dist=o=>Math.hypot(p.x-o.x,p.y-o.y)*view.zoom
  const tag=view.tags.find(o=>Math.abs((p.x-o.x)*Math.cos(o.angle)+(p.y-o.y)*Math.sin(o.angle))*view.zoom<o.w/2&&Math.abs((p.y-o.y)*Math.cos(o.angle)-(p.x-o.x)*Math.sin(o.angle))*view.zoom<o.h/2)
  const hit=tag||view.targets.filter(o=>dist(o)<(o.node?22:Math.max(14*view.zoom,15))).sort((a,b)=>dist(a)-dist(b))[0]
  if(hit?.node){fold(false);view.zoom=Math.max(.55,view.zoom);select(hit.node.id)}
  else if(hit?.street){
    view.follow=null
    selected=hit.junction
    chooseStreet(city.nodes[selected].streets.indexOf(hit.street))
    fold(false)
  }else{
    view.follow=hit?.car||null
    if(view.follow){
      selected=view.follow.road.node.id
      chooseStreet(city.nodes[selected].streets.indexOf(carStreet(view.follow)))
    }
  }
}
canvas.onwheel=e=>{
  e.preventDefault()
  const p=relative(e)
  view.zoomAt(Math.exp(-Math.sign(e.deltaY)*Math.min(Math.abs(e.deltaY)*.0025,.23)),p.x,p.y)
}
$('mini').onpointerdown=e=>{
  $('mini').setPointerCapture(e.pointerId)
  navigate(e)
}
$('mini').onpointermove=e=>{if($('mini').hasPointerCapture(e.pointerId))navigate(e)}
function navigate(e){
  const b=$('mini').getBoundingClientRect()
  view.follow=null
  view.move((e.clientX-b.left)/b.width*W,(e.clientY-b.top)/b.height*H)
}
window.addEventListener('keydown',e=>{
  if($('dispatch').open||$('modal').open||['INPUT','SELECT','BUTTON'].includes(e.target.tagName))return
  const offset={ArrowLeft:[60,0],ArrowRight:[-60,0],ArrowUp:[0,60],ArrowDown:[0,-60]}[e.key]
  if(offset){e.preventDefault();pan(...offset)}
  if(e.key===' '){e.preventDefault();$('pause').click()}
})
for(const n of city.nodes)$('location').add(new Option((n.id+1)+' · '+n.name,n.id))
function watchDriver(item){
  if(!item)return
  $('dispatch').close()
  if(mobile())fold(true)
  select(item.r.node.id,false)
  axis=item.r.node.streets.indexOf(item.r.name)
  controls()
  const p=position(item.car)
  view.move(p.x,p.y,1.15)
  view.follow=item.car
}
function nextDriver(){
  const list=city.patrol.active
  if(!list.length)return null
  const i=list.findIndex(e=>e.car===view.follow)
  return list[(i+1)%list.length]
}
$('police').onclick=()=>{
  if(challenge)return
  const patrol=city.patrol,active=patrol.active.length
  value('activeCount',active)
  value('wins',patrol.stops)
  value('missed',patrol.escaped)
  value('wrong',patrol.wrong)
  const cooldown=Math.ceil(patrol.cooldown-city.t)
  const responding=patrol.cases.find(e=>e.sent)
  const following=patrol.active.some(e=>e.car===view.follow)
  $('callForm').hidden=!active||cooldown>0
  $('training').hidden=!!patrol.cases.length
  $('locate').hidden=!active&&!responding
  $('locate').querySelector('span').textContent=!active?'Watch patrol':following&&active>1?'Find next driver':following?'Return to driver':'Find driver'
  $('location').value=''
  $('sendUnit').disabled=true
  value('dispatchCopy',active?(cooldown>0?'A patrol is checking the last report. Dispatch reopens in '+cooldown+' simulation seconds.':'Find the amber marker, follow the car and check the junction ahead. Report one location per call.'):responding?'A patrol is handling your report. Follow the unit to watch the stop.':'No active reports. Reckless drivers are rare. Try a drill to practise spotting two drivers in different areas.')
  $('dispatch').showModal()
}
$('cancelPolice').onclick=()=>$('dispatch').close()
$('locate').onclick=()=>watchDriver(nextDriver()||city.patrol.cases.find(e=>e.sent))
$('training').onclick=()=>{
  if(city.patrol.spawn(city,2,selected)){
    city.patrol.until=0
    document.querySelector('.rate').click()
    watchDriver(city.patrol.active[0])
    play(true)
  }
}
$('location').onchange=()=>{$('sendUnit').disabled=$('location').value===''}
$('sendUnit').onclick=()=>{
  if($('location').value==='')return
  const result=city.patrol.report(city,+$('location').value)
  if(!result)return
  $('dispatch').close()
  if(result.match)watchDriver(result.car.case)
  else{
    if(mobile())fold(true)
    select(result.r.node.id,false)
    const p=position({road:result.r,turn:false,s:-188,crash:0})
    view.move(p.x,p.y,.86)
  }
  play(true)
}
$('bulletin').onclick=()=>{
  const item=nextDriver()||city.patrol.cases.find(e=>e.sent)
  if(item)watchDriver(item)
  else $('police').click()
}
function patrolStatus(){
  const patrol=city.patrol,active=patrol.active.length
  $('wanted').hidden=!active
  value('wanted',active)
  const notice=patrol.until>city.t?patrol.notice:''
  $('bulletin').hidden=challenge||(!notice&&!active)
  value('news',notice||(active===1?'Reckless driver · Locate':active+' reckless drivers · Locate'))
}
const pad=n=>String(n).padStart(2,'0')
function stats(){
  const n=city.nodes[selected],hour=city.hour
  value('clock',(Math.floor(hour)%12||12)+':'+pad(Math.floor(hour*60)%60)+(hour>=12?' PM':' AM'))
  const day=hour>=6&&hour<19.5
  if(daylight!==day){daylight=day;$('weather').innerHTML=icon(day?'sun':'moon')}
  value('count',fmt(city.cleared));value('queue',fmt(city.stopped))
  value('crossed',fmt(city.crossed));value('delay',fmt(city.wait)+' s')
  const state=Math.max(signal(n,0),signal(n,1))
  value('phase',[n.id===19?'Ring Rd spur':n.axes[0],state?'Amber':'All red',n.id===19?'Ring Rd loop':n.axes[1],state?'Amber':'All red','Pedestrians'][n.phase])
  value('timer',Math.max(0,Math.ceil(phaseLength(n,rules)-n.age-.00001))+' s')
  if($('lamps').dataset.state!==String(state)){
    $('lamps').dataset.state=state
    Array.from($('lamps').children).forEach((l,j)=>{
      l.classList.toggle('on',j===state);l.style.color=['#ff685e','#ffcb60','#5bffc4'][j]
    })
  }
  if(challenge&&!finished){
    const t=Math.max(0,Math.ceil(300-city.t-1e-6))
    const timer=Math.floor(t/60)+':'+pad(t%60)
    value('mode','Challenge · '+timer)
    $('fold').childNodes[1].textContent='Controls · '+timer
  }
  $('event').hidden=!city.incident
  if(city.incident){
    const age=city.t-city.incident.start
    value('detail','Junction '+(city.incident.r.node.id+1)+' · '+(age<11?'Crash reported':age<36?'Responders on scene':'Road reopened'))
  }
  const drillName=city.incident?'Find crash':'Crash drill'
  if($('drill').lastChild.textContent!==drillName)$('drill').lastChild.textContent=drillName
  $('follow').hidden=!view.follow
  if(view.follow){
    const name=carStreet(view.follow)
    const item=view.follow.case
    const heading=item&&!item.sent?'Toward #'+(item.r.node.id+1)+' · ':''
    $('follow').querySelector('span').textContent=heading+name+' · '+Math.round(kmh(view.follow.v))+' km/h · '+(view.follow.v/5).toFixed(1)+' m/s · Limit '+rules.limits[name]
  }
  const metres=[500,200,100,50,20,10,5].find(d=>d*5*view.zoom<=126)||5
  value('scale',metres+' m')
  $('scale').style.width=metres*5*view.zoom+'px'
  patrolStatus()
  const peak=view.peak
  value('actual',peak<0?'No cars on '+street():('Fastest on '+street()+' · '+Math.round(kmh(peak))+' km/h'))
}
function frame(now){
  if(running&&!$('modal').open&&!$('dispatch').open)elapsed+=Math.min(.25,(now-last)/1000)*rate
  last=now
  while(elapsed>=DT){
    elapsed-=DT
    city.step(rules)
    if(challenge&&city.t>=300-.00001){finish();elapsed=0;break}
  }
  view.draw(city,selected,elapsed/DT);stats()
  requestAnimationFrame(frame)
}
fold(mobile())
view.zoom=view.defaultZoom
select(selected)
view.move((mobile()?1730:1640)*5,1680*5)
setTimeout(()=>$('tip').style.opacity=0,6500)
last=performance.now()
requestAnimationFrame(frame)
