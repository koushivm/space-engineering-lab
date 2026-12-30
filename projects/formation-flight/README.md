# Formation flight

How does a small change in initial velocity affect the distance between two CubeSats?

[Lab overview](../../README.md) · [Example inputs](example.json) · [Solver](model.js) · [Tests](model.test.js)

![Deputy path around the reference satellite over three orbits](../../docs/formation-flight.png)

## Reproduce the experiment

Open `index.html` in the repository root and choose **Formation flight**. Press **Compare with this case** before changing an input. To run the same experiment with Node.js, use these commands from the repository root.

~~~sh
node tools/run.js formation-flight --case projects/formation-flight/example.json
node tools/run.js formation-flight --set drift=0 --csv formation-flight.csv
~~~

At 510 km altitude the reference orbit takes 94.68 minutes. The default deputy drifts 12 m per revolution and travels 36 m along track relative to its starting position after three revolutions. Set the drift to zero to close the relative path. Then compare the **Close pass** preset, which crosses the origin after a quarter orbit.

## Model

The origin travels with the chief spacecraft. The x axis points radially outward and y follows the chief's direction of motion. The plot puts the along-track direction horizontally. For circular mean motion n, the planar Hill–Clohessy–Wiltshire equations are

- x″ − 2ny′ − 3n²x = 0
- y″ + 2nx′ = 0

The analytic state transition uses metres and seconds. Given desired along-track drift Δy per orbit, the initial y velocity is −2nx₀ − nΔy/(6π). Each orbit has 360 intervals. The solver refines closest approach by bisecting negative-to-positive changes in the position–velocity dot product. The CSV contains sampled states, so its minimum may differ slightly from the refined minimum.

## Interpretation

A positive clearance means the minimum detected range exceeds the user-defined radius. This approximation assumes small planar separations and ideal circular motion. Perturbations, relative position uncertainty and active maneuvering are absent. It cannot certify collision avoidance.

## Further reading

[MIT OpenCourseWare, Astrodynamics lecture 26](https://ocw.mit.edu/courses/16-346-astrodynamics-fall-2008/e4f0632a9f1c98f7e9b25492e1a30eb1_lec_26.pdf)
