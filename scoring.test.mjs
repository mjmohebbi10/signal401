import assert from 'node:assert/strict'
import {City,DT,defaults} from './dist/simulation.js'
import {busiest,result,advice,experimentCSV} from './dist/performance.js'
import {demandFor,rates} from './dist/demand.js'

const fixture=(wait,cleared,caught,crashes)=>({wait,cleared,patrol:{caught},crashes})
const benchmark=fixture(1000,100,0,0)
assert.equal(result(benchmark,benchmark).score,50)
assert.equal(result(fixture(900,120,2,0),benchmark).score,100)
assert.equal(result(fixture(900,120,3,1),benchmark).score,90)
assert.equal(result(fixture(1100,80,0,3),benchmark).score,0)
assert.equal(result(fixture(990,100,1,0),benchmark).score,64)
for(const city of [fixture(990,99,1,0),fixture(999,100,1,0),fixture(950,100,0,0),fixture(950,100,2,1)])assert(!result(city,benchmark).won)
assert(result(fixture(995,100,1,0),benchmark).won)
assert.equal(result(new City(6),new City(6)).score,50)
const starts=[6,22,12,17,8].map(h=>new City(h,false))
for(let i=1;i<starts.length;i++)assert(starts[i].arrived>starts[i-1].arrived)
const [dawn,night,noon,evening,morning]=starts
for(const id of [0,1,4,9,13,18]){
  const count=m=>m.nodes[id].roads.reduce((sum,r)=>sum+r.lanes.flat().length,0)
  assert(count(morning)>count(evening))
  assert(morning.nodes[id].people.length>noon.nodes[id].people.length)
}
const street=morning.nodes[21].roads[0],side=morning.nodes[11].roads[2]
assert(demandFor(street,rates(17))>demandFor(side,rates(17)))
assert(demandFor(street,rates(17))>2*demandFor(street,rates(12)))
assert(demandFor(side,rates(17))>demandFor(side,rates(12)))
assert.deepEqual(rates(24),rates(0))
const training=new City(8),plan=defaults()
assert(training.drill(0))
assert.equal(training.crashes,0)
assert.equal(training.patrol.spawn(training,2),2)
for(const item of training.patrol.active)training.patrol.report(training,item.r.node.id)
for(let i=0;i<8/DT;i++)training.step(plan)
assert.equal(training.patrol.stops,2)
assert.equal(training.patrol.caught,0)
const base=new City(8,false),player=new City(8,false),other=defaults()
other.greens=other.greens.map(()=>[40,40])
for(let i=0;i<300/DT;i++){
  player.step(other)
  base.step(plan)
  for(const item of player.patrol.active)assert(player.patrol.report(player,item.r.node.id).match)
  assert.equal(player.arrived,base.arrived)
  if(i===600){
    const hot=busiest(player,other)
    assert.equal(hot.length,3)
    assert(hot[0].total>=hot[1].total&&hot[1].total>=hot[2].total)
    assert.equal(hot[0].total,Math.max(...player.nodes.map(n=>advice(player,other,n).total)))
    assert(hot.every(x=>player.nodes[x.target]&&x.tip.length>10))
  }
}
assert.equal(base.patrol.escaped,2)
assert(base.crashes>0)
assert.equal(player.patrol.caught,2)
assert.equal(player.crashes,0)
assert.equal(player.t,base.t)
assert(result(player,base).won)
assert(result(player,base).score>result(base,base).score)
assert(player.journey>0)
console.log('Initial cars from dawn to morning peak',starts.map(c=>c.arrived))
console.log('8 AM, 40 s greens and two catches',result(player,base),'Trips',player.cleared,base.cleared)

for(const c of [player,base])assert(Math.abs(c.nodes.reduce((sum,n)=>sum+n.wait,0)-c.wait)<.01)
const csv=experimentCSV(player,base,other,plan).trim().split('\r\n')
assert.equal(csv.length,51)
assert(csv.every(line=>line.split('","').length===20))
assert(csv[0].endsWith('"lane_changes_for_traffic"'))
for(const [i,m] of [[1,player],[26,base]]){
  const changes=row=>Number(row.split('"').at(-2))
  assert(changes(csv[i])>0)
  assert.equal(changes(csv[i]),m.queueChanges)
  assert.equal(changes(csv[i]),csv.slice(i+1,i+25).reduce((sum,row)=>sum+changes(row),0))
}
assert(csv[1].includes('"player","network"'))
assert(csv[26].includes('"default","network"'))
assert(csv[2].includes('"University Ave W","40"'))
assert(csv[27].includes('"University Ave W","30"'))
