# Reaction wheels

Can a spacecraft turn, stop and settle before its imaging window expires?

[Lab overview](../../README.md) · [Example inputs](example.json) · [Solver](model.js) · [Tests](model.test.js)

![Moving spacecraft boresight and angular velocity profile](../../docs/wheel-slew.png)

## Reproduce the experiment

Open `index.html` in the repository root and choose **Reaction wheels**. Press **Compare with this case** before changing an input. To run the same experiment with Node.js, use these commands from the repository root.

~~~sh
node tools/run.js wheel-slew --case projects/wheel-slew/example.json
node tools/run.js wheel-slew --set storage=3 --csv wheel-slew.csv
~~~

The default 70° maneuver is limited by the 5°/s body rate. It needs 16.05 s of rotation and another 2 s to settle. Reduce wheel storage from 14 to 3 mN·m·s while holding torque fixed. The wheel reaches its momentum limit at a lower speed and the maneuver now misses its deadline.

## Model

Let I be the effective body inertia, τ the available torque and H the available angular momentum storage. Use SI units and radians. The solver converts milli-units and degrees before evaluating the equations.

1. Compute angular acceleration α = τ/I.
2. Choose peak speed ω as the smallest of √(αθ), H/I and the body-rate cap.
3. Each torque ramp takes ω/α. The intervening coast lasts max(0, θ/ω − ω/α).
4. Mirror the braking segment, then add the specified settling allowance to the turn time.

The CSV includes switching times, signed torque and wheel momentum. Wheel momentum is the negative of the body angular momentum. The integral of the rate profile equals the requested angle.

## Interpretation

This is a single-axis ideal maneuver with a stationary wheel at the start. The angular command is positive and the wheel provides opposing momentum. Slew time excludes settling. A positive scheduling margin includes it. Real control, vibration, power limits and disturbances require separate analysis.

## Further reading

[NASA SmallSat Institute, guidance, navigation and control](https://www.nasa.gov/smallsat-institute/sst-soa/guidance-navigation-and-control/)
