"""Transportation Engineering - traffic projection, design ESAL (IRC:37 form) and AASHTO-93 flexible pavement SN."""
import math
from scipy.optimize import brentq

PSI_PER_MPA = 145.0377


def design_traffic_msa(initial_cvpd, growth_rate_pct, design_life_yr, vdf, lane_dist_factor):
    """IRC:37 style: N = 365 * [(1+r)^n - 1]/r * A * D * F (standard axles), returned in msa."""
    if initial_cvpd <= 0 or design_life_yr <= 0 or vdf <= 0 or not 0 < lane_dist_factor <= 1 or growth_rate_pct < 0:
        raise ValueError("Invalid traffic inputs")
    r = growth_rate_pct / 100
    gf = design_life_yr if r == 0 else ((1 + r) ** design_life_yr - 1) / r
    N = 365 * gf * initial_cvpd * lane_dist_factor * vdf
    return {"growth_factor": gf, "design_esal": N, "design_msa": N / 1e6}


def traffic_projection(counts_by_class: dict, growth_pct: float, years: int):
    total = sum(counts_by_class.values())
    if total <= 0: raise ValueError("Traffic counts must sum to a positive value")
    return {"current_total": total, "share_pct": {k: v / total * 100 for k, v in counts_by_class.items()},
            "projection": [{"year": y, "aadt": total * (1 + growth_pct / 100) ** y} for y in range(years + 1)]}


def _log_w18(sn, zr, s0, dpsi, mr_psi):
    return (zr * s0 + 9.36 * math.log10(sn + 1) - 0.20 + math.log10(dpsi / 2.7) / (0.40 + 1094 / (sn + 1) ** 5.19)
            + 2.32 * math.log10(mr_psi) - 8.07)


def required_sn(w18, reliability_zr, overall_sd, delta_psi, subgrade_mr_mpa):
    if w18 <= 0 or overall_sd <= 0 or delta_psi <= 0 or subgrade_mr_mpa <= 0: raise ValueError("Invalid AASHTO inputs")
    mr = subgrade_mr_mpa * PSI_PER_MPA
    target = math.log10(w18)
    f = lambda sn: _log_w18(sn, reliability_zr, overall_sd, delta_psi, mr) - target
    try:
        return brentq(f, 0.5, 15)
    except ValueError:
        raise ValueError("Required SN lies outside 0.5-15; check inputs")


def check_layers(layers: list[dict], sn_required: float):
    """layers: name, thickness_mm, layer_coeff (a_i, per inch), drainage_coeff (m_i). SN = sum a_i D_i m_i (D in inches)."""
    out, sn = [], 0.0
    for l in layers:
        if l["thickness_mm"] <= 0 or l["layer_coeff"] <= 0: raise ValueError("Layer thickness and coefficient must be positive")
        d_in = l["thickness_mm"] / 25.4
        contrib = l["layer_coeff"] * d_in * l.get("drainage_coeff", 1.0)
        sn += contrib
        out.append({**l, "sn_contribution": contrib})
    return {"layers": out, "provided_sn": sn, "required_sn": sn_required, "adequate": sn >= sn_required,
            "total_thickness_mm": sum(l["thickness_mm"] for l in layers)}
