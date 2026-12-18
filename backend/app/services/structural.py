"""Structural Engineering Lab - educational beam and column analysis (SI units).

Sign convention: downward loads positive; sagging bending moment positive.
Deflections are computed by numerical double integration of M/EI and validated
in tests against closed-form textbook solutions.
"""
import math
import numpy as np
from scipy.integrate import cumulative_trapezoid

N_POINTS = 401


def section_properties(shape: str, b: float, h: float, d: float | None = None, tw: float | None = None, tf: float | None = None):
    """Return area (m2), I (m4), c (m) for dims given in metres."""
    if shape == "rectangular":
        A, I, c = b * h, b * h ** 3 / 12, h / 2
    elif shape == "circular":
        dia = d if d else b
        A, I, c = math.pi * dia ** 2 / 4, math.pi * dia ** 4 / 64, dia / 2
    elif shape == "i_section":
        if not (tw and tf) or tw >= b or 2 * tf >= h:
            raise ValueError("I-section needs web thickness tw < flange width b and 2*tf < depth h")
        hw = h - 2 * tf
        A = 2 * b * tf + hw * tw
        I = (b * h ** 3 - (b - tw) * hw ** 3) / 12
        c = h / 2
    else:
        raise ValueError("shape must be rectangular, circular or i_section")
    return A, I, c


def _reactions_ss(L, loads):
    """Reactions of simply supported beam: loads list of (kind, mag, a, b)."""
    R1 = R2 = 0.0
    for kind, mag, a, b in loads:
        if kind == "point":
            R2 += mag * a / L
            R1 += mag * (L - a) / L
        else:  # udl from a to b
            W = mag * (b - a)
            xc = (a + b) / 2
            R2 += W * xc / L
            R1 += W * (L - xc) / L
    return R1, R2


def analyse_beam(support: str, L: float, loads: list, E: float, I: float, c: float):
    """loads: list of dicts {kind: 'point'|'udl', magnitude, position, end}. Units N, N/m, m."""
    if L <= 0 or E <= 0 or I <= 0:
        raise ValueError("Span, E and I must be positive")
    ld = []
    for l in loads:
        if l["kind"] == "point":
            a = l.get("position", L / 2)
            if not 0 <= a <= L:
                raise ValueError("Point load position must lie within the span")
            ld.append(("point", l["magnitude"], a, a))
        else:
            a, b = l.get("position", 0.0), l.get("end", L)
            if not 0 <= a < b <= L:
                raise ValueError("UDL start/end must satisfy 0 <= start < end <= span")
            ld.append(("udl", l["magnitude"], a, b))
    if not ld:
        raise ValueError("Add at least one load")
    crit = [0.0, L] + [t for _, _, a, b in ld for t in (a, b)]
    x = np.unique(np.concatenate([np.linspace(0, L, N_POINTS), np.array(crit)]))  # loads land exactly on nodes
    V = np.zeros_like(x)
    M = np.zeros_like(x)
    if support == "simply_supported":
        R1, R2 = _reactions_ss(L, ld)
        V += R1
        M += R1 * x
    elif support == "cantilever":  # fixed at x=0, free at x=L
        R1 = sum(m if k == "point" else m * (b - a) for k, m, a, b in ld)
        M0 = sum(m * a if k == "point" else m * (b - a) * (a + b) / 2 for k, m, a, b in ld)
        V += R1
        M += R1 * x - M0
        R2 = M0  # fixed-end moment (reported separately)
    else:
        raise ValueError("support must be simply_supported or cantilever")
    for k, m, a, b in ld:
        if k == "point":
            V -= m * (x > a)
            M -= m * np.clip(x - a, 0, None)
        else:
            sl = np.clip(np.minimum(x, b) - a, 0, None)  # loaded length left of section
            V -= m * sl
            M -= m * sl * (x - (a + sl / 2))
    curvature = M / (E * I)
    theta0 = cumulative_trapezoid(curvature, x, initial=0)
    y0 = cumulative_trapezoid(theta0, x, initial=0)
    if support == "simply_supported":
        k = -y0[-1] / L
        y = y0 + k * x
    else:
        y = y0
    defl = -y  # downward positive
    sigma = M * c / I
    i_max = int(np.argmax(np.abs(M)))
    res = {
        "x": x.tolist(), "shear_N": V.tolist(), "moment_Nm": M.tolist(), "deflection_m": defl.tolist(),
        "stress_Pa": sigma.tolist(),
        "max_moment_Nm": float(np.max(np.abs(M))), "max_moment_at_m": float(x[i_max]),
        "max_shear_N": float(np.max(np.abs(V))),
        "max_deflection_m": float(np.max(np.abs(defl))), "max_deflection_at_m": float(x[int(np.argmax(np.abs(defl)))]),
        "max_bending_stress_Pa": float(np.max(np.abs(sigma))),
    }
    if support == "simply_supported":
        res["reaction_left_N"], res["reaction_right_N"] = float(R1), float(R2)
    else:
        res["reaction_fixed_N"], res["fixed_end_moment_Nm"] = float(R1), float(R2)
    res["span_to_deflection_ratio"] = L / res["max_deflection_m"] if res["max_deflection_m"] > 0 else None
    return res


EFFECTIVE_LENGTH_K = {"pinned_pinned": 1.0, "fixed_fixed": 0.5, "fixed_pinned": 0.7, "fixed_free": 2.0}


def analyse_column(L: float, E: float, I: float, A: float, fy: float, axial_load: float, end_condition: str):
    """Euler buckling and axial stress check (educational)."""
    if end_condition not in EFFECTIVE_LENGTH_K:
        raise ValueError("Unknown end condition")
    if min(L, E, I, A, fy) <= 0:
        raise ValueError("L, E, I, A and fy must be positive")
    K = EFFECTIVE_LENGTH_K[end_condition]
    Pcr = math.pi ** 2 * E * I / (K * L) ** 2
    r = math.sqrt(I / A)
    slender = K * L / r
    sigma = axial_load / A
    transition = math.pi * math.sqrt(2 * E / fy)
    return {
        "effective_length_factor": K, "effective_length_m": K * L, "radius_of_gyration_m": r,
        "slenderness_ratio": slender, "euler_critical_load_N": Pcr, "axial_stress_Pa": sigma,
        "euler_critical_stress_Pa": Pcr / A, "euler_valid": slender >= transition,
        "load_ratio_P_over_Pcr": axial_load / Pcr,
        "note": "Euler's formula is valid for slender columns (slenderness above the transition value); "
                "stocky columns fail by yielding/crushing, not elastic buckling.",
    }
