# CubeSat power

**Three-spacecraft mission** | [Open the 8U simulation locally](mission.html) or [follow the MATLAB, Python and STK guide](MISSION.md). The single-satellite study below remains available.

Trace battery state of charge across repeated sunlit and eclipse intervals. Compare the array output needed for a sustainable repeating cycle with the usable energy in a finite battery.

[Return to the lab](../../README.md) · [Example inputs](example.json) · [Energy tests](model.test.js)

![Battery state of charge and reserve](../../docs/cubesat-power.png)

## Reproduce a power deficit

~~~sh
node tools/run.js cubesat-power --case projects/cubesat-power/example.json
node tools/run.js cubesat-power --set array=14 --set sunLoad=12 --set darkLoad=14 --csv deficit.csv
~~~

The reference orbit at 500 km and 15° beta lasts 94.47 minutes with 35.26 minutes of shadow. Each direction of battery conversion is 93% efficient. The reference case needs 15.51 W of sunlight generation for steady operation. The second case depletes the available energy. Inspect `unmet_Wh` to quantify the load the bus could not serve.

## Model

The Sun beta angle measures the angle from the orbital plane to the Sun. With r = Earth radius R plus altitude, the period is 2π√(r³/μ). The cylindrical shadow occupies a fraction acos[min(1, √(1 − (R/r)²)/cos β)] / π of a circular orbit. High beta angles can give continuous sunlight.

The solver starts at sunrise and subdivides each phase into intervals of at most 60 seconds. It closes every phase exactly. Array power serves the bus load first. With efficiency η expressed as a fraction, each surplus Wh can store η Wh and each Wh delivered from the battery removes 1/η Wh. Battery limits apply after each step. Sample times mark interval ends after the initial state.

- **Minimum steady array** equals day load + eclipse load × dark time / (sunlit time × η²). This assumes adequate storage capacity.
- **Eclipse battery** equals eclipse load × dark hours / [η × (1 − reserve fraction)] and assumes full charge at eclipse entry.
- **Curtailed generation** is unused bus-side surplus. **Unmet load** is cumulative bus-side demand that cannot be supplied.
- The reserve triggers a warning and does not disconnect the battery. The minimum includes the user-specified starting charge.

## Scope and references

The model ignores penumbra, finite charge rates, degradation, attitude variation and thermal effects. The array input is usable sunlit power at the bus. Compare [NASA material on orbital thermal environments](https://ntrs.nasa.gov/citations/20020001443) and [3U CubeSat power and thermal subsystem design](https://www.mdpi.com/2226-4310/5/2/63).
