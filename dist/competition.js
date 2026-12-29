import {comparison,queueCounts,levels,readRating} from './adaptive.js'

const $=id=>document.getElementById(id)
const set=(id,x)=>{if($(id).textContent!==x)$(id).textContent=x}
const fmt=n=>Math.round(n).toLocaleString('en-CA')
const time=n=>fmt(n)+' s'
const level=m=>levels[m.ai.level].name
const streets=n=>n.id===19?['Ring Rd spur','Ring Rd loop']:n.axes
const captions=m=>m.duel?['You','AI']:['AI','Fixed']
const mean=m=>m.cleared?(m.journey/m.cleared).toFixed(1)+' s':'—'
function verdict(m,finished){
  const {saved,trips,leader}=comparison(m.city,m.other)
  if(!leader)return finished?'It’s a draw':'Even so far'
  const name=captions(m)[leader>0?0:1]
  const unit=saved?time(Math.abs(saved))+' less waiting':fmt(Math.abs(trips))+' more '+(Math.abs(trips)===1?'trip':'trips')
  if(finished)return (name==='You'?'You win':'AI wins')+' · '+unit
  return name+' '+(name==='You'?'lead':'leads')+' · '+unit
}
export function setMode(mode,match){
  document.body.dataset.mode=mode
  for(const id of ['manual','auto','duel'])$(id).setAttribute('aria-pressed',String(mode===id))
  for(const id of ['manualGreens','manualActions'])$(id).hidden=mode==='auto'
  const duel=!!match?.duel
  $('objective').hidden=duel
  $('matchHeading').hidden=!duel
  $('tallies').hidden=!duel
  for(const id of ['police','crashBox','caughtBox'])$(id).hidden=duel
  $('intelligence').hidden=!match
  $('speedLock').hidden=mode==='manual'
  document.querySelector('.speed').hidden=!!match
  $('actual').hidden=!!match
  if(!match)return
  const [a,b]=captions(match)
  set('yourLabel',a+' · stopped')
  set('otherLabel',b+' · stopped')
  set('aiLabel',level(match)+' AI')
  $('watchPicker').hidden=match.duel
}
export function matchStats(m,id,timer,finished){
  const n=m.ai.city.nodes[id],pair=m.ai.rules.greens[id],waiting=queueCounts(n)
  const names=streets(n)
  const strategy=m.ai.detectors[id].kind
  set('aiRefresh','Checks every '+levels[strategy].period+' s')
  set('matchTitle',m.duel?(finished?'Final · ':timer+' · ')+'You vs '+level(m)+' AI':'AI vs fixed lights')
  set('lead',verdict(m,finished))
  set('yourWait',time(m.city.wait))
  set('otherWait',time(m.other.wait))
  if(m.duel){
    const counts=queueCounts(m.city.nodes[id])
    set('ewQueue',' '+counts[0]+' waiting')
    set('nsQueue',' '+counts[1]+' waiting')
  }
  for(let i=0;i<2;i++){
    set('axis'+i,names[i])
    set('waiting'+i,waiting[i]+' waiting')
    set('green'+i,pair[i]+' s')
    const width=pair[i]*100/60+'%'
    const bar=$('bar'+i)
    if(bar.style.width!==width)bar.style.width=width
    bar.classList.toggle('lit',n.phase===i*2)
  }
  const busy=Number(pair[1]>pair[0])
  const signal=n.phase===0||n.phase===2?names[n.phase/2]+' green':n.phase===4?'Pedestrians crossing':'Changing signals'
  set('aiReason',m.duel?'AI now · '+signal:pair[0]===pair[1]?'Equal green time on both streets.':names[busy]+' gets '+Math.abs(pair[0]-pair[1])+' s more green this cycle.')
}
export function setupDuel(dialog,begin,icon,initial){
  const rounds=readRating().rounds
  dialog('You vs AI',`
    <div class="duelIntro"><i>${icon('versus')}</i><div><strong>Lowest total waiting time wins</strong><span>Same traffic for 5 minutes. Finished trips break ties.</span></div></div>
    <form id="duelSetup">
      <div class="duelTime"><label for="duelHour">Start time</label>
      <div class="select"><i>${icon('sun')}</i><select id="duelHour"></select><i>${icon('down')}</i></div></div>
      <fieldset><legend>Choose your opponent</legend>
        ${Object.entries(levels).map(([key,info],i)=>`<label>
          <input type="radio" name="difficulty" value="${key}">
          <span class="rank" aria-hidden="true">${[0,1,2,3,4].map(j=>'<i class="'+(j<=i?'filled':'')+'"></i>').join('')}</span>
          <span><b>${info.name}</b><small>${info.description}</small></span></label>`).join('')}
      </fieldset>
      <p class="detailText">You control the lights. Both sides share speed limits and play without incidents. Hacker ${rounds?'uses '+rounds+' past '+(rounds===1?'duel':'duels')+' on this device.':'starts just above Pro.'}</p>
      <button type="submit" id="goDuel">Start 5-min duel</button>
    </form>`)
  $('duelHour').innerHTML=$('period').innerHTML
  $('duelHour').value=$('period').value
  $('duelSetup').elements.difficulty.value=initial
  $('duelSetup').onsubmit=e=>{
    e.preventDefault()
    const difficulty=$('duelSetup').elements.difficulty.value
    $('period').value=$('duelHour').value
    $('modal').close()
    begin(difficulty)
  }
}
export function matchReport(m,end){
  const {city:a,other:b}=m,[left,right]=captions(m)
  const {saved}=comparison(a,b)
  const rows=[
    ['Total stopped time',time(a.wait),time(b.wait)],
    ['Trips finished',fmt(a.cleared),fmt(b.cleared)],
    ['Avg. finished trip',mean(a),mean(b)],
    ['Waiting now',fmt(a.stopped),fmt(b.stopped)],
    ['Crossings',fmt(a.crossed),fmt(b.crossed)],
    ['Lane changes for traffic',fmt(a.queueChanges),fmt(b.queueChanges)],
    ['Cars on roads',fmt(a.onRoad),fmt(b.onRoad)]
  ]
  if(!m.duel)rows.push(['Crashes',a.crashes,b.crashes],['Drivers caught',a.patrol.caught,b.patrol.caught])
  const gap=a.nodes.map((n,i)=>({name:n.name,id:i,diff:n.wait-b.nodes[i].wait})).sort((x,y)=>y.diff-x.diff)
  const best=gap.at(-1),worst=gap[0]
  const example=(j,text)=>Math.abs(j.diff)<.5?'':`<button class="jump" data-spot="${j.id}"><span>${text} · ${time(Math.abs(j.diff))}</span><strong>#${j.id+1} · ${j.name}</strong></button>`
  const title=end?verdict(m,true):m.duel?'You vs '+level(m)+' AI':'AI vs fixed lights'
  const percent=b.wait>=1&&saved?Math.abs(100*saved/b.wait).toFixed(1)+'% '+(saved>0?'less':'more')+' waiting than '+(m.duel?'the AI.':'fixed lights.'):''
  const html=`
    <p class="difference">${end?percent:verdict(m,false)}</p>
    <p class="detailText">${m.duel?'The lower total stopped time wins. Finished trips break a tie.':'Watch the AI adjust all 24 junctions against a second city with fixed 30-second greens.'} Each second a car waits adds one second, including cars waiting to enter.</p>
    <table class="compare"><thead><tr><th>After ${time(a.t)}</th><th>${left}</th><th>${right}</th></tr></thead><tbody>${rows.map(row=>'<tr><th>'+row[0]+'</th><td>'+row[1]+'</td><td>'+row[2]+'</td></tr>').join('')}</tbody></table>
    ${worst.diff>.5?example(worst,'Most extra waiting'):''}
    ${best.diff<-.5?example(best,'Most time saved'):''}
    <p class="detailText">Both plans received ${fmt(a.arrived)} trips with the same speed limits. ${m.duel?'Incidents are off during duels.':'You can dispatch police while the AI runs the lights.'} ${level(m)+' · '+levels[m.ai.level].description} Amber lights and pedestrian crossings still run on both maps.</p>`
  return {title,html,contest:{fixed:m.fixed,mode:m.duel?'duel':'ai_watch',labels:m.duel?['player','ai_'+m.ai.level]:['ai_'+m.ai.level,'fixed_30s']}}
}
