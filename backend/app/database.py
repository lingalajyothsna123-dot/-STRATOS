import json, sqlite3, os
from datetime import datetime, timezone
from pathlib import Path

DB_PATH = Path(os.environ.get("STRATOS_DB", Path(__file__).resolve().parent.parent / "stratos.db"))


def conn():
    c = sqlite3.connect(DB_PATH)
    c.row_factory = sqlite3.Row
    return c


def init_db():
    with conn() as c:
        c.executescript("""
        CREATE TABLE IF NOT EXISTS history(id INTEGER PRIMARY KEY AUTOINCREMENT, created TEXT, module TEXT, title TEXT, inputs TEXT, results TEXT);
        CREATE TABLE IF NOT EXISTS experiments(id INTEGER PRIMARY KEY AUTOINCREMENT, created TEXT, mix_name TEXT, wc_ratio REAL,
            cement REAL, water REAL, age_days INTEGER, strength_mpa REAL, notes TEXT);
        CREATE TABLE IF NOT EXISTS custom_materials(id INTEGER PRIMARY KEY AUTOINCREMENT, created TEXT, name TEXT, category TEXT,
            density REAL, compressive REAL, tensile REAL, youngs REAL, unit_cost REAL, cost_unit TEXT, data_type TEXT, notes TEXT);
        """)


def now():
    return datetime.now(timezone.utc).isoformat(timespec="seconds")


def record(module: str, title: str, inputs: dict, results: dict) -> int:
    with conn() as c:
        cur = c.execute("INSERT INTO history(created,module,title,inputs,results) VALUES(?,?,?,?,?)",
                        (now(), module, title, json.dumps(inputs), json.dumps(results)))
        return cur.lastrowid


def get_run(run_id: int):
    with conn() as c:
        r = c.execute("SELECT * FROM history WHERE id=?", (run_id,)).fetchone()
    if not r: return None
    d = dict(r); d["inputs"] = json.loads(d["inputs"]); d["results"] = json.loads(d["results"]); return d
