import {City,DT,defaults} from './dist/simulation.js'
import {experimentCSV,result} from './dist/performance.js'

// Hold the start time, vehicle demand, speed limits and dispatch policy fixed.
// Both player runs report the same drivers as soon as they are spotted.
const base=new City(8,false),original=defaults()
const trials=[30,40].map(green=>{
  const rules=defaults()
  rules.greens=rules.greens.map(()=>[green,green])
  return {city:new City(8,false),rules,green}
})
for(let i=0;i<300/DT;i++){
  base.step(original)
  for(const {city,rules} of trials){
    city.step(rules)
    for(const item of city.patrol.active)city.patrol.report(city,item.r.node.id)
  }
}
for(const {city,green} of trials){
  console.error(green+' s greens',Math.round(city.wait),'car-seconds stopped,',city.cleared,'finished,',
    (city.journey/city.cleared).toFixed(1),'s mean completed trip,',result(city,base).score,'points')
}
const [a,b]=trials.map(({city,rules,green})=>experimentCSV(city,base,rules,original)
  .replaceAll('"player"','"greens_'+green+'s_two_catches"').trim().split('\r\n'))
process.stdout.write([...a.slice(0,26),...b.slice(1)].join('\n')+'\n')
