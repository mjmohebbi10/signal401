import assert from 'node:assert/strict'
import {City,DT,defaults,position,signal,turningLeft,carStreet} from './dist/simulation.js'
const plan=defaults()
function junction(){
  const city=new City(8,false)
  for(const r of city.roads){r.source=0;r.lanes=[[],[]]}
  const node=city.nodes[2]
  node.phase=0;node.age=0;node.people=[]
  function put(d,s,left=false){
    const road=node.roads[d]
    const car={...city.vehicle(),road,s,blocks:3,left,ratio:1}
    road.lanes[0].push(car)
    return car
  }
  return {city,node,put}
}
// Each possible left path bends counterclockwise in screen coordinates.
const network=new City(8)
for(const r of network.roads.filter(r=>!r.exit)){
  assert(r.turnChance+r.leftChance<=1)
  const l=r.links[2]||(r.links[0].turning&&r.links[0])
  if(!l)continue
  assert.equal(l.arm.d,(r.d+1)%4)
  assert(Math.sin(l.arm.route.angles[0]-r.angle)<0)
}
{
  const {city,node,put}=junction()
  const left=put(0,-98,true),through=put(2,-98)
  const old=left.road
  let prev=position(left)
  for(let i=0;i<18/DT;i++){
    city.step(plan)
    const current=position(left)
    assert(Math.hypot(current.x-prev.x,current.y-prev.y)<5)
    prev=current
    if(through.road===node.roads[2])assert.equal(left.s,-98)
  }
  assert.equal(left.road,old.out[2])
  assert.equal(carStreet(left),'Lester St')
  assert.equal(city.leftTurns,1)
}
{
  const {city,node,put}=junction()
  const lead=put(0,-98,true),opposing=put(2,-98)
  node.phase=4;node.age=17-DT
  city.step(plan)
  assert(turningLeft(lead))
  assert.equal(signal(node,0,0),2)
  assert.equal(signal(node,0,2),0)
  assert(lead.s>-98)
  for(let i=0;i<4/DT;i++)city.step(plan)
  assert.equal(opposing.s,-98)
  for(let i=0;i<10/DT;i++)city.step(plan)
  assert.equal(city.leftTurns,1)
  assert.notEqual(opposing.road,node.roads[2])
}
{
  const {city,node,put}=junction()
  const left=put(0,-98,true),through=put(0,-260)
  for(let i=0;i<10;i++)put(2,-98-i*40)
  let passed=false
  for(let i=0;i<15/DT;i++){
    city.step(plan)
    if(through.bypass&&through.s>left.s)passed=true
  }
  assert(passed)
  assert.equal(through.road,node.roads[0].out[0])
}
{
  const city=new City(8,false)
  for(let i=0;i<120/DT;i++){
    city.step(plan)
    for(const n of city.nodes)for(const r of n.roads.filter(Boolean)){
      const opposing=n.roads[(r.d+2)%4]
      if(!opposing||!r.lanes[0].some(c=>c.s>-98&&turningLeft(c)))continue
      assert(opposing.lanes.every(line=>line.every(c=>c.s<=-98)))
      assert.notEqual(n.phase,4)
    }
  }
  assert(city.leftTurns>0)
  console.log('Left turns in 120 s',city.leftTurns)
}
