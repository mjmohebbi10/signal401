// A miniature skyline in the score strip leaves the street view unobstructed.
// Draw at clock-minute resolution and cache between ticks.
import {rng} from './simulation.js'
const mix=(a,b,t)=>a+(b-a)*t
const blend=(a,b,t)=>a.map((x,i)=>Math.round(mix(x,b[i],t)))
const rgb=a=>'rgb('+a.join(',')+')'
const tau=Math.PI*2
let last=''
export function drawHorizon(canvas,hour,light){
  const w=canvas.clientWidth,h=canvas.clientHeight
  if(w<1||h<1)return
  const key=[w,h,Math.floor(hour*60)].join('/')
  if(last===key)return
  last=key
  const scale=Math.min(2,window.devicePixelRatio||1)
  canvas.width=Math.round(w*scale);canvas.height=Math.round(h*scale)
  const c=canvas.getContext('2d')
  c.scale(scale,scale)
  const {dark,glow,east,rose}=light
  const random=rng(487)
  const day=[[37,112,175],[93,177,217],[214,232,222],[251,229,190]]
  const night=[[14,20,55],[38,44,93],[74,68,125],[155,107,154]]
  const sunrise=[[111,65,133],[242,110,69],[255,173,66],[255,238,151]]
  const sunset=[[73,25,153],[161,56,206],[255,83,170],[255,162,102]]
  const palette=day.map((v,i)=>rgb(blend(blend(v,night[i],dark),east?sunrise[i]:sunset[i],glow)))
  const sky=c.createLinearGradient(0,0,0,h*.91)
  palette.forEach((v,i)=>sky.addColorStop([0,.35,.66,1][i],v))
  c.fillStyle=sky;c.fillRect(0,0,w,h)
  // Leave space for the wait comparison on the right.
  const cx=w*.389
  const u=h/88
  const x=cx+(east?1:-1)*(glow*18+Math.sin(hour*.31)*21)*u
  const y=h*(.34+.16*glow+.11*rose+.09*dark)
  function orb(x,y,r,colour){
    c.beginPath();c.arc(x,y,r,0,tau);c.fillStyle=colour;c.fill()
  }
  function haze(x,y,r,col){
    const a=c.createRadialGradient(x,y,0,x,y,r)
    a.addColorStop(0,col);a.addColorStop(1,'rgba(255,145,107,0)')
    c.fillStyle=a;c.fillRect(x-r,y-r,r*2,r*2)
  }
  const darkness=dark*(1-glow)
  c.globalAlpha=darkness
  for(let i=0;i<130;i++)orb(random()*w,random()*h*.65,random()*.85,'#e9f6ff')
  c.globalAlpha=1
  const moon=darkness>.55
  if(!moon){
    c.globalAlpha=.24+.76*glow
    haze(x,y,2.15*h,east?'#ffab3866':'#ff4eaf77')
    haze(x,y,.88*h,east?'#ffcf68dc':'#ff9c68c9')
    haze(x,y,.42*h,'#ffeb99f0')
    c.globalAlpha=1
    orb(x,y,u*(10+7*glow),east?'#fffadd':'#fff3c4')
  }else{
    haze(x,y,h,'#929aff80')
    orb(x,y,u*10,'#fff8dc')
  }
  // Ragged, backlit strips of cirrus.
  for(let i=0;i<82;i++){
    const left=cx+(random()-.5)*Math.max(w*.7,720),top=random()*h*.74
    const len=(12+random()**2*145)*u,thick=(.25+random()*2.8)*u
    c.globalAlpha=(.09+.36*random())*(1-.8*darkness)
    c.beginPath();c.moveTo(left,top)
    c.bezierCurveTo(left+len*.5,top-thick*1.4,left+len*.63,top-thick*.2,left+len,top-thick*1.4)
    c.quadraticCurveTo(left+len*.48,top+thick*.5,left,top)
    c.fillStyle=top<h*.36&&glow>.4?(east?'#ffb164':'#ff8cdd'):'#fff2c5';c.fill()
  }
  c.globalAlpha=1
  // Stepped rooftops, masts and lit windows.
  for(let layer=0;layer<3;layer++){
    const colour=layer===0?'#482a7380':layer===1?'#26224ed9':'#121d35'
    for(let pt=0;pt<w;){
      const width=(5+random()*19)*u
      const zone=Math.abs(pt-cx)/h
      const high=(zone>1&&zone<2.8&&layer===1&&random()<.29)
      const height=(.08+random()*.14+(2-layer)*.042+(high?.23:0))*h
      const top=h-height
      c.fillStyle=colour
      c.fillRect(pt,top,width+.6,height)
      if(random()<.6)c.fillRect(pt+width*.16,top-3*u,width*.45,3*u)
      if(high){
        c.fillRect(pt+width*.28,top-6*u,width*.44,6*u)
        c.fillRect(pt+width*.5,top-14*u,1,9*u)
        orb(pt+width*.5,top-14*u,.9,'#ff9e94')
      }
      if(layer>0&&width>8){
        for(let yy=top+3;yy<h;yy+=4)for(let xx=pt+2;xx<pt+width-1;xx+=4){
          if(random()<.22){
            c.fillStyle=glow>.25||dark>.25?'#ffd694bb':'#aacabf66'
            c.fillRect(xx,yy,1.7,1.35)
          }
        }
      }
      pt+=width
    }
  }
  // The wings fade into the dashboard so text and live scores stay readable.
  const shade=c.createLinearGradient(0,0,w,0)
  const tight=w<1160
  for(const [stop,alpha] of [[0,1],[.18,.98],[.26,.89],[.34,tight?.72:.18],[.385,tight?.68:0],[.426,tight?.74:.25],[.48,.88],[.62,.98],[1,1]])
    shade.addColorStop(stop,'rgba(17,31,49,'+alpha+')')
  c.fillStyle=shade;c.fillRect(0,0,w,h)
}
