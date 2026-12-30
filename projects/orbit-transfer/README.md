# Orbit transfer

Estimate the ideal cost of moving between coplanar circular orbits about Earth, the Moon or Mars. The orange points mark the impulses. The time slider follows the spacecraft along the transfer ellipse.

[Return to the lab](../../README.md) · [Example inputs](example.json) · [Numerical tests](model.test.js)

![Orbit transfer with two burn locations](../../docs/orbit-transfer.png)

## Reproduce the reference transfer

~~~sh
node tools/run.js orbit-transfer --case projects/orbit-transfer/example.json --csv coast.csv
~~~

The 1,200 kg spacecraft begins 400 km above the reference sphere and ends at 35,793 km altitude. With 325 s specific impulse the burns are about +2,399.5 and +1,457.2 m/s. Coast time is 5.29 h and ideal propellant use is 842.2 kg. Swap the altitudes to see the impulses reverse in order and sign.

## Method

1. Add the body radius to each altitude, producing r₁ and r₂ in km. Use a = (r₁ + r₂)/2.
2. Circular speed is √(μ/r). Transfer speed is √[μ(2/r − 1/a)]. Subtract the pre-burn speed from the post-burn speed at each endpoint. Sum the absolute changes and convert km/s to m/s.
3. Coast time is π√(a³/μ). For equal altitudes the code returns a single stationary sample with zero maneuver time and fuel.
4. Final mass is initial mass times exp[−Δv/(g₀ Isp)], with g₀ = 9.80665 m/s². The propellant calculation uses `expm1` to retain precision for small changes.
5. For 241 equally spaced times, solve E − e sin E = M by bisection. The signed e = (r₂ − r₁)/(r₂ + r₁) allows departure at either apsis. The reported eccentricity is its magnitude. The CSV contains planar position, radius, altitude and coast speed.

| Body | Mean radius (km) | μ (km³/s²) |
| --- | ---: | ---: |
| Earth | 6371.0 | 398600.435507 |
| Moon | 1737.4 | 4902.800118 |
| Mars | 3389.5 | 42828.37362 |

## Limitations and sources

No plane changes, rendezvous phasing, atmospheric forces, oblateness, finite burns or minimum dry mass. Reaching GEO altitude alone does not establish geostationary service. Input bounds are numerical guards and include unrealistic orbits.

See [JPL astrodynamic parameters](https://ssd.jpl.nasa.gov/astro_par.html), [planetary physical parameters](https://ssd.jpl.nasa.gov/planets/phys_par.html), [satellite parameters](https://ssd.jpl.nasa.gov/sats/phys_par/) and the [Hohmann transfer derivation](https://orbital-mechanics.space/orbital-maneuvers/hohmann-transfer.html).
