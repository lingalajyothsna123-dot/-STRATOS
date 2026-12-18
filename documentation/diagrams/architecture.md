# STRATOS architecture

```mermaid
flowchart LR
  subgraph Browser [React + Vite + TypeScript]
    UI[Pages and UI kit] --> API[services/api.ts]
    UI --> R3F[Three.js / React Three Fiber scenes]
    UI --> Charts[Recharts]
  end
  API -- /api proxy --> FastAPI
  subgraph Server [FastAPI]
    FastAPI --> Routes[routes: calc, data, ai]
    Routes --> Services[services: structural, concrete, geotech, transport, water, environment, ml]
    Routes --> DB[(SQLite)]
    Routes --> Reports[ReportLab + matplotlib PDF]
    Services --> Models[(scikit-learn models cache)]
  end
```

## Data model

```mermaid
erDiagram
  history { int id PK
    text created
    text module
    text title
    text inputs
    text results }
  experiments { int id PK
    text mix_name
    real wc_ratio
    int age_days
    real strength_mpa
    text notes }
  custom_materials { int id PK
    text name
    text category
    text data_type
    real density
    real compressive
    real youngs }
```

## Request flow (structural beam)

```mermaid
sequenceDiagram
  User->>Page: Press "Analyse beam"
  Page->>API: POST /api/structural/beam
  API->>Validation: Pydantic checks ranges and types
  API->>Service: analyse_beam (SI units)
  Service-->>API: V(x), M(x), deflection, stress
  API->>SQLite: save run
  API-->>Page: results + run_id
  Page->>User: diagrams, 3D beam, PDF link (/api/reports/{id}/pdf)
```

## Design decisions

* **Services are pure Python** with no web or database code, so every formula is unit-testable.
* **Units:** the API accepts engineer-friendly units (kN, kN/m, mm, MPa), converts to SI inside the services (N, m, Pa), and returns display units.
* **Provenance:** every data item carries a type - reference, user input, experimental or theoretical - shown as a badge in the UI and recorded in reports.
* **Errors:** `ValueError` from a service becomes HTTP 422 with a plain-language message; Pydantic validation errors are formatted field by field in the UI.
* **Performance:** each page is lazy-loaded; 3D code loads only on the pages that use it; models train once and are cached.
