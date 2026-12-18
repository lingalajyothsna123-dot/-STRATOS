import math, pytest
from app.services import concrete, geotech, transport, water, environment


def test_concrete_mix_design_m25_matches_hand_calc():
    r = concrete.mix_design("M25", "moderate", 20, 50, "II")
    assert r["target_mean_strength_MPa"] == pytest.approx(31.6)
    assert r["water_kg_m3"] == pytest.approx(186)
    assert r["cement_kg_m3"] == pytest.approx(372)          # 186 / 0.50
    vol = r["cement_kg_m3"] / 3150 + r["water_kg_m3"] / 1000 + r["fine_aggregate_kg_m3"] / 2650 + r["coarse_aggregate_kg_m3"] / 2700 + 0.01
    assert vol == pytest.approx(1.0, abs=1e-9)               # absolute-volume closure


def test_concrete_slump_correction_and_min_cement():
    r = concrete.mix_design("M20", "extreme", 20, 100, "II")
    assert r["water_kg_m3"] == pytest.approx(186 * 1.06)
    assert r["cement_kg_m3"] >= 360


def test_abrams_fit_recovers_parameters():
    pts = [(w, 96.5 / 4 ** w) for w in (0.35, 0.45, 0.55, 0.65)]
    f = concrete.fit_abrams(pts)
    assert f["A"] == pytest.approx(96.5, rel=1e-6) and f["B"] == pytest.approx(4, rel=1e-6) and f["r2"] > 0.9999
    with pytest.raises(ValueError): concrete.fit_abrams(pts[:2])


def test_moisture_content():
    assert geotech.moisture_content(20, 120, 100)["moisture_content_pct"] == pytest.approx(25)  # 20 g water / 80 g soil
    with pytest.raises(ValueError): geotech.moisture_content(20, 100, 120)


def test_atterberg_and_flow_curve():
    assert geotech.atterberg(45, 22, 30)["plasticity_index"] == 23
    ll = geotech.liquid_limit_flow([10, 25, 40], [50 + (-20 * math.log10(n / 25)) for n in (10, 25, 40)])
    assert ll["liquid_limit_pct"] == pytest.approx(50, abs=1e-6)


def test_sieve_d_values_and_uscs():
    s = geotech.sieve_analysis([4.75, 2.0, 0.85, 0.425, 0.25, 0.15, 0.075], [0, 10, 20, 20, 20, 20, 8])
    assert 0 < s["D10_mm"] < s["D30_mm"] < s["D60_mm"]
    assert geotech.uscs(2, 80, cu=8, cc=1.5)["symbol"] == "SW"       # sand-dominated, well graded
    assert geotech.uscs(2, 20, cu=8, cc=1.5)["symbol"] == "GW"       # gravel-dominated, well graded
    assert geotech.uscs(2, 20, cu=2, cc=0.5)["symbol"] == "GP"
    assert geotech.uscs(70, ll=60, pi=40)["symbol"] == "CH"
    assert geotech.uscs(70, ll=30, pi=5)["symbol"] == "ML"
    assert geotech.uscs(70, ll=35, pi=15)["symbol"] == "CL"


def test_aashto_sn_roundtrip_and_monotonic():
    a = transport.required_sn(2e6, -1.645, 0.45, 1.7, 50)
    b = transport.required_sn(2e7, -1.645, 0.45, 1.7, 50)
    assert b > a
    assert transport._log_w18(a, -1.645, .45, 1.7, 50 * transport.PSI_PER_MPA) == pytest.approx(math.log10(2e6), abs=1e-6)
    assert transport.required_sn(5e6, -1.645, .45, 1.7, 100) < transport.required_sn(5e6, -1.645, .45, 1.7, 30)


def test_design_traffic_irc_form():
    r = transport.design_traffic_msa(1000, 5, 15, 3.5, 0.75)
    gf = (1.05 ** 15 - 1) / 0.05
    assert r["design_esal"] == pytest.approx(365 * gf * 1000 * 0.75 * 3.5)
    assert transport.design_traffic_msa(1000, 0, 10, 1, 1)["design_esal"] == pytest.approx(365 * 10 * 1000)


def test_water_formulas():
    assert water.harvest(100, 1000, 0.8, 0, 1.0)["collectable_litres"] == pytest.approx(80000)
    assert water.rational_method(0.5, 100, 10)["peak_flow_m3_s"] == pytest.approx(0.5 * 100 * 10 / 360)
    p = water.manning_pipe_full(0.6, 0.005, 0.013)
    assert p["velocity_m_s"] == pytest.approx((0.15 ** (2 / 3)) * math.sqrt(0.005) / 0.013)
    assert p["discharge_m3_s"] == pytest.approx(p["velocity_m_s"] * math.pi * 0.09)
    t = water.tank_balance(100, [100] * 12, 0.8, 500, 20000)
    assert 0 <= t["reliability_pct"] <= 100


def test_carbon():
    r = environment.embodied_carbon([{"name": "a", "quantity_kg": 1000, "factor_kgCO2e_per_kg": 0.1, "recycled_pct": 50},
                                     {"name": "b", "quantity_kg": 100, "factor_kgCO2e_per_kg": 1.5}])
    assert r["total_kgCO2e"] == pytest.approx(250)
    assert r["recycled_content_pct"] == pytest.approx(500 / 1100 * 100)
