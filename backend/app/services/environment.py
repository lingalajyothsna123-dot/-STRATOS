"""Environmental & Sustainable Engineering - embodied carbon from quantities x factors (user-visible)."""


def embodied_carbon(items: list[dict]):
    """items: name, quantity_kg, factor_kgCO2e_per_kg, recycled_pct (optional). Boundary: cradle-to-gate (A1-A3)."""
    if not items: raise ValueError("Add at least one material")
    rows, total, mass, rec_mass = [], 0.0, 0.0, 0.0
    for it in items:
        q, f = it["quantity_kg"], it["factor_kgCO2e_per_kg"]
        if q <= 0 or f < 0: raise ValueError("Quantity must be positive and factor non-negative")
        e = q * f; total += e; mass += q
        rec_mass += q * (it.get("recycled_pct") or 0) / 100
        rows.append({"name": it["name"], "quantity_kg": q, "factor": f, "emissions_kgCO2e": e})
    for r in rows: r["share_pct"] = r["emissions_kgCO2e"] / total * 100 if total else 0
    return {"items": rows, "total_kgCO2e": total, "total_mass_kg": mass, "intensity_kgCO2e_per_kg": total / mass,
            "recycled_content_pct": rec_mass / mass * 100, "boundary": "Cradle-to-gate (A1-A3); excludes transport, construction, use and end-of-life",
            "equivalent_trees_note": None}


def compare_alternatives(base: dict, alt: dict):
    b, a = base["total_kgCO2e"], alt["total_kgCO2e"]
    return {"base_kgCO2e": b, "alternative_kgCO2e": a, "saving_kgCO2e": b - a, "saving_pct": (b - a) / b * 100 if b else 0}
