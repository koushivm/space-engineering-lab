# 8U CubeSat mission | Power and deployment

Can a 4U MotherSat charge two docked 2U spacecraft enough for both to open their arrays? Follow the batteries through two eclipses, or try an empty battery with no port power to reproduce a deployment failure.

## Start in a browser

Open **mission.html** next to **mission.js**, or open the self-contained **CubeSat-Mission.html** in the kit. In the combined lab, choose **CubeSat power** and **Open 8U mission**. Use A or B to inspect a release. Click the battery plot to set the time, or drag the orbit to rotate the view. Shading shows the carrier's eclipse. The three spacecraft coincide at planetary scale, so consult the range readout for relative motion.

**Save case** writes JSON. **Open JSON** accepts the same inputs or a replay generated in Python. A replay fixes the trajectory and eclipse flags. You can still vary power parameters. Choose **Switch to analytical lighting** to edit the trajectory again. **Export CSV** writes all 1,081 states.

## Run the same case in Python and MATLAB

Work in the directory containing `mission.py`. Use Python 3.10 or later. Each run requires a new output directory to preserve previous results.

~~~sh
python mission.py --out first-run
python mission.py --case mission.json --out second-run
python verify_mission.py
~~~

The first two commands need only Python. The verification script also uses Node.js 20 or newer for five cross-language cases. Passing a replay to Python reads its **inputs** and regenerates the lighting for the selected mode.

In MATLAB, set Current Folder to the same directory. The first call runs independently. The second checks the Python CSV using the exact lighting from that run. The third launches Python, checks the results and plots the simulation in one step. Python must be on MATLAB's system path for the third call.

~~~matlab
[x, report] = cube_power();
check_replay('first-run');
[x, report, folder] = run_mission('offline');
~~~

To reproduce a saved browser case, use `cube_power('my-case.json',true)`. The kit includes a precomputed analytical case in `mission-output`, so you can run `check_replay()` immediately.

## Use STK 13

Complete the first-run setup and check your STK license. Install the matching Ansys Python wheel in the Python environment used by the script. For example, on Windows with STK 13.1 use PowerShell.

~~~powershell
python -m pip install "C:\Program Files\AGI\STK_ODTK 13\bin\AgPythonAPI\agi_stk13-13.1.0-py3-none-any.whl"
python mission.py --stk desktop --out stk-run
~~~

Or call `run_mission('desktop')` in MATLAB. For a licensed headless installation, use `--stk engine` or `run_mission('engine')`. The bridge starts a separate session, creates **CubeSat_Mission**, loads three ephemerides and requests each satellite's **Lighting Times / Umbra** intervals. On success it writes `CubeSat_Mission.sc` and `umbra.json` alongside the ephemerides, power CSV and replay. Keep the files together. Desktop mode leaves STK open. Engine mode shuts down after the run.

Open `stk-run/replay.json` in HTML or call `cube_power('stk-run/replay.json',true)`. STK supplies lighting for the imported trajectories. Electrical loads, stored charge and deployment logic run in the local solvers. An STK failure stops the run without labeling analytical results as STK output.

For manual import, create an Earth scenario from 1 Jan 2026 00:00:00 to 03:00:00 UTC with the epoch at the start. Add three satellites with the STK External propagator, load the corresponding `MotherSat.e`, `ChildSatA.e` and `ChildSatB.e` files and propagate. These J2000 records contain seconds from epoch, km and km/s at 10 s intervals.

## Reference case and assumptions

| Quantity | Carrier | Child A | Child B |
| --- | ---: | ---: | ---: |
| Release time, UTC | Carrier | 00:30 | 01:30 |
| Battery | 42 Wh | 12 Wh | 12 Wh |
| Initial charge | 75% | 40% | 40% |
| Sunlit array output after opening | 24 W | 6 W | 6 W |
| Bus load while docked | 9 W | 0.8 W | 0.8 W |
| Bus load after separation | 9 W | 3 W | 3 W |
| Final charge, analytical example | 96.985% | 65.684% | 71.181% |

These are illustrative inputs. The carrier starts with panels open. Each docked child draws up to 3 W from the carrier after its housekeeping load. The ports share shortages proportionally. Each child spends 0.12 Wh from its own battery at release. Insufficient energy leaves its panel closed. The default case transfers 6 Wh in total with no unmet load.

For a step of duration h hours, surplus P watts stores ηPh Wh and a deficit P draws Ph/η Wh, where η is 0.93. Energy is bounded by capacity and zero. The solver tracks curtailed generation and unmet demand at the bus. The 20% reserve triggers a warning only. State values include deployment at the row time. Lighting flags describe the following interval midpoint, with the final row repeating the last flags.

The circular orbit starts on the J2000 x-axis at 550 km altitude and 51.6° inclination, with zero right ascension of the ascending node. With mean motion n = √(μ/r³), the linear Hill–Clohessy–Wiltshire solution for elapsed time t after a tangential impulse v gives radial displacement 2v(1 − cos nt)/n and along-track displacement v(4 sin nt − 3nt)/n. The example uses +0.1 and −0.1 m/s. The velocity at release is the post-impulse value.

Analytical lighting uses a fixed Sun direction (RA 281.5°, declination −23°) and cylindrical Earth shadow. The STK option counts only full umbra as dark. Neither model resolves penumbra power, attitude, panel orientation, thermal effects, battery aging, redocking or collision avoidance. Use this for engineering study. Flight use would require calibrated hardware parameters and additional validation.

See the Ansys [ephemeris format](https://help.agi.com/odtk/content/stk/importfiles-02.htm) and [vehicle lighting intervals](https://help.agi.com/stk/Subsystems/dataProviders/Content/html/dataProviders/Lighting_Times~Vehicle.htm).
