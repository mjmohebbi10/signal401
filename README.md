# Signal 401 · Waterloo, Ontario

Can changing signal timing reduce the time drivers spend stopped across a network, even when it makes one particular queue longer?

Signal 401 is a browser game centred on the University of Waterloo in Ontario. The 3.24 × 2.67 km map contains 24 playable junctions and 51 links spanning about 25.2 km of roads. The network includes University Avenue, Ring Road, Columbia Street, Phillip Street and the streets around Wilfrid Laurier University. Use UW campus for an overview or select a numbered intersection to see its signals. You can change signal timings independently or apply the same plan everywhere. Click a car to follow it, or drag and zoom to watch a whole corridor. The clock menu changes demand and lighting. In practice an hour passes each simulated minute.

## Testing a speed limit

Choose a street under Speed limit, or click its label on the map. Changing the slider adjusts both directions of that street across every junction. Apply citywide copies the setting to all 17 named corridors. When a car turns, it follows the destination street’s limit.

Changing the limit briefly displays speed tags. Enable Live speeds to keep them on. Fastest shows the fastest vehicle anywhere on the selected street, including cars outside the camera view. Select a single car to track its current speed and the limit together. Drivers accelerate and brake gradually, so they may briefly exceed a newly lowered limit. A higher limit will have little effect in a queue.

## Reporting reckless drivers

In Practice, press **Police** and choose **Start two-driver drill** to try a pair of simultaneous incidents at 1× speed. Follow an amber marker and read the approaching junction number. Open Police, choose the matching intersection and send a patrol car. The simulation pauses while you make the selection. Report the second driver separately. A wrong location sends a patrol to that approach and locks new reports for nine simulation seconds. This is an in-game action with no external calls.

[dist/patrol.js](dist/patrol.js) schedules the first event after 45–90 simulated seconds. Later events are spaced 3–5½ simulated minutes apart. Each event has a 32% chance of involving two drivers on different approaches. They aim for 127–140% of the game speed limit, pass using the outside lane and cut back into a gap. Unreported drivers return to ordinary traffic near the junction. The dispatch record tracks active drivers, stops, missed drivers and false calls until restart. The five-minute benchmark excludes these incidents.

## Running locally

Serve the dist directory with a static server. For example, run this from the project directory and open http://127.0.0.1:8087/ in your browser.

```sh
python3 -m http.server 8087 --bind 127.0.0.1 --directory dist
```

Run the model checks with a recent Node.js release that supports ES module syntax detection.

```sh
node test.mjs
node patrol.test.mjs
```

## First experiment

1. Select morning rush, reset the rules and start the challenge. Write down the baseline.
2. Enable Sync all lights. At University Avenue West and Phillip Street, increase the University Avenue green from 30 to 40 seconds and keep the Phillip Street green at 30 seconds. Restart the round.
3. Compare stopped time and trips finished, then repeat for evening rush. Explain which queues grew or shrank.

The challenge uses a fixed initial traffic state, seeded arrivals, individual route choices and a five-minute horizon. The baseline runs with 30 seconds of green in each direction and 40 km/h presets for Ring Road, Phillip Street, Seagram Drive and Lester Street and 50 km/h elsewhere. One vehicle stopped for one second adds one car-second, including waiting vehicles beyond the map boundary. Stopped means slower than 0.72 km/h. The crossing count includes only completed pedestrian crossings. Trips finish when vehicles leave town.

## How it works

- **dist/simulation.js** advances the simulation in steps of 0.05 seconds. Five map units equal one metre. Vehicles target 87–100% of the posted limit and slow for queues and right turns.
- **dist/art.js** draws the neighbourhood and vehicle bodies. **dist/view.js** draws movement, lighting, responders, the camera and the minimap.
- **dist/game.js** connects the controls to the simulation and compares challenge runs.
- **test.mjs** checks four extended runs, lane spacing, signal clearance, scheduled incidents, cleanup and benchmark reproducibility.

Each junction alternates greens on its two local axes, with amber and clearance after each. A protected 17-second pedestrian interval follows. Vehicles continue straight or turn right. At T junctions, vehicles with no straight route can also turn left. Sync copies green durations and preserves different starting phases.

Practice incidents are staged events involving two vehicles close together, independent of driver speed. The first can happen after 5–13 simulation minutes. Later incidents are scheduled 6–15 simulation minutes after clearance, subject to finding a suitable pair. A drill triggers the same event on demand. Responders use a simplified approach along the curb. Incidents are disabled in challenges.

## Geography and calibration

The geographic layer in [dist/waterloo.js](dist/waterloo.js) is adapted from [© OpenStreetMap contributors](https://www.openstreetmap.org/copyright) and is available under the [Open Database License 1.0](https://opendatacommons.org/licenses/odbl/1-0/). The map includes building footprints, the ION rail alignment, paths, parks, ponds and minor roads for context. Only the highlighted network carries simulated vehicles. Lane widths, junction controls, building appearance, traffic volumes, game speed presets and incidents are simplified. Do not use the model to infer actual posted limits, delays, safety or signal timings.

The extract covers longitude −80.558 to −80.518 and latitude 43.463 to 43.487. To rebuild the layer with matching OpenStreetMap XML, divide that box at −80.538 and 43.475 and pass the southwest, southeast, northwest and northeast extracts in order to the script.

```sh
python3 tools/map.py southwest.osm southeast.osm northwest.osm northeast.osm
```

The script projects coordinates in metres relative to the northwest corner. The driving network uses simplified centre lines and merges divided carriageways. The two Ring Road arcs use ordered OSM way IDs. Check for geometry or ID changes before rebuilding from a later snapshot.

[dist/network.js](dist/network.js) connects junction arms and measures arc lengths along curves. Speed in km/h divided by 3.6 gives metres per second. The model multiplies this by five map units per metre and integrates at 20 steps per simulated second. In an unobstructed 10-second test on University Avenue West, vehicles cruising at 30, 50 and 80 km/h travelled 83.33, 138.89 and 222.22 metres. The tests calculate displacement from map positions independently of the speed label. The 2× and 5× buttons advance the simulation clock faster without changing simulated velocity.
