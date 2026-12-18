"""AI Research Lab - scikit-learn models. Every model reports how it was trained so results are never over-claimed."""
from __future__ import annotations
import io
from pathlib import Path
import numpy as np
import pandas as pd
import joblib
from PIL import Image, ImageFilter
from sklearn.ensemble import RandomForestClassifier, GradientBoostingRegressor
from sklearn.metrics import accuracy_score, mean_absolute_error, r2_score
from sklearn.model_selection import train_test_split
from . import geotech

BASE = Path(__file__).resolve().parent.parent
CACHE = BASE / "models_cache"
DATA = BASE / "data"
CACHE.mkdir(exist_ok=True)
SOIL_FEATURES = ["fines_pct", "gravel_pct", "liquid_limit", "plasticity_index", "cu", "cc"]


# ---------- Soil classification (trained on rule-labelled synthetic samples) ----------
def _soil_dataset(n=4000, seed=7):
    rng = np.random.default_rng(seed)
    rows = []
    while len(rows) < n:
        fines = rng.uniform(0, 100); coarse = 100 - fines
        gravel = rng.uniform(0, coarse); ll = rng.uniform(20, 90)
        pi = max(rng.uniform(0, 0.9) * (ll - 15), 0); cu = rng.uniform(1, 25); cc = rng.uniform(0.3, 4)
        try:
            sym = geotech.uscs(fines, 100 - gravel, cu, cc, ll, pi)["symbol"]
        except ValueError:
            continue
        rows.append([fines, gravel, ll, pi, cu, cc, sym])
    return pd.DataFrame(rows, columns=SOIL_FEATURES + ["label"])


def train_soil():
    df = _soil_dataset()
    X, y = df[SOIL_FEATURES], df["label"]
    Xtr, Xte, ytr, yte = train_test_split(X, y, test_size=0.25, random_state=1)
    m = RandomForestClassifier(n_estimators=120, random_state=1, n_jobs=1).fit(Xtr, ytr)
    meta = {"accuracy_vs_rule_labels": float(accuracy_score(yte, m.predict(Xte))), "n_samples": len(df),
            "feature_importance": dict(zip(SOIL_FEATURES, map(float, m.feature_importances_))),
            "data_source": "SYNTHETIC samples labelled by this project's USCS rule engine (not field or laboratory data)",
            "meaning": "Measures how well the model reproduces the rule-based classifier; it is not evidence of accuracy on real soils."}
    joblib.dump((m, meta), CACHE / "soil.joblib")
    return m, meta


def _load(name, trainer):
    p = CACHE / name
    return joblib.load(p) if p.exists() else trainer()


def predict_soil(fines_pct, gravel_pct, ll, pi, cu, cc):
    m, meta = _load("soil.joblib", train_soil)
    x = pd.DataFrame([[fines_pct, gravel_pct, ll, pi, cu, cc]], columns=SOIL_FEATURES)
    proba = m.predict_proba(x)[0]
    top = sorted(zip(m.classes_, proba), key=lambda t: -t[1])[:3]
    return {"prediction": str(top[0][0]), "top3": [{"symbol": str(s), "probability": float(p)} for s, p in top], "model": meta}


# ---------- Concrete strength prediction ----------
STRENGTH_COLS = ["cement", "slag", "fly_ash", "water", "superplasticizer", "coarse_agg", "fine_agg", "age", "strength"]


def _strength_data():
    p = DATA / "concrete_strength.csv"
    if p.exists():
        df = pd.read_csv(p)
        df.columns = STRENGTH_COLS
        return df, "UCI Concrete Compressive Strength dataset (Yeh, 1998) supplied by the user in data/concrete_strength.csv"
    rng = np.random.default_rng(11); n = 1500
    cement = rng.uniform(150, 500, n); slag = rng.uniform(0, 150, n) * (rng.random(n) < .4)
    fly = rng.uniform(0, 120, n) * (rng.random(n) < .4); water = rng.uniform(140, 230, n)
    sp = rng.uniform(0, 12, n); ca = rng.uniform(850, 1100, n); fa = rng.uniform(600, 900, n)
    age = rng.choice([3, 7, 14, 28, 56, 90], n)
    binder = cement + 0.6 * slag + 0.4 * fly
    f28 = 96.5 / 4 ** (water / binder) * 0.95
    strength = f28 * (np.log(age + 1) / np.log(29)) ** 0.8 + rng.normal(0, 2.0, n)
    return pd.DataFrame(dict(zip(STRENGTH_COLS, [cement, slag, fly, water, sp, ca, fa, age, strength]))).clip(lower=0), \
        "SYNTHETIC data from an Abrams-type relation plus noise (placeholder). Run scripts/fetch_uci_concrete.py for the real UCI dataset."


def train_strength():
    df, src = _strength_data()
    X, y = df[STRENGTH_COLS[:-1]], df["strength"]
    Xtr, Xte, ytr, yte = train_test_split(X, y, test_size=0.25, random_state=3)
    m = GradientBoostingRegressor(random_state=3).fit(Xtr, ytr)
    pr = m.predict(Xte)
    meta = {"r2": float(r2_score(yte, pr)), "mae_MPa": float(mean_absolute_error(yte, pr)), "n_samples": len(df), "data_source": src,
            "synthetic": src.startswith("SYNTHETIC"), "ranges": {c: [float(df[c].min()), float(df[c].max())] for c in STRENGTH_COLS[:-1]}}
    joblib.dump((m, meta), CACHE / "strength.joblib")
    return m, meta


def predict_strength(**kw):
    m, meta = _load("strength.joblib", train_strength)
    x = pd.DataFrame([[kw[c] for c in STRENGTH_COLS[:-1]]], columns=STRENGTH_COLS[:-1])
    warn = [f"{c} = {kw[c]} is outside the training range {meta['ranges'][c]}" for c in STRENGTH_COLS[:-1]
            if not meta["ranges"][c][0] <= kw[c] <= meta["ranges"][c][1]]
    return {"predicted_strength_MPa": float(m.predict(x)[0]), "extrapolation_warnings": warn, "model": meta}


# ---------- Road condition image classification (user-supplied labelled dataset) ----------
def image_features(img: Image.Image) -> np.ndarray:
    g = img.convert("L").resize((128, 128))
    a = np.asarray(g, dtype=float) / 255
    hist = np.histogram(a, bins=16, range=(0, 1))[0] / a.size
    e = np.asarray(g.filter(ImageFilter.FIND_EDGES), dtype=float) / 255
    gx, gy = np.gradient(a)
    ang = np.arctan2(gy, gx)[np.hypot(gx, gy) > 0.05]
    ahist = np.histogram(ang, bins=8, range=(-np.pi, np.pi))[0] / max(ang.size, 1)
    return np.concatenate([hist, ahist, [e.mean(), (e > 0.2).mean(), a.std(), (a < 0.25).mean()]])


def train_road(folder: str):
    root = Path(folder)
    if not root.is_dir(): raise ValueError("Dataset folder not found")
    X, y = [], []
    for cls in sorted(p for p in root.iterdir() if p.is_dir()):
        for f in list(cls.glob("*"))[:1500]:
            if f.suffix.lower() in {".jpg", ".jpeg", ".png", ".bmp"}:
                try: X.append(image_features(Image.open(f))); y.append(cls.name)
                except Exception: continue
    if len(set(y)) < 2 or len(y) < 20: raise ValueError("Need >= 2 class sub-folders with at least 20 images in total")
    Xtr, Xte, ytr, yte = train_test_split(np.array(X), y, test_size=0.25, random_state=5, stratify=y)
    m = RandomForestClassifier(n_estimators=150, random_state=5, n_jobs=1).fit(Xtr, ytr)
    meta = {"accuracy": float(accuracy_score(yte, m.predict(Xte))), "classes": sorted(set(y)), "n_images": len(y),
            "data_source": f"User-supplied dataset at {folder}", "features": "grey-level histogram, gradient-direction histogram, edge density (hand-crafted)"}
    joblib.dump((m, meta), CACHE / "road.joblib")
    return meta


def road_status():
    p = CACHE / "road.joblib"
    return {"trained": p.exists(), "model": joblib.load(p)[1] if p.exists() else None}


def classify_road(data: bytes):
    p = CACHE / "road.joblib"
    if not p.exists(): raise ValueError("No road-condition model trained yet. Train one from a labelled image folder first.")
    m, meta = joblib.load(p)
    try: img = Image.open(io.BytesIO(data))
    except Exception: raise ValueError("Uploaded file is not a readable image")
    pr = m.predict_proba([image_features(img)])[0]
    return {"prediction": str(m.classes_[int(np.argmax(pr))]),
            "probabilities": {str(c): float(v) for c, v in zip(m.classes_, pr)}, "model": meta}
