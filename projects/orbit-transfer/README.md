# Orbit transfer

Compare direct and bi-elliptic transfers about Earth, the Moon or Mars. Open the [lab](../../index.html) locally and select **Orbit transfer**. The seven cases include orbit lowering, a 28.5° plane change, a high-apoapsis return and an 8 kg CubeSat leaving a 550 km orbit.

## Try three studies

1. Choose **LEO to GEO altitude**. The 400 km to 35,793 km reference case costs 3,856.69 m/s and takes 5.29 hours of coasting. At 325 s specific impulse, the 1,200 kg spacecraft needs 842.19 kg of propellant. Change dry mass to 400 kg to see the shortfall. Reaching this altitude alone does not establish geostationary service.
2. Choose **Inclined parking orbit**. Pin the case and vary plane change from 0 to 60° in **Parameter sweep**. Compare Δv, coast time and the turn allocated to each burn. Switching to **Bi-elliptic** routes the transfer through the selected intermediate altitude. This can reduce the speed at which the plane changes, at the cost of a longer coast.
3. Under **Feed line**, halve the tube diameter in the default case. The Reynolds number doubles. When it reaches 2,300 the lab withholds the laminar pressure prediction. Raise viscosity to 200 mPa·s and export the velocity profile. These inputs describe a hypothetical liquid, independent of the selected specific impulse.

## Orbital model

The reference frame has its origin at the central body, +X through departure, +Y along the initial circular velocity and +Z normal to the initial plane. Inclinations rotate about X. The map unfolds both planes for legibility. CSV positions and velocities retain all three components.

| Body | Reference radius (km) | μ (km³/s²) |
| --- | ---: | ---: |
| Earth | 6371.0 | 398600.435507 |
| Moon | 1737.4 | 4902.800118 |
| Mars | 3389.5 | 42828.37362 |

For each half-ellipse with endpoint radii r₁ and r₂, a = (r₁ + r₂)/2 and signed e = (r₂ − r₁)/(r₂ + r₁). The sign permits departure at either apsis. The time is π√(a³/μ). Solve E − e sin E = πt/T by bisection, then rotate the position [a(cos E − e), a√(1 − e²) sin E, 0] and its derivative into the reference frame. The second leg starts at −X. Each leg has 241 equally spaced epochs. The common apsis appears twice at the same time so the velocity jump is explicit. The first and last CSV velocities are on the transfer arc. The burn table gives the circular velocities. With equal radii the single state describes the incoming circular orbit and the turn is instantaneous.

At each burn use v² = μ(2/r − 1/a) and Δv = √((v₂ − v₁)² + 4v₁v₂ sin²(θ/2)). The direct solver tests 129 split angles and refines the best interval with 50 ternary search iterations. This is a numerical search within a fixed two-impulse geometry. The three-impulse option changes plane exclusively at a user-specified apoapsis higher than both endpoints. The lab compares these two families without claiming a global optimum.

## Mass, materials and flow

- After each impulse, m₂ = m₁ exp(−Δv/(9.80665 Isp)) with Δv in m/s. Flow rate is thrust divided by effective exhaust velocity. Firing time is fuel mass divided by flow rate. The 5% local circular-period warning is a heuristic. Firing times are separate from the impulsive trajectory clock. A negative dry mass margin means the ideal trajectory is infeasible for that vehicle.
- The structural check treats the entire thrust as uniform tension in a single straight elastic member. With N and mm, stress F/A is in MPa. Extension FL/(AE) uses E in MPa. Utilisation is stress divided by yield strength. The default 69 GPa modulus and 275 MPa yield are illustrative. Substitute measured material properties. This calculation excludes bending, joints, buckling, fatigue, thermal stress and dynamic loads.
- The fluid calculation solves steady, fully developed axisymmetric axial momentum in a straight circular tube. For a unit pressure gradient, the shear at face r is πr²/(2πr). Integrate the velocity gradient from the no-slip wall using half a cell at the boundary and full face spacings thereafter. Scale the 48 annular cell velocities so their area integral equals mass flow divided by density. Compare the inferred drop with 8ηLU/R² for mean speed U. Reynolds number is ρUD/η. This one-dimensional finite-volume calculation assumes a Newtonian incompressible fluid. It excludes entrance effects, turbulence, fittings, cavitation, combustion and nozzle flow.

This is an educational tool. It omits phasing, J2, third-body forces, drag, propulsion losses and finite thrust propagation. Large apoapses may fall outside the region where the selected gravity model is useful. Do not use these outputs for flight or hardware qualification.

## Reproduce and check

Run from the repository root. The original [case](example.json) uses the five legacy inputs. Missing new inputs take the defaults shown in [model.js](model.js).

~~~sh
node --test
node tools/build.js
node tools/run.js orbit-transfer --case projects/orbit-transfer/example.json --csv coast.csv
node tools/run.js orbit-transfer --set strategy=high --set plane=28.5 --set apex=90000
python study.py orbit-transfer isp propellant_kg 325 5 --count 200 --seed 42 --csv propellant.csv
python study.py cubesat-power array minimum_pct 18 1 --count 100
~~~

The Python study varies one numeric input using seeded Gaussian draws. Specify an optional saved JSON case with --case. Integer inputs round to the nearest integer. Out-of-bounds draws, nonnumeric results and infeasible routes are excluded and counted. Ideal transfers with fuel deficits remain in the statistics and are flagged separately. Percentiles describe the sampled inputs only.

Compile the independent [C++17 integrator](propagate.cpp) with either compiler command below, then run [verify.py](verify.py) with Python 3.10+ and Node.js 20+. The script recomputes burn vectors and mass in Python. It gives each coast's starting state, μ and duration to C++ and checks all later states against fourth-order Runge–Kutta integration of r″ = −μr/|r|³. Tolerances are 0.1 m and 0.1 mm/s. Agreement tests the numerical implementation under shared assumptions.

~~~sh
c++ -std=c++17 -O2 projects/orbit-transfer/propagate.cpp -o propagate
python3 projects/orbit-transfer/verify.py ./propagate
~~~

Windows Developer Command Prompt

~~~bat
cl /EHsc /std:c++17 /O2 projects\orbit-transfer\propagate.cpp /Fe:propagate.exe
python projects\orbit-transfer\verify.py propagate.exe
~~~

## References

[JPL parameters](https://ssd.jpl.nasa.gov/astro_par.html) · [Planetary data](https://ssd.jpl.nasa.gov/planets/phys_par.html) · [Satellite data](https://ssd.jpl.nasa.gov/sats/phys_par/) · [Hohmann transfer](https://orbital-mechanics.space/orbital-maneuvers/hohmann-transfer/) · [Bi-elliptic transfer](https://orbital-mechanics.space/orbital-maneuvers/bielliptic-hohmann-transfer/) · [Plane changes](https://orbital-mechanics.space/orbital-maneuvers/plane-change-maneuvers/) · [MIT fluid mechanics notes](https://web.mit.edu/snively/www/2_005%20Coursenotes-1.pdf#page=530)
