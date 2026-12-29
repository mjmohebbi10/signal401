import assert from 'node:assert/strict'
import {City,DT,defaults,position} from './dist/simulation.js'
import {setLane,laneOffset} from './dist/lanes.js'
import {View} from './dist/view.js'
import {daylightAt,illuminate} from './dist/daylight.js'
const rules=defaults()
function setup(){
  const m=new City(8,false)
  for(const r of m.roads){r.source=0;r.lanes=[[],[]]}
  const n=m.nodes[2],r=n.roads[0]
  n.phase=2;n.age=0
  const add=(k,s,v=0)=>{
    const car={...m.vehicle(),s,v,road:r,blocks:4}
    setLane(car,k)
    r.lanes[k].push(car)
    return car
  }
  return {m,r,n,add}
}
for(const k of [0,1]){
  const {m,r,add}=setup()
  for(let i=0;i<6;i++)add(k,-98-i*31).reconsider=10
  const driver=add(k,-310,5)
  const start=position(driver)
  m.step(rules)
  assert.equal(driver.lane,1-k)
  assert.equal(driver.change.from,k)
  assert.equal(laneOffset(driver),k?33:11)
  assert(Math.hypot(position(driver).x-start.x,position(driver).y-start.y)<2)
  let halfway=false
  for(let i=0;i<2/DT;i++){
    const prev=laneOffset(driver)
    m.step(rules)
    assert(Math.abs(prev-laneOffset(driver))<1.1)
    if(laneOffset(driver)>17&&laneOffset(driver)<27)halfway=true
  }
  assert(halfway)
  assert.equal(driver.change,null)
  assert.equal(laneOffset(driver),k?11:33)
  assert(r.lanes[1-k].includes(driver))
}
for(const [s,v] of [[-282,0],[-341,0],[-377,94]]){
  const {m,add}=setup()
  for(let i=0;i<6;i++)add(0,-98-i*31).reconsider=10
  const car=add(0,-310,0)
  add(1,s,v)
  m.step(rules)
  assert.equal(car.lane,0,'unsafe gap at '+s)
}
{
  const {m,n,r,add}=setup()
  n.phase=0
  const a=add(0,-108,22),b=add(1,-108,22)
  for(let i=0;i<6/DT;i++)m.step(rules)
  assert.equal(a.road,r.out[0])
  assert.equal(b.road,r.out[3])
  assert.equal(a.lane,0)
  assert.equal(b.lane,1)
  assert.equal(a.road,b.road)
  assert.equal(a.road.reservations,0)
}
const m=new City(17,false)
let left=0,right=0
for(let i=0;i<90/DT;i++){
  m.step(rules)
  for(const r of m.roads){
    assert(r.reserved.every(x=>x>=0))
    assert.equal(r.reservations,r.reserved[0]+r.reserved[1])
    for(const c of r.changing){
      assert(c.s<=-98)
      if(!c.change.age)c.lane?right++:left++
      assert(r.lanes[c.lane].includes(c))
      assert(!r.lanes[1-c.lane].includes(c))
    }
  }
}
assert(left>5&&right>5&&m.queueChanges>10)
console.log('Evening rush, changes in 90 seconds',{left,right,forTraffic:m.queueChanges})
assert.equal(daylightAt(12).glow,0)
assert(daylightAt(17).glow>.7)
assert.equal(daylightAt(6).icon,'sunrise')
assert.equal(daylightAt(18.5).icon,'sunset')
for(let i=0;i<=120;i++){
  const sky=daylightAt(17+i/60)
  assert.equal(sky.icon,'sunset')
  assert(sky.glow>.99&&sky.rose>.8)
}
assert.equal(daylightAt(0).dark,1)
for(let i=0;i<2400;i++){
  for(const prop of ['dark','glow','rose'])
    assert(Math.abs(daylightAt(i/100)[prop]-daylightAt((i+1)/100)[prop])<.02)
}

// The browser can hide the game in the middle of a sunrise/sunset frame.
for(const [width,height] of [[1280,0],[0,592],[0,0]]){
  const canvas={width:2560,height:1184,getBoundingClientRect:()=>({width,height})}
  const view={canvas,w:1280,h:592}
  View.prototype.resize.call(view)
  assert.deepEqual([view.w,view.h,canvas.width,canvas.height],[1280,592,2560,1184])
  for(const hour of [6,17,18.5])illuminate(null,null,null,width,height,.5,daylightAt(hour))
}
