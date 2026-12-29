// A stylised day, anchored to the clock presets. All fades are continuous.
const fade=t=>(t=Math.min(1,Math.max(0,t)),t*t*(3-2*t))
export function daylightAt(h){
  const dawn=fade((h-5.05)/.98)*fade((8.15-h)/1.92)
  const evening=fade((h-14.6)/2.85)*fade((20.32-h)/1.9)
  const dark=1-fade((h-5.03)/2.44)*fade((20.35-h)/3.16)
  const rose=fade((h-16.65)/2.2)
  const glow=Math.max(dawn,evening)
  const east=h<12
  const icon=glow>.25?(east?'sunrise':'sunset'):dark>.58?'moon':'sun'
  return {dark,dawn,evening,glow,east,rose,icon}
}

// Cache a mask of cast shadows at the current camera position. Remove the
// roofs themselves from the silhouette so the sunlit faces stay bright.
function shadowMask(map,origin,w,h,z,light){
  const sign=light.east?-1:1
  const length=Math.round(3+4*light.glow+2*light.dark)
  const key=[origin.x,origin.y,w,h,z,sign,length].join('/')
  if(map.shadowKey===key)return map.shadow
  const image=map.shadow??=document.createElement('canvas')
  const ratio=Math.min(1,1500/w,1100/h)
  image.width=Math.ceil(w*ratio);image.height=Math.ceil(h*ratio)
  const c=image.getContext('2d'),scale=ratio*z
  c.setTransform(scale,0,0,scale,-origin.x*scale,-origin.y*scale)
  const x0=origin.x-180,y0=origin.y-180,x1=origin.x+w/z+180,y1=origin.y+h/z+180
  const roofs=map.roofs.filter(b=>b.X>x0&&b.x<x1&&b.Y>y0&&b.y<y1)
  c.fillStyle='#201e4d'
  for(const b of roofs){
    c.save()
    for(let i=0;i<length;i++){
      c.translate(sign*b.depth,.49*b.depth)
      c.fill(b.path)
    }
    c.restore()
  }
  if(z>.13){
    c.beginPath()
    for(const [x,y,r] of map.trees){
      if(x<x0||x>x1||y<y0||y>y1)continue
      const s=r*length*.19
      const dx=x+sign*s,dy=y+s*.49
      c.moveTo(dx+sign*s,dy+s*.49)
      c.ellipse(dx,dy,s*1.27,r*.83,sign*.45,0,2*Math.PI)
    }
    c.fill()
  }
  c.globalCompositeOperation='destination-out'
  for(const b of roofs)c.fill(b.path)
  map.shadowKey=key
  return image
}
export function illuminate(c,map,origin,w,h,z,light){
  const {glow,dawn,dark,east,rose}=light
  if(!(w>0&&h>0&&z>0)||(glow<.001&&dark<.001))return
  c.save()
  c.translate(origin.x,origin.y)
  c.scale(1/z,1/z)
  const wash=(paint,amount,mode='source-over')=>{
    c.globalAlpha=amount
    c.globalCompositeOperation=mode
    c.fillStyle=paint
    c.fillRect(0,0,w,h)
  }
  if(dark>.001){
    const blue=c.createLinearGradient(0,0,w*.3,h)
    blue.addColorStop(0,'#151c47');blue.addColorStop(.62,'#071737');blue.addColorStop(1,'#07142b')
    wash(blue,dark*.81)
  }
  if(glow>.001){
    // The light comes from opposite sides at sunrise and sunset. Amber
    // shifts through apricot and coral into violet as evening progresses.
    const sunX=east?w:w*.14
    const sky=c.createLinearGradient(sunX,0,east?0:w,h*.86)
    const colours=east?['#ffe299','#ffab85','#ed7796','#7657ab']:
      ['#ffda77','#ff9c48','#ed684b','#754178']
    for(const [i,t] of [0,.31,.64,1].entries())sky.addColorStop(t,colours[i])
    wash(sky,glow*(east?.39:.33),'soft-light')
    wash(sky,glow*(east?.29:.235))
    if(rose>.01){
      const twilight=c.createLinearGradient(0,0,w*.8,h)
      twilight.addColorStop(0,'#ff9554')
      twilight.addColorStop(.48,'#e43768')
      twilight.addColorStop(1,'#432684')
      wash(twilight,glow*rose*.32,'overlay')
      wash(twilight,glow*rose*.18)
    }
    c.globalAlpha=glow*(east?.32:.35)
    c.globalCompositeOperation='multiply'
    c.drawImage(shadowMask(map,origin,w,h,z,light),0,0,w,h)
    const rays=c.createRadialGradient(sunX,-h*.12,0,sunX,-h*.12,Math.hypot(w,h)*.86)
    rays.addColorStop(0,east?'#ffefb9':'#ffda82')
    rays.addColorStop(.41,east?'#ffac8d79':'#ff984b73')
    rays.addColorStop(1,'#ff885000')
    wash(rays,glow*(.52+.13*dawn),'screen')
  }
  c.restore()
}
