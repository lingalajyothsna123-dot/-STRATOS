"""Geotechnical Engineering Lab - index tests and USCS classification (ASTM D2487 / IS 1498 logic)."""
import numpy as np


def moisture_content(m_can, m_wet_can, m_dry_can):
    if not (m_can < m_dry_can < m_wet_can): raise ValueError("Require can < oven-dry soil + can < wet soil + can")
    mw, ms = m_wet_can - m_dry_can, m_dry_can - m_can
    return {"water_mass_g": mw, "dry_soil_mass_g": ms, "moisture_content_pct": mw / ms * 100}


def liquid_limit_flow(blows: list[float], w: list[float]):
    """Casagrande flow curve: w = m*log10(N)+c ; LL is w at N=25."""
    if len(blows) < 3 or len(blows) != len(w): raise ValueError("Provide at least 3 matching (blows, w) pairs")
    if min(blows) <= 0: raise ValueError("Blow counts must be positive")
    m, c = np.polyfit(np.log10(blows), w, 1)
    pred = m * np.log10(blows) + c
    ss_tot = float(np.sum((np.array(w) - np.mean(w)) ** 2))
    r2 = 1 - float(np.sum((np.array(w) - pred) ** 2)) / ss_tot if ss_tot else 1.0
    return {"liquid_limit_pct": float(m * np.log10(25) + c), "flow_index": float(-m), "r2": r2}


def atterberg(ll, pl, natural_w=None):
    if ll <= pl: raise ValueError("Liquid limit must exceed plastic limit")
    pi = ll - pl
    out = {"plasticity_index": pi, "a_line_PI": 0.73 * (ll - 20)}
    if natural_w is not None:
        li = (natural_w - pl) / pi
        out["liquidity_index"] = li
        out["consistency"] = ("liquid-like" if li >= 1 else "soft/plastic" if li > 0.5 else "stiff/plastic" if li > 0 else "semi-solid/solid")
    return out


def sieve_analysis(sieves_mm: list[float], retained_g: list[float]):
    if len(sieves_mm) != len(retained_g) or len(sieves_mm) < 3: raise ValueError("Provide >= 3 matching sieve/mass pairs")
    if any(r < 0 for r in retained_g): raise ValueError("Retained masses cannot be negative")
    order = np.argsort(sieves_mm)[::-1]
    s = np.array(sieves_mm)[order]; r = np.array(retained_g)[order]
    total = r.sum()
    if total <= 0: raise ValueError("Total retained mass must be positive")
    passing = 100 - np.cumsum(r) / total * 100
    passing = np.clip(passing, 0, 100)

    def D(p):
        if passing.min() > p: return None
        ls, pp = np.log10(s), passing  # interpolate on log size; passing decreases with order
        for i in range(len(s) - 1):
            if pp[i] >= p >= pp[i + 1] and pp[i] != pp[i + 1]:
                t = (pp[i] - p) / (pp[i] - pp[i + 1])
                return float(10 ** (ls[i] + t * (ls[i + 1] - ls[i])))
        return None
    d10, d30, d60 = D(10), D(30), D(60)
    out = {"sieves_mm": s.tolist(), "percent_passing": passing.tolist(), "D10_mm": d10, "D30_mm": d30, "D60_mm": d60}
    if d10 and d30 and d60:
        out["Cu"], out["Cc"] = d60 / d10, d30 ** 2 / (d10 * d60)
    def at(size):
        return float(np.interp(np.log10(size), np.log10(s[::-1]), passing[::-1]))
    out["fines_pct"] = at(0.075) if s.min() <= 0.075 else float(passing[-1])  # smallest sieve > 0.075 mm: pan fraction used
    out["sand_gravel_split_passing_4_75"] = at(4.75) if s.min() <= 4.75 <= s.max() else None
    return out


def uscs(fines_pct, passing_475=None, cu=None, cc=None, ll=None, pi=None):
    """Return USCS group symbol and name from simplified criteria."""
    if fines_pct is None: raise ValueError("Fines percentage (passing 0.075 mm) is required")
    def fine_group():
        if ll is None or pi is None: raise ValueError("LL and PI are required for fine-grained classification")
        above = pi >= 0.73 * (ll - 20)
        if ll < 50:
            if pi >= 4 and above: return ("CL-ML" if pi <= 7 else "CL")
            return "ML"
        return "CH" if above else "MH"
    names = {"GW": "well-graded gravel", "GP": "poorly graded gravel", "GM": "silty gravel", "GC": "clayey gravel",
             "SW": "well-graded sand", "SP": "poorly graded sand", "SM": "silty sand", "SC": "clayey sand",
             "CL": "lean clay", "ML": "silt", "CL-ML": "silty clay", "CH": "fat clay", "MH": "elastic silt"}
    if fines_pct >= 50:
        g = fine_group(); return {"symbol": g, "name": names[g]}
    if passing_475 is None: raise ValueError("Percent passing 4.75 mm is required for coarse-grained soils")
    coarse = 100 - fines_pct
    gravel = (100 - passing_475)
    is_gravel = gravel > coarse / 2
    p = "G" if is_gravel else "S"
    def clean():
        if cu is None or cc is None: raise ValueError("Cu and Cc (need D10, D30, D60) are required for clean coarse soils")
        ok = (cu >= 4 if is_gravel else cu >= 6) and 1 <= cc <= 3
        return p + ("W" if ok else "P")
    def dirty():
        if ll is None or pi is None: raise ValueError("LL and PI are required when fines exceed 5%")
        return p + ("C" if (pi > 7 and pi >= 0.73 * (ll - 20)) else "M")
    if fines_pct < 5: g = clean(); sym = g
    elif fines_pct > 12: g = dirty(); sym = g
    else: sym = f"{clean()}-{dirty()}"
    return {"symbol": sym, "name": names.get(sym, "dual-symbol soil (borderline fines 5-12%)")}
