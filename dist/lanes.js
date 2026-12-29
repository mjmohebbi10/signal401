// Position and speed use five map units per metre. Lane 0 is the inside lane.
export const SPACE=31,STOP=-98
export const movement=car=>car.turn?1:car.bypass?3:car.left?2:0
export const turningLeft=car=>!car.road.exit&&!car.turn&&(car.left||car.road.links[0].turning)
export function setLane(car,lane){
  car.lane=lane
  car.turn=lane===1&&car.wantsTurn
  car.bypass=lane===1&&!car.turn
}
export function chooseRoute(car,road,roll){
  car.wantsTurn=!road.exit&&roll<road.turnChance
  car.left=!road.exit&&!car.wantsTurn&&roll<road.turnChance+road.leftChance
}
export function startLane(car,r){
  if(car.wantsTurn)return 1
  if(car.left||!r.links[3])return 0
  const [a,b]=r.lanes
  // Prefer a shorter tail. Preserve a mix of choices when both lanes flow.
  const gap=(a.at(-1)?.s??STOP)-(b.at(-1)?.s??STOP)
  return Math.abs(gap)>175?Number(gap<0):car.preference
}
export function arrive(car,road,lane){
  // A vehicle maintains its lane through the intersection. For the next
  // turn it can move over on this block, with no sideways jump in the box.
  car.required=null
  if(!road.exit){
    if(!road.links[3]){
      car.left=false
      car.wantsTurn=lane===1
    }else if(car.left&&lane===1||car.wantsTurn&&lane===0){
      car.required=1-lane
      car.left=car.wantsTurn=false
    }
  }
  setLane(car,lane)
}
export function laneOffset(car,blend=1){
  if(car.offset!=null)return (car.lastOffset??car.offset)*(1-blend)+car.offset*blend
  const change=car.change
  if(!change)return car.lane===1?33:11
  const u=Math.max(0,Math.min(1,(change.age-(1-blend)*change.dt)/change.duration))
  return 11+22*(change.from+(car.lane-change.from)*u*u*(3-2*u))
}
export function clearSlot(line,s,velocity,aggressive=false){
  const index=line.findIndex(other=>other.s<s)
  const at=index<0?line.length:index
  const front=line[at-1],rear=line[at]
  const ahead=front?front.s-s:Infinity,behind=rear?s-rear.s:Infinity
  const headway=aggressive?.16:.45
  const reaction=aggressive?.35:.85
  const safe=(!front||ahead>=SPACE+3+velocity*headway+Math.max(0,velocity-front.v)*reaction)
    &&(!rear||behind>=SPACE+3+rear.v*headway+Math.max(0,rear.v-velocity)*reaction)
  return {at,front,rear,ahead,safe}
}
// Cars occupy the destination lane immediately for following calculations.
// Keep the old lane protected until the rear of the car has moved clear.
export function changeLanes(r,city,dt){
  for(let i=r.changing.length-1;i>=0;i--){
    const car=r.changing[i]
    car.change.age+=dt
    if(car.change.age>=car.change.duration){
      car.change=null
      r.changing.splice(i,1)
    }
  }
  if(r.exit||!r.links[3])return
  for(let from=0;from<2;from++){
    const line=r.lanes[from],other=r.lanes[1-from]
    for(let i=0;i<line.length;i++){
      const car=line[i],lead=line[i-1],aggressive=!!car.case
      if(car.change||car.crash||car.left||car.turn||car.s<=-r.length+155)continue
      if(car.s>STOP-65){car.required=null;continue}
      const required=car.required!=null||car.wantsTurn
      if(!required&&city.t<car.reconsider)continue
      car.reconsider=city.t+(aggressive?.28:.55)+(car.id%7)*.04
      const duration=aggressive?.9:1.65
      // Finish the manoeuvre before the crosswalk, including acceleration.
      if(STOP-car.s<car.v*duration+23)continue
      if(!required&&(!lead||lead.s-car.s>Math.max(320,car.v*5)))continue
      if(r.changing.some(c=>Math.abs(c.s-car.s)<170))continue
      const slot=clearSlot(other,car.s,car.v,aggressive)
      if(!slot.safe)continue
      if(!required){
        const current=lead.s-car.s
        const blocked=lead.crash||turningLeft(lead)||lead.v<12
        const slower=lead.v+5<car.v||lead.v<32&&current<120
        const moreSpace=slot.ahead>current+(aggressive?20:63)
        const shorter=i>=slot.at+2||blocked&&slot.at<i
        const moving=slot.front&&slot.front.v>lead.v+13
        if(!((shorter&&moreSpace)||(slower&&moreSpace&&(!slot.front||moving))||
          (aggressive&&moreSpace&&current<215)))continue
      }
      line.splice(i--,1)
      other.splice(slot.at,0,car)
      if(required){
        car.wantsTurn=from===0
        car.left=from===1
        car.required=null
      }
      setLane(car,1-from)
      car.change={from,age:0,duration,dt}
      r.changing.push(car)
      car.reconsider=city.t+(aggressive?1.6:8)
      if(aggressive){car.case.merges++;car.case.lead=lead}
      else {
        city.laneChanges++
        if(!required){city.queueChanges++;r.node.queueChanges++}
      }
    }
  }
}
