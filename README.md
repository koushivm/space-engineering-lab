# Space Engineering Lab

Ten interactive spacecraft engineering and astronomy projects. Explore 30 example cases, change inputs and compare results. Every project runs offline in a browser and exposes the same solver to Node.js.

**Start here.** Download and extract the source, then open [index.html](index.html) in a modern browser. Select a project, choose one of its three scenarios, and edit any input. Drag the plot slider to inspect individual samples. No login, server, network access or package installation is required.

| Project | Question to explore | Default case |
| --- | --- | --- |
| [Orbit transfer](projects/orbit-transfer/) | What does a two-burn maneuver cost? | 3,856.7 m/s for a 400 km to GEO-altitude transfer |
| [CubeSat power](projects/cubesat-power/) | Can the battery recharge between eclipses? | 15.51 W required from the array in sunlight |
| [Downlink pass](projects/pass-link/) | How much usable data fits into one pass? | 65.59 MB in 308.7 seconds |
| [Rover traverse](projects/rover-route/) | How much farther must a rover drive to avoid a crater? | 316.1 m of travel over a 288.4 m straight-line separation |
| [Formation flight](projects/formation-flight/) | How does a small change in initial velocity affect the distance between two CubeSats? | 32.76 m closest approach over three orbits |
| [Reaction wheels](projects/wheel-slew/) | Can a spacecraft turn, stop and settle before its imaging window expires? | 18.05 s until imaging with a 1.95 s margin |
| [Thermal cycles](projects/thermal-orbit/) | How do surface finish and heat capacity change a spacecraft panel’s temperature across sunlight and eclipse? | 15.14 K temperature swing across four orbits |
| [Lagrange map](projects/lagrange-map/) | At which energy levels can a path pass through the narrow regions around the collinear Lagrange points? | Earth–Moon L1 lies about 58,019 km from the Moon |
| [Exoplanet transit](projects/transit-photometry/) | How accurately can a transit recover the light blocked by a planet when the measurements contain noise? | 6,400 ppm true depth and a fitted depth of 6,405 ppm |
| [Telescope optics](projects/telescope-optics/) | Can an ideal telescope separate two stars at the selected wavelength and aperture? | 57.65 milliarcsecond Rayleigh angle for a 2.4 m aperture |

| Orbit transfer | CubeSat power |
| --- | --- |
| [![Orbit transfer simulation](docs/orbit-transfer.png)](projects/orbit-transfer/) | [![Battery simulation](docs/cubesat-power.png)](projects/cubesat-power/) |
| **Downlink pass** | **Rover traverse** |
| [![Pass link budget](docs/pass-link.png)](projects/pass-link/) | [![Rover route](docs/rover-route.png)](projects/rover-route/) |
| **Formation flight** | **Reaction wheels** |
| [![Deputy path around the reference satellite over three orbits](docs/formation-flight.png)](projects/formation-flight/) | [![Moving spacecraft boresight and angular velocity profile](docs/wheel-slew.png)](projects/wheel-slew/) |
| **Thermal cycles** | **Lagrange map** |
| [![Temperature history with shaded eclipses](docs/thermal-orbit.png)](projects/thermal-orbit/) | [![Five equilibrium points and the zero-velocity contours of the Earth–Moon system](docs/lagrange-map.png)](projects/lagrange-map/) |
| **Exoplanet transit** | **Telescope optics** |
| [![Planet silhouette synchronized to a noisy light curve](docs/transit-photometry.png)](projects/transit-photometry/) | [![Two diffraction patterns and a linear cut across their peaks](docs/telescope-optics.png)](projects/telescope-optics/) |

## Compare two scenarios

Open **Telescope optics** and select **Compare with this case**. Change the wavelength from 550 nm to 1,500 nm. The comparison panel preserves the first result while you inspect how the binary star image changes. Each project remembers one baseline in the current page session. Use **Save case** to keep the current inputs after closing the page.

## A two-minute experiment

Open **Downlink pass** and choose **S-band science**. Change the channel rate from 2,000 to 4,000 kb/s. The usable window shrinks from about 309 to 184 seconds, while the payload increases from 65.59 to 78.23 MB. Raise the rate to 10,000 kb/s and the link loses contact altogether. The fixed transmitter and receiver cannot sustain that rate, even at closest approach.

Choose **Save case** to keep a JSON file of inputs, or **Export CSV** for the computed samples. **Open case** accepts the same JSON format from the command line. Each project folder includes a sample file. Changes stay in memory until you save them.

## Command line

Use Node.js 20 or newer from the repository root. The models and core tests use the standard library.

~~~sh
node tools/run.js --help
node tools/run.js orbit-transfer --set body=Moon --set start=100 --set end=1000
node tools/run.js cubesat-power --set beta=70 --save sun.json
node tools/run.js cubesat-power --case sun.json --csv charge.csv
node tools/run.js pass-link --set rate=4000
node tools/run.js rover-route --set penalty=0 --csv traverse.csv
~~~

The CLI starts with the first preset unless given a case file. Each `--set` overrides one field. Names and choice values are case-sensitive. CSV and JSON output paths must be new. An infeasible rover case returns `feasible: false` and a reason. Exporting a nonexistent path exits with an error.

## Reuse a model

~~~js
const power = require("./projects/cubesat-power/model");
const baseline = power.presets["6U baseline"];
const { metrics, rows } = power.solve({ ...baseline, capacity: 12 });
console.log(metrics.minimum_pct, rows.length);
~~~

Each solver exposes `fields` with units and ranges, `presets` and `solve(inputs)`. Solver output includes summary metrics and samples. The UI and CLI call the same functions. [core.js](core.js) contains input validation, shared Earth parameters and CSV serialization.

## Build and verify

~~~sh
node --test
node tools/build.js
~~~

The build writes eleven self-contained pages into `dist/`, one per project and a combined `Space-Engineering-Lab.html`. They work from disk. The GitHub Actions workflow runs the core tests and build on Node 22 and 24. The private flag in `package.json` prevents accidental npm publication.

Optional browser checks use Python 3 and Playwright. After building, run the following in a virtual environment.

~~~sh
python -m pip install playwright
python -m playwright install chromium
python tests/browser_smoke.py
~~~

Set `CHROMIUM_PATH` if using a local Chromium executable. These checks exercise all presets, four viewport widths, file exports, case restoration, invalid inputs, blocked routes and standalone packages.

## Scope and contributions

These are educational calculations and synthetic demonstrations. Operational spacecraft or rover decisions require validated models and mission-specific data. The project guides document equations, units, simplifications and references. For a reproducible bug report, include the project ID, an example input file and the expected quantity with units. For numerical changes, add a focused test and explain any change to the assumptions.

Distributed under the [MIT License](LICENSE).
