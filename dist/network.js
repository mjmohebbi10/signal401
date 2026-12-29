// The map extract is in metres. Geometry is converted once to 5 units/metre.
import geo from './waterloo.js'
export const scale=5, W=3236*scale, H=2666*scale
export const streetNames=[...new Set(geo.edges.map(e=>e[0]))]
export const nodes=geo.junctions.map(([x,y],id)=>({id,x:x*scale,y:y*scale,arms:[]}))
const dist=(p,q)=>Math.hypot(q[0]-p[0],q[1]-p[1])
const bearing=(a,b)=>Math.atan2(b[1]-a[1],b[0]-a[0])
const armNode=key=>key==null?null:nodes[Math.floor(key/10)]
// Arc-length lookup prevents changes of slope or vertex density affecting speed.
function path(points){
  const lengths=[0],angles=[]
  for(let i=1;i<points.length;i++){
    lengths.push(lengths[i-1]+dist(points[i-1],points[i]))
    angles.push(bearing(points[i-1],points[i]))
  }
  return {points,lengths,angles,length:lengths.at(-1)}
}
export function sample(route,s,offset=0){
  const {angles,lengths,points}=route
  let i=0
  while(i<angles.length-1&&lengths[i+1]<s)i++
  const a=angles[i],t=s-lengths[i],p=points[i]
  const u=Math.cos(a),v=Math.sin(a)
  return {x:p[0]+u*t-v*offset,y:p[1]+v*t+u*offset,a}
}
function smoothed(raw){
  const pts=raw.map(p=>p.map(v=>v*scale)),result=[pts[0]]
  for(let i=1;i<pts.length-1;i++){
    const p=pts[i],before=pts[i-1],after=pts[i+1]
    const len=Math.min(95,dist(p,before)*.4,dist(p,after)*.4)
    if(len<.1)continue
    const a=len/dist(p,before),b=len/dist(p,after)
    for(let j=0;j<=5;j++){
      const t=j/5
      result.push(p.map((x,k)=>x+(before[k]-x)*a*(1-t)**2+(after[k]-x)*b*t*t))
    }
  }
  return [...result,pts.at(-1)]
}
export const edges=geo.edges.map(([name,a,b,raw])=>{
  const pts=smoothed(raw)
  const edge={name,a,b,...path(pts)}
  for(const [key,other,dir] of [[a,b,pts],[b,a,[...pts].reverse()]]){
    const node=armNode(key)
    if(!node)continue
    const d=key%10,route=path(dir)
    node.arms[d]={name,d,other,route,angle:route.angles[0]+Math.PI}
  }
  return edge
})
export function local(node,d,s,offset){
  const route=node.arms[d].route
  const p=sample(route,-s,-offset)
  p.a+=Math.PI
  return p
}
export const CLEAR=96,BEND=70
function connector(node,d,arm,k){
  // Through movements preserve their lane. Left turns start inside and
  // right turns use the curb lane.
  const offset=k%2?33:11
  const from=local(node,d,-BEND,offset),to=sample(arm.route,BEND,offset)
  const length=Math.hypot(to.x-from.x,to.y-from.y)
  const tangent=length*(arm.d===(d+2)%4?.34:.39)
  const pts=[]
  for(let i=0;i<=20;i++){
    const t=i/20,u=1-t
    pts.push(['x','y'].map((key,j)=>{
      const fn=j?Math.sin:Math.cos
      return from[key]*u*u*(1+2*t)+to[key]*t*t*(1+2*u)+
        3*u*t*tangent*(fn(from.a)*u-fn(to.a)*t)
    }))
  }
  const curve=path(pts)
  return {arm,curve,turnEnd:curve.length-BEND,end:curve.length-2*BEND+CLEAR,turning:arm.d!==(d+2)%4}
}
for(const node of nodes){
  const arms=node.arms
  node.streets=[...new Set(arms.filter(Boolean).map(a=>a.name))]
  node.axes=[0,1].map(d=>(arms[d]||arms[d+2]).name)
  node.name=node.axes.join(' & ')
  if(node.id===19)node.name='Ring Rd · South entrance'
  if(node.id===1)node.name='University Ave W & Ring Rd'
  if(node.id===21)node.name='University Ave W & Westmount Rd N'
  for(const arm of arms.filter(Boolean)){
    const d=arm.d
    // A T junction with no straight continuation splits left and right.
    const straight=arms[(d+2)%4],left=arms[(d+1)%4],right=arms[(d+3)%4]
    arm.links=[connector(node,d,straight||left,0),right?connector(node,d,right,1):null,
      straight&&left?connector(node,d,left,2):null,
      straight?connector(node,d,straight,3):null]
  }
}
export function roadPosition(r,s,y=0){
  if(!r.exit)return local(r.node,r.d,s,y)
  return sample(r.route,s+r.length,y)
}
export function routePosition(r,k,s,offset){
  if(r.exit||s< -BEND)return roadPosition(r,s,offset)
  const link=r.links[k]
  if(s<link.turnEnd)return sample(link.curve,s+BEND)
  return sample(link.arm.route,s-link.turnEnd+BEND,offset)
}
export function makeNetwork(){
  const junctions=nodes.map(n=>({...n,phase:[0,2,2,4,2,0][n.id%6],age:[2,23,12,0,21,17][n.id%6],people:[],roads:[]}))
  const roads=[]
  for(const node of junctions)for(const arm of node.arms.filter(Boolean)){
    const road={...arm,node,entry:arm.other==null,length:arm.route.length,
      lanes:[[],[]],pending:[],reservations:0,reserved:[0,0],changing:[]}
    node.roads[arm.d]=road
    roads.push(road)
  }
  const exits=new Map()
  for(const road of [...roads]){
    road.out=road.links.map(link=>{
      if(!link)return null
      const a=link.arm
      if(a.other!=null)return junctions[Math.floor(a.other/10)].roads[a.other%10]
      if(!exits.has(a)){
        const exit={exit:true,name:a.name,route:a.route,length:a.route.length,d:a.d,node:road.node,
          lanes:[[],[]],out:[null,null,null,null],reservations:0,reserved:[0,0],changing:[]}
        exits.set(a,exit);roads.push(exit)
      }
      return exits.get(a)
    })
  }
  return {junctions,roads}
}
