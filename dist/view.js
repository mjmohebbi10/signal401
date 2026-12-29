import {daylightAt,illuminate} from './daylight.js'
import {carStreet,turningLeft,kmh,W,H,local,position,signal,clamp,smooth,mix} from './simulation.js'
import {edges,sample,roadPosition} from './network.js'
import {buildMap,box,dot,line,glow,vehicle} from './art.js'

export class View{
  constructor(canvas,mini){
    this.canvas=canvas
    this.c=canvas.getContext('2d',{alpha:false})
    this.mini=mini
    this.camera={x:W/2,y:H/2}
    this.map=buildMap()
    this.labels=[]
    for(const e of edges){
      const count=Math.max(1,Math.round(e.length/900))
      for(let i=0;i<count;i++){
        const p=sample(e,e.length*(i+.5)/count)
        const key=(i<count/2?e.a:e.b)??e.a??e.b
        this.labels.push({...p,street:e.name,junction:Math.floor(key/10),length:e.length,index:i})
      }
    }
    this.targets=[]
    this.follow=null
    this.tags=[]
    this.zoom=1
    this.resize()
  }
  resize(){
    const bounds=this.canvas.getBoundingClientRect()
    // A hidden tab or a collapsing panel can briefly report no layout area.
    // Keep the last valid viewport and camera until the map is visible again.
    if((bounds.width<1||bounds.height<1)&&this.w&&this.h)return
    const width=Math.max(1,bounds.width),height=Math.max(1,bounds.height)
    this.w=width;this.h=height;this.dpr=Math.min(2,window.devicePixelRatio||1)
    this.canvas.width=Math.max(1,Math.round(width*this.dpr))
    this.canvas.height=Math.max(1,Math.round(height*this.dpr))
    this.min=Math.max(width/W,height/H)
    this.defaultZoom=Math.max(this.min,clamp(width/4450,.235,.41))
    this.adjust()
  }
  get offset(){return this.w>760&&!document.querySelector('aside').classList.contains('collapsed')?145:0}
  adjust(){
    this.zoom=clamp(this.zoom,this.min,Math.max(this.min,2.8))
    const dx=this.w/2/this.zoom,dy=this.h/2/this.zoom
    this.camera.x=clamp(this.camera.x,dx,W-dx)
    this.camera.y=clamp(this.camera.y,dy,H-dy)
  }
  move(x,y,zoom=this.zoom){
    this.zoom=zoom
    this.camera={x:x-this.offset/zoom,y:y+12/zoom}
    this.adjust()
  }
  world(x,y){
    return {x:this.camera.x+(x-this.w/2)/this.zoom,y:this.camera.y+(y-this.h/2)/this.zoom}
  }
  zoomAt(factor,x=this.w/2+this.offset,y=this.h/2){
    const p=this.world(x,y)
    this.zoom=clamp(this.zoom*factor,this.min,Math.max(this.min,2.8))
    const q=this.world(x,y)
    this.camera.x+=p.x-q.x;this.camera.y+=p.y-q.y;this.adjust()
  }
  miniMap(m,selected){
    const c=this.mini.getContext('2d'),sx=this.mini.width/W,sy=this.mini.height/H
    c.setTransform(sx,0,0,sy,0,0)
    c.drawImage(this.map.mini,0,0,W,H)
    for(const n of m.nodes){
      if(this.hotspots?.includes(n.id))dot(c,n.x,n.y,210,'#ff9747')
      dot(c,n.x,n.y,112,'#182633')
      dot(c,n.x,n.y,n.id===selected?133:72,n.id===selected?'#56fac2':'#e2ede9')
    }
    c.font='bold 790px Arial';c.textAlign='center';c.lineWidth=155
    c.strokeStyle='#203733';c.strokeText('UW',5700,9070)
    c.fillStyle='#ffdf74';c.fillText('UW',5700,9070)
    const {x,y}=this.world(0,0),w=this.w/this.zoom,h=this.h/this.zoom
    box(c,x,y,w,h,'#bafae237')
    c.lineWidth=105;c.strokeStyle='#80fdd5';c.strokeRect(x,y,w,h)
    for(const item of m.patrol.cases){
      const p=position(item.car)
      dot(c,p.x,p.y,250,'#152634')
      dot(c,p.x,p.y,175,item.sent?'#78bfff':'#ffab41')
    }
    if(m.incident){
      const p=position(m.incident.a)
      dot(c,p.x,p.y,190,'#ff7258')
    }
  }
  draw(m,selected,blend=1){
    const c=this.c,{w,h,dpr,zoom:z}=this
    const cars=[]
    for(const r of m.roads)for(const lane of r.lanes)for(const car of lane)
      cars.push({car,...position(car,blend)})

    for(const item of m.patrol.cases)if(!item.inside){
      cars.push({car:item.car,...position(item.car,blend)})
    }
    const followed=this.follow&&cars.find(p=>p.car===this.follow)
    if(followed)this.move(followed.x,followed.y)
    else this.follow=null
    const origin=this.world(0,0)
    const visible=(x,y,r=55)=>x>origin.x-r&&y>origin.y-r&&x<origin.x+w/z+r&&y<origin.y+h/z+r
    c.setTransform(z*dpr,0,0,z*dpr,-origin.x*z*dpr,-origin.y*z*dpr)
    this.map.draw(c,origin,w,h,z,dpr)
    const hour=m.hour,light=daylightAt(hour),dark=light.dark
    this.sky=light
    illuminate(c,this.map,origin,w,h,z,light)
    if(dark>.001){
      c.save();c.globalAlpha=dark;c.globalCompositeOperation='screen'
      for(const [x,y,w] of this.map.windows)if(visible(x,y))box(c,x,y,w,4,'#ffd885cc')
      for(const [x,y] of this.map.lights)if(z>.14&&visible(x,y,90)){
        glow(c,x,y,81,'#ffcb663e');glow(c,x,y,23,'#ffe1a378');dot(c,x,y,2.6,'#fff2b9')
      }
      c.restore()
    }
    this.targets=[]
    this.tags=[]
    this.peak=-1
    this.streetCount=0
    const displaySpeeds=this.showSpeeds||performance.now()<this.showUntil
    const readings=[]
    if(displaySpeeds){
      c.strokeStyle='#62f3be38';c.lineWidth=87
      for(const r of this.map.roads)if(r.edge.name===this.street)c.stroke(r.path)
    }
    for(const n of m.nodes){
      if(z<.145||!visible(n.x,n.y,180))continue
      for(const person of n.people){
        const p=local(n,person.side,person.s,person.y)
        c.save();c.translate(p.x,p.y);c.rotate(p.a+(person.sign<0?Math.PI:0));c.scale(Math.max(1.25,.7/z),Math.max(1.25,.7/z))
        const step=person.moving?Math.sin(m.t*12+person.pace)*1.9:0
        dot(c,2,2,4,'#10202a66')
        dot(c,0,0,3.7,'#24333e')
        dot(c,-1.4,step,1.45,'#192333');dot(c,1.4,-step,1.45,'#192333')
        box(c,-3.7,-2.5,7.4,5,['#ff7855','#ffcd3e','#5684ff','#ee6597','#ecf2e0','#1f384e'][person.colour],2.4)
        dot(c,0,.2,2.25,person.colour%2?'#503834':'#a56b40')
        dot(c,-.4,-.4,1.7,person.colour%2?'#362725':'#553625')
        c.restore()
      }
      for(const {d,angle} of n.arms.filter(Boolean)){
        c.save();c.translate(n.x,n.y);c.rotate(angle)
        c.translate(-24,0)
        if(z<.43){
          dot(c,-75,56,5/z,'#142331')
          dot(c,-75,56,3.3/z,['#ff6653','#ffc444','#51ffc1'][signal(n,d%2,d)])
          c.restore()
          continue
        }
        const state=signal(n,d%2,d)
        box(c,-94,47,39,15,'#12202b',4)
        for(let j=0;j<3;j++){
          const x=-86+j*12,color=['#ff4f48','#ffb838','#52ffab'][j]
          dot(c,x,54,4.4,j===state?color:'#36434a')
          if(j===state){glow(c,x,54,12,color+'77');dot(c,x-1,53,1.8,'#fff7')}
        }
        box(c,-80,-57,13,10,'#14202a',2)
        const walk=n.phase===4&&n.age<14
        box(c,-77,-54,7,4,walk?'#9cffca':'#ff6653',1)
        c.restore()
      }
    }
    for(const p of cars){
      const onStreet=carStreet(p.car)===this.street
      if(onStreet){this.streetCount++;this.peak=Math.max(this.peak,p.car.v)}
      if(!visible(p.x,p.y,90))continue
      if(displaySpeeds&&onStreet&&!p.car.crash&&p!==followed)readings.push(p)
      const car=p.car
      c.save();c.translate(p.x,p.y);c.rotate(p.a)
      if(p===followed){
        c.strokeStyle='#63ffcd';c.lineWidth=2/z;c.beginPath();c.arc(0,0,20,0,7);c.stroke()
      }
      if(z<.15){
        box(c,-2.6/z,-1.4/z,5.2/z,2.8/z,car.v<1?'#ffb293':'#f4f6fb',1/z)
        c.restore()
        continue
      }
      const carScale=Math.max(1,.39/z)
      c.scale(carScale,carScale)
      vehicle(c,car.paint,car.kind,car.v<4,dark)
      if((car.change||(car.turn||turningLeft(car))&&car.s>-320)&&Math.floor(m.t*2.6)%2){
        const y=car.lane===1?5:-5
        for(const x of [-9,9]){dot(c,x,y,2.2,'#ffcd42');glow(c,x,y,7,'#ffa920c0')}
      }
      c.restore()
      this.targets.push(p)
    }
    if(m.incident)this.emergency(m,dark)
    // Labels have a fixed screen size so they stay readable at every zoom.
    const occupied=[]
    const space=(x,y,w,h)=>{
      if(occupied.some(v=>Math.abs(x-v.x)<(v.w+w)/2+4&&Math.abs(y-v.y)<(v.h+h)/2+4))return false
      occupied.push({x,y,w,h});return true
    }
    for(const n of m.nodes){
      const dist=clamp(83*z,17,90)
      const x=n.x+dist/z,y=n.y-dist/z
      if(!visible(x,y,30/z))continue
      const active=selected===n.id,small=z<.15&&!active
      if(!space(x*z,y*z,small?12:31,small?12:31)&&!active)continue
      c.save();c.translate(x,y);c.scale(1/z,1/z)
      if(small){
        dot(c,0,0,5,'#182939');dot(c,0,0,3,'#eafaf4')
      }else{
        line(c,[0,0,-dist,dist],'#0d223699',1.5)
        dot(c,0,1,16,'#10203a55');dot(c,0,0,15,active?'#112339':'#f8f7ed')
        dot(c,0,0,13,active?'#67efbf':'#182939')
        c.font='bold 13px Arial';c.textAlign='center';c.textBaseline='middle'
        c.fillStyle=active?'#102938':'white';c.fillText(n.id+1,0,.7)
      }
      c.restore()
      this.targets.push({node:n,x,y})
    }
    // Landmark positions follow the campus building footprints and park areas.
    const pois=[
      [1216,1834,'University of Waterloo',0],[2472,1479,'Wilfrid Laurier University',0],
      [2154,2282,'Waterloo Park',0],[615,858,'Research + Technology Park',0],
      [1396,1436,'ION · University of Waterloo',.13],
      [1138,1661,'Mathematics & Computer',.19],[1273,1927,'Dana Porter Library',.24],
      [1028,1691,'Student Life Centre',.31],[1501,1556,'Pearl Sullivan Engineering',.22],
      [1454,1574,'Engineering 5',.46],[1561,1555,'Engineering 6',.41],
      [1517,1795,'Carl A. Pollock Hall',.22],[1436,1970,'South Campus Hall',.28],
      [989,1791,'Strauss Lake',.25],[1131,2235,'Laurel Lake',.25],[2417,2324,'Silver Lake',.2],
      [2120,1722,'Waterloo College Hall',.25],[2333,1323,'Lazaridis Hall',.23],
      [1426,1792,'Engineering 2',.41],[1789,1863,'Claudette Millar Hall',.23],
      [1120,1749,'Quantum Nano Centre',.35],[773,1539,'Federation Hall',.22],
      [998,1241,'Optometry & Vision Science',.26],[2279,842,'Waterloo Collegiate',.19]
    ]
    for(const [u,v,str,min] of pois){
      const x=u*5,y=v*5
      if(z<min||!visible(x,y,10))continue
      c.save();c.translate(x,y);c.scale(1/z,1/z)
      c.font=min?'600 12px Arial':'bold 15px Arial'
      const width=c.measureText(str).width+16
      if(space(x*z,y*z,width,21)){
        c.textAlign='center';c.textBaseline='middle'
        c.strokeStyle=dark>.5?'#0d2034':'#ffffffe8';c.lineWidth=3.5;c.lineJoin='round'
        c.strokeText(str,0,0);c.fillStyle=dark>.5?'#fff':min?'#384956':'#15354a';c.fillText(str,0,0)
      }
      c.restore()
    }
    for(const p of this.labels){
      const {x,y,street,junction}=p
      if(!visible(x,y,10)||p.length*z<125||this.tags.some(t=>t.street===street&&Math.hypot(x-t.x,y-t.y)*z<340))continue
      const a=Math.atan2(Math.sin(p.a),Math.cos(p.a))
      const angle=Math.abs(a)>Math.PI/2?a+Math.PI:a
      const active=street===this.street,str=street+' · '+this.limits[street]
      c.save();c.translate(x,y);c.rotate(angle);c.scale(1/z,1/z)
      c.font='600 12px Arial';c.textAlign='center';c.textBaseline='middle'
      const width=c.measureText(str).width+16
      const w=Math.abs(Math.cos(a))*width+Math.abs(Math.sin(a))*21
      const h=Math.abs(Math.sin(a))*width+Math.abs(Math.cos(a))*21
      if(space(x*z,y*z,w,h)){
        this.tags.push({street,junction,x,y,w:width,h:21,angle})
        box(c,-width/2,-10,width,20,active?'#145448f5':'#172435df',6)
        c.fillStyle='#f6f9fc';c.fillText(str,0,1)
      }
      c.restore()
    }
    // Offset the readout to the right side of the car, clear of the lanes.
    const badges=[]
    for(const p of readings.sort((a,b)=>b.car.v-a.car.v)){
      const shift=Math.max(64/z,66)
      const x=p.x-Math.sin(p.a)*shift,y=p.y+Math.cos(p.a)*shift
      if(!visible(x,y,0)||!space(x*z,y*z,61,21)||badges.some(b=>Math.abs(x-b.x)*z<72&&Math.abs(y-b.y)*z<28))continue
      badges.push({x,y})
      c.save();c.translate(x,y);c.scale(1/z,1/z)
      line(c,[0,0,Math.sin(p.a)*(shift*z-8),-Math.cos(p.a)*(shift*z-8)],'#80ffdabc',1.5)
      box(c,-30,-10,60,20,'#102835f5',6)
      c.font='bold 11px Arial';c.textAlign='center';c.textBaseline='middle'
      c.fillStyle='#85ffcf';c.fillText(Math.round(kmh(p.car.v))+' km/h',0,1)
      c.restore()
      if(badges.length===6)break
    }
    this.drawPatrol(m,dark,blend)
    this.miniMap(m,selected)
  }
  drawPatrol(m,dark,blend){
    const c=this.c,z=this.zoom
    const unit=(r,s,y)=>{
      const p=roadPosition(r,s,y)
      c.save();c.translate(p.x,p.y);c.rotate(p.a)
      const size=Math.max(1,.63/z)
      c.scale(size,size)
      vehicle(c,0,1,true,dark,'police')
      for(const sign of [-1,1]){
        const color=sign<0?'#ff403f':'#258dff'
        box(c,-2,sign*3-3,4,6,color,1)
        if((Math.floor(m.t*6)%2===0)===(sign<0)){
          glow(c,0,sign*5,37,color+'cf')
          dot(c,0,sign*4,2.6,'#feffff')
        }
      }
      c.restore()
    }
    for(const miss of m.patrol.misses){
      const t=m.t-miss.start
      unit(miss.r,-151-Math.min(655,miss.r.length-166)*(1-t/10),43)
    }
    for(const item of m.patrol.cases){
      if(item.finished)continue
      const p=position(item.car,blend)
      if(item.sent){
        const age=m.t-item.time,progress=smooth(age/7)
        const start=Math.max(-item.r.length+18,item.start-475)
        const finish=item.stop-43
        unit(item.r,mix(start,finish,progress),mix(34,45,progress))
      }
      const color=item.sent?'#8fc8ff':'#ffc25c'
      c.save();c.translate(p.x,p.y);c.scale(1/z,1/z)
      const radius=Math.max(11,17*z)
      c.lineWidth=2;c.strokeStyle=color;c.beginPath();c.arc(0,0,radius,0,7);c.stroke()
      const y=-radius-17
      line(c,[0,-radius,0,y],color,2)
      dot(c,0,y,12,'#102033');dot(c,0,y,10,color)
      c.fillStyle='#142133';c.font='bold 15px Arial';c.textAlign='center';c.textBaseline='middle'
      c.fillText(item.stopped?'✓':item.sent?'P':'!',0,y+.5)
      c.restore()
      this.targets.unshift({car:item.car,x:p.x,y:p.y+y/z})
    }
  }
  emergency(m,dark){
    const {s,r,start}=m.incident,t=m.t-start,c=this.c
    const alpha=Math.min(1,(45-t)/5)
    const at=roadPosition(r,s)
    c.save();c.translate(at.x,at.y);c.rotate(at.a);c.translate(-s,0)
    if(t>.8&&t<36){
      for(let j=0;j<6;j++){
        const age=(t+j*.61)%3
        dot(c,s+age*4,11-age*7,1.7+age*2,'rgba(221,222,217,'+(.62-age*.2)+')')
      }
      for(let i=0;i<3;i++){
        const x=s-52-i*10
        box(c,x,8,6,6,'#cc4c21',1);dot(c,x+3,11,2,'#ffd998')
      }
    }
    c.restore()
    for(let i=0;i<2;i++){
      const u=t-i*2
      if(u<0)continue
      const end=s+18-41*i,progress=smooth(u/9)
      const x=end-(1-progress)*430+smooth((t-36)/9)*410
      const y=47-3*progress
      const path=roadPosition(r,Math.min(x,-28),y)
      c.save();c.translate(path.x,path.y);c.rotate(path.a);c.globalAlpha=alpha
      vehicle(c,0,i?2:1,false,dark,i?'ambulance':'police')
      for(const side of [-1,1]){
        const flash=(Math.floor(t*6)+i)%2===(side===1?1:0)
        const color=i||side===1?'#ff3030':'#248aff'
        box(c,0,side*3-3,4,6,color,1)
        if(flash){glow(c,2,side*4,37,color+'c0');dot(c,2,side*4,2.6,'white')}
      }
      c.restore()
      if(t>12&&t<35){
        c.save();c.translate(at.x,at.y);c.rotate(at.a);c.translate(-s,0)
        const f=smooth((t-12)/4)*smooth((35-t)/4)
        dot(c,end,39-17*f,4,i?'#f5fcff':'#1d334d')
        box(c,end-4,38-17*f,8,2,'#baff5a');dot(c,end,38-17*f,2,'#674638');c.restore()
      }
    }
  }
}
