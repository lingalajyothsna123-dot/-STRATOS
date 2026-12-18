import csv, io, json
from pathlib import Path
from typing import Literal, Optional
from fastapi import APIRouter, HTTPException
from fastapi.responses import Response
from pydantic import BaseModel, Field
from ..database import conn, get_run, now
from ..reports import build_pdf

router = APIRouter()
MAT_FILE = Path(__file__).resolve().parent.parent / "data" / "materials.json"


@router.get("/materials")
def materials():
    ref = json.loads(MAT_FILE.read_text())
    with conn() as c:
        custom = [dict(r) for r in c.execute("SELECT * FROM custom_materials ORDER BY id DESC")]
    user = [{"id": f"custom-{r['id']}", "name": r["name"], "category": r["category"], "density_kg_m3": r["density"], "compressive_MPa": r["compressive"],
             "tensile_MPa": r["tensile"], "youngs_modulus_GPa": r["youngs"], "unit_cost": r["unit_cost"], "cost_unit": r["cost_unit"],
             "description": r["notes"], "source": "Entered by user", "data_type": r["data_type"], "embodied_carbon_kgCO2e_per_kg": None,
             "recycled_content_pct": None} for r in custom]
    return {"note": ref["_note"], "materials": ref["materials"] + user}


class CustomMat(BaseModel):
    name: str = Field(min_length=1, max_length=60)
    category: Literal["concrete", "steel", "bricks", "timber", "recycled", "other"] = "other"
    data_type: Literal["user_input", "experimental"] = "user_input"
    density: Optional[float] = Field(default=None, gt=0, le=25000); compressive: Optional[float] = Field(default=None, gt=0, le=2000)
    tensile: Optional[float] = Field(default=None, gt=0, le=2000); youngs: Optional[float] = Field(default=None, gt=0, le=1000)
    unit_cost: Optional[float] = Field(default=None, ge=0); cost_unit: str = ""; notes: str = ""


@router.post("/materials/custom", status_code=201)
def add_material(p: CustomMat):
    with conn() as c:
        cur = c.execute("INSERT INTO custom_materials(created,name,category,density,compressive,tensile,youngs,unit_cost,cost_unit,data_type,notes) VALUES(?,?,?,?,?,?,?,?,?,?,?)",
                        (now(), p.name, p.category, p.density, p.compressive, p.tensile, p.youngs, p.unit_cost, p.cost_unit, p.data_type, p.notes))
        return {"id": f"custom-{cur.lastrowid}"}


@router.delete("/materials/custom/{mid}")
def del_material(mid: int):
    with conn() as c: c.execute("DELETE FROM custom_materials WHERE id=?", (mid,))
    return {"deleted": mid}


class CostItem(BaseModel):
    name: str; quantity: float = Field(gt=0); unit_cost: float = Field(ge=0); unit: str = ""


@router.post("/materials/cost")
def cost(items: list[CostItem]):
    if not items: raise HTTPException(422, "Add at least one item")
    rows = [{**i.model_dump(), "total": i.quantity * i.unit_cost} for i in items]
    return {"items": rows, "grand_total": sum(r["total"] for r in rows), "note": "Costs are entirely user-entered; STRATOS holds no price data."}


@router.get("/history")
def history(module: Optional[str] = None, limit: int = 100):
    q, a = "SELECT id, created, module, title FROM history", []
    if module: q += " WHERE module=?"; a.append(module)
    with conn() as c: return [dict(r) for r in c.execute(q + " ORDER BY id DESC LIMIT ?", (*a, min(limit, 500)))]


@router.get("/history/export.csv")
def export_csv():
    with conn() as c: rows = c.execute("SELECT id, created, module, title, inputs, results FROM history ORDER BY id DESC").fetchall()
    buf = io.StringIO(); w = csv.writer(buf); w.writerow(["id", "created_utc", "module", "title", "inputs_json", "headline_results"])
    for r in rows:
        res = json.loads(r["results"])
        head = {k: v for k, v in res.items() if isinstance(v, (int, float, str, bool)) and k != "run_id"}
        w.writerow([r["id"], r["created"], r["module"], r["title"], r["inputs"], json.dumps(head)])
    return Response(buf.getvalue(), media_type="text/csv", headers={"Content-Disposition": "attachment; filename=stratos_history.csv"})


@router.get("/history/{rid}")
def run(rid: int):
    r = get_run(rid)
    if not r: raise HTTPException(404, "Run not found")
    return r


@router.delete("/history/{rid}")
def delete_run(rid: int):
    with conn() as c: c.execute("DELETE FROM history WHERE id=?", (rid,))
    return {"deleted": rid}


@router.get("/reports/{rid}/pdf")
def report(rid: int, project: str = "", author: str = ""):
    r = get_run(rid)
    if not r: raise HTTPException(404, "Run not found")
    return Response(build_pdf(r, project, author), media_type="application/pdf", headers={"Content-Disposition": f"attachment; filename=stratos_report_{rid}.pdf"})


@router.get("/stats")
def stats():
    with conn() as c:
        by = {r[0]: r[1] for r in c.execute("SELECT module, COUNT(*) FROM history GROUP BY module")}
        total = c.execute("SELECT COUNT(*) FROM history").fetchone()[0]
        exp = c.execute("SELECT COUNT(*) FROM experiments").fetchone()[0]
        cm = c.execute("SELECT COUNT(*) FROM custom_materials").fetchone()[0]
        recent = [dict(r) for r in c.execute("SELECT id, created, module, title FROM history ORDER BY id DESC LIMIT 6")]
    n_ref = len(json.loads(MAT_FILE.read_text())["materials"])
    return {"simulations": total, "by_module": by, "materials": n_ref + cm, "experiments": exp, "recent": recent}
