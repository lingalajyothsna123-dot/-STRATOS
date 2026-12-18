import io
import pytest
from fastapi.testclient import TestClient
from PIL import Image, ImageDraw
from app.main import app


@pytest.fixture(scope="module")
def client():
    with TestClient(app) as c: yield c


BEAM = {"support": "simply_supported", "span_m": 6, "loads": [{"kind": "udl", "magnitude": 10}],
        "material": {"material_id": "steel-e250"}, "section": {"shape": "rectangular", "b_mm": 200, "h_mm": 400}}


def test_health(client): assert client.get("/api/health").json()["status"] == "ok"


def test_beam_values_and_units(client):
    r = client.post("/api/structural/beam", json=BEAM).json()
    assert r["max_moment_kNm"] == pytest.approx(45, rel=1e-3) and r["max_shear_kN"] == pytest.approx(30, rel=1e-3)
    I = 0.2 * 0.4 ** 3 / 12
    assert r["max_deflection_mm"] == pytest.approx(5 * 10e3 * 6 ** 4 / (384 * 200e9 * I) * 1e3, rel=3e-3)
    assert len(r["series"]["x_m"]) <= 260 and r["run_id"] > 0


def test_beam_validation(client):
    bad = {**BEAM, "span_m": -2}
    assert client.post("/api/structural/beam", json=bad).status_code == 422
    assert client.post("/api/structural/beam", json={**BEAM, "material": {"material_id": "timber-teak"}}).status_code == 422
    pt = {**BEAM, "loads": [{"kind": "point", "magnitude": 5, "position_m": 99}]}
    r = client.post("/api/structural/beam", json=pt); assert r.status_code == 422 and "span" in r.json()["detail"].lower()


def test_column(client):
    r = client.post("/api/structural/column", json={"length_m": 4, "axial_load_kN": 100, "end_condition": "pinned_pinned",
                    "material": {"material_id": "steel-e250"}, "section": {"shape": "circular", "b_mm": 100}}).json()
    assert r["critical_load_kN"] == pytest.approx(3.14159 ** 2 * 200e9 * 3.14159 * 0.1 ** 4 / 64 / 16 / 1e3, rel=1e-3)


def test_materials_and_custom(client):
    m = client.get("/api/materials").json()["materials"]
    assert any(x["id"] == "concrete-m25" for x in m)
    client.post("/api/materials/custom", json={"name": "Lab mix X", "category": "concrete", "data_type": "experimental", "compressive": 31.2})
    assert any(x["name"] == "Lab mix X" and x["data_type"] == "experimental" for x in client.get("/api/materials").json()["materials"])


def test_concrete_flow_and_fit(client):
    r = client.post("/api/concrete/mix-design", json={"grade": "M30", "exposure": "severe"}).json()
    assert r["water_cement_ratio"] <= 0.45 + 1e-9
    assert client.get("/api/concrete/fit").status_code == 422     # no data yet: explicit error, not fake numbers
    for wc, f in [(0.4, 96.5 / 4 ** .4), (0.5, 96.5 / 4 ** .5), (0.6, 96.5 / 4 ** .6)]:
        assert client.post("/api/concrete/experiments", json={"mix_name": "t", "wc_ratio": wc, "age_days": 28, "strength_mpa": f}).status_code == 201
    fit = client.get("/api/concrete/fit?wc_target=0.45").json()
    assert fit["A"] == pytest.approx(96.5, rel=1e-4)


def test_geotech_endpoints(client):
    assert client.post("/api/geotech/moisture", json={"can_g": 20, "wet_g": 120, "dry_g": 100}).json()["moisture_content_pct"] == pytest.approx(25)
    s = client.post("/api/geotech/sieve", json={"sieves_mm": [4.75, 2, 0.425, 0.15, 0.075], "retained_g": [10, 30, 40, 15, 5],
                                                 "liquid_limit": 30, "plasticity_index": 10}).json()
    assert s["classification"]["symbol"].startswith("S")


def test_pavement_and_water_and_carbon(client):
    p = client.post("/api/transport/pavement", json={"initial_cvpd": 800, "growth_pct": 5, "design_life_yr": 15, "vdf": 3.5, "lane_dist": 0.75,
        "reliability_pct": 90, "subgrade_mr_mpa": 50, "layers": [{"name": "AC", "thickness_mm": 100, "layer_coeff": 0.44},
        {"name": "Base", "thickness_mm": 200, "layer_coeff": 0.14, "drainage_coeff": 1.0}]}).json()
    assert p["required_sn"] > 0 and p["provided_sn"] == pytest.approx(0.44 * 100 / 25.4 + 0.14 * 200 / 25.4)
    h = client.post("/api/water/harvest", json={"roof_area_m2": 100, "annual_rain_mm": 1000, "runoff_coeff": 0.8, "efficiency": 1}).json()
    assert h["collectable_litres"] == pytest.approx(80000)
    c = client.post("/api/environment/carbon", json={"items": [{"name": "x", "quantity_kg": 100, "factor_kgCO2e_per_kg": 2}]}).json()
    assert c["total_kgCO2e"] == 200


def test_history_pdf_csv(client):
    run = client.post("/api/structural/beam", json=BEAM).json()["run_id"]
    pdf = client.get(f"/api/reports/{run}/pdf?project=Demo")
    assert pdf.status_code == 200 and pdf.content[:4] == b"%PDF" and len(pdf.content) > 5000
    assert "stratos_history" in client.get("/api/history/export.csv").headers["content-disposition"]
    assert client.get("/api/history/999999").status_code == 404
    assert client.get("/api/stats").json()["simulations"] >= 1


def test_ai_endpoints_and_labels(client):
    s = client.post("/api/ai/soil", json={"fines_pct": 70, "gravel_pct": 0, "liquid_limit": 60, "plasticity_index": 35}).json()
    assert s["prediction"] == "CH" and "SYNTHETIC" in s["model"]["data_source"]
    st = client.post("/api/ai/strength", json={"cement": 350, "water": 180, "coarse_agg": 950, "fine_agg": 750, "age": 28}).json()
    assert 15 < st["predicted_strength_MPa"] < 80 and "data_source" in st["model"]
    assert client.post("/api/ai/road/classify", files={"file": ("a.png", b"junk", "image/png")}).status_code == 422


def test_road_classifier_pipeline(client, tmp_path):
    import random
    random.seed(1)
    for cls in ("good", "cracked"):
        (tmp_path / cls).mkdir()
        for i in range(25):
            im = Image.new("L", (160, 160), random.randint(100, 140)); d = ImageDraw.Draw(im)
            if cls == "cracked":
                for _ in range(4):
                    d.line([(random.randint(0, 160), 0), (random.randint(0, 160), 160)], fill=20, width=2)
            im.save(tmp_path / cls / f"{i}.png")
    meta = client.post("/api/ai/road/train", json={"folder": str(tmp_path)}).json()
    assert meta["accuracy"] > 0.8
    buf = io.BytesIO(); im = Image.new("L", (160, 160), 120); ImageDraw.Draw(im).line([(10, 0), (150, 160)], fill=20, width=2); im.save(buf, "PNG")
    r = client.post("/api/ai/road/classify", files={"file": ("x.png", buf.getvalue(), "image/png")}).json()
    assert r["prediction"] in ("good", "cracked")
    assert client.post("/api/ai/road/classify", files={"file": ("x.png", b"not an image", "image/png")}).status_code == 422
