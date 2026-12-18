import math
import pytest
from app.services.structural import analyse_beam, section_properties, analyse_column

E = 200e9
A, I, c = section_properties("rectangular", 0.2, 0.4)
L = 6.0


def rel(a, b):
    return abs(a - b) / abs(b)


def test_section_rectangular():
    assert I == pytest.approx(0.2 * 0.4 ** 3 / 12)
    assert c == 0.2


def test_ss_udl():
    w = 10e3
    r = analyse_beam("simply_supported", L, [{"kind": "udl", "magnitude": w}], E, I, c)
    assert rel(r["max_moment_Nm"], w * L ** 2 / 8) < 1e-3
    assert rel(r["max_shear_N"], w * L / 2) < 1e-3
    assert rel(r["max_deflection_m"], 5 * w * L ** 4 / (384 * E * I)) < 2e-3
    assert rel(r["max_bending_stress_Pa"], (w * L ** 2 / 8) * c / I) < 1e-3


def test_ss_point_mid():
    P = 50e3
    r = analyse_beam("simply_supported", L, [{"kind": "point", "magnitude": P, "position": L / 2}], E, I, c)
    assert rel(r["max_moment_Nm"], P * L / 4) < 1e-3
    assert rel(r["max_deflection_m"], P * L ** 3 / (48 * E * I)) < 2e-3


def test_ss_point_offcentre():
    P, a = 40e3, 2.0
    b = L - a
    r = analyse_beam("simply_supported", L, [{"kind": "point", "magnitude": P, "position": a}], E, I, c)
    assert rel(r["max_moment_Nm"], P * a * b / L) < 1e-3
    assert rel(r["reaction_left_N"], P * b / L) < 1e-9
    # exact max deflection for a < b: P a (L^2-a^2)^1.5 / (9 sqrt3 E I L)
    exact = P * a * (L ** 2 - a ** 2) ** 1.5 / (9 * math.sqrt(3) * E * I * L)
    assert rel(r["max_deflection_m"], exact) < 3e-3


def test_cantilever_udl_and_point():
    w, P = 8e3, 20e3
    r = analyse_beam("cantilever", 3.0, [{"kind": "udl", "magnitude": w}], E, I, c)
    assert rel(r["max_moment_Nm"], w * 9 / 2) < 1e-3
    assert rel(r["max_deflection_m"], w * 3 ** 4 / (8 * E * I)) < 2e-3
    r = analyse_beam("cantilever", 3.0, [{"kind": "point", "magnitude": P, "position": 3.0}], E, I, c)
    assert rel(r["max_moment_Nm"], P * 3) < 1e-3
    assert rel(r["max_deflection_m"], P * 27 / (3 * E * I)) < 2e-3


def test_equilibrium_partial_udl():
    r = analyse_beam("simply_supported", L, [{"kind": "udl", "magnitude": 5e3, "position": 1, "end": 4}], E, I, c)
    assert r["reaction_left_N"] + r["reaction_right_N"] == pytest.approx(15e3)
    assert abs(r["shear_N"][-1] + r["reaction_right_N"]) < 50  # V at right end equals -R2


def test_column_euler():
    r = analyse_column(4.0, E, I, A, 250e6, 100e3, "pinned_pinned")
    assert r["euler_critical_load_N"] == pytest.approx(math.pi ** 2 * E * I / 16)
    assert analyse_column(4.0, E, I, A, 250e6, 1, "fixed_free")["effective_length_m"] == 8.0


def test_validation():
    with pytest.raises(ValueError):
        analyse_beam("simply_supported", L, [{"kind": "point", "magnitude": 1, "position": 9}], E, I, c)
    with pytest.raises(ValueError):
        analyse_beam("simply_supported", -1, [{"kind": "udl", "magnitude": 1}], E, I, c)
