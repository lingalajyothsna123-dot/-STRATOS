# STRATOS - presentation content (12 slides, about 10 minutes)

**1. Title** - STRATOS: Advanced 3D Civil Engineering Research and Simulation Platform. Name, guide, college.
**2. Problem** - Civil topics are taught separately; tools are costly or opaque. Students need one transparent, interactive lab.
**3. Objectives** - Visualise, calculate, compare, record, report. Ten modules, one platform.
**4. Architecture** - Show the diagram from `documentation/diagrams/architecture.md`. React + Three.js front end, FastAPI services, SQLite, scikit-learn, ReportLab.
**5. Demo: 3D Studio** - Open the building, click a column, hide slabs, explode the view. Switch to bridge and road.
**6. Demo: Structural Lab** - Simply supported beam with UDL. Show M = wL^2/8 on screen versus the diagram. Show the stress-coloured 3D beam.
**7. Validation** - 43 automated tests; beam results match closed-form formulas within 0.1-0.3 %. Mention the AASHTO round-trip test.
**8. Materials and Concrete Lab** - Reference vs user vs experimental badges. Mix design M25. Enter your own cube results and fit the strength curve (only if you have real data).
**9. Soil, Pavement and Water** - Sieve analysis to USCS; pavement SN check; rainwater tank reliability.
**10. Sustainability and AI** - Embodied carbon base vs alternative. Explain honestly what each model was trained on.
**11. Reports and limitations** - Show a PDF report. State clearly: educational, not certified; library carbon factors indicative; soil ML synthetic.
**12. Conclusion and future work** - Frames/trusses, RC design to IS 456, slope stability, deployment. Questions.

## Likely examiner questions (prepare answers)
* How did you validate the beam solver? (Closed-form comparisons in `tests/test_structural.py`.)
* Why is the soil classifier trained on synthetic data? (No licensed real dataset bundled; it demonstrates the workflow and says so.)
* What are the assumptions of Euler buckling? (Slender, elastic, ideal end conditions; slenderness check is shown.)
* What does w/c control? (Paste porosity and therefore strength and durability.)
* Can this be used for design? (No. It is an educational simulation.)
