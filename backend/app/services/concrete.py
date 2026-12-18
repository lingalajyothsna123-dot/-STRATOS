"""Concrete Research Lab - IS 10262:2019 style mix proportioning (educational) and strength-model fitting."""
import math
import numpy as np

STD_DEV = {"M10": 3.5, "M15": 3.5, "M20": 4.0, "M25": 4.0, "M30": 5.0, "M35": 5.0, "M40": 5.0, "M45": 5.0, "M50": 5.0}
MAX_WC = {"mild": 0.55, "moderate": 0.50, "severe": 0.45, "very_severe": 0.45, "extreme": 0.40}
MIN_CEMENT = {"mild": 300, "moderate": 300, "severe": 320, "very_severe": 340, "extreme": 360}
WATER_50MM = {10: 208, 20: 186, 40: 165}
CA_FRACTION = {10: {"IV": .50, "III": .48, "II": .46, "I": .44},
               20: {"IV": .66, "III": .64, "II": .62, "I": .60},
               40: {"IV": .75, "III": .73, "II": .71, "I": .69}}
AIR = {10: 0.015, 20: 0.010, 40: 0.008}


def mix_design(grade: str, exposure: str, max_agg_mm: int, slump_mm: float, zone: str,
               sg_cement=3.15, sg_fa=2.65, sg_ca=2.70, wc_ratio: float | None = None):
    if grade not in STD_DEV: raise ValueError(f"grade must be one of {list(STD_DEV)}")
    if exposure not in MAX_WC: raise ValueError(f"exposure must be one of {list(MAX_WC)}")
    if max_agg_mm not in WATER_50MM: raise ValueError("max aggregate size must be 10, 20 or 40 mm")
    if zone not in CA_FRACTION[20]: raise ValueError("fine aggregate zone must be I, II, III or IV")
    if not 25 <= slump_mm <= 200: raise ValueError("slump must be 25-200 mm")
    fck = float(grade[1:])
    target = fck + 1.65 * STD_DEV[grade]
    wc_limit = MAX_WC[exposure]
    wc = min(wc_ratio, wc_limit) if wc_ratio else wc_limit
    water = WATER_50MM[max_agg_mm] * (1 + 0.03 * max(slump_mm - 50, 0) / 25)
    cement = max(water / wc, MIN_CEMENT[exposure])
    wc_final = water / cement
    frac = CA_FRACTION[max_agg_mm][zone] + 0.01 * (0.5 - wc_final) / 0.05  # +/-0.01 per +/-0.05 change in w/c
    v_air = AIR[max_agg_mm]
    v_c, v_w = cement / (sg_cement * 1000), water / 1000
    v_agg = 1 - v_air - v_c - v_w
    ca = v_agg * frac * sg_ca * 1000
    fa = v_agg * (1 - frac) * sg_fa * 1000
    return {
        "target_mean_strength_MPa": target, "water_cement_ratio": wc_final, "max_wc_limit": wc_limit,
        "water_kg_m3": water, "cement_kg_m3": cement, "fine_aggregate_kg_m3": fa, "coarse_aggregate_kg_m3": ca,
        "coarse_aggregate_fraction": frac, "entrapped_air_pct": v_air * 100,
        "ratio_by_mass": {"cement": 1, "fine": fa / cement, "coarse": ca / cement, "water": water / cement},
        "fresh_density_kg_m3": cement + water + fa + ca,
        "basis": "Theoretical proportioning (no admixture, SSD aggregates). Trial batches and lab adjustment are required.",
        "label": "theoretical",
    }


def analyse_mix(cement, water, fine, coarse):
    if min(cement, water, fine, coarse) <= 0: raise ValueError("All quantities must be positive")
    total = cement + water + fine + coarse
    return {"water_cement_ratio": water / cement, "total_mass_kg_m3": total,
            "paste_mass_fraction": (cement + water) / total, "aggregate_fraction": (fine + coarse) / total,
            "fine_to_total_aggregate": fine / (fine + coarse), "label": "calculated from user input"}


def fit_abrams(points: list[tuple[float, float]]):
    """Fit f = A / B**(w/c) to measured (w/c, strength MPa) pairs via log-linear regression."""
    if len(points) < 3: raise ValueError("Need at least 3 measured data points with different w/c ratios")
    wc = np.array([p[0] for p in points]); f = np.array([p[1] for p in points])
    if np.ptp(wc) < 1e-6: raise ValueError("Data points need different water-cement ratios")
    slope, intercept = np.polyfit(wc, np.log(f), 1)
    A, B = math.exp(intercept), math.exp(-slope)
    pred = A / B ** wc
    ss_res, ss_tot = float(np.sum((f - pred) ** 2)), float(np.sum((f - f.mean()) ** 2))
    return {"A": A, "B": B, "r2": 1 - ss_res / ss_tot if ss_tot else 1.0, "n": len(points),
            "label": "empirical fit to user-measured data (valid only within the tested range)"}


def abrams(wc: float, A: float, B: float):
    return A / B ** wc
