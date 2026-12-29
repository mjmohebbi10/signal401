// Lengths are in map units (5 per metre). The simulation runs at 20 Hz.
export const DT = .05, W = 2340, H = 1580, DX = 660, DY = 540
export const xs = [510,1170,1830], ys = [520,1060]
export const streets = ['Birch St','Cedar Ave','Pine Rd'], avenues = ['King St','Queen St']
export const directions = [[1,0],[0,1],[-1,0],[0,-1]]
export const streetNames = [...avenues,...streets]
export const streetAt = (node,d) => d%2 ? streets[node.col] : avenues[node.row]
export const defaults = () => ({limits:Object.fromEntries(streetNames.map(name=>[name,50])), greens:Array.from({length:6},()=>[30,30])})
export const clamp = (n,a,b) => Math.max(a,Math.min(n,b))
export const mix = (a,b,t) => a+(b-a)*t
export const smooth = t => (t=clamp(t,0,1),t*t*(3-2*t))
export const wrap = t => (t+24)%24
export function rng(seed) {
  return () => (seed = Math.imul(seed,1664525)+1013904223 >>> 0)/4294967296
}
const STOP=-81, SPLIT=-204, BEND=56, RADIUS=23
const TURN_END=-BEND+RADIUS*Math.PI/2
const SPACE=31, CLEAR=87
// Five map units per metre. Multiply map units/second by 3.6/5 for km/h.
export const kmh = v => v*.72
export function carStreet(car){
  const {node,d}=car.road
  return streetAt(node,d+Number(car.turn&&car.s>=TURN_END))
}
function cruise(car,rules){
  return rules.limits[carStreet(car)]*car.ratio/.72
}
export function local(node,d,s,y){
  const [dx,dy]=directions[d]
  return {x:node.x+dx*s-dy*y,y:node.y+dy*s+dx*y,a:d*Math.PI/2}
}
export function position(car,blend=1){
  const {road:r,turn}=car
  const s=mix(car.previous??car.s,car.s,blend)
  if(turn&&s>TURN_END)return local(r.node,(r.d+1)%4,BEND+s-TURN_END,33)
  if(turn && s>-BEND){
    const angle=(s+BEND)/RADIUS
    const p=local(r.node,r.d,-BEND+RADIUS*Math.sin(angle),BEND-RADIUS*Math.cos(angle))
    p.a+=angle
    return p
  }
  const fromStart=s+r.length-CLEAR
  let offset=11+22*(turn?smooth((s-SPLIT)/90):car.fromRight?1-smooth(fromStart/105):0)
  if(car.crash)offset+=car.crash*2*(car.impact??1)
  const p=local(r.node,r.d,s,offset)
  if(car.crash)p.a+=car.crash*.27*(car.impact??1)
  else if(turn||car.fromRight){
    const t=clamp(turn?(s-SPLIT)/90:fromStart/105,0,1)
    p.a+=(turn?1:-1)*Math.atan(22*6*t*(1-t)/(turn?90:105))
  }
  return p
}
export function phaseLength(node,rules){
  if(node.phase===0 || node.phase===2)return rules.greens[node.id][node.phase/2]
  return node.phase===4?17:5
}
export function signal(node,axis){
  if(node.phase===axis*2)return 2
  if(node.phase===axis*2+1 && node.age<2.5)return 1
  return 0
}
const demand=[
  [0,.06,.05],[5,.07,.07],[8,.34,.15],[10,.23,.14],
  [12,.20,.19],[15,.21,.20],[17,.16,.34],[19,.15,.24],[22,.10,.09],[24,.06,.05]
]
export function rates(hour){
  const i=demand.findIndex(k=>k[0]>hour)
  const a=demand[i-1],b=demand[i]
  return [1,2].map(j=>mix(a[j],b[j],(hour-a[0])/(b[0]-a[0])))
}
function neighbour(nodes,n,d){
  const [dx,dy]=directions[d],col=n.col+dx,row=n.row+dy
  return col>=0&&col<3&&row>=0&&row<2?nodes[row*3+col]:null
}
export class City{
  constructor(hour,practice=true,seed=401){
    this.start=hour
    this.practice=practice
    this.traffic=rng(401)
    this.walk=rng(402)
    this.chance=rng(seed)
    this.t=0
    this.nextCrash=300+this.chance()*480
    this.incident=null
    this.id=0
    this.cleared=0
    this.stopped=0
    this.wait=0
    this.crossed=0
    this.nodes=Array.from({length:6},(_,id)=>{
      const row=Math.floor(id/3),col=id%3
      return {id,col,row,x:xs[col],y:ys[row],name:avenues[row]+' & '+streets[col],
        phase:[0,2,2,4,2,0][id],age:[11,23,12,0,21,17][id],people:[],roads:[]}
    })
    this.roads=[]
    for(const n of this.nodes)for(let d=0;d<4;d++){
      const prev=neighbour(this.nodes,n,(d+2)%4)
      const road={node:n,d,entry:!prev,length:prev?(d%2?DY:DX):(d%2?ys[0]:xs[0]),
        lanes:[[],[]],pending:[],reservations:0}
      n.roads.push(road)
      this.roads.push(road)
    }
    for(const r of this.roads){
      r.out=[r.d,(r.d+1)%4].map(d=>neighbour(this.nodes,r.node,d)?.roads[d])
    }
    // A departing car stays visible until it reaches the edge of town.
    this.exits=[]
    for(const n of this.nodes){
      for(let j=0;j<7;j++)this.addPerson(n)
      for(const r of n.roads){
        for(let k=0;k<5;k++){
          const car=this.vehicle()
          car.s=-84-k*68-this.traffic()*10
          car.v=k?35:0
          car.road=r
          car.turn=car.s>SPLIT && car.wantsTurn
          r.lanes[+car.turn].push(car)
        }
      }
    }
  }
  get hour(){return wrap(this.start+this.t/(this.practice?60:3600))}
  vehicle(){
    const roll=this.traffic()
    return {id:++this.id,paint:Math.floor(this.traffic()*12),kind:roll<.12?2:roll<.42?1:0,
      ratio:.87+this.traffic()*.13,route:rng(Math.floor(this.traffic()*1e9)),
      wantsTurn:this.traffic()<.26,turn:false,v:0,crash:0,fromRight:false}
  }
  addPerson(n){
    const side=Math.floor(this.walk()*4),sign=this.walk()<.5?-1:1
    const index=n.people.filter(p=>p.side===side&&p.sign===sign&&!p.moving).length
    n.people.push({side,sign,y:-sign*(53+index*8),s:sign===1?-56:-65,
      colour:Math.floor(this.walk()*6),moving:false,pace:7.7+this.walk()*1.5})
  }
  signals(rules){
    for(const n of this.nodes){
      n.age+=DT
      if(n.age+1e-6>=phaseLength(n,rules)){
        // Hold all-red if a vehicle has not cleared the last crosswalk.
        const occupied=n.roads.some(r=>r.lanes.some(line=>line.length&&line[0].s>STOP+.001))
        if(!((n.phase===1||n.phase===3)&&occupied)){
          n.phase=(n.phase+1)%5
          n.age=0
        }
      }
      if(this.walk()<DT*.095&&n.people.length<16)this.addPerson(n)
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
  step(rules){
    this.t+=DT
    this.stopped=0
    this.signals(rules)
    const demandNow=rates(this.hour)
    this.respond()
    const transfers=[]
    for(const r of this.roads){
      const [main,right]=r.lanes
      if(r.entry){
        if(this.traffic()<DT*.58*demandNow[r.d%2])r.pending.push(this.vehicle())
        if(r.pending.length&&(!main.length||main.at(-1).s>=-r.length+SPACE)){
          const car=r.pending.shift()
          car.s=-r.length
          car.road=r
          car.v=cruise(car,rules)
          main.push(car)
        }
        this.stopped+=r.pending.length
      }
      for(let k=1;k>=0;k--){
        const lane=r.lanes[k]
        let leader=null
        for(let i=0;i<lane.length;i++){
          const car=lane[i],out=r.out[k]
          car.previous=car.s
          if(!k&&car.wantsTurn&&car.s>=SPLIT&&!car.crash&&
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
          const splitting=!k&&car.wantsTurn&&!car.crash&&car.s<=SPLIT
          if(splitting&&right.length&&right.at(-1).s<SPLIT+SPACE)limit=Math.min(limit,SPLIT)
          if(car.s<=STOP && (signal(r.node,r.d%2)!==2||!this.free(out)))limit=Math.min(limit,STOP)
          // Check the car ahead even across the boundary between two blocks.
          if(out&&car.s>STOP&&out.lanes[0].length){
            const next=out.lanes[0].at(-1)
            const ahead=next.s+out.length-CLEAR
            limit=Math.min(limit,(k?TURN_END+CLEAR-BEND:CLEAR)+ahead-SPACE)
          }
          limit=car.crash?car.s:Math.max(car.s,limit)
          const gap=Math.max(0,limit-car.s)
          const target=cruise(car,rules)
          const corner=(k||splitting)&&car.s<TURN_END?Math.sqrt(25**2+40*Math.max(0,-BEND-car.s)):Infinity
          const follow=leader?Math.max(0,(leader.s-SPACE-car.s)/.85):Infinity
          const desired=Math.min(target,corner,follow,Math.sqrt(42*gap))
          car.v=Math.min(gap/DT,clamp(desired,car.v-24*DT,car.v+13*DT))
          if(gap<.05)car.v=0
          const previous=car.s
          car.s=gap<.05?limit:Math.min(limit,car.s+car.v*DT)
          if(splitting)car.s=Math.min(car.s,SPLIT)
          if(previous<=STOP&&car.s>STOP&&out)out.reservations++
          if(car.v<1)this.stopped++
          if(car.s>=(k?TURN_END+CLEAR-BEND:CLEAR)){
            lane.splice(i--,1)
            transfers.push({car,out})
          }else leader=car
        }
      }
    }
    for(const {car,out} of transfers){
      if(!out){
        this.exits.push({car,...position(car),d:(car.road.d+Number(car.turn))%4})
        continue
      }
      out.reservations--
      car.previous=car.s=CLEAR-out.length
      car.road=out
      car.fromRight=car.turn
      car.turn=false
      car.wantsTurn=car.route()<.26
      out.lanes[0].push(car)
    }
    for(let i=this.exits.length-1;i>=0;i--){
      const e=this.exits[i],car=e.car
      e.px=e.x
      e.py=e.y
      car.v=clamp(cruise(car,rules),car.v-24*DT,car.v+13*DT)
      for(let j=i-1;j>=0;j--){
        const lead=this.exits[j]
        if(lead.d!==e.d||lead.car.road.node!==car.road.node||lead.car.turn!==car.turn)continue
        const gap=(lead.x-e.x)*directions[e.d][0]+(lead.y-e.y)*directions[e.d][1]-SPACE
        car.v=Math.min(car.v,Math.max(0,gap/.85))
        break
      }
      e.x+=directions[e.d][0]*car.v*DT
      e.y+=directions[e.d][1]*car.v*DT
      if(e.x<0||e.x>W||e.y<0||e.y>H){
        this.exits.splice(i,1)
        this.cleared++
      }
    }
    this.wait+=this.stopped*DT
  }
  drill(preferred=1){
    if(this.incident||!this.practice)return false
    const options=[]
    for(const r of this.roads){
      const lane=r.lanes[0]
      for(let i=1;i<lane.length;i++){
        const a=lane[i-1],b=lane[i]
        if(a.s>STOP-1||a.s< -310||b.s< -370||a.s-b.s>102)continue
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
    this.incident={r,a,b,start:this.t,s:a.s-12,initial:b.s}
    return true
  }
  respond(){
    if(!this.practice)return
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
      if(!this.drill(Math.floor(this.chance()*6)))this.nextCrash=this.t+12
    }
  }
}
