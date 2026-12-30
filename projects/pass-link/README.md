# Downlink pass

Explore a fixed-rate satellite radio link from geometric rise to set. The model intersects the elevation mask with the interval over which energy per bit clears the selected requirement.

[Return to the lab](../../README.md) · [Example inputs](example.json) · [Link tests](model.test.js)

![Link margin and usable time window](../../docs/pass-link.png)

## Reproduce the S-band pass

~~~sh
node tools/run.js pass-link --case projects/pass-link/example.json --csv margin.csv
node tools/run.js pass-link --set rate=4000
~~~

The example uses a 550 km circular orbit, 65° peak elevation, 10° mask and 2,250 MHz carrier. At 2,000 kb/s the pass clears the mask for 471.85 s and sustains the link for 308.65 s. With 15% overhead it carries 65.59 MB. Doubling the rate costs approximately 3.01 dB. The shorter contact still carries more data in this particular example.

## Geometry and radio budget

Let R be the Earth radius, r the orbital radius, and n = √(μ/r³). At elevation E the geocentric angle is ψ = acos[(R/r) cos E] − E. For closest approach angle ψ₀, cos ψ(t) = cos ψ₀ cos(nt) with peak time at zero. Slant range follows the cosine rule. The solver inverts this relationship to find each threshold crossing independently of the 361 chart samples.

- Free-space path loss in dB is 20 log₁₀(4πdf/c) for range d in metres and frequency f in Hz.
- C/N₀ in dB-Hz equals EIRP + G/T − path loss − other losses − 10 log₁₀(k). EIRP is in dBW and receiver gain to noise temperature in dB/K. Here k = 1.380649 × 10⁻²³ J/K.
- Margin equals C/N₀ − 10 log₁₀(rate in bit/s) − required Eb/N₀. Choose a threshold consistent with the channel rate you enter. Protocol overhead reduces goodput separately.
- Delivered MB equals usable seconds × rate in kb/s × (1 − overhead fraction) / 8000. Units are decimal. An absent mask crossing gives a null edge margin.

## Scope and references

The Earth is spherical and stationary. No orbit prediction, Doppler tracking, fading, dynamic pointing, bandwidth limits or acquisition delays are modeled. Additional losses are a constant input. The maximum rate is a link-budget estimate, subject to hardware and bandwidth constraints.

See [ITU-R P.525](https://www.itu.int/rec/R-REC-P.525/) and the [NASA example link budget](https://ntrs.nasa.gov/citations/19890010985).
