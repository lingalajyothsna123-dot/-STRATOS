"""PDF report generation (ReportLab + matplotlib) - formulas, assumptions, limitations and references per module."""
import io
import matplotlib
matplotlib.use("Agg")
import matplotlib.pyplot as plt
from reportlab.lib import colors
from reportlab.lib.pagesizes import A4
from reportlab.lib.styles import getSampleStyleSheet
from reportlab.lib.units import mm
from reportlab.platypus import SimpleDocTemplate, Paragraph, Spacer, Table, TableStyle, Image, PageBreak

DISCLAIMER = ("EDUCATIONAL USE ONLY. STRATOS results are simplified academic simulations. They are not certified structural, "
              "geotechnical or pavement design calculations and must not be used for construction or safety decisions.")

INFO = {
 "structural": {
  "formulas": ["Simply supported, UDL: Mmax = wL^2/8, Vmax = wL/2, delta = 5wL^4/(384EI)", "Simply supported, central point load: Mmax = PL/4, delta = PL^3/(48EI)",
               "Cantilever, UDL: Mmax = wL^2/2, delta = wL^4/(8EI); end point load: Mmax = PL, delta = PL^3/(3EI)",
               "Bending stress: sigma = M c / I;  Euler buckling: Pcr = pi^2 E I / (K L)^2",
               "General deflection by numerical double integration of M/(EI) with support boundary conditions"],
  "assumptions": ["Linear-elastic, homogeneous, prismatic beam; small deflections", "Euler-Bernoulli theory (shear deformation neglected)", "Self-weight excluded unless entered as a load", "SI units: N, m, Pa"],
  "references": ["Hibbeler, R.C. Mechanics of Materials (beam deflection tables)", "Gere & Goodno, Mechanics of Materials", "IS 800:2007 General Construction in Steel", "IS 456:2000 Plain and Reinforced Concrete"]},
 "concrete": {
  "formulas": ["Target mean strength f'ck = fck + 1.65 s", "Water content from IS 10262 base value (50 mm slump) + 3% per extra 25 mm slump", "Cement = water / (w/c), limited by minimum cement content (IS 456 Table 5)",
               "Aggregate volume = 1 - air - cement volume - water volume; coarse fraction from IS 10262 table, adjusted +/-0.01 per -/+0.05 w/c"],
  "assumptions": ["No admixtures or supplementary cementitious materials", "SSD aggregates", "Specific gravities as entered", "Theoretical proportions only"],
  "references": ["IS 10262:2019 Concrete Mix Proportioning - Guidelines", "IS 456:2000 Plain and Reinforced Concrete", "Abrams, D.A. (1918) Design of Concrete Mixtures"]},
 "geotech": {
  "formulas": ["w = (Mw / Ms) x 100", "PI = LL - PL;  LI = (w - PL)/PI;  A-line: PI = 0.73 (LL - 20)", "Cu = D60/D10;  Cc = D30^2/(D10 D60)", "Flow curve: w = m log10(N) + c;  LL = w at N = 25"],
  "assumptions": ["Simplified USCS decision tree", "D-values by log-linear interpolation of the grading curve"],
  "references": ["ASTM D2487 Unified Soil Classification System", "IS 1498:1970 Classification of soils", "Das, B.M. Principles of Geotechnical Engineering"]},
 "transport": {
  "formulas": ["N = 365 [(1+r)^n - 1]/r x A x D x F", "AASHTO-93: log10 W18 = ZR S0 + 9.36 log10(SN+1) - 0.20 + log10(dPSI/2.7)/(0.40+1094/(SN+1)^5.19) + 2.32 log10 MR - 8.07", "SN = sum(a_i D_i m_i), D in inches"],
  "assumptions": ["Layer and drainage coefficients are user inputs", "Resilient modulus entered in MPa and converted to psi"],
  "references": ["AASHTO Guide for Design of Pavement Structures (1993)", "IRC:37-2018 Guidelines for the Design of Flexible Pavements"]},
 "water": {
  "formulas": ["Harvest V = A x R x C x efficiency", "Rational method Q = C i A / 360", "Manning V = (1/n) R^(2/3) S^(1/2), Q = V A"],
  "assumptions": ["Uniform rainfall and steady flow", "Monthly tank balance with constant daily demand"],
  "references": ["Chow, V.T. Open-Channel Hydraulics", "CPHEEO / BIS guidance on rainwater harvesting", "Subramanya, K. Engineering Hydrology"]},
 "environment": {
  "formulas": ["E = sum(quantity_i x factor_i)", "Intensity = E / total mass"],
  "assumptions": ["Cradle-to-gate (A1-A3) boundary", "Emission factors are indicative and user-editable"],
  "references": ["Hammond & Jones, Inventory of Carbon & Energy (ICE)", "EN 15978 / EN 15804 (life-cycle boundaries)"]},
 "ai": {"formulas": ["scikit-learn Random Forest / Gradient Boosting"], "assumptions": ["Model quality depends entirely on the dataset stated in the results"],
        "references": ["Pedregosa et al. (2011) Scikit-learn", "Yeh, I-C. (1998) Cement and Concrete Research 28(12)"]},
}


def _flatten(d, prefix=""):
    for k, v in d.items():
        key = f"{prefix}{k}"
        if isinstance(v, dict): yield from _flatten(v, key + ".")
        elif isinstance(v, list):
            if v and isinstance(v[0], (int, float)) and len(v) > 12: continue
            if v and isinstance(v[0], dict): continue
            yield key, ", ".join(f"{x:.4g}" if isinstance(x, float) else str(x) for x in v)
        elif v is not None: yield key, f"{v:.5g}" if isinstance(v, float) else str(v)


def _chart_png(run):
    r = run["results"]
    fig = None
    if run["module"] == "structural" and "series" in r:
        s = r["series"]
        fig, ax = plt.subplots(3, 1, figsize=(6, 6), sharex=True)
        for a, key, lab, col in zip(ax, ["shear_kN", "moment_kNm", "deflection_mm"], ["Shear (kN)", "Moment (kN m)", "Deflection (mm)"], ["#0891b2", "#2563eb", "#7c3aed"]):
            a.plot(s["x_m"], s[key], color=col); a.fill_between(s["x_m"], s[key], alpha=.15, color=col); a.set_ylabel(lab); a.grid(alpha=.3)
        ax[-1].set_xlabel("x (m)")
    elif run["module"] == "environment" and "items" in r:
        fig, ax = plt.subplots(figsize=(6, 3)); ax.bar([i["name"] for i in r["items"]], [i["emissions_kgCO2e"] for i in r["items"]], color="#0891b2")
        ax.set_ylabel("kgCO2e")
    elif run["module"] == "water" and "months" in r:
        fig, ax = plt.subplots(figsize=(6, 3)); m = r["months"]
        ax.bar([x["month"] for x in m], [x["inflow_l"] for x in m], color="#2563eb", label="Inflow (L)")
        ax.plot([x["month"] for x in m], [x["demand_l"] for x in m], color="#e11d48", label="Demand (L)"); ax.legend()
    elif run["module"] == "geotech" and "sieves_mm" in r:
        fig, ax = plt.subplots(figsize=(6, 3)); ax.semilogx(r["sieves_mm"], r["percent_passing"], marker="o", color="#2563eb")
        ax.set_xlabel("Sieve size (mm)"); ax.set_ylabel("% passing"); ax.grid(alpha=.3, which="both")
    if fig is None: return None
    fig.tight_layout(); buf = io.BytesIO(); fig.savefig(buf, format="png", dpi=140); plt.close(fig); buf.seek(0); return buf


def build_pdf(run: dict, project: str = "", author: str = "") -> bytes:
    ss = getSampleStyleSheet(); buf = io.BytesIO()
    doc = SimpleDocTemplate(buf, pagesize=A4, leftMargin=18 * mm, rightMargin=18 * mm, topMargin=16 * mm, bottomMargin=16 * mm, title=f"STRATOS - {run['title']}")
    info = INFO.get(run["module"], {"formulas": [], "assumptions": [], "references": []})
    story = [Paragraph("STRATOS Engineering Report", ss["Title"]), Paragraph(run["title"], ss["Heading2"]),
             Paragraph(DISCLAIMER, ss["Italic"]), Spacer(1, 6)]

    def table(rows, widths=(70 * mm, 100 * mm)):
        t = Table([[Paragraph(str(a), ss["BodyText"]), Paragraph(str(b), ss["BodyText"])] for a, b in rows], colWidths=widths)
        t.setStyle(TableStyle([("GRID", (0, 0), (-1, -1), .25, colors.lightgrey), ("BACKGROUND", (0, 0), (0, -1), colors.whitesmoke), ("VALIGN", (0, 0), (-1, -1), "TOP")]))
        return t
    story += [Paragraph("1. Project information", ss["Heading3"]),
              table([("Project", project or "-"), ("Prepared by", author or "-"), ("Module", run["module"]), ("Run ID", run["id"]), ("Generated (UTC)", run["created"])]),
              Paragraph("2. User inputs", ss["Heading3"]), table(list(_flatten(run["inputs"])) or [("-", "-")]),
              Paragraph("3. Calculation formulas", ss["Heading3"])]
    story += [Paragraph(f"&bull; {f}", ss["BodyText"]) for f in info["formulas"]]
    story += [Paragraph("4. Results", ss["Heading3"]), table(list(_flatten(run["results"]))[:80] or [("-", "-")])]
    png = _chart_png(run)
    if png: story += [Paragraph("5. Charts", ss["Heading3"]), Image(png, width=150 * mm, height=(150 if run["module"] == "structural" else 75) * mm)]
    story += [Paragraph("6. Assumptions", ss["Heading3"])] + [Paragraph(f"&bull; {a}", ss["BodyText"]) for a in info["assumptions"]]
    story += [Paragraph("7. Limitations", ss["Heading3"]), Paragraph(DISCLAIMER, ss["BodyText"]),
              Paragraph("Reference values, empirical constants and emission factors may differ from current code editions or project-specific data. "
                        "No laboratory test results are implied unless labelled as user-entered measurements.", ss["BodyText"]),
              Paragraph("8. References", ss["Heading3"])] + [Paragraph(f"&bull; {r}", ss["BodyText"]) for r in info["references"]]
    doc.build(story)
    return buf.getvalue()
