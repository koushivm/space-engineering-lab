# Thermal cycles

How do surface finish and heat capacity change a spacecraft panel’s temperature across sunlight and eclipse?

[Lab overview](../../README.md) · [Example inputs](example.json) · [Solver](model.js) · [Tests](model.test.js)

![Temperature history with shaded eclipses](../../docs/thermal-orbit.png)

## Reproduce the experiment

Open `index.html` in the repository root and choose **Thermal cycles**. Press **Compare with this case** before changing an input. To run the same experiment with Node.js, use these commands from the repository root.

~~~sh
node tools/run.js thermal-orbit --case projects/thermal-orbit/example.json
node tools/run.js thermal-orbit --set capacity=21000 --csv thermal-orbit.csv
~~~

The reference panel starts at 15 °C and reaches approximately 30.14 °C. Multiply heat capacity by five to reduce the short-term swing without changing either equilibrium. The **Reflective coating** case changes absorption and emission together. Its lower peak comes with colder eclipse conditions.

## Model

The body is a single thermal node with capacity C in J/K. The net heating rate is

C dT/dt = Qinternal + S α Aprojected − ε σ Aradiating (T⁴ − Tsink⁴).

The direct flux S is 1,361 W/m² in sunlight and zero in eclipse. The sink is 3 K and σ = 5.670374419 × 10⁻⁸ W/(m² K⁴). The integrator uses fourth-order Runge–Kutta substeps of at most two seconds and lands on phase boundaries. Each output row marks the end of its interval, except the initial state. Net energy absorbed minus emitted energy equals the change in stored heat within numerical tolerance.

## Interpretation

Temperature extrema include the initial state. Equilibrium values describe indefinitely sustained conditions. A real spacecraft can exchange heat through structural interfaces, planetary infrared, reflected light and active heaters. These terms are excluded.

## Further reading

[NASA Small Spacecraft Technology, thermal systems](https://www.nasa.gov/wp-content/uploads/2026/05/7-soa-thermal-2026-final.pdf)
