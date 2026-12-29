// Synthetic weekday. Hour, daytime activity, commuter peak, school arrivals.
// Separate evening shoulders keep demand falling after the last rush.
const profile=[
  [0,.029,0,0],[2,.015,0,0],[4,.014,0,0],[5,.019,0,0],[5.5,.036,0,0],[6,.05,0,0],
  [6.5,.35,.15,.04],[7,.69,.55,.31],[7.75,1,1.32,.96],[8.25,1,1.38,1],
  [9,.98,.87,.68],[10,.94,.07,.15],[12,1,0,0],[14.5,.97,0,0],
  [16,1,.94,0],[17,1,1.4,0],[17.5,.98,1.32,0],[18,.86,.68,0],
  [19,.59,.08,0],[20,.39,0,0],[21,.24,0,0],[22,.14,0,0],[23,.085,0,0],[24,.029,0,0]
]
export function rates(hour){
  hour=(hour%24+24)%24
  const i=profile.findIndex(row=>row[0]>hour),a=profile[i-1],b=profile[i]
  const t=(hour-a[0])/(b[0]-a[0])
  return [1,2,3].map(j=>a[j]+(b[j]-a[j])*t)
}
// Practice advances an hour in one minute, while cars still take time to
// reach a light and exit. Feed the approaching shoulder of each rush into
// the network early. At dusk, trips already underway finish normally.
export function arrivalsAt(hour,practice){
  if(!practice)return rates(hour)
  const ramp=(start,full,end,off)=>Math.max(0,Math.min(1,(hour-start)/(full-start),(off-hour)/(off-end)))
  const lead=.55*ramp(6,6.75,8.5,10)+.5*ramp(14,15.25,16,17)+1.48*ramp(17,18.5,21.5,24)
  return rates(hour+lead)
}
const campuses=new Map([
  [0,'UW'],[1,'UW'],[6,'UW'],[17,'UW'],[18,'UW'],[19,'UW'],
  [3,'Laurier'],[4,'Laurier'],[5,'Laurier'],[16,'Laurier'],
  [9,'Waterloo Collegiate'],[13,'Waterloo Collegiate']
])
export const campus=n=>campuses.get(n.id)

// Approximate vehicles per hour in one direction before adjustments for
// segment length. Columns are daytime, extra rush, extra local school drop-off.
// Ring and North Campus serve campus destinations, even on their longest links.
const corridors={
  'University Ave W':[415,445,105], 'University Ave E':[410,445,90],
  'Columbia St W':[365,405,95], 'Columbia St E':[355,400,75],
  'King St N':[435,445,70], 'Weber St N':[390,440,55],
  'Westmount Rd N':[330,395,45],
  'Albert St':[185,145,95], 'Phillip St':[163,137,115],
  'Hazel St':[97,75,128], 'Hagey Blvd':[112,92,65],
  'Lester St':[87,62,65], 'Seagram Dr':[85,65,70],
  'Hickory St W':[54,39,41], 'Hickory St E':[48,32,32],
  'Ring Rd':[31,21,39], 'North Campus Rd':[36,24,46]
}
const campusLink=name=>name==='Ring Rd'||name==='North Campus Rd'
export function demandFor(r,[activity,peak,school]){
  const [day,commute,dropoff]=corridors[r.name]
  const lengthFactor=campusLink(r.name)?1:.78+.28*Math.min(1,r.length/3250)
  // Minor roads have very few late-night destinations.
  const offPeak=day>=300?1:.32+.68*activity
  const weekday=1+.06*activity
  const peakWeight=day>=300?peak:Math.min(1,peak)
  return weekday*lengthFactor*(day*activity*offPeak+commute*peakWeight+(campus(r.node)?dropoff*school:0))
}
export function initialCars(r,profile){
  // Little's law: expected occupancy = arrival rate × time on the approach.
  // Allow room for signals and longer peak queues, particularly on arterials.
  const [day]=corridors[r.name]
  const metres=(r.length-206)/5
  const travel=metres/(day>=300?12:9)
  const delay=profile[0]*14+profile[1]*(day>=300?28:8)
  return demandFor(r,profile)*(travel+delay)/3600
}
export function sourceRate(r){
  // Boundary streets supply traffic from outside the map. On inner blocks
  // upstream signals already supply part of the flow.
  if(r.entry)return 1/3600
  if(r.length<800)return 0
  if(campusLink(r.name))return .44/3600
  return (.27+.23*Math.min(1,r.length/3250))/3600
}
export function turnChance(r){
  if(!r.links[1])return 0
  const through=r.out[0].name,turn=r.out[1].name
  if(campusLink(through)&&!campusLink(turn))return r.links[2] ? .46 : .9
  if(campusLink(turn)&&!campusLink(through))return .035
  if(campusLink(r.name))return .48
  // Prefer continuation on major roads over turning onto residential streets.
  const main=corridors[through][0],side=corridors[turn][0]
  return Math.max(.07,Math.min(.62,.27*Math.sqrt(side/main)))
}

// Only an approach with both straight and left options needs a third
// movement. At a T with no through road, the main lane already turns left.
export function leftChance(r){
  if(!r.links[2])return 0
  const through=r.out[0].name,left=r.out[2].name
  if(campusLink(left)&&!campusLink(through))return .025
  if(campusLink(through)&&!campusLink(left))return .46
  return Math.min(.24,Math.max(.035,.095*Math.sqrt(corridors[left][0]/corridors[through][0])))
}
