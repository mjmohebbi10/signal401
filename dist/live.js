// Keep a bounded history on the simulation clock. Playback speed, display
// frame rate and time spent in menus cannot change the scoring window.
const zero={wait:0,cleared:0,crashes:0,caught:0,vehicleSeconds:0,t:0}
export class History{
  constructor(dt){
    this.minute=Math.round(60/dt)
    this.ten=Math.round(10/dt)
    this.samples=Array.from({length:this.minute+1},()=>({...zero}))
    this.tick=0
  }
  record(city){
    const s=this.samples[++this.tick%this.samples.length]
    s.wait=city.wait
    s.vehicleSeconds=city.vehicleSeconds
    s.cleared=city.cleared
    s.crashes=city.crashes
    s.caught=city.patrol.caught
    s.t=city.t
  }
  ago(ticks){
    return this.tick<ticks?zero:this.samples[(this.tick-ticks)%this.samples.length]
  }
}

export function measures(city){
  const history=city.history
  const start=city.practice&&history?history.ago(history.minute):zero
  const last=history?history.ago(history.ten):zero
  const active=city.vehicleSeconds-last.vehicleSeconds
  const moving=active>1e-7?Math.max(0,Math.min(1,1-(city.wait-last.wait)/active)):null
  // Ease in the flow contribution while the first ten seconds fill up.
  const flow=moving==null?0:Math.round((moving-.5)*20*Math.min(1,city.t/10))
  return {wait:Math.max(0,city.wait-start.wait),cleared:city.cleared-start.cleared,
    crashes:city.crashes-start.crashes,caught:city.patrol.caught-start.caught,
    elapsed:city.t-start.t,flow,moving}
}

const numbers=new Intl.NumberFormat('en-CA',{maximumFractionDigits:1})
const precise=new Intl.NumberFormat('en-CA',{maximumFractionDigits:2})
// When a tiny difference changes the verdict, don't show two identical totals.
export function waitTotals(a){
  const left=duration(a.wait),right=duration(a.reference)
  if(a.saved&&left===right)return [a.wait,a.reference].map(n=>precise.format(n)+' s')
  return [left,right]
}
export function duration(n){
  if(n>1e-6&&n<1)return precise.format(n)+' s'
  return numbers.format(n<10?n:Math.round(n))+' s'
}
export function waitComparison(a){
  const diff=Math.abs(a.saved)
  if(diff<1e-6)return a.reference<1e-6?'No waits yet':'Even'
  const side=a.saved>0?'less':'more'
  const pct=Math.abs(a.pct)
  if(!Number.isFinite(pct)||pct<.01||pct>999)return duration(diff)+' '+side
  return (pct<1?pct.toFixed(2):numbers.format(pct))+'% '+side
}
