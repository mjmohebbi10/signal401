import {W,H,rng,clamp} from './simulation.js'
export function box(c,x,y,w,h,color,r=0){
  c.fillStyle=color
  if(!r)c.fillRect(x,y,w,h)
  else{c.beginPath();c.roundRect(x,y,w,h,r);c.fill()}
}
export function dot(c,x,y,r,color){
  c.fillStyle=color;c.beginPath();c.arc(x,y,r,0,2*Math.PI);c.fill()
}
export function line(c,pts,color,width=1){
  c.beginPath();c.strokeStyle=color;c.lineWidth=width
  for(let i=0;i<pts.length;i+=2)c.lineTo(pts[i],pts[i+1])
  c.stroke()
}
export function poly(c,pts,color){
  c.fillStyle=color;c.beginPath()
  for(let i=0;i<pts.length;i+=2)c.lineTo(pts[i],pts[i+1])
  c.closePath();c.fill()
}
export function glow(c,x,y,r,color){
  const light=c.createRadialGradient(x,y,0,x,y,r)
  light.addColorStop(0,color);light.addColorStop(1,'transparent')
  box(c,x-r,y-r,r*2,r*2,light)
}
const paints=['#f5f3e7','#e8503e','#60aaf4','#f9c050','#dfe6ee','#203859','#f1f5fa','#83adac','#a0afbf','#fa783d','#4a586e','#fcfcfa']
export function vehicle(c,k,type,brake=false,dark=0,unit=''){
  const truck=type===2,w=truck?29:type===1?25:22,h=truck?14:12,x=-w/2,y=-h/2
  const color=unit?'#fff':paints[k]
  if(dark>.03){
    c.save();c.globalCompositeOperation='screen';c.globalAlpha=clamp(dark*1.6,0,1)
    const beam=c.createLinearGradient(10,0,80,0)
    beam.addColorStop(0,'#fff6c369');beam.addColorStop(1,'#ffeead00')
    poly(c,[10,-5,76,-23,76,23,10,5],beam)
    c.restore()
  }
  box(c,x-1,y+1,w+3,h+2,'#06112268',4)
  box(c,x-1,y-.5,w+2,h+1,'#192734',3.5)
  box(c,x,y,w,h,color,3)
  box(c,x+.7,y+.7,w-1.4,1.4,'#ffffff70',.6)
  box(c,x+.5,-y-2,w-1,1.8,'#0003',.7)
  box(c,x+3,y+1,w-7,h-2,'#1c3749',2)
  poly(c,[4,y+1,-1,y+1,6,-y-1,7,-y-1],'#7799ab')
  box(c,x+6,y+1,w-14,h-2,color,1.5)
  box(c,x+7,y+1,w-16,1,'#ffffff80')
  if(truck){
    box(c,x+1,y+.6,18,h-1.2,color,1.5)
    box(c,x+3,y+2,14,h-4,'#0001',1)
  }
  if(unit==='police'){
    box(c,x,y+1,5,h-2,'#16273d',1);box(c,7,y+1,4,h-2,'#16273d',1)
    box(c,-5,-5,8,10,'#11263b',1)
  }else if(unit==='ambulance'){
    box(c,-10,-1,8,2,'#ef3938');box(c,-7,-4,2,8,'#ef3938')
    box(c,x,y,17,1.6,'#f6443e');box(c,x,-y-1.6,17,1.6,'#f6443e')
  }
  for(const s of [-1,1]){
    box(c,3,s*6-1,2,2,color,.7)
    box(c,-x-1.8,s*3.9-1.2,1.8,2.4,'#fffcda',.6)
    box(c,x,s*3.9-1.3,1.7,2.6,brake?'#ff422e':'#b72328',.6)
    if(brake)glow(c,x,s*4,4.6,'#ff321fcc')
  }
}
import geo from './waterloo.js'
import {edges,nodes,sample,scale} from './network.js'

function shape(points,factor=scale){
  let x=Infinity,y=Infinity,X=-Infinity,Y=-Infinity
  const path=new Path2D()
  for(let [u,v] of points){
    u*=factor;v*=factor
    path.lineTo(u,v)
    x=Math.min(x,u);y=Math.min(y,v);X=Math.max(X,u);Y=Math.max(Y,v)
  }
  return {path,x,y,X,Y,w:X-x,h:Y-y}
}
export function buildMap(){
  const random=rng(4491),lights=[],windows=[]
  const pick=a=>a[Math.floor(random()*a.length)]
  const data={}
  for(const kind of ['park','school','urban','field','lake','creek','drive','lot','road','rail','path','roof']){
    data[kind]=geo[kind].map(points=>shape(points))
  }
  const roads=edges.map(e=>({...shape(e.points,1),edge:e}))
  const trees=geo.trees.map(([x,y])=>[x*scale,y*scale,9+random()*15])
  for(const e of edges){
    for(let d=145;d<e.length-120;d+=195)for(let side of [-1,1]){
      const p=sample(e,d,side*53)
      lights.push([p.x,p.y])
      if(random()<.83){
        const q=sample(e,d+53,side*(78+random()*15))
        trees.push([q.x,q.y,11+random()*10])
      }
    }
  }
  for(const b of data.roof){
    b.small=b.w*b.h<15500
    b.hue=b.small?pick(['#b16f52','#b37961','#808999','#637b89','#9a6e5e']):pick(['#b5bebc','#c1c8c7','#c4b4a5','#c5c3b7','#b9b9b9'])
    b.depth=b.small?6:14
    if(!b.small)windows.push([b.x+b.w/2,b.Y+3,10])
  }
  const mini=document.createElement('canvas')
  mini.width=400;mini.height=330
  const mc=mini.getContext('2d')
  mc.scale(400/W,330/H)
  box(mc,0,0,W,H,'#344b49')
  for(let [k,color] of [['park','#496d50'],['school','#536463'],['lake','#538daa'],['roof','#60726e']]){
    mc.fillStyle=color;for(let obj of data[k])mc.fill(obj.path)
  }
  mc.strokeStyle='#92a29b';mc.lineWidth=16
  for(let obj of data.road)mc.stroke(obj.path)
  mc.strokeStyle='#e2e7dc';mc.lineWidth=54
  for(let r of roads)mc.stroke(r.path)
  function render(c,x0,y0,size,res){
    const x1=x0+size,y1=y0+size
    const visible=b=>b.X>x0-90&&b.x<x1+90&&b.Y>y0-90&&b.y<y1+90
    const nearby=(x,y)=>x>x0-125&&x<x1+125&&y>y0-125&&y<y1+125
    const stroke=(p,col,w)=>{c.lineWidth=w;c.strokeStyle=col;c.stroke(p)}
    const fill=(p,col)=>{c.fillStyle=col;c.fill(p)}
    const layer=(kind,color,width=0)=>{
      for(const b of data[kind])if(visible(b)){
        if(width)stroke(b.path,color,width)
        else fill(b.path,color)
      }
    }
    c.lineJoin='round';c.lineCap='round'
    box(c,x0,y0,size,size,'#acc88c')
    layer('school','#c3cdac');layer('urban','#d0ccba')
    layer('park','#85b66c');layer('field','#70aa68');layer('field','#e2edbd',3)
    layer('creek','#72b4c1',12);layer('lake','#679e9c',13);layer('lake','#66b2be')
    layer('lot','#959d98');layer('lot','#c5caba',3)
    layer('drive','#bec0ad',25);layer('drive','#939b96',18)
    layer('path','#e1dcc6',10)
    layer('road','#e3dece',56);layer('road','#6c787c',42)
    if(res>.18){
      c.setLineDash([17,20]);layer('road','#e2ddc7',1.8);c.setLineDash([])
    }
    layer('rail','#aaac9f',19);layer('rail','#535e65',10)
    c.setLineDash([4,11]);layer('rail','#d1ccbb',15);c.setLineDash([])
    layer('rail','#b5b3a8',5)
    for(const b of data.roof)if(visible(b)){
      const {x,y,w,h,path,hue,depth}=b
      c.save();c.translate(depth*.75,depth*1.3);fill(path,'#21362d53');c.restore()
      c.save();c.translate(0,depth*.65);fill(path,b.small?'#785a4b':'#877968');c.restore()
      stroke(path,'#f2ecda',b.small?2:5);fill(path,hue)
      if(res<.16||w<22||h<22)continue
      c.save();c.clip(path)
      const grad=c.createLinearGradient(x,y,x+w*.68,y+h)
      grad.addColorStop(0,'#ffffff42');grad.addColorStop(.5,'#ffffff0d')
      grad.addColorStop(.51,b.small?'#2216223b':'#1d334407');grad.addColorStop(1,'#15192620')
      fill(path,grad)
      if(!b.small){
        for(let i=x+5;i<x+w;i+=22)box(c,i,y,1,h,'#0000000c')
        stroke(path,'#f6f0de',6)
        for(let i=x+w*.32;i<x+w*.75;i+=68){
          const j=y+h*.42
          box(c,i+4,j+5,22,18,'#23312d44',1)
          box(c,i,j,22,18,'#dedfd6',1)
          dot(c,i+11,j+9,7,'#6b7b83');dot(c,i+11,j+9,3,'#91a0a1')
        }
        if(w>155&&h>160)for(let i=0;i<4;i++)box(c,x+w*.3+12*i,y+h*.62,10,21,'#607a8d')
      }
      c.restore()
    }
    for(const [x,y,r] of trees)if(nearby(x,y)){
      dot(c,x+5,y+7,r,'#1a372d48');dot(c,x,y,r,'#396f4d')
      dot(c,x-1,y-3,r*.94,r>17?'#5c974c':'#6ea752')
      if(res>.16){
        for(let i=0;i<7;i++){
          const a=i*2.4
          dot(c,x+r*.55*Math.cos(a)-2,y+r*.55*Math.sin(a)-3,r*.38,i%2?'#77ae55':'#579345')
        }
        dot(c,x-4,y-5,r*.54,'#92bf58ba')
      }
    }
    const network=roads.filter(visible)
    for(const [w,col] of [[124,'#dcd9ca'],[97,'#faf4df'],[94,'#313e45'],[90,'#455158']]){
      for(const r of network)stroke(r.path,col,w)
    }
    if(res>=.12){
      for(const r of network){
        stroke(r.path,'#dfb35b',3.6)
        c.lineCap='butt';c.setLineDash([18,15])
        stroke(r.path,'#dce0d9',45);stroke(r.path,'#455158',42)
        c.setLineDash([]);c.lineCap='round'
        stroke(r.path,'#edbf62',3.2)
      }
      for(const n of nodes)if(nearby(n.x,n.y)){
        dot(c,n.x,n.y,47,'#455158')
        for(const a of n.arms.filter(Boolean)){
          c.save();c.translate(n.x,n.y);c.rotate(a.angle)
          box(c,-88,-45,35,90,'#455158')
          for(let y=-42;y<43;y+=7)box(c,-86,y,15,4,'#faf8e9')
          box(c,-89,2,3,41,'#fffde9')
          box(c,-136,10,20,2.5,'#eee')
          if(a.links[0].turning){
            line(c,[-117,11,-113,8,-113,4],'#eee',2)
            poly(c,[-118,7,-113,1,-108,7],'#eee')
          }else poly(c,[-121,6,-112,11,-121,16],'#eee')
          if(a.links[2]){
            line(c,[-133,11,-128,8,-128,5],'#eee',2)
            poly(c,[-133,6,-128,1,-123,6],'#eee')
          }
          if(a.links[3]){
            box(c,-136,28.9,20,2.3,'#eee')
            poly(c,[-119,25,-111,30,-119,35],'#eee')
          }
          if(a.links[1]){
            line(c,[-136,30,-122,30,-118,33,-118,37],'#eee',2.6)
            poly(c,[-123,35,-118,41,-113,35],'#eee')
          }
          c.restore()
        }
      }
      for(const [x,y] of lights)if(nearby(x,y)){
        dot(c,x+2,y+2,4,'#24334266');dot(c,x,y,3,'#465059');dot(c,x,y,1.7,'#fff6d7')
      }
    }
  }
  // Render just the visible tiles. A full-size raster of the region at street
  // zoom would exceed mobile canvas limits.
  const cache=new Map(),tile=512
  function draw(c,origin,w,h,z,dpr){
    const res=Math.min(2,2**Math.ceil(Math.log2(z*dpr*.84)))
    const size=tile/res
    for(let i=Math.floor(origin.x/size);i*size<origin.x+w/z;i++)
      for(let j=Math.floor(origin.y/size);j*size<origin.y+h/z;j++){
        const key=[i,j,res].join('/')
        let img=cache.get(key)
        if(!img){
          img=document.createElement('canvas');img.width=img.height=tile+2
          const ctx=img.getContext('2d')
          ctx.setTransform(res,0,0,res,1-i*tile,1-j*tile)
          render(ctx,i*size-1/res,j*size-1/res,size+2/res,res)
        }
        cache.delete(key);cache.set(key,img)
        if(cache.size>86)cache.delete(cache.keys().next().value)
        c.drawImage(img,i*size-1/res,j*size-1/res,size+2/res,size+2/res)
      }
  }
  return {draw,mini,windows,lights,roads,roofs:data.roof,trees}
}
