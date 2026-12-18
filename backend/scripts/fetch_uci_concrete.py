"""Download the UCI Concrete Compressive Strength dataset (Yeh, 1998) into backend/app/data/concrete_strength.csv.

Run from the backend folder:   .\.venv\Scripts\python.exe scripts\fetch_uci_concrete.py
Needs an internet connection and:  pip install xlrd openpyxl
Source page: https://archive.ics.uci.edu/dataset/165/concrete+compressive+strength
If the automatic download fails, download the file manually and save a CSV with these 9 columns (with header row) as
backend/app/data/concrete_strength.csv:
cement, slag, fly_ash, water, superplasticizer, coarse_agg, fine_agg, age, strength
"""
import io, sys, zipfile, urllib.request
from pathlib import Path
import pandas as pd

URL = "https://archive.ics.uci.edu/static/public/165/concrete+compressive+strength.zip"
OUT = Path(__file__).resolve().parent.parent / "app" / "data" / "concrete_strength.csv"
COLS = ["cement", "slag", "fly_ash", "water", "superplasticizer", "coarse_agg", "fine_agg", "age", "strength"]

try:
    raw = urllib.request.urlopen(URL, timeout=60).read()
    z = zipfile.ZipFile(io.BytesIO(raw))
    name = next(n for n in z.namelist() if n.lower().endswith((".xls", ".xlsx")))
    df = pd.read_excel(io.BytesIO(z.read(name)))
except Exception as exc:  # noqa: BLE001
    sys.exit(f"Download failed: {exc}\nSee the instructions at the top of this file for the manual route.")
df = df.iloc[:, :9]
df.columns = COLS
df.to_csv(OUT, index=False)
print(f"Saved {len(df)} rows to {OUT}. Delete backend/app/models_cache/strength.joblib so the model retrains on it.")
