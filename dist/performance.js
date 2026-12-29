import {measures} from './live.js'
import {campus,rates} from './demand.js'

// Positive means the player saved time. Both cities advance one tick at a time.
export const goal=.5
export function result(city,base){
  const current=measures(city),reference=measures(base)
  const delta=reference.wait-current.wait
  const saved=Math.abs(delta)<1e-6?0:delta
  const pct=reference.wait>1e-6?100*saved/reference.wait:saved===0?0:null
  const traffic=pct==null?0:Math.sign(pct)*Math.min(20,Math.round(Math.abs(pct)*4))
  const extra=current.cleared-reference.cleared
  const trips=reference.cleared?Math.sign(extra)*Math.min(10,Math.round(100*Math.abs(extra)/reference.cleared)):0
  const catches=Math.min(2,current.caught)*10
  const safety=-10*current.crashes
  const score=Math.max(0,Math.min(100,50+current.flow+traffic+trips+catches+safety))
  const won=pct!=null&&pct>=goal&&city.cleared>=base.cleared&&city.crashes===0&&city.patrol.caught>=1
  return {...current,reference:reference.wait,saved,pct,traffic,trips,catches,safety,score,won}
}
export function advice(city,rules,n){
  const queues=[0,0]
  for(const r of n.roads)if(r)queues[r.d%2]+=r.queued
  const total=queues[0]+queues[1],axis=Number(queues[1]>queues[0])
  const [heavy,light]=[queues[axis],queues[1-axis]]
  const names=n.id===19?['Ring Rd spur','Ring Rd loop']:n.axes
  const street=names[axis],other=names[1-axis]
  const green=rules.greens[n.id]
  const blocked=n.roads.find(r=>r&&r.d%2===axis&&r.queued&&r.out[0]&&!r.out[0].exit&&!city.free(r.out[0]))
  const school=rates(city.hour)[2]>.25&&campus(n)
  let tip
  if(city.incident?.r.node===n)tip='A crash is blocking a lane. Wait for responders to clear it before retiming.'
  else if(total<4)tip='Traffic is light. Keep these timings and check again after the next red light.'
  else if(blocked)tip='The next block is full. Clear the queue at #'+(blocked.out[0].node.id+1)+' before extending this green.'
  else if(heavy-light<3)tip='Both streets have similar queues. Keep their green times close and watch a full cycle.'
  else if(green[axis]<60)tip='Try '+(green[axis]+5)+' s of green on '+street+' (now '+green[axis]+' s). Watch the '+other+' queue for a cycle.'
  else if(green[1-axis]>10)tip='The '+street+' green is at its limit. Try '+(green[1-axis]-5)+' s on '+other+' and check both lines.'
  else tip='The lights already favour '+street+'. Check the next junction for a blocked exit.'
  const target=blocked&&total>=4&&city.incident?.r.node!==n?blocked.out[0].node.id:n.id
  return {id:n.id,target,name:n.name,total,street,heavy,tip,school,axis}
}
export function busiest(city,rules){
  return city.nodes.map(n=>advice(city,rules,n)).sort((a,b)=>b.total-a.total).slice(0,3)
}

// Each plan has one network row and one row per junction. Local stopped
// times add up to the network total, including queues waiting to enter.
export function experimentCSV(city,base,settings,original,contest=null){
  const columns=['mode','start_hour','elapsed_s','plan','area','junction','name',
    'stopped_car_s','score','trips_finished','mean_finished_trip_s','crossings',
    'crashes','drivers_caught','axis_1','green_1_s_at_export','axis_2','green_2_s_at_export','limits_kmh_at_export','lane_changes_for_traffic']
  const rows=[columns]
  const labels=contest?.labels??['player','default']
  for(const [label,m,rules] of [[labels[0],city,settings],[labels[1],base,original]]){
    const run=[contest?.mode??(m.practice?'practice':'challenge'),m.start,m.t.toFixed(2),label]
    rows.push([...run,'network','','Waterloo simulation',m.wait.toFixed(2),result(m,contest?.fixed??base).score,
      m.cleared,m.cleared?(m.journey/m.cleared).toFixed(2):'',m.crossed,m.crashes,m.patrol.caught,'','','','','',m.queueChanges])
    for(const n of m.nodes){
      const axes=n.id===19?['Ring Rd spur','Ring Rd loop']:n.axes
      const g=rules.greens[n.id]
      rows.push([...run,'junction',n.id+1,n.name,n.wait.toFixed(2),'','','','','','',
        axes[0],g[0],axes[1],g[1],n.streets.map(name=>name+' '+rules.limits[name]).join(' / '),n.queueChanges])
    }
  }
  return rows.map(row=>row.map(v=>'"'+String(v).replaceAll('"','""')+'"').join(',')).join('\r\n')+'\r\n'
}
