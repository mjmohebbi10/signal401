import assert from 'node:assert/strict'
import {carStreet,kmh,City, DT, defaults, position, signal} from './dist/simulation.js'

// Exercise several full day/night cycles at both extremes of the speed slider.
for(const [hour,speed] of [[8,50],[22,80],[17,30],[6,80]]){
  const city=new City(hour,true,55), plan=defaults()
  for(const name in plan.limits)plan.limits[name]=speed
  let turns=0,incidents=0,lastCrash=-Infinity,maxSpeed=0
  for(let tick=0;tick<2000/DT;tick++){
    const before=city.incident
    city.step(plan)
    if(city.incident&&!before){
      assert(city.t-lastCrash>=400)
      lastCrash=city.t
      incidents++
    }
    for(const n of city.nodes){
      if(n.phase===4){
        assert.equal(signal(n,0)+signal(n,1),0)
        assert(n.roads.every(r=>r.lanes.every(l=>!l.length||l[0].s<=-98)))
      }else assert(n.people.every(p=>!p.moving))
    }
    for(const r of city.roads){
      assert(r.reservations>=0)
      for(const line of r.lanes){
        for(let i=0;i<line.length;i++){
          const car=line[i]
          assert(car.s>=car.previous)
          if(i&&!car.crash)assert(line[i-1].s-car.s>=30.99)
          if(car.turn&&car.s>-50&&car.s<-22){
            assert(Number.isFinite(position(car).x))
            turns++
          }
          if(!car.case)maxSpeed=Math.max(maxSpeed,car.v*.72)
        }
      }
    }
  }
  assert(incidents>=1&&incidents<=5)
  assert(turns&&city.crossed>100&&city.cleared>500)
  assert(maxSpeed<=speed+.01&&maxSpeed>speed*.95)
  console.log({hour,speed,trips:city.cleared,pedestrians:city.crossed,incidents})
}
const drill=new City(8)
assert(drill.drill(1))
assert(!drill.drill(1))
const incident=drill.incident
for(let i=0;i<46/DT;i++)drill.step(defaults())
assert(!drill.incident&&!incident.a.crash&&!incident.b.crash)
assert(!incident.r.lanes[0].includes(incident.b))
const run=green=>{
  const city=new City(8,false),plan=defaults()
  for(const pair of plan.greens)pair[0]=green
  assert(!city.drill())
  for(let i=0;i<300/DT;i++)city.step(plan)
  return [city.id,city.wait,city.cleared]
}
const base=run(30),alternative=run(40)
assert.deepEqual(base,run(30))
assert.equal(base[0],alternative[0])
assert.notEqual(base[1],alternative[1])
console.log('Challenge [arrivals including initial cars, car-seconds stopped, trips]',base,alternative)

// Isolate the limit from congestion. Identical cars start at 30 km/h with
// a clear green. Only University Ave W changes, in both directions.
function clearRoad(limit){
  const city=new City(8,false),rules=defaults()
  for(const r of city.roads){r.lanes=[[],[]];r.entry=false;r.source=0}
  const cars=[city.nodes[0].roads[0],city.nodes[0].roads[2],city.nodes[6].roads[3]].map(road=>{
    const car={...city.vehicle(),road,s:-725,v:30/.72,ratio:1,wantsTurn:false}
    road.lanes[0].push(car)
    return car
  })
  rules.limits['Phillip St']=50
  rules.limits['University Ave W']=limit
  city.nodes[6].phase=2;city.nodes[6].age=0
  for(let i=0;i<6/DT;i++)city.step(rules)
  assert.deepEqual(cars.map(carStreet),['University Ave W','University Ave W','Phillip St'])
  assert.deepEqual(cars.map(car=>Math.round(kmh(car.v))),[limit,limit,50])
  return cars.map(car=>Math.round((car.s+725)/5))
}
const slow=clearRoad(30),fast=clearRoad(80)
assert(fast[0]>slow[0] && fast[1]>slow[1])
assert.equal(slow[2],fast[2])
console.log('Metres in six seconds [University east, University west, Phillip north]',{slow,fast})

// Check that a turn through the last junction adopts the destination limit.
const turnCity=new City(8,false),turnRules=defaults()
for(const r of turnCity.roads){r.lanes=[[],[]];r.entry=false;r.source=0}
const road=turnCity.nodes[0].roads[2]
// Choose a through trip so this driver continues after the turn instead of parking.
const turning={...turnCity.vehicle(),road,blocks:2,s:-230,ratio:1,v:40,wantsTurn:true}
road.lanes[0].push(turning)
turnRules.limits['University Ave W']=80
turnRules.limits['Phillip St']=30
for(let i=0;i<9/DT;i++){
  turnCity.step(turnRules)
  assert(turning.v>20)
}
assert.equal(carStreet(turning),'Phillip St')
assert.equal(Math.round(kmh(turning.v)),30)

// Test ground distance from actual rendered coordinates on the long, straight
// section of University Avenue West between Hazel Street and Albert Street.
for(const limit of [30,50,80]){
  const city=new City(12,false),plan=defaults()
  for(const r of city.roads){r.lanes=[[],[]];r.entry=false;r.source=0}
  const road=city.nodes[3].roads[2]
  city.nodes[3].phase=0
  city.nodes[3].age=0
  plan.limits[road.name]=limit
  const car={...city.vehicle(),road,s:-1480,v:limit/.72,ratio:1,wantsTurn:false}
  road.lanes[0].push(car)
  const a=position(car)
  for(let i=0;i<10/DT;i++)city.step(plan)
  const b=position(car)
  const metres=Math.hypot(b.x-a.x,b.y-a.y)/5
  assert(Math.abs(metres-10*limit/3.6)<.01)
  console.log(road.name,limit+' km/h',metres.toFixed(2)+' m in 10 simulated seconds')
}
