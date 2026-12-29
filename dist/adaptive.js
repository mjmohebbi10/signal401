// Each signal sees its own approaches. It has no access to future arrivals,
// a street's demand curve, or what the player is doing in the other city.
import {City,defaults,rng} from './simulation.js'
export const ROUND=300
export const levels={
  noob:{name:'Noob',period:24,description:'Mostly guesses which street needs green.'},
  medium:{name:'Medium',period:18,description:'Reacts late to the last queue count.'},
  pro:{name:'Pro',period:10,description:'Balances current queues every 10 seconds.'},
  hacker:{name:'Hacker',period:2,description:'Adapts to your level after each completed duel.'},
  god:{name:'God',period:2,description:'Tracks queues and approaching cars every 2 seconds.'}
}
export const queueCounts=node=>{
  const waiting=[0,0]
  for(const r of node.roads)if(r)waiting[r.d%2]+=r.queued
  return waiting
}
const clamp=(v,lo,hi)=>Math.max(lo,Math.min(hi,v))
// Hacker adjusts BETWEEN rounds, never in response to the current score.
// Mix controllers at junctions in a reproducible order, with the same trips.
const ratingKey='signal401.duels.v1'
let memory={value:.3,rounds:0}
export function readRating(){
  try{
    const d=JSON.parse(localStorage.getItem(ratingKey))
    if(Number.isFinite(d?.value)&&Number.isInteger(d.rounds)&&d.rounds>=0)
      memory={value:clamp(d.value,-1.6,.96),rounds:d.rounds}
  }catch{} // A private browser may only allow the in-memory profile.
  return {...memory}
}
export function recordDuel(m){
  if(!m.done||m.recorded)return
  m.recorded=true
  const profile=readRating()
  const anchor={noob:-2,medium:-1,pro:0,hacker:m.ai.skill,god:1}[m.ai.level]
  const margin=(m.other.wait-m.city.wait)/Math.max(50,m.other.wait)
  // Estimate skill relative to the opponent. Quiet games carry less
  // weight because a single red light can decide them.
  const observed=clamp(anchor+margin*7,-1.6,.96)
  const weight=Math.min(1,m.city.arrived/300)*(m.ai.level==='hacker' ? .8 : .45)
  memory={value:clamp(profile.value+(observed-profile.value)*weight,-1.6,.96),rounds:profile.rounds+1}
  try{localStorage.setItem(ratingKey,JSON.stringify(memory))}catch{}
}
function controllerAt(id,skill){
  const position=((id*13+7)%24+.5)/24
  if(skill>=0)return position<skill?'god':'pro'
  if(skill>=-1)return position< -skill?'medium':'pro'
  return position< -skill-1?'noob':'medium'
}
export class AdaptiveSignals{
  constructor(city,rules,level='god'){
    this.level=level
    this.skill=level==='hacker'?readRating().value:null
    this.random=rng(1977)
    this.city=city
    this.rules=rules
    this.next=0
    this.detectors=city.nodes.map(n=>({kind:level==='hacker'?controllerAt(n.id,this.skill):level,
      pressure:[0,0],last:[0,0],next:0,samples:0,changes:0}))
  }
  update(){
    if(this.city.t+1e-6<this.next)return
    this.next+=2
    for(const n of this.city.nodes){
      const state=this.detectors[n.id]
      if(this.city.t+1e-6<state.next)continue
      state.next+=levels[state.kind].period
      const q=queueCounts(n),load=[0,0]
      if(state.kind!=='god'){
        let bias
        if(state.kind==='noob'){
          // The weakest bot frequently sends most of the time to a random side.
          const guess=this.random()<.2?Math.sign(q[0]-q[1]):this.random()<.5?-1:1
          bias=guess*(this.random()<.5?15:20)
        }else if(state.kind==='medium'){
          bias=state.samples%2 ? clamp(Math.trunc((state.last[0]-state.last[1])/12),-1,1)*5 : 0
          state.last=q
        }else bias=clamp(Math.round((q[0]-q[1])/4),-3,3)*5
        const plan=this.rules.greens[n.id]
        state.samples++
        for(const i of [0,1]){
          const green=Math.max(n.phase===i*2?Math.ceil(n.age-1e-6):0,30+(i?-bias:bias))
          if(plan[i]!==green)state.changes++
          plan[i]=green
        }
        continue
      }
      // Count approaching cars within 125 metres as a partial vote. A
      // stopped car gets full weight, including cars waiting to enter.
      for(const r of n.roads){
        if(!r)continue
        const axis=r.d%2
        for(const line of r.lanes)for(const c of line){
          if(c.s< -723)break
          if(c.s<=-98&&c.v>=1)load[axis]+=.4
        }
      }
      const p=state.pressure
      for(const i of [0,1]){
        const sample=q[i]+load[i]
        p[i]=state.samples ? .78*p[i]+.22*sample:sample
      }
      state.samples++
      const greens=this.rules.greens[n.id]
      // Give a busy junction a longer cycle and split its green budget by
      // demand. A nonzero base share avoids starving quieter approaches.
      const total=p[0]+p[1]
      const budget=clamp(32+total*2.3,32,86)
      for(const i of [0,1]){
        const fraction=(p[i]+1.5)/(total+3)
        let target=clamp(Math.round(budget*fraction),10,60)
        if(n.phase===2*i){
          // Serve the rest of a moving platoon. Release an empty green if
          // cross traffic is waiting. Never interrupt an advance or walk.
          if(!load[i]&&!q[i]&&q[1-i])target=10
          else if(q[i]>=2&&q[i]>=q[1-i])target=Math.max(target,Math.ceil(n.age)+5)
          target=clamp(target,Math.ceil(n.age-1e-6),60)
        }
        if(greens[i]!==target)state.changes++
        greens[i]=target
      }
    }
  }
}
export function comparison(a,b){
  // Compare the same whole car-seconds shown on the scoreboard.
  const saved=Math.round(b.wait)-Math.round(a.wait)
  const trips=a.cleared-b.cleared
  return {saved,trips,leader:Math.sign(saved||trips),pct:b.wait?100*saved/b.wait:0}
}
export class SignalMatch{
  constructor(mode,hour,manual,level='god'){
    this.duel=mode==='duel'
    this.city=new City(hour,!this.duel)
    this.other=new City(hour,!this.duel)
    // A duel needs a separate fixed-light reference for the score.
    // Its two competitors keep identical, incident-free conditions.
    this.fixed=this.duel?new City(hour,false):this.other
    this.fixedRules=this.duel?defaults():null
    if(this.duel)for(const m of [this.city,this.other,this.fixed]){
      m.patrol.next=Infinity
      m.nextCrash=Infinity
    }
    this.rules=this.duel?structuredClone(manual):defaults()
    this.reference=defaults()
    for(const plan of [this.rules,this.reference])plan.limits={...manual.limits}
    if(this.duel)this.fixedRules.limits={...manual.limits}
    this.ai=new AdaptiveSignals(this.duel?this.other:this.city,this.duel?this.reference:this.rules,level)
    this.ai.update()
  }
  get done(){return this.duel&&this.city.t>=ROUND-1e-6}
  step(){
    if(this.done)return
    this.ai.update()
    this.city.step(this.rules)
    this.other.step(this.reference)
    if(this.duel)this.fixed.step(this.fixedRules)
  }
}
