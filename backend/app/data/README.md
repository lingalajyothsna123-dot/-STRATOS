# Data used by STRATOS

| File | Content | Status |
|---|---|---|
| `materials.json` | Typical construction-material properties | Reference values from the cited codes (IS 456, IS 1786, IS 2062, IS 1077, IS 12894, IS 875). Derived E and tensile values use IS 456 formulas. Embodied-carbon factors are **indicative only** and flagged unverified. Costs are never stored. |
| `concrete_strength.csv` (optional) | UCI Concrete Compressive Strength dataset, Yeh (1998) | **Not bundled.** Create it with `scripts/fetch_uci_concrete.py`. Until then the strength model trains on clearly-labelled synthetic data. |
| `stratos.db` (created at first run) | Your history, experiments and custom materials | Entirely user-generated. |

STRATOS ships no experimental measurements, no price data and no road images. Worked examples in the Geotechnical page are illustrative and labelled as such.
