import {SignalMatch,queueCounts,ROUND,levels,recordDuel} from './adaptive.js'
import {setMode,matchStats,setupDuel,matchReport} from './competition.js'
import {drawHorizon} from './sky.js'
import {STOP_DELAY} from './patrol.js'
import {CLEAR_DELAY,carStreet,turningLeft,kmh,City,DT,W,H,defaults,phaseLength,position,signal} from './simulation.js'
import {busiest,result,goal,experimentCSV} from './performance.js'
import {waitTotals,waitComparison} from './live.js'
import {View} from './view.js'
const $=id=>document.getElementById(id)
const shapes={
  chip:'M5 5h14v14H5zM9 9h6v6H9zM9 2v3m6-3v3M9 19v3m6-3v3M2 9h3m-3 6h3M19 9h3m-3 6h3',
  versus:'M3 3l4 1 12 13-2 2L4 7zM14 20l6-6m-2 4 4 4M14 8l3-4 4-1-1 4-4 4M9 14l-4 4 1 1 5-4M4 14l6 6m-4-2-4 4',
  lock:'M5 10h14v11H5zM8 10V7a4 4 0 0 1 8 0v3M12 14v3',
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
  sunrise:'M2 18h20M5 21h14M6 18a6 6 0 0 1 12 0M2 12l2 1m16 0 2-1M12 8V2M9 5l3-3 3 3',
  sunset:'M2 18h20M5 21h14M6 18a6 6 0 0 1 12 0M2 12l2 1m16 0 2-1M12 2v6M9 5l3 3 3-3',
  moon:'M19 16A10 10 0 0 1 8 3a10 10 0 1 0 13 12z',
  reset:'M3 11a9 9 0 1 1 2 7M3 4v7h7',pause:'M8 5v14M16 5v14',play:'M6 4l13 8-13 8z'
}
const icon=name=>'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="'+shapes[name]+'"/></svg>'
for(const i of document.querySelectorAll('[data-icon]'))i.innerHTML=icon(i.dataset.icon)
const canvas=$('city'),view=new View(canvas,$('mini'))
let city=new City(8),rules=defaults(),selected=0,running=true,rate=1,challenge=false,finished=false
let elapsed=0,last=performance.now(),baseline=new City(8),daylight=true
const original=defaults()
let manual=rules,match=null,mode='manual',difficulty='pro'
let finalRules=null
const mobile=()=>window.innerWidth<=760
const value=(id,txt)=>{if($(id).textContent!==String(txt))$(id).textContent=txt}
const fmt=n=>Math.round(n).toLocaleString('en-CA')
function dialog(title,html){
  $('replay').hidden=true
  value('heading',title);$('info').innerHTML=html;$('modal').showModal()
  $('modal').scrollTop=0
}
$('dismiss').onclick=$('ok').onclick=()=>$('modal').close()
$('help').onclick=()=>dialog('How to play',`
<p><b>AI mode.</b> Watch the AI run all 24 intersections. Change its level to see different strategies. God checks queues and approaching traffic every two seconds. Hacker adjusts to your results between duels. Click a junction to see who is waiting and how much green time each street gets. Open Score details to compare it with fixed lights. You can still send police and try drills.</p>
<p><b>vs AI.</b> Choose a time and an opponent for a five-minute duel. You control the greens. Your opponent sees its own copy of the city. The shortest total stopped time wins, with finished trips breaking a tie. Incidents are off for both sides. The score compares your plan with fixed lights. Change modes or the clock to start a fresh run.</p>
<p><b>Keep Waterloo moving.</b> Tap the score for a live comparison with default traffic. Open Traffic tips to jump to the longest queues around the University of Waterloo. A longer green can empty one queue and fill the next. Each car stopped for a second adds one car-second, including queues outside town.</p>
<p><b>Live score.</b> Moving traffic earns points. In practice and AI mode, the score compares the last 60 simulation seconds with the same traffic under fixed lights. “Even” means the two waits match. Try adjusting a green light and watch the numbers as traffic responds. Crashes cost 10 points each. The first two confirmed catches in the scoring period earn 10 each. Drills count too. The counters show the whole run.</p>
<p><b>Explore.</b> Drag or use arrow keys to pan. Scroll, pinch or use + and − to zoom. Tap a moving car to follow its speed. Drag to release it.</p>
<p><b>Set a street limit.</b> Choose a street at the junction or tap a map label. The slider sets both directions along that entire street. Apply citywide copies it to every simulated street. Live speeds keeps the km/h labels on. A car at 50 km/h covers about 139 metres in ten simulated seconds. Cars accelerate over time and brake for queues, signals and turns.</p>
<p><b>Time the lights.</b> Tap a numbered marker or choose a street. Set each direction’s green time. Sync copies both timings across town. Every cycle includes amber, clearance and a 17-second pedestrian phase. Left turns use the inside lane and wait for a gap or a short advance green. Right turns use the outside lane.</p>
<p><b>Watch the lanes.</b> Both lanes carry through traffic. Drivers check for space ahead and behind before moving around a slow queue. Watch for amber blinkers or tap a car to follow a lane change. Cars stay in their lane through the intersection.</p>
<p><b>Police dispatch.</b> Look for amber exclamation marks in Manual or AI mode. Follow a weaving driver, note the junction ahead, then choose Police and report that junction. A wrong call ties up dispatch for nine seconds. A catch counts when police stop the driver seven simulation seconds after a correct report. Try a two-driver drill in practice.</p>
<p><b>Practice.</b> Changing the clock starts fresh traffic and a new score while keeping your rules. Try 8 AM or 5 PM to see the busiest queues on main roads. Morning traffic builds near UW, Laurier and Waterloo Collegiate. Ring Road mainly serves campus trips. Traffic falls to a trickle from midnight to 5 AM. Try sunrise or sunset from the clock menu. Select a street to see its car count in both directions. One minute advances the city by an hour. Random crashes are several minutes apart. Crash drill triggers a response on demand. Tap the alert to find it.</p>
<p><b>Challenge.</b> In five minutes, cut waiting by at least 0.5% and finish at least as many trips as the default plan. Catch at least one driver and avoid crashes. Two reckless drivers appear during the round. A missed driver can cause a crash near a queue or on streets set above 60 km/h. Changing the time ends the round.</p>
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
  $('ew').setAttribute('aria-label',$('ewStreet').textContent+' duration')
  $('ns').setAttribute('aria-label',$('nsStreet').textContent+' duration')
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
$('defaults').onclick=()=>{
  if(match)rules.greens=defaults().greens
  else rules=defaults()
  controls()
}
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
function restart(run,next=mode){
  if(!match||match.duel)manual=rules
  mode=next
  challenge=mode==='duel'||mode==='manual'&&run
  finished=false;finalRules=null
  const hour=+$('period').value
  match=mode==='manual'?null:new SignalMatch(mode,hour,manual,mode==='duel'?difficulty:$('watchLevel').value)
  if(match){
    city=match.city;baseline=match.other;rules=match.rules
  }else{
    rules=manual
    const seed=challenge?401:Math.floor(Math.random()*4294967296)
    city=new City(hour,!challenge,seed)
    baseline=new City(hour,!challenge,seed)
  }
  setMode(mode,match)
  if(match)matchStats(match,selected,'5:00',false)
  $('fold').childNodes[1].textContent=mode==='auto'?'AI traffic control':'Traffic controls'
  tipAt=-1
  $('panel').scrollTop=0
  elapsed=0
  play(true)
  $('drill').hidden=challenge
  value('target',challenge?'5 min · Beat default':match?'AI vs default lights':'Beat the default lights')
  value('mode',mode==='auto'?'AI mode':challenge?'Challenge':'Practice')
  value('goal',mode==='auto'?'The AI runs every junction. Compare its waiting time with fixed 30-second greens.':mode==='duel'?'Aim for less total waiting than the AI. Finished trips break ties.':mission)
  value('defaults',match?'Reset greens':'Reset rules')
  $('start').querySelector('span').textContent=mode==='auto'?'Challenge the AI':match?'Leave duel':challenge?'End challenge':'Start 5-min challenge'
  select(selected)
  fold(mobile())
}
for(const [id,info] of Object.entries(levels))$('watchLevel').add(new Option('AI level · '+info.name,id))
$('watchLevel').value='god'
$('watchLevel').onchange=()=>restart(false,'auto')
const askDuel=()=>setupDuel(dialog,d=>{difficulty=d;restart(true,'duel')},icon,mode==='auto'?$('watchLevel').value:difficulty)
$('manual').onclick=()=>{if(mode!=='manual')restart(false,'manual')}
$('auto').onclick=()=>{if(mode!=='auto')restart(false,'auto')}
$('duel').onclick=askDuel
$('period').onchange=()=>restart(false)
$('mapToggle').onclick=()=>{
  const expanded=$('minimap').classList.toggle('shown')
  $('mapToggle').setAttribute('aria-expanded',String(expanded))
}
$('restart').onclick=()=>restart(challenge)
$('start').onclick=()=>{
  if(mode==='auto')askDuel()
  else if(mode==='duel'&&!finished)restart(false,'manual')
  else restart(!challenge||finished)
}
$('pause').onclick=()=>finished?restart(true):play(!running)
document.querySelectorAll('.rate').forEach(btn=>btn.onclick=()=>{
  document.querySelector('.rate.active').classList.remove('active')
  btn.classList.add('active');rate=parseInt(btn.textContent)
})
const seconds=n=>fmt(n)+' s'
const average=m=>m.cleared?(m.journey/m.cleared).toFixed(1)+' s':'—'
const signed=n=>n<0?'− '+Math.abs(n):'+ '+n
const mission=$('goal').textContent
const studies='https://www.waterloo.ca/media/pdjhzetv/waterloo-tmp-working-papers.pdf#page='
const exportsHTML=`
  <div class="exports"><button id="downloadCSV">Download CSV</button><button id="copyResults">Copy for spreadsheet</button></div>
  <label id="rawResults" hidden>Select all the text below and copy it into your spreadsheet.<textarea id="resultsText" readonly rows="4"></textarea></label>`
function scoreSummary(a){
  const period=city.practice?'Last 60 s':'Whole round'
  const movement=a.moving==null?'No traffic yet':Math.round(a.moving*100)+'% moving'
  const subject=mode==='auto'?'AI':'You'
  const [own,fixed]=waitTotals(a)
  const events=match?.duel?'':` ${signed(a.catches)} catches ${signed(a.safety)} crashes`
  return `<p class="formula"><strong>${a.score}/100</strong> · 50 start ${signed(a.flow)} flow ${signed(a.traffic)} wait ${signed(a.trips)} trips${events}</p>
  <p class="scoreWait"><b>${period} · ${waitComparison(a)}</b><br>${subject} · ${own} stopped &nbsp; Default · ${fixed} stopped</p>
  <p class="detailText">${movement} over the last 10 seconds. ${city.practice?'The score uses the latest 60 simulation seconds, or the time played so far. The counters and table show the full run.':match?.duel?'Your score compares you with fixed 30-second greens. The duel compares your total waiting time with the AI’s.':'Wait, trips, crashes and catches count for all five minutes.'}</p>
  ${!a.saved&&!match?'<p class="detailText">Both plans have the same wait. Change a green time and let a few lights cycle to see the difference.</p>':''}
  <details><summary>How to earn points</summary><p class="detailText">Start at 50. For flow, every 5 percentage points above 50% moving earns 1 point. Below 50% costs points at the same rate. We measure the share of time cars spend moving and phase in flow over the first 10 seconds. Every 1% less waiting earns 4 points. Every 1% more trips earns 1 point. Worse results cost the same. We round each to the nearest point, up to 20 for waiting and 10 for trips. ${match?.duel?'Incidents are off for both sides.':'Each confirmed stop earns 10 points, up to 20. Each crash costs 10. Practice drills count too.'} Scores stay between 0 and 100.</p></details>`
}
function report(end=false){
  const a=result(city,match?.fixed??baseline)
  if(match){
    const {title,html,contest}=matchReport(match,end)
    dialog(title,scoreSummary(a)+html+exportsHTML)
    $('replay').hidden=!end
    for(const btn of $('info').querySelectorAll('[data-spot]'))btn.onclick=()=>jumpTo(+btn.dataset.spot)
    wireExports(experimentCSV(city,baseline,finalRules||rules,match.reference,contest),contest.mode)
    return
  }
  const rows=[
    ['Score',a.score+'/100',result(baseline,baseline).score+'/100'],
    ['Cars on roads',fmt(city.onRoad),fmt(baseline.onRoad)],
    ['Lane changes¹',fmt(city.queueChanges),fmt(baseline.queueChanges)],
    ['Left turns',fmt(city.leftTurns),fmt(baseline.leftTurns)],
    ['Time stopped',seconds(city.wait),seconds(baseline.wait)],
    ['Trips finished',fmt(city.cleared),fmt(baseline.cleared)],
    ['Avg. trip time²',average(city),average(baseline)],
    ['Crashes',city.crashes,baseline.crashes],
    ['Drivers caught',city.patrol.caught,baseline.patrol.caught]
  ]
  const next=[]
  if(a.pct==null||a.pct<goal)next.push('cut total waiting by at least '+goal+'%')
  if(city.cleared<baseline.cleared)next.push('finish '+fmt(baseline.cleared-city.cleared)+' more trips')
  if(city.crashes)next.push('avoid crashes')
  if(!city.patrol.caught)next.push('catch a reckless driver')
  const title=end?(a.won?'Challenge won!':'Round complete'):'Your score'
  const summary=end?(a.won?'You met every goal!':'Next time, '+next.join(', ')+'.'):mission
  dialog(title,`
  <p>${summary}</p>
  ${scoreSummary(a)}
  <table class="compare"><thead><tr><th>After ${seconds(city.t)}</th><th>You</th><th>Default</th></tr></thead><tbody>${rows.map(([name,you,base])=>'<tr><th>'+name+'</th><td>'+you+'</td><td>'+base+'</td></tr>').join('')}</tbody></table>
  ${exportsHTML}
  <p class="detailText">The same traffic runs alongside yours with 30-second greens, default limits and no police calls. Each second a car waits adds one second to the total, including cars waiting to enter.</p>
  <p class="detailText">¹ Counts lane changes to avoid queues or slower traffic. Moves to prepare for turns are excluded.</p>
  <p class="detailText">² Average time in the simulation for finished trips only. Trips already underway start timing when the round begins.</p>
  <details open><summary>Real Waterloo · King &amp; University</summary><p class="detailText">The City’s 2019 traffic model estimated <a href="${studies}81" target="_blank" rel="noopener">20.4 seconds in the morning</a> and <a href="${studies}106" target="_blank" rel="noopener">29.0 seconds in the evening</a> of peak signal delay per vehicle here. That includes slowing down and speeding up. Our score uses simulated stopped time across 24 junctions. The 50-point starting score is a game rule.</p></details>`)
  $('replay').hidden=!end
  wireExports(experimentCSV(city,baseline,finalRules||rules,original),challenge?'challenge':'practice')
}
function wireExports(csv,name){
  $('copyResults').onclick=async()=>{
    // Quoted CSV fields in this fixed schema never contain tabs or line breaks.
    const data=csv.trim().split('\r\n').map(row=>row.slice(1,-1).split('","').join('\t')).join('\n')
    try{
      await navigator.clipboard.writeText(data)
      value('copyResults','Copied 50 rows')
    }catch{
      $('rawResults').hidden=false
      $('resultsText').value=data
      $('resultsText').focus()
      $('resultsText').select()
    }
  }
  $('downloadCSV').onclick=()=>{
    const link=document.createElement('a')
    link.href=URL.createObjectURL(new Blob([csv],{type:'text/csv;charset=utf-8'}))
    link.download='signal401-'+name+'-'+city.start+'h-'+Math.round(city.t)+'s.csv'
    document.body.append(link)
    link.click()
    link.remove()
    setTimeout(()=>URL.revokeObjectURL(link.href),10000)
  }
}
$('scoreCard').onclick=()=>report(finished)
$('replay').onclick=()=>{$('modal').close();restart(true)}
function jumpTo(id){
  $('modal').close()
  fold(false)
  view.zoom=Math.max(view.zoom,.56)
  select(id)
  $('panel').scrollTop=0
}
$('tips').onclick=()=>{
  const list=busiest(city,rules)
  if(mode==='auto'){
    dialog('AI traffic decisions',`<p>${levels[match.ai.level].name} is running the signals. These are the busiest queues right now.</p>`+list.map(x=>{
      const n=city.nodes[x.id],q=queueCounts(n),times=rules.greens[x.id]
      return `<button class="hotspot" data-id="${x.id}"><strong>#${x.id+1} · ${x.name}</strong>${times.map((t,i)=>'<span>'+n.axes[i]+' · '+q[i]+' waiting · '+t+' s green</span>').join('')}</button>`
    }).join('')+'<p class="detailText">'+levels[match.ai.level].description+' Every junction keeps its pedestrian phase.</p>')
  }else dialog('Traffic tips',`<p>${list[0].total<4?'Roads look clear. Here are the longest queues right now.':'These junctions have the most cars waiting. Pick one to adjust its lights.'}</p>
    ${list.map(x=>`<button class="hotspot" data-id="${x.target}"><strong>#${x.id+1} · ${x.name}</strong>
    <span>${x.total} waiting · ${x.heavy} on ${x.street}${x.school?' · '+x.school+' arrivals':''}</span>
    <small>${x.tip}</small><b>View junction #${x.target+1}</b></button>`).join('')}
    <p class="detailText">${$('all').checked?'Sync all lights is on. Turn it off to adjust just one junction.':'Try one change at a time. Check the score to see whether the whole city benefits.'}</p>`)
  for(const btn of $('info').querySelectorAll('[data-id]'))btn.onclick=()=>jumpTo(+btn.dataset.id)
}
let tipAt=-1
function dashboard(){
  // Fixed lights provide the same yardstick even when the opponent runs AI.
  const a=result(city,match?.fixed??baseline)
  const comparison=waitComparison(a)
  const [own,fixed]=waitTotals(a)
  const waits=own.slice(0,-2)+' vs '+fixed
  const movement=a.moving==null?'No traffic yet':Math.round(a.moving*100)+'% moving'
  value('score',a.score)
  value('scoreLine',movement+' · '+(city.practice?'Last 60 s of play':'Whole round'))
  value('vsWait',comparison)
  value('waitPair',waits)
  $('vsWait').classList.toggle('better',a.saved>0)
  $('vsWait').classList.toggle('worse',a.saved<0)
  if($('scoreRing').style.getPropertyValue('--total')!==a.score+'%')$('scoreRing').style.setProperty('--total',a.score+'%')
  const patrol=city.patrol
  const pending=patrol.cases.find(e=>e.sent&&!e.stopped)
  const blocked=city.incident?Math.ceil(CLEAR_DELAY-(city.t-city.incident.start)-1e-6):0
  const active=patrol.active.length
  value('caught',patrol.caught)
  value('crashes',city.crashes)
  value('crashState',blocked>0?'Clears in '+blocked+' s':a.safety?'−'+Math.abs(a.safety)+' pts':'All clear')
  value('catchState',pending?'Stop in '+Math.ceil(STOP_DELAY-(city.t-pending.time)-1e-6)+' s':active?active+' active':a.catches?'+'+a.catches+' pts':'On patrol')
  $('crashes').classList.toggle('worse',city.crashes>0)
  const extra=match?.duel?'You vs AI, '+seconds(city.wait)+' vs '+seconds(match.other.wait):city.crashes+(city.crashes===1?' crash, ':' crashes, ')+patrol.caught+' caught'
  const label='Score and baseline details, '+a.score+' out of 100, wait vs default, '+comparison+', '+waits+', '+extra
  if($('scoreCard').getAttribute('aria-label')!==label)$('scoreCard').setAttribute('aria-label',label)
  updateTips()
}
function updateTips(){
  if(city.t>=tipAt){
    const list=busiest(city,rules)
    const top=list[0]
    value('hot',top.total>=4?'#'+(top.id+1)+' · '+top.total+' waiting':'Roads clear')
    view.hotspots=list.filter(x=>x.total>=4).map(x=>x.id)
    tipAt=city.t+1
  }
}
function finish(){
  play(false);finished=true;finalRules=structuredClone(rules)
  $('fold').childNodes[1].textContent='Traffic controls'
  if(match)recordDuel(match)
  report(true)
  value('mode','Round complete')
  if(match){
    value('goal','Open Score details for your final results.')
    $('start').querySelector('span').textContent='Play again'
    return
  }
  const a=result(city,baseline)
  value('target',a.won?'Challenge won!':'Round complete')
  value('goal','Score '+a.score+'/100 · '+waitComparison(a)+' waiting vs default. Tap the score to review.')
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
  if(finished){report(true);return}
  const patrol=city.patrol,active=patrol.active.length
  value('activeCount',active)
  value('wins',patrol.stops)
  value('missed',patrol.escaped)
  value('wrong',patrol.wrong)
  const cooldown=Math.ceil(patrol.cooldown-city.t)
  const responding=patrol.cases.find(e=>e.sent)
  const following=patrol.active.some(e=>e.car===view.follow)
  $('callForm').hidden=!active||cooldown>0
  $('training').hidden=challenge||!!patrol.cases.length
  $('locate').hidden=!active&&!responding
  $('locate').querySelector('span').textContent=!active?'Watch patrol':following&&active>1?'Find next driver':following?'Return to driver':'Find driver'
  $('location').value=''
  $('sendUnit').disabled=true
  value('dispatchCopy',active?(cooldown>0?'A patrol is checking the last report. Dispatch reopens in '+cooldown+' simulation seconds.':'Find the amber marker, follow the car and check the junction ahead. Report one location per call.'):responding?'A patrol is handling your report. Follow the unit to watch the stop.':challenge?'No active reports. Watch for amber alerts and report the approaching junction.':'No active reports. Reckless drivers are rare. Try a drill to practise spotting two drivers in different areas.')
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
  $('bulletin').hidden=finished||(!notice&&!active)
  value('news',notice||(active===1?'Reckless driver · Locate':active+' reckless drivers · Locate'))
}
const pad=n=>String(n).padStart(2,'0')
function stats(){
  dashboard()
  const n=city.nodes[selected],hour=city.hour
  value('clock',(Math.floor(hour)%12||12)+':'+pad(Math.floor(hour*60)%60)+(hour>=12?' PM':' AM'))
  drawHorizon($('horizon'),hour,view.sky)
  const sky=view.sky.icon
  if(daylight!==sky){
    daylight=sky
    $('weather').innerHTML=icon(sky)
    $('weather').style.color={moon:'#b9ccff',sun:'#ffd077',sunrise:'#ffaf65',sunset:'#ff8bd5'}[sky]
  }
  value('count',fmt(city.cleared));value('queue',fmt(city.stopped))
  value('crossed',fmt(city.crossed));value('delay',fmt(city.wait)+' s')
  const state=Math.max(signal(n,0),signal(n,1))
  value('phase',n.advance!=null?'Advance · '+n.roads[n.advance].name:[n.id===19?'Ring Rd spur':n.axes[0],state?'Amber':'All red',n.id===19?'Ring Rd loop':n.axes[1],state?'Amber':'All red','Pedestrians'][n.phase])
  value('timer',Math.max(0,Math.ceil(phaseLength(n,rules)-n.age-.00001))+' s')
  if($('lamps').dataset.state!==String(state)){
    $('lamps').dataset.state=state
    Array.from($('lamps').children).forEach((l,j)=>{
      l.classList.toggle('on',j===state);l.style.color=['#ff685e','#ffcb60','#5bffc4'][j]
    })
  }
  const t=Math.max(0,Math.ceil(ROUND-city.t-1e-6))
  const timer=Math.floor(t/60)+':'+pad(t%60)
  if(match)matchStats(match,selected,timer,finished)
  if(challenge&&!finished){
    value('mode',(match?'Duel':'Challenge')+' · '+timer)
    value('target',timer+' · Cut wait 0.5%')
    $('fold').childNodes[1].textContent='Controls · '+timer
  }
  $('event').hidden=!city.incident
  if(city.incident){
    const age=city.t-city.incident.start
    value('detail',(city.incident.drill?'Drill · #':'Junction ')+(city.incident.r.node.id+1)+' · '+(age<11?'Crash reported':age<CLEAR_DELAY?'Responders on scene':'Road reopened'))
  }
  const drillName=city.incident?'Find crash':'Crash drill'
  if($('drill').lastChild.textContent!==drillName)$('drill').lastChild.textContent=drillName
  $('follow').hidden=!view.follow
  if(view.follow){
    const name=carStreet(view.follow)
    const item=view.follow.case
    const heading=item&&!item.sent?'Toward #'+(item.r.node.id+1)+' · ':view.follow.change?(view.follow.lane?'Changing right · ':'Changing left · '):turningLeft(view.follow)&&view.follow.s>-320?'Left turn · ':view.follow.turn&&view.follow.s>-320?'Right turn · ':''
    $('follow').querySelector('span').textContent=heading+name+' · '+Math.round(kmh(view.follow.v))+' km/h · '+(view.follow.v/5).toFixed(1)+' m/s · Limit '+rules.limits[name]
  }
  const metres=[500,200,100,50,20,10,5].find(d=>d*5*view.zoom<=126)||5
  value('scale',metres+' m')
  $('scale').style.width=metres*5*view.zoom+'px'
  patrolStatus()
  const peak=view.peak
  value('actual',peak<0?'No cars on '+street():(view.streetCount+(view.streetCount===1?' car':' cars')+' on '+street()+' · Fastest\u00a0'+Math.round(kmh(peak))+'\u00a0km/h'))
}
function frame(now){
  if(running&&!$('modal').open&&!$('dispatch').open)elapsed+=Math.min(.25,(now-last)/1000)*rate
  last=now
  while(elapsed>=DT){
    elapsed-=DT
    if(match)match.step()
    else{city.step(rules);baseline.step(original)}
    if(challenge&&city.t>=ROUND-.00001){finish();elapsed=0;break}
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
