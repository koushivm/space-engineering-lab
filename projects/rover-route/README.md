# Rover traverse

Compare distance and climbing effort on three deterministic, synthetic Mars-like terrains. Click a destination on the map, Shift-click a start, or enter coordinates. The route updates when the endpoints, slope constraint or ascent penalty change.

[Return to the lab](../../README.md) · [Example inputs](example.json) · [Route tests](model.test.js)

![Rover path around an impact basin](../../docs/rover-route.png)

## Try the basin crossing

~~~sh
node tools/run.js rover-route --case projects/rover-route/example.json --csv route.csv
node tools/run.js rover-route --set penalty=0
node tools/run.js rover-route --set gx=36 --set gy=23
~~~

The default route travels 316.05 m and gains 8.54 m cumulatively. A zero penalty selects the shortest feasible surface path. The last example places the destination inside an excluded crater floor, producing no waypoints and an explanation. Check `metrics.feasible` before interpreting totals.

## Path search

The terrain is an 81 × 49 grid of 4 m cells, indexed from the upper left with x increasing right and y increasing down. Smooth analytic depressions, raised rims and sinusoidal relief define the elevations. The inner 57% of each crater radius is a keep-out zone. These are generated examples, with no real Mars coordinates.

A cell connects to its eight neighbors. Diagonals cannot pass between blocked corners. For horizontal distance d and elevation change Δz, a step is legal when |Δz| ≤ d tan(maximum slope). The directed cost is √(d² + Δz²) + penalty × max(0, Δz). The penalty converts each metre climbed into an additional equivalent distance. It does not estimate electrical energy.

A* uses a binary min-heap and straight-line horizontal distance to the destination as its heuristic. This is a consistent lower bound because every permitted edge costs at least its horizontal distance. The reconstructed path reports coordinates, step slope, cumulative distance, ascent and weighted cost. Tests compare costs with an independent Bellman–Ford calculation on 20 small terrain grids.

## Scope and references

The rover is a point. No wheel slip, wheelbase, turning radius, cross-slope stability, localization error or autonomous driving is modeled. For background see [JPL rover navigation](https://robotics.jpl.nasa.gov/what-we-do/flight-projects/mars-science-laboratory/surface-system-software-and-rover-navigation/) and [informed search](https://aima.cs.berkeley.edu/4th-ed/pdfs/newchap04.pdf).
