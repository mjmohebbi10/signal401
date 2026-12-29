import assert from 'node:assert/strict'
import {SignalMatch,AdaptiveSignals,comparison,queueCounts,ROUND,readRating,recordDuel} from './dist/adaptive.js'
import {City,DT,defaults,signal} from './dist/simulation.js'
import {experimentCSV,result} from './dist/performance.js'

const plan=defaults()
for(const level of ['pro','god']){
  const c=new City(8,false),n=c.nodes[0],r=defaults()
  const ai=new AdaptiveSignals(c,r,level)
  n.phase=4
  for(const road of n.roads){road.lanes=[[],[]];road.queued=road.d%2?0:12}
  assert.deepEqual(queueCounts(n),[24,0])
  ai.update()
  assert(r.greens[0][0]>r.greens[0][1])
  const original=r.greens[0].slice()
  for(const road of n.roads)road.queued=road.d%2?12:0
  c.t=1;ai.update()
  assert.deepEqual(r.greens[0],original)
  for(let i=2;i<=20;i++){c.t=i;ai.update()}
  assert(r.greens[0][1]>r.greens[0][0])
}
const a={wait:150,cleared:4},b={wait:165,cleared:5}
assert.equal(comparison(a,b).leader,1)
assert.equal(comparison(b,a).leader,-1)
assert.equal(comparison(a,a).leader,0)
assert.equal(comparison(a,{...a,cleared:5}).leader,-1)
function duel(level,settings=plan){
  const m=new SignalMatch('duel',17,settings,level)
  let walks=0
  for(let i=0;i<ROUND/DT;i++){
    m.step()
    assert.equal(m.city.arrived,m.other.arrived)
    assert.equal(m.city.t,m.other.t)
    for(const n of m.other.nodes){
      if(n.phase===4){
        walks++
        assert.equal(signal(n,0)+signal(n,1),0)
        assert(n.roads.every(r=>r.lanes.every(l=>!l.length||l[0].s<=-98)))
      }
    }
    if(i%20===0)assert(m.reference.greens.flat().every(t=>t>=10&&t<=60))
  }
  assert(m.done&&walks>0)
  assert.equal(m.city.crashes+m.other.crashes+m.fixed.crashes,0)
  assert.notEqual(m.fixed,m.other)
  assert.equal(m.fixed.t,m.city.t)
  assert.equal(m.fixed.arrived,m.other.arrived)
  if(settings===plan)assert.equal(result(m.city,m.fixed).saved,0)
  assert.equal(m.city.patrol.cases.length+m.other.patrol.cases.length,0)
  assert.deepEqual(m.rules.limits,m.reference.limits)
  const t=m.city.t;m.step();assert.equal(m.city.t,t)
  const csv=experimentCSV(m.city,m.other,m.rules,m.reference,{fixed:m.fixed,mode:'duel',labels:['player','ai_'+level]})
  assert.equal(Number(csv.split('\r\n')[1].split('","')[8]),result(m.city,m.fixed).score)
  assert(csv.includes('"ai_'+level+'","network"'))
  assert(csv.includes('"duel","17","300.00","player","network"'))
  console.log('5 PM',level,[m.city,m.other].map(c=>[Math.round(c.wait),c.cleared]),'leader',comparison(m.city,m.other).leader)
  return m
}
const simple=duel('pro'),fast=duel('god')
const novice=duel('noob'),medium=duel('medium'),personal=duel('hacker')
const ladder=[novice,medium,simple,personal,fast].map(m=>m.other.wait)
assert(ladder.every((v,i)=>i===0||v<ladder[i-1]))
assert(simple.other.wait<simple.city.wait)
assert.equal(readRating().rounds,0)
recordDuel(personal)
assert(readRating().value<personal.ai.skill)
const afterLoss=readRating()
recordDuel(personal)
assert.deepEqual(readRating(),afterLoss)
const rematch=new SignalMatch('duel',17,plan,'hacker')
assert.equal(rematch.ai.skill,afterLoss.value)
recordDuel(rematch)
assert.deepEqual(readRating(),afterLoss)
assert(fast.other.wait<simple.other.wait)
assert.equal(fast.city.wait,simple.city.wait)
// Demonstrate that a legal manual strategy can beat the Pro controller.
const custom=defaults()
for(const n of new City(17,false).nodes){
  const counts=[0,0]
  for(const r of n.roads)if(r)counts[r.d%2]+=r.lanes[0].length+r.lanes[1].length
  if(Math.max(...counts)>1.4*Math.min(...counts))custom.greens[n.id]=counts[0]>counts[1]?[45,20]:[20,45]
}
const win=duel('pro',custom)
assert(win.city.wait<win.other.wait)
recordDuel(win)
assert(readRating().value>afterLoss.value)
assert.equal(win.other.wait,simple.other.wait)
const watch=new SignalMatch('auto',8,plan)
assert.equal(watch.fixed,watch.other)
assert(Number.isFinite(watch.city.patrol.next))
assert(watch.city.drill(0))
assert.equal(result(watch.city,watch.fixed).score,40)
for(let i=0;i<100/DT;i++)watch.step()
assert.equal(result(watch.city,watch.fixed).crashes,0)
assert.equal(watch.city.crashes,1)
assert.notEqual(result(watch.city,watch.fixed).saved,0)
assert.equal(watch.city.arrived,watch.other.arrived)
assert(watch.ai.detectors.every(d=>d.changes>0))
assert(watch.reference.greens.flat().every(x=>x===30))
assert(watch.city.hour>9)
assert(plan.greens.flat().every(x=>x===30))
console.log('AI mode',watch.ai.detectors.length,'adaptive junctions, identical demand')
