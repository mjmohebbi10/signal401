# Signal 401 · Waterloo, Ontario

Can changing signal timing reduce the time drivers spend stopped across a network, even when it makes one particular queue longer?

Signal 401 is a browser game centred on the University of Waterloo in Ontario. The 3.24 × 2.67 km map contains 24 playable junctions and 51 links spanning about 25.2 km of roads. The network includes University Avenue, Ring Road, Columbia Street, Phillip Street and the streets around Wilfrid Laurier University. Use UW campus for an overview or select a numbered intersection to see its signals. You can change signal timings independently or apply the same plan everywhere. Click a car to follow it, or drag and zoom to watch a whole corridor. The clock menu changes demand and lighting. In practice an hour passes each simulated minute.

[Run locally](#running-locally) · [Try an AI duel](#playing-against-the-ai) · [Reproduce the experiment](#first-experiment) · [Download the data](morning-rush.csv)

## Do longer greens help everyone?

In one five-minute simulation starting at 8 AM, switching every green from 30 to 40 seconds let **58 more vehicles finish their trips**. Pedestrians completed **163 fewer crossings**. Both runs used the same incoming trips, speed limits and police responses.

| Green time | Completed trips | Combined stopped time | Pedestrian crossings |
| --- | ---: | ---: | ---: |
| 30 seconds | 2,065 | 202,089.85 car-seconds | 963 |
| 40 seconds | 2,123 | 197,643.55 car-seconds | 800 |

The longer greens saved about 74 minutes of waiting across all vehicles. A useful follow-up is to try changing just one busy junction while keeping pedestrian crossings near the original total. These results come from the simulated network and synthetic traffic demand.

## Playing against the AI

Choose **AI mode** to watch all 24 signals respond to traffic. Pick a junction to see the two queue counts and green times. The second city uses fixed 30-second greens. **Score details** compares their stopped time, completed trips and crossings. Police dispatch and crash drills are available while the AI runs the lights. The clock advances an hour per simulation minute in this mode.

Choose **vs AI** for a five-minute duel. Pick your start time and opponent. Change the green times while you play, or pause to plan your next move. Both cities start with the same vehicles, incoming trip requests, signal phases and speed limits. The player's signals and the opponent's signals run independently. Both clocks advance in real time at 1×. Police events and random incidents are disabled for both cities. **Manual** keeps the original practice and scored challenge, including dispatch.

The winner has the fewest total stopped car-seconds, rounded to whole seconds. Completed trips break a tie. The result is a draw if both totals match. Open the comparison to jump to the junctions with the biggest differences. A CSV export includes the controller and green times at the moment of export. Each network row includes its score against fixed 30-second greens. Duels run a third city with those fixed lights and the same speed limits for this comparison.

| Level | How the controller chooses green times |
| --- | --- |
| Noob | Usually picks a side at random every 24 seconds. |
| Medium | Checks every 18 seconds and sometimes shifts five seconds based on an older queue. |
| Pro | Checks every 10 seconds and shifts up to 15 seconds toward the longer queue. |
| Hacker | Starts a little above Pro. Adjusts the mix of strategies across junctions between duels based on the player's results. |
| God | Checks every two seconds. Gives stopped vehicles full weight and approaching traffic within 125 metres partial weight. Smooths the demand estimate and shortens an empty green when cross traffic is waiting. |

The controllers in [dist/adaptive.js](dist/adaptive.js) use explicit rules. They have no access to future arrivals. Green times stay between 10 and 60 seconds. The same amber, clearance and pedestrian phases apply at every level. An easier controller can still win an individual round.

Hacker uses a skill estimate and completed-duel count stored locally in the browser. The estimate depends on the opponent and relative waiting-time margin, with less weight for very quiet rounds. If browser storage is unavailable, it lasts for the current page session only. Starting over or leaving a duel early does not update the estimate.

## Watching a lane change

Choose **Evening rush · 5 PM**. Zoom in on University Avenue West at Phillip Street. Watch the two lanes as the queue grows at a red light. A driver with a clearer lane beside them can signal and move over. Click a car to see its speed and the direction of its lane change.

Open **Score details** to compare lane changes caused by traffic with the default plan. The CSV column `lane_changes_for_traffic` records these moves on each junction’s approaches and across the network. Moves to get ready for a turn and reckless drivers’ manoeuvres are excluded. The count does not award points. Check whether shorter queues actually saved time and helped more people complete their trips.

## Testing a speed limit

Choose a street under Speed limit, or click its label on the map. Changing the slider adjusts both directions of that street across every junction. Apply citywide copies the setting to all 17 named corridors. When a car turns, it follows the destination street’s limit.

Changing the limit briefly displays speed tags. Enable Live speeds to keep them on. Fastest shows the fastest vehicle anywhere on the selected street, including cars outside the camera view. Select a single car to track its current speed and the limit together. Drivers accelerate and brake gradually, so they may briefly exceed a newly lowered limit. A higher limit will have little effect in a queue.

## Reporting reckless drivers

Press **Police** to report a driver in practice or a challenge. In practice, choose **Start two-driver drill** for a pair of simultaneous incidents at 1× speed. Follow an amber marker and read the approaching junction number. Open Police, choose the matching intersection and send a patrol car. The simulation pauses while you make the selection. Report the second driver separately. A wrong location sends a patrol to that approach and locks new reports for nine simulation seconds. This is an in-game action with no external calls.

[dist/patrol.js](dist/patrol.js) schedules the first practice event after 45–90 simulated seconds. Overnight, automatic practice events wait until 5:30 AM. Later events are spaced 3–5½ simulated minutes apart. Each event has a 32% chance of involving two drivers on different approaches. They aim for 127–140% of the game speed limit, accept shorter gaps and can pass in either lane. Unreported drivers slow down and continue with regular traffic. The dispatch record tracks active drivers, stops, missed drivers and false calls until restart. The five-minute challenge schedules two individual cases. In a challenge, a missed driver can cause a crash if a close pair of vehicles is present and at least four cars are waiting on that approach or its limit exceeds 60 km/h.

## Running locally

Serve the dist directory with a static server. For example, run this from the project directory and open http://127.0.0.1:8087/ in your browser.

```sh
python3 -m http.server 8087 --bind 127.0.0.1 --directory dist
```

Run the model checks with a recent Node.js release that supports ES module syntax detection.

```sh
node test.mjs
node patrol.test.mjs
node scoring.test.mjs
node demand.test.mjs
node turns.test.mjs
node lanes.test.mjs
node adaptive.test.mjs
```

## Live score

The score starts at 50. **Wait vs default** shows stopped car-seconds for your plan (or the AI in AI mode) followed by the fixed plan. “Even” means the waits match. The two totals can increase together while you use identical settings. Change a green time and let traffic respond to see a gap.

In practice and AI mode, points for waiting, trips, crashes and catches use the most recent 60 simulation seconds. Earlier than that, the game compares the time played so far. Crashes and Caught on the scoreboard, the totals in the report and the event counts in CSV keep the full run. The score column records the live score at export. Timed games count the entire round. Pausing freezes both cities and their scoring windows.

In every mode, flow tracks the share of vehicle time spent moving over the latest 10 simulation seconds. It includes cars waiting to enter. The contribution grows from zero to full weight during the first 10 seconds. With no traffic, flow contributes zero. The day and night demand curves affect points through the actual movement and queues.

## Five-minute challenge

Save at least 0.5% of the time cars spend stopped, finish at least as many trips as the default plan, prevent crashes and catch at least one reckless driver. Click the score to compare results at the same instant. Open **Traffic tips** for the three largest queues. An orange ring marks each busy junction on the minimap. If the next block is full, the tip links to the downstream junction.

Both runs start with the same weekday traffic. Independent random streams keep incoming trips, routes and destinations separate from enforcement. The comparison uses 30-second greens in both directions and limits of 40 km/h on Ring Road, Phillip Street, Seagram Drive and Lester Street and 50 km/h elsewhere. It makes no police calls. A 5× playback rate advances both simulations equally. Choosing another time starts a fresh practice run and preserves the rule settings.

| Component | Points |
| --- | --- |
| Starting score | 50 |
| Flow | ±1 per 5 percentage points above or below 50% moving, up to ±10 |
| Less waiting relative to default | +4 per 1%, up to 20 |
| More trips relative to default | +1 per 1%, up to 10 |
| Successful police stops | +10 each, up to 20 |
| Crashes | −10 each |

Worse waiting and trip results lose points at the same rates. Each component rounds to whole points. The score stays between 0 and 100. With zero reference trips, trip points start at zero. The comparison plan can lose points for crashes. Practice drills count. A crash is counted once when the collision starts. A correct police report earns a catch when the stop is confirmed seven simulation seconds later. A false call earns no catch.

## First experiment

1. Select morning rush, reset the rules and play a five-minute challenge. Report both drivers. Click the score and download the CSV.
2. Enable **Sync all lights**, set both greens to 40 seconds and replay. Keep the clock, speed limits and enforcement strategy the same. Compare the two player rows to study signal timing in isolation.
3. Use the junction rows to find where the new plan saved the most time and where delays increased. Test a single local adjustment with sync off. Repeat with evening traffic.

The CSV contains a network total and 24 junction rows per plan. Junction waiting times sum to the network total. Use the network rows for citywide comparisons. Settings are a snapshot at export or at the end of the round, so keep them fixed during controlled trials. One car waiting for a second adds one car-second. Waiting includes vehicles moving below 0.72 km/h and pending arrivals. Ordinary trips finish at a local destination just beyond a junction or when vehicles leave the map. Average trip time covers completed trips only, with the clock starting at arrival or at the beginning of the run for existing traffic. A lower average can reflect a change in the mix of trips completed. Check completed trips and total waiting together.

Run `node experiment.mjs > morning-rush.csv` to reproduce the [sample trial](morning-rush.csv). The file has three plans. Two runs dispatch immediately for both drivers and differ only in green time. The third is the in-game default with no calls. With enforcement held constant, 40-second greens completed 58 more trips and saved about 74 minutes of combined stopped time relative to 30-second greens. Mean time among completed trips fell from 108.0 to 105.8 seconds. Pedestrian crossings fell from 963 to 800, a trade-off worth exploring.

## Comparing roads and time periods

Choose a street under Speed limit to see the number of vehicles on that entire street in both directions. Click the score for the network total. Counts include moving and stopped vehicles on the map and exclude pending arrivals. Try the clock presets to compare traffic and lighting. A fresh practice run starts with 309 cars at noon, 1,185 at 5 PM and 30 by 10 PM. Starts between midnight and 5 AM have only a handful of cars across the entire map. A continuous run can have more cars than a fresh preset because earlier trips and queues still need time to clear.

The weekday model assigns each street a typical flow, a commuter increase and a local school contribution. The rates are gameplay estimates in vehicles per hour per direction. They are not field counts. For initial traffic, expected vehicle count equals approach flow multiplied by estimated travel and signal time. This puts more cars on longer stretches of similar streets. Longer blocks also receive more local trips. Through drivers favour arterials at turns. Ring Road has modest campus demand even on its long sections, and campus trips end after a loop segment. Practice anticipates changes in rush demand to account for the accelerated clock. The five-minute challenge uses the selected time directly.

## Waterloo reference

The City of Waterloo’s Transportation Master Plan modelled weekday peak control delay at King Street and University Avenue under 2019 conditions. It reported [20.4 seconds per vehicle in the morning](https://www.waterloo.ca/media/pdjhzetv/waterloo-tmp-working-papers.pdf#page=81) and [29.0 seconds in the afternoon peak](https://www.waterloo.ca/media/pdjhzetv/waterloo-tmp-working-papers.pdf#page=106). Control delay includes time lost slowing down and accelerating. The game counts stopped time across the network and uses its own scoring scale. Neither the score nor a simulated improvement is a field measurement.

## How it works

- **dist/simulation.js** advances the simulation in steps of 0.05 seconds. Five map units equal one metre. Vehicles target 87–100% of the posted limit and slow for queues and turns.
- **dist/art.js** draws the neighbourhood and vehicle bodies. **dist/view.js** draws traffic, responders and the minimap. **dist/daylight.js** and **dist/sky.js** blend an orange sunrise, clear midday light and a pink and violet sunset that lasts from 5 to 7 PM. Try 6 AM and 6:30 PM to see shadows cast in opposite directions. The lighting follows a fixed game day, independent of the season.
- **dist/demand.js** interpolates a synthetic weekday schedule for main roads and side streets, with extra morning arrivals near UW, Laurier and Waterloo Collegiate. Long arterial links receive the strongest commuter surge. Switching presets also changes initial traffic and foot traffic. Demand is lowest between midnight and 5 AM.
- **dist/game.js** connects the controls to the simulation and runs the comparison alongside the player. **dist/live.js** stores a bounded history of the last minute of simulation time. **dist/performance.js** calculates scores, ranks queues and exports paired CSV data.
- **scoring.test.mjs** checks scoring limits, fair arrivals, school and rush demand, a winning trial and the CSV totals. **patrol.test.mjs** checks dispatch, passing and stop behaviour.
- **adaptive.test.mjs** checks opposing queues, green limits, equal demand, pedestrian clearance, wins and ties, all five levels at 5 PM, and Hacker adapting after a completed round.
- **lanes.test.mjs** checks both directions, unsafe gaps, fast traffic approaching from behind, parallel travel through junctions and lighting transitions. **demand.test.mjs** checks street volumes in fresh starts and continuous overnight runs.
- **test.mjs** checks four extended runs, lane spacing, signal clearance, scheduled incidents, cleanup and benchmark reproducibility.

Each junction alternates greens on its two local axes, with amber and clearance after each. A protected 17-second pedestrian interval follows. Vehicles choose a through, left or right path where those roads exist. A left-turning vehicle signals from the inside lane and yields to opposing traffic. A queued left turn can get a five-second advance green while the opposing signal stays red. Through drivers keep their lane across the intersection. The scorecard counts completed left turns. Sync copies green durations and preserves different starting phases.

**dist/lanes.js** compares the queues and space ahead in both lanes. Drivers check the gap and closing speed both ahead and behind. Normal lane changes take 1.65 seconds. The driver occupies the new lane and keeps space in the old lane until clear. Drivers wait eight seconds before switching again for traffic. Drivers preparing to turn can move sooner if there is room. If there is no safe gap before the crosswalk, they continue straight where possible.

Practice incidents are staged events involving two vehicles close together, independent of driver speed. The first can happen after 5–13 simulation minutes. Later incidents are scheduled 6–15 simulation minutes after clearance, subject to finding a suitable pair. A drill triggers the same event on demand. Responders use a simplified approach along the curb. Challenge crashes use the missed-driver conditions described above.

## Geography and calibration

The geographic layer in [dist/waterloo.js](dist/waterloo.js) is adapted from [© OpenStreetMap contributors](https://www.openstreetmap.org/copyright) and is available under the [Open Database License 1.0](https://opendatacommons.org/licenses/odbl/1-0/). The map includes building footprints, the ION rail alignment, paths, parks, ponds and minor roads for context. Only the highlighted network carries simulated vehicles. Lane widths, junction controls, building appearance, traffic volumes, game speed presets and incidents are simplified. Do not use the model to infer actual posted limits, delays, safety or signal timings.

The extract covers longitude −80.558 to −80.518 and latitude 43.463 to 43.487. To rebuild the layer with matching OpenStreetMap XML, divide that box at −80.538 and 43.475 and pass the southwest, southeast, northwest and northeast extracts in order to the script.

```sh
python3 tools/map.py southwest.osm southeast.osm northwest.osm northeast.osm
```

The script projects coordinates in metres relative to the northwest corner. The driving network uses simplified centre lines and merges divided carriageways. The two Ring Road arcs use ordered OSM way IDs. Check for geometry or ID changes before rebuilding from a later snapshot.

[dist/network.js](dist/network.js) connects junction arms and measures arc lengths along curves. Speed in km/h divided by 3.6 gives metres per second. The model multiplies this by five map units per metre and integrates at 20 steps per simulated second. In an unobstructed 10-second test on University Avenue West, vehicles cruising at 30, 50 and 80 km/h travelled 83.33, 138.89 and 222.22 metres. The tests calculate displacement from map positions independently of the speed label. The 2× and 5× buttons advance the simulation clock faster without changing simulated velocity.

## Repository history

This repository was imported from 12 saved versions of Signal 401. Each version was split into focused commits for the simulation, interface, tests and documentation. The import dates record when the GitHub history was prepared.
