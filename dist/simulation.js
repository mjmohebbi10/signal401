// Lengths are in map units (5 per metre). The simulation runs at 20 Hz.
import {campus,rates,arrivalsAt,demandFor,initialCars,sourceRate,turnChance,leftChance} from './demand.js'
import {Patrol} from './patrol.js'
import {nodes,streetNames,makeNetwork,CLEAR,BEND,routePosition} from './network.js'
export {W,H,local,streetNames} from './network.js'
export const DT=.05
// Representative game presets, one limit per named corridor, not legal signage.
const campusRoads=new Set(['Ring Rd','Phillip St','Seagram Dr','Lester St'])
export const defaults=()=>({
  limits:Object.fromEntries(streetNames.map(name=>[name,campusRoads.has(name)?40:50])),
  greens:nodes.map(()=>[30,30])
})
export const clamp = (n,a,b) => Math.max(a,Math.min(n,b))
export const mix = (a,b,t) => a+(b-a)*t
export const smooth = t => (t=clamp(t,0,1),t*t*(3-2*t))
export const wrap = t => (t+24)%24
export function rng(seed) {
  return () => (seed = Math.imul(seed,1664525)+1013904223 >>> 0)/4294967296
}
const STOP=-98, SPLIT=-245, SPACE=31
// Five map units per metre. Multiply map units/second by 3.6/5 for km/h.
export const kmh = v => v*.72
// Physical lanes and routes differ. A left turn follows connector 2 from
// lane 0, or the mandatory bend of connector 0 where the road ends.
export const movement=car=>car.turn?(car.bypass?3:1):car.left?2:0
export const turningLeft=car=>!car.road.exit&&!car.turn&&!car.wantsTurn&&
  (car.left||car.road.links[0].turning)
function chooseRoute(car,road,roll){
  car.bypass=false
  car.wantsTurn=!road.exit&&roll<road.turnChance
  car.left=!road.exit&&!car.wantsTurn&&roll<road.turnChance+road.leftChance
}
export function carStreet(car){
  const r=car.road
  if(r.exit)return r.name
  const link=r.links[movement(car)]
  return car.s>=link.turnEnd?link.arm.name:r.name
}
function cruise(car,rules){
  return rules.limits[carStreet(car)]*car.ratio/.72
}
export function position(car,blend=1){
  const {road:r,turn}=car
  const s=mix(car.previous??car.s,car.s,blend)
  const fromStart=s+r.length-CLEAR
  const t=clamp(turn?(s-SPLIT)/103:fromStart/110,0,1)
  const offset=11+22*(turn?smooth(t):car.fromRight?1-smooth(t):0)
  const lateral=car.case?mix(car.lastOffset??car.offset,car.offset,blend):offset
  const p=routePosition(r,movement(car),s,lateral+car.crash*2*(car.impact??1))
  if(car.case)p.a+=Math.atan2((car.offset-(car.lastOffset??car.offset)),Math.max(1.5,car.v*DT))
  if(car.crash)p.a+=car.crash*.27*car.impact
  else if(turn||car.fromRight)p.a+=(turn?1:-1)*Math.atan(22*6*t*(1-t)/(turn?103:110))
  return p
}
export function phaseLength(node,rules){
  if(node.phase===0 || node.phase===2)return rules.greens[node.id][node.phase/2]
  return node.phase===4?17:5
}
export function signal(node,axis,d){
  if(d!=null&&node.advance!=null&&node.advance===(d+2)%4)return 0
  if(node.phase===axis*2)return 2
  if(node.phase===axis*2+1 && node.age<2.5)return 1
  return 0
}
export class City{
  constructor(hour,practice=true,seed=401){
    this.start=hour
    this.practice=practice
    this.traffic=rng(401)
    this.arrivals=rng(705)
    this.eventCars=rng(501)
    this.crashes=0
    this.journey=0
    this.destinations=rng(883)
    this.arrived=0
    this.walk=rng(402)
    this.chance=rng(seed)
    this.patrol=new Patrol(rng(seed^0xab198cdf))
    this.t=0
    this.nextCrash=practice?300+this.chance()*480:Infinity
    this.incident=null
    this.id=0
    this.cleared=0
    this.stopped=0
    this.wait=0
    this.crossed=0
    this.leftTurns=0
    const {junctions,roads}=makeNetwork()
    this.nodes=junctions
    this.roads=roads
    const profile=rates(hour)
    for(const n of this.nodes){
      n.wait=0
      const people=Math.round(6*profile[0]+(campus(n)?7*profile[2]:0))
      for(let j=0;j<people;j++)this.addPerson(n)
      for(const r of n.roads.filter(Boolean)){
        // Leave space for the receiving junction. Rush hour fills the
        // approach back from the stop line with a dense platoon.
        const space=r.length-CLEAR-110
        const count=Math.min(Math.floor(space/43),Math.floor(initialCars(r,profile)+this.arrivals()))
        r.queued=0
        r.source=sourceRate(r)
        r.turnChance=turnChance(r)
        r.leftChance=leftChance(r)
        for(let k=0;k<count;k++){
          const car=this.vehicle()
          const gap=space/count
          car.s=-102-gap*k-Math.min(gap*.66,gap-SPACE)*this.traffic()
          chooseRoute(car,r,car.turnRoll)
          car.v=car.s>-152&&signal(n,r.d%2)!==2?0:Math.max(0,Math.min(35,(gap-SPACE)*.85))*car.ratio
          car.road=r
          car.turn=car.s>SPLIT && car.wantsTurn
          r.lanes[+car.turn].push(car)
        }
      }
    }
  }
  get onRoad(){
    let total=0
    for(const r of this.roads)total+=r.lanes[0].length+r.lanes[1].length
    return total+this.patrol.cases.filter(e=>!e.inside).length
  }
  get hour(){return wrap(this.start+this.t/(this.practice?60:3600))}
  vehicle(event=false){
    if(!event)this.arrived++
    const random=event?this.eventCars:this.traffic
    const roll=random()
    return {born:this.t,event,blocks:event?Infinity:1+Math.floor(-Math.log(1-this.destinations())*.98),id:++this.id,paint:Math.floor(random()*12),kind:roll<.12?2:roll<.42?1:0,
      ratio:.87+random()*.13,route:rng(Math.floor(random()*1e9)),
      turnRoll:random(),wantsTurn:false,turn:false,left:false,v:0,crash:0,fromRight:false}
  }
  addPerson(n){
    const arms=n.arms.filter(Boolean)
    const side=arms[Math.floor(this.walk()*arms.length)].d,sign=this.walk()<.5?-1:1
    const index=n.people.filter(p=>p.side===side&&p.sign===sign&&!p.moving).length
    n.people.push({side,sign,y:-sign*(53+index*8),s:sign===1?-74:-83,
      colour:Math.floor(this.walk()*6),moving:false,pace:7.7+this.walk()*1.5})
  }
  signals(rules,profile){
    for(const n of this.nodes){
      n.age+=DT
      if(n.age+1e-6>=phaseLength(n,rules)){
        // Hold all-red if a vehicle has not cleared the last crosswalk.
        const occupied=n.roads.some(r=>r.lanes.some(line=>line.length&&line[0].s>STOP+.001))
        if(!((n.phase===1||n.phase===3)&&occupied)){
          n.phase=(n.phase+1)%5
          n.age=0
          n.advance=null
          // Give a queued left turn a brief advance at the start of green.
          // The opposing approach keeps its red until the crossing is clear.
          if(n.phase===0||n.phase===2){
            const d=n.phase/2
            const candidates=[n.roads[d],n.roads[d+2]].filter(r=>{
              const lead=r?.lanes[0][0]
              return lead&&lead.s>STOP-45&&turningLeft(lead)&&!lead.crash
            })
            if(candidates.length&&n.roads[d]&&n.roads[d+2]){
              const chosen=candidates.find(r=>r.d!==n.lastAdvance)??candidates[0]
              n.advance=n.lastAdvance=chosen.d
            }
          }
        }
      }
      if(n.advance!=null&&n.age>=5)n.advance=null
      if(this.walk()<DT*(.088*profile[0]+(campus(n)?.11*profile[2]:0))&&n.people.length<16)this.addPerson(n)
      for(let i=n.people.length-1;i>=0;i--){
        const p=n.people[i]
        if(n.phase===4&&n.age<.1&&!p.moving){
          p.moving=true
          p.y=-p.sign*Math.min(68,Math.abs(p.y))
        }
        if(!p.moving)continue
        p.y+=p.sign*DT*p.pace
        if(p.y*p.sign>=55){
          n.people.splice(i,1)
          this.crossed++
        }
      }
    }
  }
  // Reserve the receiving lane before entering the intersection.
  free(out){
    if(!out)return true
    const tail=out.lanes[0].at(-1)
    return !tail||tail.s+out.length-CLEAR>=SPACE*(1+out.reservations)
  }
  canEnter(r,car,out){
    const n=r.node
    if(signal(n,r.d%2,r.d)!==2||!this.free(out))return false
    // The two through lanes merge downstream. Permit one stream at a
    // time into that receiving lane, with right turns still independent.
    if(r.links[3]&&out===r.out[0]&&out.reservations){
      const adjacent=r.lanes[car.turn?0:1]
      if(adjacent.some(other=>other.s>STOP&&r.out[movement(other)]===out))return false
    }
    const opposite=n.roads[(r.d+2)%4]
    if(!opposite)return true
    const left=turningLeft(car)
    for(const lane of opposite.lanes){
      let index=0
      // A vehicle already across the line owns its path through the box.
      while(index<lane.length&&lane[index].s>STOP){
        if(left||turningLeft(lane[index]))return false
        index++
      }
      const lead=lane[index]
      if(!lead||!left||n.advance===r.d||turningLeft(lead)||lead.crash)continue
      // Yield to oncoming through traffic and rights merging into our exit.
      // Include an allowance for a driver accelerating toward the stop line.
      if(STOP-lead.s<Math.max(185,lead.v*4.5))return false
    }
    return true
  }
  step(rules){
    this.t+=DT
    this.stopped=0
    const demandNow=arrivalsAt(this.hour,this.practice)
    this.signals(rules,this.practice?rates(this.hour):demandNow)
    this.respond()
    this.patrol.update(this,rules.limits,DT)
    const transfers=[]
    for(const r of this.roads){
      const [main,right]=r.lanes
      r.queued=0
      if(r.source){
        // Arrivals are drawn independently of queues and patrol activity.
        // Interior sources model trips from driveways. Through traffic has priority.
        if(this.arrivals()<DT*r.source*demandFor(r,demandNow))r.pending.push(this.vehicle())
        const start=-r.length+(r.entry?0:CLEAR)
        if(r.pending.length&&!r.reservations&&(!main.length||main.at(-1).s>=start+SPACE)){
          const car=r.pending.shift()
          car.s=start
          car.road=r
          chooseRoute(car,r,car.turnRoll)
          car.v=main.length?Math.min(cruise(car,rules),Math.max(0,main.at(-1).s-start-SPACE)):cruise(car,rules)
          main.push(car)
        }
        this.stopped+=r.pending.length
        r.queued=r.pending.length
      }
      for(let k=1;k>=0;k--){
        const lane=r.lanes[k]
        let leader=null
        for(let i=0;i<lane.length;i++){
          const car=lane[i],route=movement(car),out=r.out[route],link=r.links?.[route]
          const end=r.exit?0:link.end
          car.previous=car.s
          // A straight driver can use the curb lane to go around a
          // waiting left-turner. Commit before the lane markings split.
          if(!r.exit&&!k&&r.links[3]&&!car.event&&!car.left&&!car.wantsTurn&&
            car.s>=SPLIT-70&&car.s<=SPLIT&&leader&&!car.crash&&
            (!right.length||right.at(-1).s>SPLIT+SPACE)){
            car.bypass=main.some(front=>front.s>car.s&&front.s<=STOP&&turningLeft(front))
          }
          if(!k&&(car.wantsTurn||car.bypass)&&car.s>=SPLIT&&!car.crash&&
            (!right.length||right.at(-1).s-car.s>=SPACE)){
            car.turn=true
            right.push(car)
            lane.splice(i--,1)
            continue
          }
          let limit=leader?leader.s-SPACE:Infinity

          if(!k&&right.length&&right.at(-1).s<SPLIT+65&&car.s<right.at(-1).previous)
            limit=Math.min(limit,right.at(-1).s-SPACE)
          // The split is a lane change, not a stop line. Brake only if the
          // receiving lane is full, and otherwise carry speed into the lane.
          const splitting=!k&&(car.wantsTurn||car.bypass)&&!car.crash&&car.s<=SPLIT
          if(splitting&&right.length&&right.at(-1).s<SPLIT+SPACE)limit=Math.min(limit,SPLIT)
          if(!r.exit&&car.s<=STOP&&(!leader||leader.s>STOP)&&!this.canEnter(r,car,out))limit=Math.min(limit,STOP)
          // Check the car ahead even across the boundary between two blocks.
          if(out&&car.s>STOP&&out.lanes[0].length){
            const next=out.lanes[0].at(-1)
            const ahead=next.s+out.length-CLEAR
            limit=Math.min(limit,end+ahead-SPACE)
          }
          limit=car.crash?car.s:Math.max(car.s,limit)
          const gap=Math.max(0,limit-car.s)
          const target=cruise(car,rules)
          const corner=(link?.turning||(splitting&&!car.bypass))&&car.s<link.turnEnd?Math.sqrt(25**2+40*Math.max(0,-BEND-car.s)):Infinity
          const follow=leader?Math.max(0,(leader.s-SPACE-car.s)/.85):Infinity
          const desired=Math.min(target,corner,follow,Math.sqrt(42*gap))
          car.v=Math.min(gap/DT,clamp(desired,car.v-24*DT,car.v+13*DT))
          if(gap<.05)car.v=0
          const previous=car.s
          car.s=gap<.05?limit:Math.min(limit,car.s+car.v*DT)
          if(splitting)car.s=Math.min(car.s,SPLIT)
          if(previous<=STOP&&car.s>STOP&&out)out.reservations++
          if(car.v<1&&!car.event){this.stopped++;r.queued++}
          if(car.s>=end){
            lane.splice(i--,1)
            transfers.push({car,out})
          }else leader=car
        }
      }
      r.node.wait+=r.queued*DT
    }
    for(const {car,out} of transfers){
      if(turningLeft(car))this.leftTurns++
      if(!out){
        if(!car.event){this.cleared++;this.journey+=this.t-car.born}
        continue
      }
      out.reservations--
      // Some trips end at a nearby driveway just beyond the junction.
      // The number of blocks is drawn once, independently of player actions.
      // Campus trips park after a loop segment instead of circling repeatedly.
      const onLoop=car.road.name==='Ring Rd'&&car.road.length>800
      if((--car.blocks===0||onLoop)&&!out.exit&&!car.event){
        this.cleared++
        this.journey+=this.t-car.born
        continue
      }
      car.previous=car.s=CLEAR-out.length
      car.road=out
      car.fromRight=car.turn
      car.turn=false
      chooseRoute(car,out,out.exit?1:car.route())
      out.lanes[0].push(car)
    }
    this.wait+=this.stopped*DT
  }
  drill(preferred=1){
    return this.practice&&this.collision(preferred,null,true)
  }
  collision(preferred,approach=null,drill=false){
    if(this.incident)return false
    const options=[]
    for(const r of this.roads){
      if(r.exit||(approach?r!==approach:this.patrol.cases.some(item=>item.r===r)))continue
      const lane=r.lanes[0]
      for(let i=1;i<lane.length;i++){
        const a=lane[i-1],b=lane[i]
        if(a.event||b.event||a.s>STOP-1||a.s< -310||b.s< -370||a.s-b.s>102)continue
        options.push({a,b,r,score:(r.node.id===preferred?500:0)-(a.s-b.s)+this.chance()*15})
      }
    }
    if(!options.length)return false
    const {a,b,r}=options.sort((a,b)=>b.score-a.score)[0]
    a.crash=1
    b.crash=-1
    a.impact=b.impact=0
    if(b.s>SPLIT)b.wantsTurn=false
    a.v=b.v=0
    if(!drill)this.crashes++
    this.incident={r,a,b,drill,start:this.t,s:a.s-12,initial:b.s}
    return true
  }
  respond(){
    const incident=this.incident
    if(incident){
      const age=this.t-incident.start
      if(age<1.3){
        const {a,b,initial}=incident
        b.s=mix(initial,a.s-24,clamp(age/.8,0,1))
        a.impact=b.impact=smooth((age-.7)/.4)
      }
      if(age>=36&&incident.a.crash){
        incident.a.crash=incident.b.crash=0
        incident.r.lanes[0]=incident.r.lanes[0].filter(c=>c!==incident.b)
      }
      if(age>=45){
        this.incident=null
        this.nextCrash=this.t+360+this.chance()*540
      }
    }else if(this.t>=this.nextCrash){
      if(!this.collision(Math.floor(this.chance()*this.nodes.length)))this.nextCrash=this.t+12
    }
  }
}
