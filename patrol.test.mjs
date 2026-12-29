import assert from 'node:assert/strict'
import {City,DT,defaults,position} from './dist/simulation.js'
const rules=defaults()
const city=new City(8,true,401),patrol=city.patrol
const advance=seconds=>{
  for(let tick=0;tick<seconds/DT;tick++){
    city.step(rules)
    for(const item of patrol.cases){
      const {car,r}=item
      assert(Number.isFinite(position(car).x))
      assert.equal(r.lanes.flat().filter(c=>c===car).length,Number(item.inside))
    }
  }
}
assert.equal(patrol.spawn(city,2,0),2)
assert.equal(patrol.spawn(city,2,0),0)
const [first,second]=patrol.active
assert.notEqual(first.r.node.id,second.r.node.id)
advance(8)
console.log('Passes and cut-ins',patrol.active.map(e=>[e.passes,e.merges]))
assert(first.passes+second.passes>0)
assert(first.merges+second.merges>0)
const miss=city.nodes.find(n=>n!==first.r.node&&n!==second.r.node)
assert.equal(patrol.report(city,miss.id).match,false)
assert.equal(patrol.active.length,2)
assert.equal(patrol.misses[0].r.node,miss)
assert.equal(patrol.caught,0)
assert.equal(patrol.report(city,first.r.node.id),null)
advance(9.1)
assert(patrol.report(city,first.r.node.id).match)
assert(patrol.report(city,second.r.node.id).match)
assert.equal(patrol.active.length,0)
advance(7.1)
assert.equal(patrol.stops,2)
assert.equal(patrol.wrong,1)
assert.equal(first.car.v,0)
assert.equal(second.car.offset,45)
advance(13)
assert.equal(patrol.cases.length,0)
assert.equal(patrol.misses.length,0)
const timed=new City(12,true,1)
let waves=0,last=-Infinity,was=false,peak=0
for(let i=0;i<1200/DT;i++){
  timed.step(rules)
  const active=timed.patrol.active.length
  peak=Math.max(peak,active)
  if(active&&!was){
    assert(timed.t-last>=179.99)
    last=timed.t
    waves++
  }
  was=active
}
assert(waves>=3&&waves<=7)
assert.equal(peak,2)
const challenge=new City(8,false)
assert.equal(challenge.patrol.spawn(challenge,2),0)
for(let i=0;i<300/DT;i++)challenge.step(rules)
assert.equal(challenge.patrol.cases.length,0)
console.log({waves,peak,stops:patrol.stops,misses:patrol.wrong})
