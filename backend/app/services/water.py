"""Water Resources Engineering - rainwater harvesting, rational method, Manning flow."""
import math

MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"]
DAYS = [31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31]


def harvest(roof_area_m2, rainfall_mm: float, runoff_coeff, first_flush_mm=0.0, efficiency=0.9):
    if roof_area_m2 <= 0 or rainfall_mm < 0 or not 0 < runoff_coeff <= 1: raise ValueError("Invalid roof area, rainfall or runoff coefficient (0-1)")
    eff_rain = max(rainfall_mm - first_flush_mm, 0)
    litres = roof_area_m2 * eff_rain * runoff_coeff * efficiency
    return {"collectable_litres": litres, "collectable_m3": litres / 1000}


def tank_balance(roof_area_m2, monthly_rain_mm: list[float], runoff_coeff, daily_demand_l, tank_l, efficiency=0.9):
    if len(monthly_rain_mm) != 12: raise ValueError("Provide 12 monthly rainfall values")
    if tank_l <= 0 or daily_demand_l < 0: raise ValueError("Tank size must be positive and demand non-negative")
    store, rows, supplied, demand_total = 0.0, [], 0.0, 0.0
    for _ in range(2):  # run two cycles so the final cycle starts from a realistic state
        rows, supplied, demand_total = [], 0.0, 0.0
        for m in range(12):
            inflow = roof_area_m2 * monthly_rain_mm[m] * runoff_coeff * efficiency
            demand = daily_demand_l * DAYS[m]
            store = min(store + inflow, tank_l)
            used = min(store, demand); store -= used
            supplied += used; demand_total += demand
            rows.append({"month": MONTHS[m], "inflow_l": inflow, "demand_l": demand, "supplied_l": used, "storage_end_l": store})
    return {"months": rows, "annual_supplied_l": supplied, "annual_demand_l": demand_total,
            "reliability_pct": 100 * supplied / demand_total if demand_total else 100.0}


def rational_method(c, intensity_mm_hr, area_ha):
    if not 0 < c <= 1 or intensity_mm_hr <= 0 or area_ha <= 0: raise ValueError("Require 0<C<=1, intensity>0, area>0")
    return {"peak_flow_m3_s": c * intensity_mm_hr * area_ha / 360, "formula": "Q = C i A / 360 (i in mm/h, A in ha)"}


def manning_pipe_full(diameter_m, slope, n):
    if min(diameter_m, slope, n) <= 0: raise ValueError("Diameter, slope and n must be positive")
    A = math.pi * diameter_m ** 2 / 4; R = diameter_m / 4
    V = R ** (2 / 3) * math.sqrt(slope) / n
    return {"area_m2": A, "hydraulic_radius_m": R, "velocity_m_s": V, "discharge_m3_s": V * A}


def manning_trapezoid(bottom_width_m, depth_m, side_slope_z, slope, n):
    if min(bottom_width_m, depth_m, slope, n) <= 0 or side_slope_z < 0: raise ValueError("Invalid channel inputs")
    A = (bottom_width_m + side_slope_z * depth_m) * depth_m
    P = bottom_width_m + 2 * depth_m * math.sqrt(1 + side_slope_z ** 2)
    R = A / P; V = R ** (2 / 3) * math.sqrt(slope) / n
    T = bottom_width_m + 2 * side_slope_z * depth_m
    froude = V / math.sqrt(9.81 * A / T)
    return {"area_m2": A, "wetted_perimeter_m": P, "hydraulic_radius_m": R, "velocity_m_s": V,
            "discharge_m3_s": V * A, "froude_number": froude, "flow_regime": "subcritical" if froude < 1 else "supercritical"}
