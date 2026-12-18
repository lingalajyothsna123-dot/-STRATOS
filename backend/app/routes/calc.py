import json
from pathlib import Path
from typing import Literal, Optional
from fastapi import APIRouter, HTTPException
from pydantic import BaseModel, Field
from scipy.stats import norm
from ..database import record, conn
from ..services import structural as st, concrete as cc, geotech as gt, transport as tr, water as wr, environment as en

router = APIRouter()
MATS = {m["id"]: m for m in json.loads((Path(__file__).resolve().parent.parent / "data" / "materials.json").read_text())["materials"]}
POS = Field(gt=0)


# ---------------- Structural ----------------
class Section(BaseModel):
    shape: Literal["rectangular", "circular", "i_section"] = "rectangular"
    b_mm: float = Field(gt=0, le=5000, description="width / flange width / diameter")
    h_mm: float = Field(default=1, gt=0, le=5000)
    tw_mm: Optional[float] = Field(default=None, gt=0)
    tf_mm: Optional[float] = Field(default=None, gt=0)


class Load(BaseModel):
    kind: Literal["point", "udl"]
    magnitude: float = Field(gt=0, le=1e6, description="kN for point, kN/m for udl")
    position_m: float = Field(default=0, ge=0)
    end_m: Optional[float] = Field(default=None, gt=0)


class Material(BaseModel):
    material_id: Optional[str] = None
    youngs_modulus_GPa: Optional[float] = Field(default=None, gt=0, le=1000)
    yield_MPa: Optional[float] = Field(default=None, gt=0)


def resolve_material(m: Material):
    if m.youngs_modulus_GPa: return m.youngs_modulus_GPa * 1e9, (m.yield_MPa or 250) * 1e6, "user input"
    mat = MATS.get(m.material_id or "")
    if not mat or not mat.get("youngs_modulus_GPa"): raise HTTPException(422, "Choose a material that has a Young's modulus, or enter E manually")
    return mat["youngs_modulus_GPa"] * 1e9, (m.yield_MPa or mat.get("compressive_MPa") or 250) * 1e6, mat["name"]


def sect(s: Section):
    return st.section_properties(s.shape, s.b_mm / 1000, s.h_mm / 1000, s.b_mm / 1000 if s.shape == "circular" else None,
                                 s.tw_mm and s.tw_mm / 1000, s.tf_mm and s.tf_mm / 1000)


class BeamIn(BaseModel):
    support: Literal["simply_supported", "cantilever"]
    span_m: float = Field(gt=0, le=100)
    loads: list[Load] = Field(min_length=1, max_length=10)
    material: Material
    section: Section


@router.post("/structural/beam")
def beam(p: BeamIn):
    E, fy, mname = resolve_material(p.material)
    A, I, c = sect(p.section)
    loads = [{"kind": l.kind, "magnitude": l.magnitude * 1e3, "position": l.position_m, "end": l.end_m or p.span_m} for l in p.loads]
    r = st.analyse_beam(p.support, p.span_m, loads, E, I, c)
    step = max(1, len(r["x"]) // 200)
    sl = slice(None, None, step)
    series = {"x_m": r["x"][sl], "shear_kN": [v / 1e3 for v in r["shear_N"][sl]], "moment_kNm": [v / 1e3 for v in r["moment_Nm"][sl]],
              "deflection_mm": [v * 1e3 for v in r["deflection_m"][sl]], "stress_MPa": [v / 1e6 for v in r["stress_Pa"][sl]]}
    out = {"material": mname, "I_m4": I, "area_m2": A, "c_m": c, "section_modulus_m3": I / c,
           "max_moment_kNm": r["max_moment_Nm"] / 1e3, "max_moment_at_m": r["max_moment_at_m"], "max_shear_kN": r["max_shear_N"] / 1e3,
           "max_deflection_mm": r["max_deflection_m"] * 1e3, "max_deflection_at_m": r["max_deflection_at_m"],
           "max_bending_stress_MPa": r["max_bending_stress_Pa"] / 1e6, "span_to_deflection_ratio": r["span_to_deflection_ratio"],
           "stress_ratio_to_yield": r["max_bending_stress_Pa"] / fy,
           "serviceability_L_over_250_ok": (r["span_to_deflection_ratio"] or 1e9) >= 250,
           "series": series}
    for k in ("reaction_left_N", "reaction_right_N", "reaction_fixed_N", "fixed_end_moment_Nm"):
        if k in r: out[k.replace("_N", "_kN").replace("_Nm", "_kNm")] = r[k] / 1e3
    out["run_id"] = record("structural", f"{p.support.replace('_', ' ').title()} beam, L = {p.span_m} m", p.model_dump(), out)
    return out


class ColumnIn(BaseModel):
    length_m: float = Field(gt=0, le=100)
    axial_load_kN: float = Field(gt=0)
    end_condition: Literal["pinned_pinned", "fixed_fixed", "fixed_pinned", "fixed_free"]
    material: Material
    section: Section


@router.post("/structural/column")
def column(p: ColumnIn):
    E, fy, mname = resolve_material(p.material)
    A, I, c = sect(p.section)
    r = st.analyse_column(p.length_m, E, I, A, fy, p.axial_load_kN * 1e3, p.end_condition)
    out = {"material": mname, "critical_load_kN": r["euler_critical_load_N"] / 1e3, "axial_stress_MPa": r["axial_stress_Pa"] / 1e6,
           "slenderness_ratio": r["slenderness_ratio"], "effective_length_m": r["effective_length_m"], "effective_length_factor": r["effective_length_factor"],
           "radius_of_gyration_mm": r["radius_of_gyration_m"] * 1e3, "load_ratio_P_over_Pcr": r["load_ratio_P_over_Pcr"],
           "euler_valid": r["euler_valid"], "note": r["note"]}
    out["run_id"] = record("structural", f"Column, L = {p.length_m} m", p.model_dump(), out)
    return out


# ---------------- Concrete ----------------
class MixDesignIn(BaseModel):
    grade: str
    exposure: Literal["mild", "moderate", "severe", "very_severe", "extreme"]
    max_agg_mm: Literal[10, 20, 40] = 20
    slump_mm: float = Field(default=75, ge=25, le=200)
    zone: Literal["I", "II", "III", "IV"] = "II"
    sg_cement: float = Field(default=3.15, gt=2, lt=4)
    sg_fa: float = Field(default=2.65, gt=2, lt=4)
    sg_ca: float = Field(default=2.70, gt=2, lt=4)
    wc_ratio: Optional[float] = Field(default=None, gt=0.2, lt=0.8)


@router.post("/concrete/mix-design")
def mix_design(p: MixDesignIn):
    out = cc.mix_design(p.grade, p.exposure, p.max_agg_mm, p.slump_mm, p.zone, p.sg_cement, p.sg_fa, p.sg_ca, p.wc_ratio)
    out["run_id"] = record("concrete", f"Mix design {p.grade} ({p.exposure})", p.model_dump(), out)
    return out


class MixIn(BaseModel):
    name: str = "Mix"
    cement: float = POS; water: float = POS; fine: float = POS; coarse: float = POS


class MixCompareIn(BaseModel):
    mixes: list[MixIn] = Field(min_length=1, max_length=6)


@router.post("/concrete/compare")
def mix_compare(p: MixCompareIn):
    rows = [{"name": m.name, **cc.analyse_mix(m.cement, m.water, m.fine, m.coarse)} for m in p.mixes]
    out = {"mixes": rows}
    out["run_id"] = record("concrete", f"Mix comparison ({len(rows)} mixes)", p.model_dump(), out)
    return out


class ExperimentIn(BaseModel):
    mix_name: str = Field(min_length=1, max_length=60)
    wc_ratio: float = Field(gt=0.2, lt=1.0)
    age_days: int = Field(ge=1, le=365)
    strength_mpa: float = Field(gt=0, le=200)
    cement: Optional[float] = Field(default=None, gt=0); water: Optional[float] = Field(default=None, gt=0)
    notes: str = ""


@router.get("/concrete/experiments")
def experiments():
    with conn() as c: return [dict(r) for r in c.execute("SELECT * FROM experiments ORDER BY id DESC")]


@router.post("/concrete/experiments", status_code=201)
def add_experiment(p: ExperimentIn):
    from ..database import now
    with conn() as c:
        cur = c.execute("INSERT INTO experiments(created,mix_name,wc_ratio,cement,water,age_days,strength_mpa,notes) VALUES(?,?,?,?,?,?,?,?)",
                        (now(), p.mix_name, p.wc_ratio, p.cement, p.water, p.age_days, p.strength_mpa, p.notes))
        return {"id": cur.lastrowid, "data_type": "experimental (user-entered)"}


@router.delete("/concrete/experiments/{eid}")
def del_experiment(eid: int):
    with conn() as c: c.execute("DELETE FROM experiments WHERE id=?", (eid,))
    return {"deleted": eid}


@router.get("/concrete/fit")
def fit(age_days: int = 28, wc_target: Optional[float] = None):
    with conn() as c:
        rows = c.execute("SELECT wc_ratio, strength_mpa FROM experiments WHERE age_days=?", (age_days,)).fetchall()
    out = cc.fit_abrams([(r[0], r[1]) for r in rows])
    out["age_days"] = age_days
    out["curve"] = [{"wc": round(w / 100, 3), "strength": cc.abrams(w / 100, out["A"], out["B"])} for w in range(30, 81, 2)]
    out["measured"] = [{"wc": r[0], "strength": r[1]} for r in rows]
    if wc_target: out["estimate_MPa"] = cc.abrams(wc_target, out["A"], out["B"])
    return out


# ---------------- Geotechnical ----------------
class MoistureIn(BaseModel):
    can_g: float = Field(gt=0); wet_g: float = Field(gt=0); dry_g: float = Field(gt=0)


@router.post("/geotech/moisture")
def moisture(p: MoistureIn):
    out = gt.moisture_content(p.can_g, p.wet_g, p.dry_g)
    out["run_id"] = record("geotech", "Moisture content", p.model_dump(), out); return out


class LLIn(BaseModel):
    blows: list[float] = Field(min_length=3, max_length=12); water_pct: list[float] = Field(min_length=3, max_length=12)
    plastic_limit_pct: Optional[float] = Field(default=None, gt=0); natural_w_pct: Optional[float] = Field(default=None, gt=0)


@router.post("/geotech/atterberg")
def atterberg(p: LLIn):
    out = gt.liquid_limit_flow(p.blows, p.water_pct)
    out["points"] = [{"blows": b, "w": w} for b, w in zip(p.blows, p.water_pct)]
    if p.plastic_limit_pct:
        out.update(gt.atterberg(out["liquid_limit_pct"], p.plastic_limit_pct, p.natural_w_pct))
        out["classification"] = gt.uscs(100, ll=out["liquid_limit_pct"], pi=out["plasticity_index"])
    out["run_id"] = record("geotech", "Atterberg limits", p.model_dump(), out); return out


class SieveIn(BaseModel):
    sieves_mm: list[float] = Field(min_length=3, max_length=20); retained_g: list[float] = Field(min_length=3, max_length=20)
    liquid_limit: Optional[float] = Field(default=None, gt=0); plasticity_index: Optional[float] = Field(default=None, ge=0)


@router.post("/geotech/sieve")
def sieve(p: SieveIn):
    out = gt.sieve_analysis(p.sieves_mm, p.retained_g)
    try:
        out["classification"] = gt.uscs(out["fines_pct"], out.get("sand_gravel_split_passing_4_75"), out.get("Cu"), out.get("Cc"), p.liquid_limit, p.plasticity_index)
    except ValueError as e:
        out["classification"] = None; out["classification_note"] = str(e)
    out["run_id"] = record("geotech", "Sieve analysis", p.model_dump(), out); return out


# ---------------- Transportation ----------------
class TrafficIn(BaseModel):
    counts: dict[str, float]; growth_pct: float = Field(ge=0, le=15); years: int = Field(ge=1, le=40)


@router.post("/transport/traffic")
def traffic(p: TrafficIn):
    out = tr.traffic_projection(p.counts, p.growth_pct, p.years)
    out["run_id"] = record("transport", "Traffic projection", p.model_dump(), out); return out


class Layer(BaseModel):
    name: str; thickness_mm: float = Field(gt=0, le=2000); layer_coeff: float = Field(gt=0, le=1); drainage_coeff: float = Field(default=1.0, gt=0, le=1.4)


class PavementIn(BaseModel):
    initial_cvpd: float = Field(gt=0); growth_pct: float = Field(ge=0, le=15); design_life_yr: int = Field(ge=1, le=50)
    vdf: float = Field(gt=0, le=20); lane_dist: float = Field(gt=0, le=1)
    reliability_pct: float = Field(ge=50, le=99.9); overall_sd: float = Field(default=0.45, gt=0, lt=1)
    initial_psi: float = Field(default=4.2, gt=1, le=5); terminal_psi: float = Field(default=2.5, gt=1, lt=5)
    subgrade_mr_mpa: float = Field(gt=0, le=500); layers: list[Layer] = Field(min_length=1, max_length=8)


@router.post("/transport/pavement")
def pavement(p: PavementIn):
    if p.terminal_psi >= p.initial_psi: raise HTTPException(422, "Terminal serviceability must be below initial serviceability")
    t = tr.design_traffic_msa(p.initial_cvpd, p.growth_pct, p.design_life_yr, p.vdf, p.lane_dist)
    zr = float(norm.ppf(1 - p.reliability_pct / 100))
    sn = tr.required_sn(t["design_esal"], zr, p.overall_sd, p.initial_psi - p.terminal_psi, p.subgrade_mr_mpa)
    out = {**t, "zr": zr, **tr.check_layers([l.model_dump() for l in p.layers], sn)}
    out["run_id"] = record("transport", f"Flexible pavement, {t['design_msa']:.1f} msa", p.model_dump(), out); return out


# ---------------- Water ----------------
class HarvestIn(BaseModel):
    roof_area_m2: float = POS; annual_rain_mm: float = Field(gt=0, le=15000); runoff_coeff: float = Field(gt=0, le=1)
    first_flush_mm: float = Field(default=0, ge=0); efficiency: float = Field(default=0.9, gt=0, le=1)
    monthly_rain_mm: Optional[list[float]] = Field(default=None, min_length=12, max_length=12)
    daily_demand_l: float = Field(default=0, ge=0); tank_l: Optional[float] = Field(default=None, gt=0)


@router.post("/water/harvest")
def harvest(p: HarvestIn):
    out = wr.harvest(p.roof_area_m2, p.annual_rain_mm, p.runoff_coeff, p.first_flush_mm, p.efficiency)
    if p.monthly_rain_mm and p.tank_l:
        out.update(wr.tank_balance(p.roof_area_m2, p.monthly_rain_mm, p.runoff_coeff, p.daily_demand_l, p.tank_l, p.efficiency))
    out["run_id"] = record("water", "Rainwater harvesting", p.model_dump(), out); return out


class RationalIn(BaseModel):
    c: float = Field(gt=0, le=1); intensity_mm_hr: float = POS; area_ha: float = POS


@router.post("/water/rational")
def rational(p: RationalIn):
    out = wr.rational_method(p.c, p.intensity_mm_hr, p.area_ha)
    out["run_id"] = record("water", "Rational method runoff", p.model_dump(), out); return out


class ManningIn(BaseModel):
    shape: Literal["pipe", "trapezoid"]; n: float = Field(gt=0, le=0.2); slope: float = Field(gt=0, le=1)
    diameter_m: Optional[float] = Field(default=None, gt=0); bottom_width_m: Optional[float] = Field(default=None, gt=0)
    depth_m: Optional[float] = Field(default=None, gt=0); side_slope_z: float = Field(default=0, ge=0)


@router.post("/water/manning")
def manning(p: ManningIn):
    if p.shape == "pipe":
        if not p.diameter_m: raise HTTPException(422, "Pipe diameter is required")
        out = wr.manning_pipe_full(p.diameter_m, p.slope, p.n)
    else:
        if not (p.bottom_width_m and p.depth_m): raise HTTPException(422, "Bottom width and depth are required")
        out = wr.manning_trapezoid(p.bottom_width_m, p.depth_m, p.side_slope_z, p.slope, p.n)
    out["run_id"] = record("water", f"Manning flow ({p.shape})", p.model_dump(), out); return out


# ---------------- Environment ----------------
class CarbonItem(BaseModel):
    name: str; quantity_kg: float = POS; factor_kgCO2e_per_kg: float = Field(ge=0, le=50); recycled_pct: float = Field(default=0, ge=0, le=100)


class CarbonIn(BaseModel):
    items: list[CarbonItem] = Field(min_length=1, max_length=20)
    alternative: Optional[list[CarbonItem]] = Field(default=None, max_length=20)


@router.post("/environment/carbon")
def carbon(p: CarbonIn):
    base = en.embodied_carbon([i.model_dump() for i in p.items])
    out = {"base": base}
    if p.alternative:
        alt = en.embodied_carbon([i.model_dump() for i in p.alternative]); out["alternative"] = alt
        out["comparison"] = en.compare_alternatives(base, alt)
    out.update({k: base[k] for k in ("items", "total_kgCO2e", "intensity_kgCO2e_per_kg", "recycled_content_pct", "boundary")})
    out["run_id"] = record("environment", "Embodied carbon", p.model_dump(), out); return out
