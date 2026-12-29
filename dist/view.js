import {carStreet,kmh,W,H,xs,ys,streets,avenues,local,position,signal,clamp,smooth,mix} from './simulation.js'
import {buildMap,box,dot,line,glow,vehicle} from './art.js'

export class View{
  constructor(canvas,mini){
    this.canvas=canvas
    this.c=canvas.getContext('2d',{alpha:false})
    this.mini=mini
    this.camera={x:1170,y:520}
    this.map=buildMap()
    this.targets=[]
    this.follow=null
    this.tags=[]
    this.zoom=1
    this.resize()
  }
  resize(){
    const {width,height}=this.canvas.getBoundingClientRect()
    this.w=width;this.h=height;this.dpr=Math.min(2,window.devicePixelRatio||1)
    this.canvas.width=Math.round(width*this.dpr)
    this.canvas.height=Math.round(height*this.dpr)
    this.min=Math.max(width/W,height/H)
    this.defaultZoom=Math.max(this.min,clamp(width/1250,.83,1.35))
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
    const c=this.mini.getContext('2d'),sx=360/W,sy=214/H
    c.setTransform(sx,0,0,sy,0,0)
    box(c,0,0,W,H,'#30483f')
    for(let x=30;x<W;x+=110)for(let y=30;y<H;y+=96)box(c,x,y,90,74,'#69807759',9)
    for(let x of xs)box(c,x-27,0,54,H,'#a1b6b1')
    for(let y of ys)box(c,0,y-27,W,54,'#a1b6b1')
    for(let n of m.nodes){
      dot(c,n.x,n.y,50,'#142535')
      dot(c,n.x,n.y,32,n.id===selected?'#56fac2':'#e2ede9')
    }
    const {x,y}=this.world(0,0),w=this.w/this.zoom,h=this.h/this.zoom
    box(c,x,y,w,h,'#bafae221')
    c.lineWidth=14;c.strokeStyle='#80fdd5';c.strokeRect(x,y,w,h)
    if(m.incident){
      const p=position(m.incident.a)
      dot(c,p.x,p.y,45,'#ff7258')
    }
  }
  draw(m,selected,blend=1){
    const c=this.c,{w,h,dpr,zoom:z}=this
    const cars=[]
    for(const r of m.roads)for(const lane of r.lanes)for(const car of lane)
      cars.push({car,...position(car,blend)})
    for(const e of m.exits)cars.push({...e,x:mix(e.px,e.x,blend),y:mix(e.py,e.y,blend)})
    const followed=this.follow&&cars.find(p=>p.car===this.follow)
    if(followed)this.move(followed.x,followed.y)
    else this.follow=null
    const origin=this.world(0,0)
    const visible=(x,y,r=55)=>x>origin.x-r&&y>origin.y-r&&x<origin.x+w/z+r&&y<origin.y+h/z+r
    c.setTransform(z*dpr,0,0,z*dpr,-origin.x*z*dpr,-origin.y*z*dpr)
    c.drawImage(this.map.bg,0,0,W,H)
    const hour=m.hour,dark=1-smooth((hour-5)/2.75)*smooth((20.5-hour)/3)
    const warmth=Math.max(0,1-Math.min(Math.abs(hour-6.35),Math.abs(hour-18.8))/1.7)
    if(warmth)box(c,0,0,W,H,'rgba(255,151,56,'+warmth*.22+')')
    if(dark>.001){
      box(c,0,0,W,H,'rgba(5,16,49,'+dark*.76+')')
      c.save();c.globalAlpha=dark;c.globalCompositeOperation='screen'
      for(const [x,y,w] of this.map.windows)if(visible(x,y))box(c,x,y,w,4,'#ffd885cc')
      for(const [x,y] of this.map.lights)if(visible(x,y,90)){
        glow(c,x,y,81,'#ffcb663e');glow(c,x,y,23,'#ffe1a378');dot(c,x,y,2.6,'#fff2b9')
      }
      c.restore()
    }
    this.targets=[]
    this.tags=[]
    this.peak=-1
    const displaySpeeds=performance.now()<this.showUntil
    const readings=[]
    if(displaySpeeds){
      const x=streets.indexOf(this.street),y=avenues.indexOf(this.street)
      if(x>=0)box(c,xs[x]-44,0,88,H,'#62f3be21')
      if(y>=0)box(c,0,ys[y]-44,W,88,'#62f3be21')
    }
    for(const n of m.nodes){
      if(!visible(n.x,n.y,180))continue
      for(const person of n.people){
        const p=local(n,person.side,person.s,person.y)
        c.save();c.translate(p.x,p.y);c.rotate(p.a+(person.sign<0?Math.PI:0));c.scale(1.25,1.25)
        const step=person.moving?Math.sin(m.t*12+person.pace)*1.9:0
        dot(c,2,2,4,'#10202a66')
        dot(c,0,0,3.7,'#24333e')
        dot(c,-1.4,step,1.45,'#192333');dot(c,1.4,-step,1.45,'#192333')
        box(c,-3.7,-2.5,7.4,5,['#ff7855','#ffcd3e','#5684ff','#ee6597','#ecf2e0','#1f384e'][person.colour],2.4)
        dot(c,0,.2,2.25,person.colour%2?'#503834':'#a56b40')
        dot(c,-.4,-.4,1.7,person.colour%2?'#362725':'#553625')
        c.restore()
      }
      for(let d=0;d<4;d++){
        c.save();c.translate(n.x,n.y);c.rotate(d*Math.PI/2)
        const state=signal(n,d%2)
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
      if(onStreet)this.peak=Math.max(this.peak,p.car.v)
      if(!visible(p.x,p.y,90))continue
      if(displaySpeeds&&onStreet&&!p.car.crash&&p!==followed)readings.push(p)
      const car=p.car
      c.save();c.translate(p.x,p.y);c.rotate(p.a)
      if(p===followed){
        c.strokeStyle='#63ffcd';c.lineWidth=2/z;c.beginPath();c.arc(0,0,20,0,7);c.stroke()
      }
      vehicle(c,car.paint,car.kind,car.v<4,dark)
      if(car.turn&&Math.floor(m.t*2)%2){dot(c,-9,5,1.9,'#ffc43d');glow(c,-9,5,7,'#ffa920b0')}
      c.restore()
      this.targets.push(p)
    }
    if(m.incident)this.emergency(m,dark)
    // Labels have a fixed screen size so they stay readable at every zoom.
    const label=(x,y,street,junction,axis)=>{
      const angle=axis?-Math.PI/2:0
      const active=street===this.street
      const str=street+' · '+this.limits[street]
      if(!visible(x,y,45))return
      c.save();c.translate(x,y);c.rotate(angle);c.scale(1/z,1/z)
      c.font='600 12px Arial';c.textAlign='center';c.textBaseline='middle'
      const width=c.measureText(str).width+16
      this.tags.push({street,junction,axis,x,y,w:axis?21:width,h:axis?width:21})
      box(c,-width/2,-10,width,20,active?'#145448f5':'#172435dc',6)
      c.fillStyle='#f6f9fc';c.fillText(str,0,1);c.restore()
    }
    for(const [i,x] of xs.entries())for(let y of [287,790,1320])label(x,y,streets[i],i+(y>790?3:0),1)
    for(const [i,y] of ys.entries())for(let x of [245,840,1500,2095])label(x,y,avenues[i],i*3+(x<840?0:x>1500?2:1),0)
    for(const n of m.nodes){
      if(!visible(n.x,n.y,155))continue
      const x=n.x+81,y=n.y-84,isActive=selected===n.id
      c.save();c.translate(x,y);c.scale(1/z,1/z)
      const color=isActive?'#67efbf':'#182939'
      dot(c,0,1,17,'#10203a55');dot(c,0,0,16,isActive?'#112339':'#f8f7ed')
      dot(c,0,0,14,color)
      c.font='bold 14px Arial';c.textAlign='center';c.textBaseline='middle'
      c.fillStyle=isActive?'#102938':'white';c.fillText(n.id+1,0,.7)
      c.restore()
      this.targets.push({node:n,x,y})
    }
    // Offset the readout to the right side of the car, clear of the lanes.
    const badges=[]
    for(const p of readings.sort((a,b)=>b.car.v-a.car.v)){
      const x=p.x-Math.sin(p.a)*64/z,y=p.y+Math.cos(p.a)*64/z
      if(badges.some(b=>Math.abs(x-b.x)*z<72&&Math.abs(y-b.y)*z<28))continue
      badges.push({x,y})
      c.save();c.translate(x,y);c.scale(1/z,1/z)
      line(c,[0,0,Math.sin(p.a)*55,-Math.cos(p.a)*55],'#80ffdabc',1.5)
      box(c,-30,-10,60,20,'#102835f5',6)
      c.font='bold 11px Arial';c.textAlign='center';c.textBaseline='middle'
      c.fillStyle='#85ffcf';c.fillText(Math.round(kmh(p.car.v))+' km/h',0,1)
      c.restore()
      if(badges.length===6)break
    }
    this.miniMap(m,selected)
  }
  emergency(m,dark){
    const {s,r,start}=m.incident,t=m.t-start,c=this.c
    const alpha=Math.min(1,(45-t)/5)
    c.save();c.translate(r.node.x,r.node.y);c.rotate(r.d*Math.PI/2)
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
    for(let i=0;i<2;i++){
      const u=t-i*2
      if(u<0)continue
      const end=s+18-41*i,progress=smooth(u/9)
      const x=end-(1-progress)*430+smooth((t-36)/9)*410
      const y=47-3*progress
      c.save();c.translate(x,y);c.globalAlpha=alpha
      vehicle(c,0,i?2:1,false,dark,i?'ambulance':'police')
      for(const side of [-1,1]){
        const flash=(Math.floor(t*6)+i)%2===(side===1?1:0)
        const color=i||side===1?'#ff3030':'#248aff'
        box(c,0,side*3-3,4,6,color,1)
        if(flash){glow(c,2,side*4,37,color+'c0');dot(c,2,side*4,2.6,'white')}
      }
      c.restore()
      if(t>12&&t<35){
        const f=smooth((t-12)/4)*smooth((35-t)/4)
        dot(c,end,39-17*f,4,i?'#f5fcff':'#1d334d')
        box(c,end-4,38-17*f,8,2,'#baff5a');dot(c,end,38-17*f,2,'#674638')
      }
    }
    c.restore()
  }
}
