// Dispatch events use a separate clock and random stream. Each case owns
// one approach and may temporarily use its outside lane to pass traffic.
const smooth=t=>(t=Math.min(1,Math.max(0,t)),t*t*(3-2*t))
const mix=(a,b,t)=>a+(b-a)*t
export class Patrol{
  constructor(random){
    this.random=random
    this.next=45+random()*45
    this.cases=[]
    this.misses=[]
    this.stops=0
    this.caught=0
    this.wrong=0
    this.escaped=0
    this.notice=''
    this.until=0
    this.cooldown=0
  }
  get active(){return this.cases.filter(item=>!item.sent&&!item.finished)}
  tell(city,msg){
    this.notice=msg
    this.until=city.t+8
  }
  spawn(city,count,preferred=-1,scheduled=false){
    if((!city.practice&&!scheduled)||this.cases.some(item=>!item.finished))return 0
    const roads=city.roads.filter(r=>!r.exit&&r.length>2050&&r!==city.incident?.r)
    const candidates=roads.map(r=>({r,rank:this.random()+(r.node.id===preferred?4:0)+(city.practice&&r.lanes[0].length>1?.6:0)}))
    for(const {r} of candidates.sort((a,b)=>b.rank-a.rank)){
      if(this.cases.filter(item=>!item.finished).length>=count)break
      if(this.cases.some(item=>item.r.node===r.node))continue
      // Enter the outside lane behind a real vehicle where possible.
      const start=Math.max(-r.length+245,-4650)
      const ahead=r.lanes[0].findLast(c=>c.s>start+100&&c.s< -1600)
      const car=city.vehicle(true)
      Object.assign(car,{road:r,s:ahead?ahead.s-92:start,v:49,kind:0,turn:false,wantsTurn:false,
        paint:this.cases.length?9:1,ratio:1.27+this.random()*.13,offset:33})
      const item={r,car,scheduled,started:city.t,inside:false,changed:city.t,merges:0,passes:0,lead:ahead}
      car.case=item
      this.cases.push(item)
    }
    this.next=city.practice?city.t+180+this.random()*150:city.t<120?165:Infinity
    return this.cases.length
  }
  // Outside-lane cars are advanced here. Once merged they are part of the
  // regular car-following queue, so a cut-in really affects the next driver.
  detach(item){
    if(!item.inside)return
    const lane=item.r.lanes[0],index=lane.indexOf(item.car)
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
    if(t>=this.next&&!this.cases.some(e=>!e.finished))this.spawn(city,city.practice&&this.random()<.32?2:1,-1,true)
    for(const item of this.cases){
      const {r,car}=item,lane=r.lanes[0]
      car.previous=car.s
      car.lastOffset=car.offset
      if(item.sent){
        const elapsed=t-item.time,u=Math.min(1,elapsed/3.4)
        car.s=mix(item.start,item.stop,1-(1-u)**2)
        car.v=(item.stop-item.start)*2*(1-u)/3.4
        car.offset=mix(item.offset0,45,smooth(elapsed/2.5))
        if(elapsed>=7&&!item.stopped){
          item.stopped=true
          this.stops++
          if(item.scheduled)this.caught++
          this.tell(city,'Stopped at #'+(r.node.id+1)+' · '+this.stops+' successful stop'+(this.stops===1?'':'s'))
        }
        if(elapsed>=19)item.done=true
        continue
      }
      const ending=car.s>=-420||t-item.started>68
      if(item.inside){
        car.offset=mix(33,11,smooth((t-item.changed)/.65))
        if(ending){
          car.case=null
          car.offset=undefined
          car.ratio=.94
          car.v=Math.min(car.v,limits[r.name]/.72)
          item.done=true
          if(!item.finished){
            this.miss(city,item,limits)
          }
          continue
        }
        if(t-item.changed>1.75&&car.s< -620){
          item.lead=lane[lane.indexOf(car)-1]
          this.detach(item)
          item.changed=t
        }else continue
      }
      car.offset=mix(11,33,smooth((t-item.changed)/.6))
      if(!item.merges)car.offset=33
      const target=limits[r.name]*car.ratio/.72
      car.v=Math.min(target,car.v+21*dt,Math.sqrt(48*Math.max(0,-315-car.s)))
      car.s=Math.min(-315,car.s+car.v*dt)
      const gap=lane.findIndex(c=>c.s<car.s)
      const index=gap<0?lane.length:gap
      const front=lane[index-1],rear=lane[index]
      const safe=(!front||front.s-car.s>35)&&(!rear||car.s-rear.s>32)
      const chasing=item.lead&&item.lead.road===r&&item.lead.s>=car.s
      if(item.lead&&!chasing){
        if(item.lead.road===r)item.passes++
        item.lead=null
      }
      if(safe&&(ending||(t-item.changed>1.55&&(!chasing||t-item.changed>5)))){

        lane.splice(index,0,car)
        item.inside=true
        item.changed=t
        item.merges++
      }else if(!item.finished&&t-item.started>70){
        // A solid queue can block re-entry. The driver leaves via a driveway.
        item.finished=item.done=true
        this.miss(city,item,limits)
      }
    }
    this.cases=this.cases.filter(item=>!item.done)
  }
}
