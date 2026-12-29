import {W,H,xs,ys,rng,clamp} from './simulation.js'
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
export function buildMap(){
  const bg=document.createElement('canvas'),res=1.5
  bg.width=W*res;bg.height=H*res
  const c=bg.getContext('2d'),random=rng(175),windows=[],lights=[]
  c.scale(res,res)
  const rect=(...args)=>box(c,...args),circle=(...args)=>dot(c,...args)
  const pick=a=>a[Math.floor(random()*a.length)]
  const trees=[]
  function tree(x,y,r=17){trees.push({x,y,r})}
  function canopy({x,y,r}){
    const shades=pick([['#245944','#377847','#529b52','#7ab859'],['#346437','#589542','#76ab45','#a1c952'],['#235c43','#327b4c','#479650','#74b36a'],['#57712b','#7c9b36','#a1ba3d','#bbcf58']])
    circle(x+6,y+9,r*1.1,'#23332830')
    circle(x+4,y+6,r,'#102e2859')
    circle(x,y,r*.93,shades[0])
    for(let i=0;i<9;i++){
      const u=x+Math.sin(i*2.4)*r*.6,v=y+Math.cos(i*2.4)*r*.6
      circle(u,v,r*.46,shades[1])
      circle(u-2,v-3,r*.4,shades[2])
    }
    circle(x-1,y-2,r*.72,shades[2])
    for(let i=0;i<40;i++){
      const a=random()*6.28,d=Math.sqrt(random())*r*.94
      circle(x+d*Math.cos(a)-1,y+d*Math.sin(a)-2,r*(.04+random()*.17),pick([shades[1],shades[2],shades[3],shades[3]])+'ad')
    }
  }
  function house(x,y,w,h){
    const [a,b,d]=pick([['#d77a54','#ac5944','#894740'],['#81879c','#626b80','#465163'],['#bd8061','#94614d','#724e46'],['#8199aa','#556c7b','#415561']])
    rect(x+6,y+10,w+5,h+6,'#1c34334f',3)
    rect(x+2,y+4,w-4,h+3,'#f5daac')
    for(let i=9;i<w-9;i+=17){rect(x+i,y+h,8,5,'#355368');windows.push([x+i,y+h+1,8])}
    rect(x-1,y-1,w+2,h+2,'#f9e3c2')
    rect(x,y,w,h,a)
    poly(c,[x,y+h,x+w,y+h,x+w-h*.44,y+h/2,x+h*.44,y+h/2],b)
    poly(c,[x+w,y,x+w,y+h,x+w-h*.44,y+h/2],d)
    poly(c,[x,y,x,y+h,x+h*.44,y+h/2],b)
    for(let i=3;i<h;i+=4)rect(x,y+i,w,.8,'#172d341e')
    rect(x+h*.44,y+h/2-1,w-h*.88,2,'#ffdeb85a')
    rect(x+12,y+10,9,9,'#0003');rect(x+10,y+7,7,8,'#e9ceb0');rect(x+11,y+8,5,5,'#715450')
  }
  function building(x,y,w,h,tint='#c5c4ba',height=19){
    rect(x+height*.6,y+height,w+5,h+height*.45,'#11263640',5)
    rect(x+2,y+2,w-4,h+height,'#9c7966')
    for(let row=1;row<height;row+=9){
      rect(x+1,y+h+row,w-2,2,'#e5d5c2')
      for(let j=6;j<w-12;j+=13){
        rect(x+j,y+h+row+2,9,6,'#3f5665')
        if(random()<.5)windows.push([x+j,y+h+row+2,9])
      }
    }
    rect(x,y,w,h,'#f0eee5',2)
    rect(x+4,y+4,w-8,h-8,tint)
    rect(x+4,y+4,w-8,3,'#0002')
    for(let k=10;k<w-12;k+=18)rect(x+k,y+6,1,h-12,'#0001')
    for(let j=0;j<Math.floor(w/60);j++){
      const u=x+15+j*29,v=y+15
      rect(u+3,v+4,22,19,'#0003',2);rect(u,v,21,18,'#ecebe4',1)
      circle(u+10,v+9,7,'#647078');circle(u+10,v+9,4,'#88959a')
      for(let z=-5;z<=5;z+=3)rect(u+z+10,v+3,1,12,'#48555b')
    }
    rect(x+w-39,y+h-29,30,18,'#535e64')
    for(let q=0;q<3;q++)rect(x+w-37+q*9,y+h-27,7,14,'#8eb3bb')
  }
  function parking(x,y,w){
    rect(x,y,w,103,'#707a80',5)
    for(let i=8;i<w-10;i+=20)for(const j of [5,67]){
      rect(x+i,y+j,1.3,31,'#d2d6cd')
      if(random()>.47&&i<w-22){
        c.save();c.translate(x+i+10,y+j+15);c.rotate(j===5?-Math.PI/2:Math.PI/2)
        vehicle(c,Math.floor(random()*12),0);c.restore()
      }
    }
    lights.push([x+w/2,y+51])
  }
  function park(x,y,w,h){
    rect(x,y,w,h,'#85b966',12)
    for(let i=0;i<w;i+=24)rect(x+i,y,12,h,'#a4d17e33')
    c.beginPath();c.moveTo(x+5,y+h-5);c.bezierCurveTo(x+w*.1,y+h*.3,x+w*.74,y+h*.65,x+w-3,y+12)
    c.strokeStyle='#e1d5ad';c.lineWidth=13;c.stroke()
    for(let i=0;i<2;i++){
      const a=x+34+i*88,b=y+27
      rect(a-4,b-4,92,146,'#44795d')
      rect(a,b,84,138,'#549991');rect(a+10,b+11,64,116,'#f4eee2')
      rect(a+12,b+13,60,112,'#558eae')
      for(let k of [19,64])rect(a+k,b+12,1.5,114,'white')
      for(let k of [35,102])rect(a+19,b+k,45,1.5,'white')
      rect(a+41,b+36,1.5,66,'white');rect(a+6,b+68,73,3,'#344f59')
      rect(a+6,b+68,73,1,'white')
    }
    const u=x+w*.73,v=y+h*.67
    for(let [r,col] of [[1.03,'#6c9f57'],[1,'#c3d79e'],[.94,'#62b3ba'],[.84,'#53a6b3']]){
      c.beginPath();c.ellipse(u,v,w*.185*r,h*.22*r,-.35,0,7);c.fillStyle=col;c.fill()
    }
    for(let i=0;i<44;i++)rect(u+random()*107-55,v+random()*72-40,random()*13,1.4,'#d2ffff77')
    for(let i=0;i<16;i++)tree(x+25+random()*(w*.46),y+h-22-random()*95,14+random()*10)
    for(let i=0;i<9;i++)tree(x+w-35-random()*90,y+25+random()*60,15+random()*12)
    for(let i=0;i<3;i++){rect(x+240+i*22,y+h-80,15,5,'#a4774c');rect(x+240+i*22,y+h-81,15,1,'#f5cb85')}
  }
  rect(0,0,W,H,'#94bb6b')
  const cols=[-60,...xs,W+60],rows=[-60,...ys,H+60]
  for(let i=0;i<4;i++)for(let j=0;j<3;j++){
    const x=cols[i]+83,y=rows[j]+83,w=cols[i+1]-cols[i]-166,h=rows[j+1]-rows[j]-166
    const kind=['homes','urban','park','homes','urban','park','homes','urban','homes','urban','homes','park'][i+j*4]
    if(kind==='park')park(x,y,w,h)
    if(kind==='homes'){
      rect(x,y+h/2-23,w,46,'#d7d0bd',7)
      rect(x,y+h/2-17,w,34,'#707b7f',5)
      const lots=Math.floor(w/107),step=w/lots
      for(let q=0;q<lots;q++)for(let z=0;z<2;z++){
        const X=x+step*q,Y=y+h/2+(z?69:-130)
        rect(X,y+(z?h/2+23:1),step-1,h/2-24,pick(['#8bb562','#9cc874','#a0c975']))
        rect(X+22,z?Y-50:Y+50,25,62,'#d6d0bf')
        if(random()>.4){
          c.save();c.translate(X+34,Y+(z?-26:89));c.rotate(1.57)
          vehicle(c,Math.floor(random()*12),0);c.restore()
        }
        house(X+11,Y,step-29,59)
        tree(X+step-26,Y+(z?-29:85),19)
        tree(X+21,Y+(z?91:-34),19+random()*8)
        if(random()>.52)tree(X+62,Y+(z?90:-29),16)
      }
    }
    if(kind==='urban'){
      rect(x,y,w,h,'#b7baac',6)
      rect(x+9,y+9,w-18,h-18,'#d1d0be',5)
      const split=w*.56
      building(x+19,y+19,split-33,h-191,'#bdc4c2',33)
      parking(x+14,y+h-121,split-24)
      building(x+split+8,y+19,w-split-24,125,'#acb9b9',16)
      building(x+split+8,y+h-169,w-split-24,131,'#d2baa4',21)
      for(let l=0;l<5;l++)tree(x+split+22+l*(w-split-46)/4,y+h-188,12)
    }
    for(let xx=x+6;xx<x+w;xx+=43){
      if(random()>.18)tree(xx,y-9,11+random()*7)
      if(random()>.18)tree(xx,y+h+9,11+random()*6)
    }
    for(let yy=y+10;yy<y+h;yy+=54){
      if(random()>.28)tree(x-9,yy,13+random()*5)
      if(random()>.28)tree(x+w+9,yy,13+random()*5)
    }
  }
  // Sidewalks and road edges continue across the full district.
  for(const [w,color] of [[128,'#879780'],[124,'#d7d4c5'],[96,'#f4eedb'],[92,'#303944'],[88,'#49535b']]){
    for(const x of xs)rect(x-w/2,0,w,H,color)
    for(const y of ys)rect(0,y-w/2,W,w,color)
  }
  function road(length){
    for(let q=0;q<length;q+=15){
      for(let s of [-1,1])rect(q,s===1?49:-62,.8,13,'#a1a99f')
    }
    for(let s of [-1,1]){
      rect(0,s*1.8-1,length,1.5,'#eebc57')
      rect(0,42*s,length,1.6,'#faf5df')
      for(let q=0;q<length;q+=31)rect(q,22*s,15,1.6,'#deded6')
      for(let q=90;q<length;q+=190){
        const p=c.getTransform().transformPoint({x:q,y:s*49})
        lights.push([p.x/res,p.y/res])
      }
      for(let k of [7,15,29,37])rect(0,s*k,length,3,'#151b2110')
    }
  }
  for(let y of ys){c.save();c.translate(0,y);road(W);c.restore()}
  for(let x of xs){c.save();c.translate(x,0);c.rotate(Math.PI/2);road(H);c.restore()}
  for(const x of xs)for(const y of ys){
    rect(x-48,y-48,96,96,'#49535b')
    for(let d=0;d<4;d++){
      c.save();c.translate(x,y);c.rotate(d*Math.PI/2)
      rect(-72,-44,28,88,'#49535b')
      rect(-149,22,77,1.5,'#eeeeda')
      for(let j=-42;j<43;j+=7)rect(-68,j,15,4,'#f8f7e7')
      rect(-71,2,3,41,'#f4f3e4')
      // Straight and dedicated right-turn lane arrows.
      rect(-128,10,20,2.4,'#f3f3e9')
      poly(c,[-113,6,-104,11,-113,16],'#f3f3e9')
      line(c,[-128,30,-114,30,-110,33,-110,37],'#f7f7ee',2.6)
      poly(c,[-115,35,-110,41,-105,35],'#f7f7ee')
      rect(-67,46,14,3,'#eebc56')
      rect(-74,46,4,19,'#333d43')
      c.restore()
    }
  }
  for(let k=0;k<96000;k++){
    const x=random()*W,y=random()*H
    rect(x,y,random()*2.6,.9,random()>.5?'#ffffff12':'#00000012')
  }
  trees.sort((a,b)=>a.y-b.y).forEach(canopy)
  for(const [x,y] of lights){
    circle(x+1,y+2,3.6,'#172d3588')
    circle(x,y,2.8,'#39444c');circle(x,y,1.7,'#fff1c8')
  }
  // Small park and business signs set into the map.
  function sign(x,y,label,color){
    c.font='bold 12px Arial';c.textAlign='center'
    const w=c.measureText(label).width+20
    rect(x-w/2+2,y-9,w,23,'#14283344',4)
    rect(x-w/2,y-12,w,23,color,4)
    c.fillStyle='white';c.fillText(label,x,y+4)
  }
  sign(856,761,'CEDAR PARK','#2f7354')
  sign(1500,226,'PINE PARK','#2f7354')
  sign(304,452,'401   EAST','#24735e')
  sign(839,450,'401   EAST','#24735e')
  sign(1490,992,'401   WEST','#24735e')
  return {bg,windows,lights}
}
