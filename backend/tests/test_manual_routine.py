"""La rutina que arma la persona (decisión 160)."""

from app.ai.catalog import load_catalog
from app.ai.manual import build_routine, manual_warnings
from app.ai.rules import validate_routine
from app.enums import Goal, Level
from app.models import AiCall, PlanProposal, Routine, WeekPlan
from app.schemas import ManualRoutineIn
from test_proposals import (  # noqa: F401  (fixtures y ayudas del flujo de propuestas)
    api,
    con_perfil,
    contar,
    entorno,
    rutina,
    usar_gemini,
)

SEIS = [
    "press_banca_mancuernas", "remo_mancuerna_un_brazo", "press_hombros_mancuernas",
    "prensa_piernas", "peso_muerto_rumano_mancuernas", "hip_thrust_mancuerna",
]
IDS = {c.id: c for c in load_catalog()}


def item(catalog_id, **cambios):
    return {"catalog_id": catalog_id, "sets": 3, "amount": 10, "weight_kg": 20, "rest_seconds": 90, **cambios}


def pedido(*dias, **cambios):
    return {
        "goal": "masa", "level": "principiante",
        "days": [{"exercises": d} for d in dias], **cambios,
    }


def completa(**cambios):
    dia = [item(i) for i in SEIS]
    return pedido(dia, dia, dia, **cambios)


def test_los_ids_de_la_prueba_existen():
    assert set(SEIS) <= set(IDS)


def test_el_catalogo_trae_solo_el_nivel_de_la_persona_o_menor(api):
    principiante = api.get("/exercises/catalog?level=principiante").json()
    avanzado = api.get("/exercises/catalog?level=avanzado").json()

    assert {IDS[e["id"]].level.value for e in principiante} == {"principiante"}
    assert len(avanzado) == len(IDS)
    mancuernas = next(e for e in principiante if e["id"] == "press_banca_mancuernas")
    assert mancuernas["mechanic"] == "compound"
    assert mancuernas["weight_step"] == 2.5 and mancuernas["how_to"]
    assert all(e["weight_step"] is None for e in avanzado if e["equipment"] == "bodyweight")


def test_se_guarda_como_propuesta_sin_llamar_a_la_ia_ni_tocar_el_plan(api):
    con_perfil(api)

    respuesta = api.post("/proposals/manual", json=completa())

    assert respuesta.status_code == 201
    cuerpo = respuesta.json()
    assert cuerpo["manual"] is True and cuerpo["status"] == "pending"
    assert (cuerpo["goal"], cuerpo["level"], cuerpo["split"]) == ("masa", "principiante", "full_body")
    assert contar(api, AiCall) == 0 and contar(api, WeekPlan) == 0
    primero = cuerpo["routine"]["days"][0]["exercises"][0]
    assert primero["primary_muscle"] == "chest" and primero["execution_notes"]
    assert [s["reps"] for s in primero["sets"]] == [10, 10, 10]
    assert primero["sets"][0]["target_weight_kg"] == 20


def test_al_aceptarla_se_crea_la_rutina_y_la_semana(api):
    con_perfil(api)
    pid = api.post("/proposals/manual", json=completa()).json()["id"]

    aceptada = api.post(f"/proposals/{pid}/accept")

    assert aceptada.status_code == 200 and aceptada.json()["week_number"] == 1
    assert contar(api, Routine) == 1 and contar(api, WeekPlan) == 1
    dia = api.get(f"/weeks/{aceptada.json()['week_id']}/days/1").json()
    assert len(dia["exercises"]) == 6


def test_las_reglas_avisan_pero_no_bloquean(api):
    con_perfil(api)

    cuerpo = api.post(
        "/proposals/manual",
        json=pedido([item("press_banca_mancuernas")], [item("prensa_piernas")], [item("prensa_piernas")]),
    ).json()

    por_regla = {w["rule"]: w["message"] for w in cuerpo["warnings"]}
    assert "espalda" in por_regla["R1"]
    volumen = [w["message"] for w in cuerpo["warnings"] if w["rule"] == "R3"]
    assert len(volumen) == 1  # agrupado, sin repetir los que ya nombra R1
    assert "pecho (3)" in volumen[0] and "espalda" not in volumen[0]
    assert "Peso" not in por_regla  # el peso es opcional
    assert api.post(f"/proposals/{cuerpo['id']}/accept").status_code == 200


def test_los_avisos_van_agrupados_por_tema():
    """Uno por tema, no uno por día o por músculo, y ningún problema de las reglas se pierde."""
    cardio = next(c.id for c in load_catalog() if c.kind.value == "cardio")
    semanas = {
        "un ejercicio por día": [[item(i)] for i in SEIS[:3]],
        "todo junto el día 1": [[item(i, sets=6) for i in SEIS], [item(SEIS[0])], [item(cardio, sets=1, amount=60)]],
        "un músculo muy cargado": [[item(SEIS[0], sets=10), item(SEIS[1])]] * 3,
        "completa": [[item(i) for i in SEIS]] * 3,
    }
    for nombre, dias in semanas.items():
        for goal in Goal:
            pedida = ManualRoutineIn(goal=goal, level="avanzado", days=[{"exercises": d} for d in dias])
            armada = build_routine(pedida.days, pedida.level)
            avisos = manual_warnings(armada, goal, pedida.level)
            original = validate_routine(armada, goal, pedida.level)
            caso = (nombre, goal.value, [a.message for a in avisos])

            esperadas = {i.rule for i in original.errors + original.warnings} - {"Peso"}
            assert {a.rule for a in avisos} == esperadas, caso
            for rule in ("R1", "R17", "R34"):
                assert sum(a.rule == rule for a in avisos) <= 1, caso
            assert len(avisos) <= 8, caso

    corta = build_routine(ManualRoutineIn(goal="masa", level="avanzado", days=[
        {"exercises": d} for d in semanas["un ejercicio por día"]]).days, Level.AVANZADO)
    assert len(manual_warnings(corta, Goal.MASA, Level.AVANZADO)) == 4


def test_el_titulo_del_dia_sale_de_los_musculos(api):
    con_perfil(api)
    cardio = next(c.id for c in load_catalog() if c.kind.value == "cardio" and c.level.value == "principiante")

    dias = api.post(
        "/proposals/manual",
        json=pedido([item("press_banca_mancuernas"), item("remo_mancuerna_un_brazo")], [item(cardio, sets=1, amount=30)], [item("prensa_piernas")]),
    ).json()["routine"]["days"]

    assert [d["title"] for d in dias] == ["Pecho, espalda", "Cardio", "Cuádriceps"]
    serie = dias[1]["exercises"][0]
    assert serie["sets"] == [
        {"reps": None, "duration_minutes": 30, "duration_seconds": None, "target_weight_kg": None}
    ]
    assert serie["rest_seconds"] is None


def test_rechaza_lo_que_no_se_puede_guardar(api):
    con_perfil(api)
    dia = [item("prensa_piernas")]
    avanzado = next(c.id for c in load_catalog() if c.level.value != "principiante")
    malos = {
        "día vacío": pedido(dia, dia, []),
        "dos días": pedido(dia, dia),
        "siete días": pedido(*[dia] * 7),
        "repetido en el día": pedido(dia, dia, dia + dia),
        "fuera del catálogo": pedido(dia, dia, [item("inventado")]),
        "nivel más alto": pedido(dia, dia, [item(avanzado)]),
        "demasiadas repeticiones": pedido(dia, dia, [item("prensa_piernas", amount=51)]),
    }
    for nombre, cuerpo in malos.items():
        assert api.post("/proposals/manual", json=cuerpo).status_code == 422, nombre
    assert contar(api, PlanProposal) == 0


def test_sin_perfil_o_con_una_semana_activa_no_se_puede(api):
    assert api.post("/proposals/manual", json=completa()).status_code == 409
    con_perfil(api)
    pid = api.post("/proposals/manual", json=completa()).json()["id"]
    api.post(f"/proposals/{pid}/accept")
    assert api.post("/proposals/manual", json=completa()).status_code == 409


def test_queda_una_sola_pendiente(api):
    con_perfil(api)
    api.post("/proposals/manual", json=completa())
    segunda = api.post("/proposals/manual", json=completa()).json()["id"]
    assert api.get("/proposals/pending").json()["id"] == segunda


def test_no_se_cambia_con_el_cambio_de_ejercicio_de_la_ia(api):
    con_perfil(api)
    pid = api.post("/proposals/manual", json=completa()).json()["id"]
    cambio = {"from_name": IDS["prensa_piernas"].name, "to_id": "sentadilla_goblet"}
    assert api.post(f"/proposals/{pid}/swap", json=cambio).status_code == 409


def test_la_semana_2_la_propone_la_ia_con_lo_realizado(api, entorno, monkeypatch):
    con_perfil(api)
    pid = api.post("/proposals/manual", json=completa()).json()["id"]
    aceptada = api.post(f"/proposals/{pid}/accept").json()
    assert api.post(f"/weeks/{aceptada['week_id']}/close", json={}).status_code == 200
    falso = usar_gemini(monkeypatch, rutina(), rutina())

    respuesta = api.post(
        "/proposals/generate", json={"routine_id": aceptada["routine_id"], "days": 3}
    )

    assert respuesta.status_code == 201
    assert respuesta.json()["manual"] is False
    assert IDS["press_banca_mancuernas"].name in falso.prompts[0]
