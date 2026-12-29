import assert from 'node:assert/strict'
import {City,defaults,DT} from './dist/simulation.js'
import {rates,initialCars,demandFor,arrivalsAt} from './dist/demand.js'

const cars=(m,name)=>m.roads.filter(r=>r.name===name).reduce((s,r)=>s+r.lanes[0].length+r.lanes[1].length,0)
const hours=[8,12,17,19,22,23,0,2,6]
const [am,noon,pm,dusk,late,eleven,midnight,overnight,dawn]=hours.map(h=>new City(h))
assert(am.onRoad>noon.onRoad*2&&pm.onRoad>noon.onRoad*2)
assert(dusk.onRoad<noon.onRoad&&late.onRoad<noon.onRoad*.2)
assert(late.onRoad>eleven.onRoad&&eleven.onRoad>=midnight.onRoad)
assert(midnight.onRoad>=overnight.onRoad&&overnight.onRoad<dawn.onRoad)
for(let h=0;h<=5;h+=.25)assert(new City(h).onRoad<=6)
assert(noon.onRoad>287&&noon.onRoad<330)
assert(pm.onRoad>1000&&am.onRoad>1050)
assert(cars(am,'Ring Rd')<.15*cars(am,'University Ave W'))
assert(cars(am,'Hickory St W')<.15*cars(am,'Columbia St W'))
assert(cars(late,'Ring Rd')<=2)
assert(cars(late,'Hickory St W')<=2)
assert.deepEqual(rates(24),rates(0))
assert.deepEqual(arrivalsAt(19,false),rates(19))
const road=am.nodes[0].roads[0]
assert(initialCars(road,rates(8))>initialCars({...road,length:road.length/2},rates(8)))
assert(demandFor(road,rates(8))>demandFor({...road,length:road.length/2},rates(8)))
for(let i=0;i<96;i++){
  const city=new City(i/4)
  for(const r of city.roads)for(const line of r.lanes){
    for(let j=1;j<line.length;j++)assert(line[j-1].s-line[j].s>=30.99)
  }
}
const plan=defaults()
for(const start of [8,17]){
  const m=new City(start)
  const initial=m.onRoad
  let night=0,midnightCount=0
  for(let i=1;i<=(29-start)*60/DT;i++){
    m.step(plan)
    if(i%1200!==0)continue
    const hour=start+i*DT/60
    assert(cars(m,'Ring Rd')<35)
    if(hour>=22){
      if(hour===22)night=m.onRoad
      if(hour===24)midnightCount=m.onRoad
      if(hour>=25)assert(m.onRoad<=20)
      assert(m.onRoad<initial*.15)
      assert(cars(m,'Ring Rd')<5)
      assert(m.roads.reduce((n,r)=>n+(r.pending?.length||0),0)<5)
    }
  }
  assert(midnightCount<night&&midnightCount<=40)
  console.log('Practice from',start,'cars at start, 22:00, midnight',initial,night,midnightCount)
}
console.log('Fresh starts',hours.map(h=>[h,new City(h).onRoad]))
