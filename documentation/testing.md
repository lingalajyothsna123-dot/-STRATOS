# Testing documentation

Run: `.\test.ps1` (or the two commands in the README).

## Backend - 29 tests (pytest)

### Independent closed-form checks (structural)
| Case | Reference formula | Tolerance |
|---|---|---|
| Simply supported, UDL | M = wL^2/8, V = wL/2, delta = 5wL^4/(384EI) | 0.1 % moment/shear, 0.2 % deflection |
| Simply supported, central point load | M = PL/4, delta = PL^3/(48EI) | same |
| Simply supported, off-centre point load | M = Pab/L, delta_max = P a (L^2-a^2)^1.5 / (9 sqrt3 E I L) for a < b | 0.1 % / 0.3 % |
| Cantilever, UDL | M = wL^2/2, delta = wL^4/(8EI) | same |
| Cantilever, end point load | M = PL, delta = PL^3/(3EI) | same |
| Partial UDL | Reactions sum to total load; shear at right end equals -R2 | exact |
| Euler column | Pcr = pi^2 EI/(KL)^2; K = 2.0 for fixed-free | exact |
| Hand check of an I-section cantilever (API) | I = 8.875e-5 m^4, delta = 10.14 mm, sigma = 101.4 MPa | matched |

### Other modules
* **Concrete:** IS 10262 hand calculation for M25 / moderate exposure (target 31.6 MPa, water 186 kg, cement 372 kg) and absolute-volume closure to 1 m3 within 1e-9; slump correction (+6 % at 100 mm); minimum cement for extreme exposure; Abrams fit recovers A = 96.5, B = 4 from exact data and rejects fewer than 3 points.
* **Geotechnical:** moisture content (25 %), flow-curve LL at N = 25, PI, USCS cases (SW, GW, GP, CH, ML, CL), invalid-input rejection.
* **Transportation:** design traffic equals the IRC:37 expression; AASHTO-93 SN solved by root-finding is substituted back and reproduces W18 to 1e-6 in log10; SN increases with traffic and decreases with subgrade stiffness.
* **Water:** harvesting volume, rational method, Manning full-pipe velocity and discharge, tank reliability bounds.
* **Environment:** total emissions and mass-weighted recycled content.
* **API:** validation errors (422) with readable messages, unit conversion, PDF generation (valid %PDF, > 5 kB), CSV export header, 404 handling, no-data fit returns an explicit error instead of invented numbers.
* **AI:** soil model labelled SYNTHETIC; strength model reports its data source; road classifier pipeline trained on procedurally generated test images (a pipeline test, not a claim about real roads); non-image upload rejected.

## Frontend - 14 tests (vitest + jsdom)
All 11 pages render against a mocked API; structural flow shows results and the PDF link; backend errors appear in an alert; materials search shows the empty state.

## Build checks
`npm run build` runs `tsc --noEmit` (strict TypeScript) followed by the production build.

## Not tested
* Visual appearance and WebGL rendering in a real browser (jsdom has no GPU; the 3D viewer is mocked in tests). Check the 3D pages manually.
* Accuracy of the AI models on real-world data.
