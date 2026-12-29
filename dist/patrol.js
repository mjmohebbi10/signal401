import {clearSlot,laneOffset,setLane} from './lanes.js'
// Reckless drivers share the actual lane queues. They accept shorter gaps
// and change lanes more aggressively than normal drivers.
const smooth=t=>(t=Math.min(1,Math.max(0,t)),t*t*(3-2*t))
const mix=(a,b,t)=>a+(b-a)*t
export const STOP_DELAY=7
export class Patrol{
  constructor(random){
    this.random=random
    this.next=45+random()*45
    this.cases=[]
    this.misses=[]
    this.caught=0
    this.wrong=0
    this.escaped=0
    this.notice=''
    this.until=0
    this.cooldown=0
  }
  get stops(){return this.caught}
  get active(){return this.cases.filter(item=>!item.sent&&!item.finished)}
  tell(city,msg){
    this.notice=msg
    this.until=city.t+8
  }
  spawn(city,count,preferred=-1,scheduled=false){
    if((!city.practice&&!scheduled)||this.cases.some(item=>!item.finished))return 0
    const roads=city.roads.filter(r=>!r.exit&&r.links[3]&&r.length>2050&&r!==city.incident?.r)
    const candidates=roads.map(r=>({r,rank:this.random()+(r.node.id===preferred?4:0)+(city.practice&&r.lanes[0].length>1?.6:0)}))
    for(const {r} of candidates.sort((a,b)=>b.rank-a.rank)){
      if(this.cases.filter(item=>!item.finished).length>=count)break
      if(this.cases.some(item=>item.r.node===r.node))continue
      // Look for a gap on either side before adding a driver. Prefer
      // starting behind a slower car that has space beside it.
      let spot=null
      const start=Math.max(-r.length+245,-4650)
      for(let s=start;s< -1430;s+=17){
        if(r.changing.some(c=>Math.abs(c.s-s)<155))continue
        for(const k of [1,0]){
          const slot=clearSlot(r.lanes[k],s,37,true)
          if(!slot.safe)continue
          const pass=slot.ahead<175&&clearSlot(r.lanes[1-k],s,37,true)
          const weight=(pass?.safe&&pass.ahead>slot.ahead+65?2:0)+(s< -1950?1:0)-(s-start)/5000
          if(!spot||weight>spot.weight)spot={s,k,at:slot.at,lead:slot.front,weight}
        }
        if(spot?.weight>2.5)break
      }
      if(!spot)continue
      const car=city.vehicle(true)
      Object.assign(car,{road:r,s:spot.s,v:37,kind:0,paint:this.cases.length?9:1,
        ratio:1.27+this.random()*.13,reconsider:city.t+.4})
      setLane(car,spot.k)
      r.lanes[spot.k].splice(spot.at,0,car)
      const item={r,car,scheduled,started:city.t,inside:true,merges:0,passes:0,lead:spot.lead}
      car.case=item
      this.cases.push(item)
    }
    this.next=city.practice?city.t+180+this.random()*150:city.t<120?165:Infinity
    return this.cases.length
  }
  // Only a dispatched driver leaves the traffic lanes to pull over.
  detach(item){
    if(!item.inside)return
    const car=item.car
    car.offset=car.lastOffset=laneOffset(car)
    if(car.change){
      item.r.changing=item.r.changing.filter(c=>c!==car)
      car.change=null
    }
    const lane=item.r.lanes[car.lane],index=lane.indexOf(car)
    if(index>=0)lane.splice(index,1)
    item.inside=false
  }
  report(city,id){
    if(city.t<this.cooldown||!city.nodes[id]||!this.active.length)return null
    const item=this.active.find(e=>e.r.node.id===id)
    if(!item){
      const r=city.nodes[id].roads.filter(Boolean).sort((a,b)=>b.length-a.length)[0]
      this.misses.push({r,start:city.t})
      this.wrong++
      this.cooldown=city.t+9
      this.tell(city,'No match at #'+(id+1)+' · Check the approaching junction')
      return {r,match:false}
    }
    this.detach(item)
    item.sent=true
    item.time=city.t
    item.start=item.car.s
    item.v0=item.car.v
    item.offset0=item.car.offset
    item.stop=Math.min(-148,item.start+item.v0*1.7)
    this.tell(city,'Unit dispatched to #'+(id+1)+' · '+item.r.name)
    return {r:item.r,match:true,car:item.car}
  }
  miss(city,item,limits){
    this.escaped++
    const r=item.r
    // In a timed round an ignored driver can cause a pile-up on the
    // approach they used. A nearby pair of regular vehicles is required.
    const crash=!city.practice&&(r.queued>=4||limits[r.name]>60)&&city.collision(r.node.id,r)
    this.tell(city,(crash?'Crash after missed driver at #':'Driver missed near #')+(r.node.id+1))
  }
  update(city,limits,dt){
    const t=city.t
    this.misses=this.misses.filter(m=>t-m.start<10)
    if(t>=this.next&&(!city.practice||city.hour>=5.5)&&!this.cases.some(e=>!e.finished))this.spawn(city,city.practice&&this.random()<.32?2:1,-1,true)
    for(const item of this.cases){
      const {r,car}=item
      car.previous=car.s
      car.lastOffset=car.offset
      if(item.sent){
        const elapsed=t-item.time,u=Math.min(1,elapsed/3.4)
        car.s=mix(item.start,item.stop,1-(1-u)**2)
        car.v=(item.stop-item.start)*2*(1-u)/3.4
        car.offset=mix(item.offset0,45,smooth(elapsed/2.5))
        if(elapsed+1e-6>=STOP_DELAY&&!item.stopped){
          item.stopped=true
          this.caught++
          this.tell(city,'Stopped at #'+(r.node.id+1)+' · '+this.stops+' successful stop'+(this.stops===1?'':'s'))
        }
        if(elapsed>=19)item.done=true
        continue
      }
      if(item.lead&&item.lead.road===r&&car.s>item.lead.s){
        item.passes++
        item.lead=null
      }
      if(car.s>=-420||t-item.started>68){
        car.case=null
        car.ratio=.94
        car.blocks=2
        car.v=Math.min(car.v,limits[r.name]/.72)
        item.done=true
        this.miss(city,item,limits)
      }
    }
    this.cases=this.cases.filter(item=>!item.done)
  }
}
