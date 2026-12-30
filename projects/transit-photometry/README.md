# Exoplanet transit

How accurately can a transit recover the light blocked by a planet when the measurements contain noise?

[Lab overview](../../README.md) · [Example inputs](example.json) · [Solver](model.js) · [Tests](model.test.js)

![Planet silhouette synchronized to a noisy light curve](../../docs/transit-photometry.png)

## Reproduce the experiment

Open `index.html` in the repository root and choose **Exoplanet transit**. Press **Compare with this case** before changing an input. To run the same experiment with Node.js, use these commands from the repository root.

~~~sh
node tools/run.js transit-photometry --case projects/transit-photometry/example.json
node tools/run.js transit-photometry --set noise=0 --csv transit-photometry.csv
~~~

The reference planet has 8% of its star’s radius and fully overlaps the stellar disc at mid-transit. The true depth is 6,400 parts per million (ppm). Zero noise recovers that depth. Change the seed to draw new noise, or raise the impact parameter beyond 1.08 to remove the transit.

## Model

Stellar radius is one. Let k denote planet radius, a scaled orbital radius and b the impact parameter. At phase φ = 2πt/P the projected coordinates are a sin φ and b cos φ. Exact circle overlap divided by π gives the light loss for a uniform disc. The first-to-last contact duration is

T₁₄ = P/π × asin(√[((1+k)²−b²)/(a²−b²)]).

The duration is zero if b ≥ 1+k. The light curve uses 401 samples with seeded Gaussian noise. Let w be the noiseless blocked-light template divided by its maximum. The least-squares depth is Σw(10⁶ − observed flux in ppm) / Σw². Its uncertainty is noise per sample divided by √(Σw²).

## Interpretation

This is an injection and recovery exercise with known shape, timing and baseline. The orbital scale and period are independent inputs. The model excludes limb darkening, correlations, stellar variability and exposure integration. An absent transit gives no fitted depth.

## Further reading

[Seager and Mallén-Ornelas, transit geometry](https://arxiv.org/abs/astro-ph/0206228)
