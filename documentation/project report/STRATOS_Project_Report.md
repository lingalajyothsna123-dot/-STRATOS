# STRATOS: Advanced 3D Civil Engineering Research and Simulation Platform

**Final-Year Major Project Report**

Submitted by: [Student name] | Roll number: [Roll no.] | Programme: [Programme] | College: [College name]
Guide: [Guide name] | Academic year: [Year]

---

## Declaration and acknowledgement
[Add the declaration and acknowledgement required by your college. Placeholders in square brackets must be completed by you.]

## Abstract
Civil engineering students learn structures, materials, soils, pavements and water systems in separate courses and rarely see them together in one interactive environment. STRATOS is a web-based virtual laboratory that combines ten modules: a 3D infrastructure studio, beam and column analysis, a material library, concrete mix design, geotechnical index tests, pavement design, water-resources calculations, embodied-carbon analysis, machine-learning tools and a reporting system. It uses a React/TypeScript front end with Three.js, and a Python FastAPI back end with NumPy, SciPy, scikit-learn and SQLite. Calculations follow recognised formulas in SI units and are validated against independent closed-form solutions through 43 automated tests. Every dataset is labelled as reference, user input, experimental or theoretical, and the system never fabricates laboratory results. STRATOS is an educational tool and is not a certified design system.

## 1. Introduction
### 1.1 Background
Engineering education depends on understanding how formulas translate into behaviour. Interactive visualisation helps, but commercial packages are costly and hide their methods, while static textbooks cannot respond to changed inputs.
### 1.2 Problem statement
There is no single, transparent, low-cost environment where a student can explore structural behaviour, materials, soils, pavements and water together and keep a record of the work.
### 1.3 Objectives
1. Build an interactive 3D explorer for common infrastructure.
2. Implement correct, validated beam and column calculations.
3. Provide a material library that separates reference, user and experimental data.
4. Support concrete mix proportioning and management of lab measurements.
5. Process soil index tests and classify soils by USCS.
6. Compute traffic loading and check a flexible pavement section.
7. Estimate rainwater harvesting, runoff and channel flow.
8. Estimate embodied carbon with stated boundaries.
9. Demonstrate machine learning with honest statements of its data.
10. Persist history and generate PDF and CSV outputs.
### 1.4 Scope and limitations
Educational use only. See Section 9.

## 2. Literature and theoretical background
* **Beam theory.** Euler-Bernoulli bending gives M(x) from equilibrium, curvature = M/EI, and deflection by double integration (Hibbeler; Gere and Goodno).
* **Column buckling.** Euler's critical load Pcr = pi^2 EI/(KL)^2 applies to slender columns.
* **Concrete mix design.** IS 10262:2019 proportions a mix from target strength, water-cement ratio, water content and aggregate volumes using the absolute-volume method. Abrams' law relates strength to water-cement ratio.
* **Soil classification.** The Unified Soil Classification System (ASTM D2487; IS 1498) uses grain-size distribution, plasticity chart and gradation coefficients.
* **Pavement design.** AASHTO (1993) relates traffic, reliability, serviceability and subgrade stiffness to a structural number; IRC:37 gives the design-traffic expression for Indian roads.
* **Hydrology and hydraulics.** The rational method Q = CiA/360 and Manning's equation (Chow).
* **Embodied carbon.** Quantity x emission factor, with an explicit life-cycle boundary (EN 15978; ICE database).
* **Machine learning.** Random forests and gradient boosting (Pedregosa et al., 2011); concrete strength modelling on the UCI dataset (Yeh, 1998).

## 3. System analysis
### 3.1 Functional requirements
FR1 View and manipulate 3D models. FR2 Analyse beams/columns. FR3 Browse, filter, compare and extend materials. FR4 Design mixes and record lab data. FR5 Classify soils. FR6 Design pavements. FR7 Compute water quantities. FR8 Compute embodied carbon. FR9 Train and use ML models. FR10 Save runs and export reports.
### 3.2 Non-functional requirements
Runs on an ordinary Windows laptop; responsive layout; validated inputs with clear error messages; calculations traceable to cited formulas; no fabricated results.
### 3.3 Feasibility
All technologies are open source. No paid services or GPUs are needed.

## 4. System design
Architecture, data model and request flow are in `documentation/diagrams/architecture.md`. The design separates pure calculation services from web routes and the database, which makes each formula independently testable. The interface uses a dark navy glass style with cyan and blue accents.

## 5. Implementation
### 5.1 Technology stack
Frontend: React 18, TypeScript, Vite, Tailwind CSS, React Router, Recharts, Three.js, React Three Fiber, Drei, Lucide. Backend: Python, FastAPI, NumPy, SciPy, pandas, scikit-learn, ReportLab, matplotlib, SQLite.
### 5.2 Modules and formulas
**Structural.** For a simply supported beam with load w (N/m) over length L: Mmax = wL^2/8, Vmax = wL/2, delta = 5wL^4/(384EI). The service builds V(x) and M(x) by superposition for any set of point and partial-UDL loads, then integrates M/EI twice with trapezoidal quadrature, applying y(0) = y(L) = 0 (simply supported) or y(0) = theta(0) = 0 (cantilever). Bending stress sigma = Mc/I. Section properties are computed for rectangular, circular and I sections.
**Concrete.** Target strength f'ck = fck + 1.65s. Water content starts from the IS 10262 value for the chosen aggregate size and increases 3 % per 25 mm of slump above 50 mm. Cement = water/(w/c) subject to code minimums. Aggregate volume = 1 - air - cement - water volumes, split into fine and coarse using the tabulated coarse fraction adjusted for w/c. Measured strengths are fitted to f = A/B^(w/c) by log-linear regression.
**Geotechnical.** w = Mw/Ms; liquid limit from the flow curve at 25 blows; PI = LL - PL; D-values by log-linear interpolation; Cu = D60/D10, Cc = D30^2/(D10 D60); USCS decision tree including the A-line PI = 0.73(LL - 20).
**Transportation.** N = 365[(1+r)^n - 1]/r x A x D x F. The AASHTO-93 equation is solved for SN by Brent's method; the provided SN is the sum of a_i D_i m_i.
**Water.** V = A R C eta; monthly tank balance with capacity cap; Q = CiA/360; V = (1/n) R^(2/3) S^(1/2).
**Environment.** E = sum(m_i f_i) with a cradle-to-gate boundary and mass-weighted recycled content.
**AI.** (a) Random forest for USCS group trained on synthetic rule-labelled samples; (b) gradient boosting for concrete strength, trained on the UCI dataset when supplied and otherwise on labelled synthetic data; (c) random forest on hand-crafted image features (grey histogram, gradient-direction histogram, edge density) for road condition, trained on a user-supplied dataset.
### 5.3 User interface
Sidebar navigation to ten modules, tooltips for technical terms, loading indicators, empty states, field-level error messages, and badges for data provenance.
### 5.4 Reports
ReportLab produces a PDF containing project information, inputs, formulas, results, charts, assumptions, limitations and references.

## 6. Testing and validation
Summarised in `documentation/testing.md`: 29 backend and 14 frontend automated tests. Beam results match textbook closed-form solutions within 0.1-0.3 %. Mix design satisfies absolute-volume closure. The AASHTO solution reproduces the target traffic when substituted back.

## 7. Results and discussion
[Insert screenshots of each module here. Use your own runs and describe them.]
[If you perform laboratory tests, enter them in the Concrete Lab and discuss the fitted Abrams curve. Do not report laboratory results you did not obtain.]
The AI results must be discussed with the data source stated: the soil model reproduces the rule-based classifier and therefore demonstrates the workflow; the strength model's accuracy is meaningful only on the real UCI data; the road classifier's accuracy depends on the dataset you provide.

## 8. Conclusion and future scope
STRATOS meets its objectives as a transparent educational laboratory. Future work: frame and truss analysis by the direct stiffness method, reinforced-concrete section design to IS 456, slope stability, consolidation settlement, saved 3D scenes, user accounts, and deployment with a PostgreSQL database.

## 9. Limitations and safety statement
STRATOS is an academic simulation. It does not replace code-compliant design by a qualified engineer, does not consider load combinations, partial safety factors, second-order effects, seismic or wind action, and must not be used for construction decisions. Library carbon factors are indicative. Soil ML uses synthetic labels.

## References
1. IS 456:2000, Plain and Reinforced Concrete - Code of Practice. Bureau of Indian Standards.
2. IS 10262:2019, Concrete Mix Proportioning - Guidelines. Bureau of Indian Standards.
3. IS 800:2007, General Construction in Steel - Code of Practice. Bureau of Indian Standards.
4. IS 1498:1970, Classification and Identification of Soils for General Engineering Purposes. Bureau of Indian Standards.
5. ASTM D2487, Standard Practice for Classification of Soils for Engineering Purposes (Unified Soil Classification System).
6. AASHTO, Guide for Design of Pavement Structures, 1993.
7. IRC:37-2018, Guidelines for the Design of Flexible Pavements. Indian Roads Congress.
8. Hibbeler, R. C., Mechanics of Materials. Pearson.
9. Gere, J. M. and Goodno, B. J., Mechanics of Materials. Cengage.
10. Das, B. M., Principles of Geotechnical Engineering. Cengage.
11. Chow, V. T., Open-Channel Hydraulics. McGraw-Hill.
12. Abrams, D. A., Design of Concrete Mixtures, Bulletin 1, Structural Materials Research Laboratory, Lewis Institute, 1918.
13. Hammond, G. and Jones, C., Inventory of Carbon and Energy (ICE).
14. Yeh, I-C., Modeling of strength of high-performance concrete using artificial neural networks, Cement and Concrete Research 28(12), 1998.
15. Pedregosa, F. et al., Scikit-learn: Machine Learning in Python, Journal of Machine Learning Research 12, 2011.
16. Dorafshan, S., Thomas, R. J., Maguire, M., SDNET2018: An annotated image dataset for non-contact concrete crack detection, Data in Brief 21, 2018.
17. Arya, D. et al., RDD2022: A multi-national image dataset for automatic road damage detection, arXiv:2209.08538, 2022.
