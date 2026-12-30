# Telescope optics

Can an ideal telescope separate two stars at the selected wavelength and aperture?

[Lab overview](../../README.md) · [Example inputs](example.json) · [Solver](model.js) · [Tests](model.test.js)

![Two diffraction patterns and a linear cut across their peaks](../../docs/telescope-optics.png)

## Reproduce the experiment

Open `index.html` in the repository root and choose **Telescope optics**. Press **Compare with this case** before changing an input. To run the same experiment with Node.js, use these commands from the repository root.

~~~sh
node tools/run.js telescope-optics --case projects/telescope-optics/example.json
node tools/run.js telescope-optics --set wavelength=1500 --csv telescope-optics.csv
~~~

The stars are 65 milliarcseconds (mas) apart. At 550 nm, the first dark ring is 57.65 mas from a point source. At 1,500 nm the angle expands to 157.23 mas and the peaks blend. Varying distance changes the projected physical separation while preserving the angular pattern.

## Model

For a circular pupil of diameter D, the normalized angular response is [2J₁(z)/z]² with z = πDθ/λ. The limit at zero is one. A 64-point midpoint rule evaluates the integer-order Bessel integral. The first positive zero is about 3.831706, giving a Rayleigh angle near 1.22λ/D.

The two incoherent point sources add in intensity. The image uses a radial lookup sampled every 0.005 λ/D and square-root display scaling. The 641-point section uses direct quadrature and linear intensity relative to the primary peak. The projected gap in AU equals separation in mas times distance in parsecs divided by 1,000.

## Interpretation

Rayleigh separation is a conventional comparison for similarly bright stars. It does not guarantee detection of a faint companion. This monochromatic model omits aberrations, obstruction, atmospheric blur and sensor sampling.

## Further reading

[University of Texas, Fourier optics](https://farside.ph.utexas.edu/teaching/315/Waveshtml/node98.html) · [NIST DLMF, Bessel integral 10.9.2](https://dlmf.nist.gov/10.9)
