# Signal 401 · Waterloo, Ontario

Can changing signal timing reduce the time drivers spend stopped across a network, even when it makes one particular queue longer?

Signal 401 is a browser game set in a fictional neighbourhood in Waterloo, Ontario. Six intersections share vehicles. You can change signal timings independently or apply the same plan everywhere. Click a car to follow it, or drag and zoom to watch a whole corridor. The clock menu changes demand and lighting. In practice an hour passes each simulated minute.

## Testing a speed limit

Choose a street under Speed limit, or click its label on the map. Changing the slider adjusts both directions of that street across every junction. Apply citywide copies the setting to all five roads. When a car turns, it follows the destination street’s limit.

The temporary speed tags report actual speeds. Fastest shows the fastest vehicle anywhere on the selected street, including cars outside the camera view. Select a single car to track its current speed and the limit together. Drivers accelerate and brake gradually, so they may briefly exceed a newly lowered limit. A higher limit will have little effect in a queue.

## Running locally

Serve the dist directory with a static server. For example, run this from the project directory and open http://127.0.0.1:8087/ in your browser.

```sh
python3 -m http.server 8087 --bind 127.0.0.1 --directory dist
```

Run the model checks with a recent Node.js release that supports ES module syntax detection.

```sh
node test.mjs
```

## First experiment

1. Select morning rush, reset the rules and start the challenge. Write down the baseline.
2. Enable Sync all lights. Increase east–west green from 30 to 40 seconds and leave north–south green at 30 seconds. Restart the round.
3. Compare stopped time and trips finished, then repeat for evening rush. Explain which queues grew or shrank.

The challenge uses a fixed initial traffic state, seeded arrivals, individual route choices and a five-minute horizon. The baseline runs with 30 seconds of green in each direction and a city limit of 50 km/h. One vehicle stopped for one second adds one car-second, including waiting vehicles beyond the map boundary. Stopped means slower than 0.72 km/h. The crossing count includes only completed pedestrian crossings. Trips finish when vehicles leave town.

## How it works

- **dist/simulation.js** advances the simulation in steps of 0.05 seconds. Five map units equal one metre. Vehicles target 87–100% of the posted limit and slow for queues and right turns.
- **dist/art.js** draws the neighbourhood and vehicle bodies. **dist/view.js** draws movement, lighting, responders, the camera and the minimap.
- **dist/game.js** connects the controls to the simulation and compares challenge runs.
- **test.mjs** checks four extended runs, lane spacing, signal clearance, scheduled incidents, cleanup and benchmark reproducibility.

Each junction alternates east–west and north–south greens, with amber and clearance after each. A protected 17-second pedestrian interval follows. Traffic goes straight or turns right. There are no left turns. Sync copies green durations and preserves different starting phases.

Practice incidents are staged events involving two vehicles close together, independent of driver speed. The first can happen after 5–13 simulation minutes. Later incidents are scheduled 6–15 simulation minutes after clearance, subject to finding a suitable pair. A drill triggers the same event on demand. Responders use a simplified approach along the curb. Incidents are disabled in challenges.

The map, traffic demand, emergency response and driver behaviours are synthetic. Results describe this model only and cannot establish real crash risk or support real-world traffic policy.
