# STRATOS - Advanced 3D Civil Engineering Research & Simulation Platform

STRATOS is an educational web application that works like a virtual civil engineering laboratory. It has ten working modules, a FastAPI + SQLite backend, interactive 3D scenes, saved history, PDF reports and CSV export.

> **Educational use only.** STRATOS uses simplified textbook and code-based methods. It is **not** a certified structural, geotechnical or pavement design tool, and nothing it produces is a safety assessment. It never invents experimental results: measurements appear only if you enter them.

## Modules

| # | Module | What works |
|---|---|---|
| 1 | 3D Infrastructure Studio | RC-frame building, girder bridge, cable-stayed bridge, road cross-section. Rotate/zoom/pan, click to select, per-group visibility, exploded view, parametric size |
| 2 | Structural Engineering Lab | Simply supported and cantilever beams, point and partial-UDL loads, rectangular/circular/I sections. Shear, moment, deflection, stress diagrams, stress-coloured 3D beam. Euler column buckling |
| 3 | Construction Material Research | Library (concrete, steel, bricks, timber, recycled) with search, filters, comparison charts, custom materials, user-priced cost estimate |
| 4 | Concrete Research Lab | IS 10262-style mix design, mix comparison, experimental data log, Abrams curve fitted to *your* measurements |
| 5 | Geotechnical Engineering Lab | Moisture content, Casagrande flow curve, Atterberg limits, plasticity chart, sieve analysis (D10/D30/D60, Cu, Cc), USCS classification |
| 6 | Transportation Engineering | Traffic projection, design traffic (IRC:37 form), AASHTO-93 required structural number, layer check and cross-section |
| 7 | Water Resources Engineering | Rainwater harvesting with monthly tank balance, rational-method runoff, Manning pipe/channel flow |
| 8 | Environmental & Sustainable | Cradle-to-gate embodied carbon from quantities x factors, recycled content, base-vs-alternative comparison |
| 9 | AI Research Lab | Soil class model, concrete strength model, road-image classifier you train on your own dataset. Every result states its training data |
| 10 | Research & Analytics | Run history, charts, per-run PDF report, CSV export |

## Install the tools (Windows, one time)

1. **Python 3.10 or newer** - https://www.python.org/downloads/ . On the first installer screen tick **Add python.exe to PATH**.
2. **Node.js 18 or newer (LTS)** - https://nodejs.org/
3. **VS Code** - https://code.visualstudio.com/
4. Check in PowerShell: `python --version`, `node --version`, `npm --version`

## Run it (VS Code + PowerShell)

1. Unzip `STRATOS_COMPLETE_PROJECT.zip` (for example to `C:\Projects\STRATOS`).
2. In VS Code: **File > Open Folder...** and choose the `STRATOS` folder. Open a terminal with **Terminal > New Terminal** (PowerShell).
3. Allow scripts for this terminal session only:
   ```powershell
   Set-ExecutionPolicy -Scope Process -ExecutionPolicy Bypass
   ```
4. First-time setup (takes a few minutes, needs internet):
   ```powershell
   .\setup.ps1
   ```
5. Start everything:
   ```powershell
   .\start.ps1
   ```
   Two PowerShell windows open (backend and frontend) and your browser opens at **http://localhost:5173**. The interactive API documentation is at **http://localhost:8000/docs**.
6. Stop the app by closing those two windows (or pressing Ctrl+C in each).

### Run the steps by hand (if the scripts do not work)

```powershell
# Terminal 1 - backend
cd backend
python -m venv .venv
.\.venv\Scripts\Activate.ps1
pip install -r requirements.txt
uvicorn app.main:app --reload --port 8000

# Terminal 2 - frontend
cd frontend
npm install
npm run dev
```

### Run the tests

```powershell
.\test.ps1
```
or `cd backend; .\.venv\Scripts\python.exe -m pytest -v` and `cd frontend; npm test`.

## Using the AI modules

* **Soil and strength models** train automatically on first use (a few seconds).
* **Strength model data:** by default it trains on *synthetic* data and says so. To use the real UCI dataset (Yeh, 1998) run, from `backend`:
  `.\.venv\Scripts\pip install xlrd openpyxl` then `.\.venv\Scripts\python.exe scripts\fetch_uci_concrete.py`, and delete `backend\app\models_cache\strength.joblib`.
* **Road images:** download a public dataset (for example RDD2022 or SDNET2018), arrange it as `dataset\good\*.jpg`, `dataset\cracked\*.jpg`, enter the folder path on the AI Research Lab page and press **Train model**.

## Troubleshooting

| Problem | Fix |
|---|---|
| `running scripts is disabled` | Run the `Set-ExecutionPolicy -Scope Process ...` line above in the same terminal |
| `python` is not recognised | Reinstall Python with *Add to PATH* ticked, then open a new terminal |
| Page shows "Cannot reach the STRATOS backend" | The backend window must be running on port 8000 |
| Port already in use | Close old STRATOS windows, or change the port in `frontend/vite.config.ts` and the uvicorn command |
| Blank 3D view | Update your graphics driver; use Chrome or Edge; make sure hardware acceleration is on |

## Project layout

```
STRATOS/
  backend/   app/{routes,services,database.py,reports.py,data}  tests/  scripts/  requirements.txt
  frontend/  src/{components,pages,three,services,test}  package.json
  documentation/  diagrams/  "project report"/  presentation/
  setup.ps1  start.ps1  test.ps1
```

## Honest limitations

* Beam theory is linear-elastic Euler-Bernoulli; no shear deformation, self-weight or second-order effects unless you enter them.
* Concrete mix design follows the structure of IS 10262:2019 with the principal tables, without admixtures or fly-ash adjustments. Trial mixes are always required.
* Library embodied-carbon factors are indicative. Costs are never supplied: you enter your own prices.
* Soil ML is trained on synthetic samples labelled by the rule engine, so it demonstrates the workflow, not real-soil accuracy.
* Layer coefficients for pavements are user inputs with commonly quoted AASHTO starting values.

 
## Live Demo

- **Frontend:** https://stratos-web-dttz.onrender.com
- **Backend API:** https://stratos-api-2l28.onrender.com
- **API Documentation:** https://stratos-api-2l28.onrender.com/docs
