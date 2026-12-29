// Synthetic weekday profile. Interpolate between presets even at midnight.
// Hour, off-peak activity, commuter peak, morning school arrivals.
const profile=[
  [0,.23,0,0],[4,.14,0,0],[5.5,.075,0,0],[6,.075,0,0],[7,.55,.43,.22],
  [7.75,1,.96,.94],[8.25,1,1,1],[9,.97,.78,.72],[10,.94,.09,.15],
  [12,1,0,0],[14.5,.97,0,0],[16,1,.6,0],[17,1,1,0],[17.75,1,.93,0],
  [19,.76,.24,0],[20,.55,.04,0],[22,.34,0,0],[24,.23,0,0]
]
export function rates(hour){
  hour=(hour%24+24)%24
  const i=profile.findIndex(row=>row[0]>hour),a=profile[i-1],b=profile[i]
  const t=(hour-a[0])/(b[0]-a[0])
  return [1,2,3].map(j=>a[j]+(b[j]-a[j])*t)
}
const major=/^(University Ave|Columbia St|Westmount Rd|Weber St|King St)/
const campuses=new Map([
  [0,'UW'],[1,'UW'],[6,'UW'],[17,'UW'],[18,'UW'],[19,'UW'],
  [3,'Laurier'],[4,'Laurier'],[5,'Laurier'],[16,'Laurier'],
  [9,'Waterloo Collegiate'],[13,'Waterloo Collegiate']
])
export const campus=n=>campuses.get(n.id)
export function demandFor(r,[activity,peak,school]){
  const trunk=major.test(r.name)
  const long=Math.min(1,r.length/2800)
  const rush=peak*(trunk?1.12+long*.55:.26+long*.23)
  const dropoff=campus(r.node)?school*(trunk?.6:1.35):0
  return activity*(trunk?1:.68)+rush+dropoff
}
