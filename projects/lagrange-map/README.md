# Lagrange map

At which energy levels can a path pass through the narrow regions around the collinear Lagrange points?

[Lab overview](../../README.md) · [Example inputs](example.json) · [Solver](model.js) · [Tests](model.test.js)

![Five equilibrium points and the zero-velocity contours of the Earth–Moon system](../../docs/lagrange-map.png)

## Reproduce the experiment

Open `index.html` in the repository root and choose **Lagrange map**. Press **Compare with this case** before changing an input. To run the same experiment with Node.js, use these commands from the repository root.

~~~sh
node tools/run.js lagrange-map --case projects/lagrange-map/example.json
node tools/run.js lagrange-map --set center=3.15 --csv lagrange-map.csv
~~~

The Earth–Moon preset starts at C = 3.181. The inner passage is open and the outer passage is closed. At 3.15 both L1 and L2 are open. Move the slider right to decrease C. Compare the equal-mass system to see the inner point move to the barycenter.

## Model

The distance between primaries, the total mass and the rotation rate are normalized to one. The secondary mass fraction is μ. The primaries sit at (−μ, 0) and (1−μ, 0). For distances r₁ and r₂ from the primaries, squared speed is

v² = x² + y² + 2(1−μ)/r₁ + 2μ/r₂ − C.

The three collinear roots come from bisection of the effective potential gradient on intervals separated by the masses. L4 and L5 form equilateral triangles with the primaries. The triangular points are linearly stable when 27μ(1−μ) < 1. The CSV sweeps 181 Jacobi values and reports which collinear passages have positive width. The separation input scales distances into kilometres.

## Interpretation

The map uses the planar circular restricted three-body approximation. The shaded boundaries describe energetic accessibility. They do not predict an orbit. The slider sweeps a parameter rather than elapsed time. Preset system parameters are rounded examples.

## Further reading

[Orbital Mechanics & Astrodynamics, Lagrange points](https://orbital-mechanics.space/the-n-body-problem/lagrange-points/) · [JPL satellite parameters](https://ssd.jpl.nasa.gov/sats/phys_par/)
