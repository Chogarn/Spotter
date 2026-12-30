"""La rutina manual: la arma la persona, sin objetivo ni nivel (decisiones 160, 162 y 164)."""

from app.ai.catalog import load_catalog
from app.enums import Goal, Level
from app.models import AiCall, PlanProposal, Routine, WeekPlan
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
    return {"days": [{"exercises": d} for d in dias], **cambios}


def completa(**cambios):
    dia = [item(i) for i in SEIS]
    return pedido(dia, dia, dia, **cambios)


def test_los_ids_de_la_prueba_existen():
    assert set(SEIS) <= set(IDS)


def crear(api, cuerpo):
    respuesta = api.post("/proposals/manual", json=cuerpo)
    assert respuesta.status_code == 201, respuesta.json()
    return respuesta.json()


def test_el_catalogo_trae_todos_los_ejercicios(api):
    catalogo = api.get("/exercises/catalog").json()

    assert {e["id"] for e in catalogo} == set(IDS)
    mancuernas = next(e for e in catalogo if e["id"] == "press_banca_mancuernas")
    assert mancuernas["mechanic"] == "compound"
    assert mancuernas["weight_step"] == 2.5 and mancuernas["how_to"]
    assert all(e["weight_step"] is None for e in catalogo if e["equipment"] == "bodyweight")


def test_guardarla_crea_la_semana_en_un_solo_paso_y_sin_ia(api):
    con_perfil(api)

    cuerpo = crear(api, completa())

    assert (cuerpo["manual"], cuerpo["status"], cuerpo["week_number"]) == (True, "accepted", 1)
    assert (cuerpo["goal"], cuerpo["level"], cuerpo["split"], cuerpo["warnings"]) == (None, None, None, [])
    assert contar(api, AiCall) == 0
    assert contar(api, Routine) == 1 and contar(api, WeekPlan) == 1
    primero = cuerpo["routine"]["days"][0]["exercises"][0]
    assert primero["primary_muscle"] == "chest" and primero["execution_notes"]
    assert [s["reps"] for s in primero["sets"]] == [10, 10, 10]
    assert primero["sets"][0]["target_weight_kg"] == 20
    assert len(api.get(f"/weeks/{cuerpo['week_id']}/days/1").json()["exercises"]) == 6
    assert api.get("/proposals/pending").status_code == 404


def test_la_rutina_queda_sin_objetivo_ni_nivel(api):
    con_perfil(api)
    creada = crear(api, completa())

    en_lista = api.get("/routines").json()[0]
    detalle = api.get(f"/routines/{creada['routine_id']}").json()

    assert en_lista["name"].startswith("Rutina manual · desde el ") and en_lista["manual"] is True
    for rutina_ in (en_lista, detalle):
        assert (rutina_["goal"], rutina_["level"], rutina_["days_per_week"]) == (None, None, 3)
    ejercicio = api.get("/exercises").json()
    if ejercicio:  # la evolución también se lee sin objetivo
        assert api.get(f"/exercises/{ejercicio[0]['id']}/history").json()["points"][0]["goal"] is None


def test_va_de_1_a_7_dias_y_con_cualquier_ejercicio(api):
    con_perfil(api)
    avanzado = next(c.id for c in load_catalog() if c.level.value == "avanzado")
    for dias in (1, 7):
        creada = crear(api, pedido(*[[item(avanzado)]] * dias))
        assert len(api.get(f"/weeks/{creada['week_id']}").json()["days"]) == dias
        cerrar(api, creada["week_id"])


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
    malos = {
        "día vacío": pedido(dia, dia, []),
        "sin días": pedido(),
        "ocho días": pedido(*[dia] * 8),
        "repetido en el día": pedido(dia, dia, dia + dia),
        "fuera del catálogo": pedido(dia, dia, [item("inventado")]),
                "demasiadas repeticiones": pedido(dia, dia, [item("prensa_piernas", amount=51)]),
    }
    for nombre, cuerpo in malos.items():
        assert api.post("/proposals/manual", json=cuerpo).status_code == 422, nombre
    assert contar(api, PlanProposal) == 0


def test_sin_perfil_o_con_una_semana_activa_no_se_puede(api):
    assert api.post("/proposals/manual", json=completa()).status_code == 409
    con_perfil(api)
    crear(api, completa())
    assert api.post("/proposals/manual", json=completa()).status_code == 409
    assert contar(api, Routine) == 1 and contar(api, PlanProposal) == 1


def cerrar(api, semana):
    assert api.post(f"/weeks/{semana}/close", json={}).status_code == 200


def propia_cerrada(api):
    """Una rutina propia aceptada y con su primera semana cerrada."""
    con_perfil(api)
    aceptada = crear(api, completa())
    cerrar(api, aceptada["week_id"])
    return aceptada


def como_pedido(copia, **cambios):
    dias = [[{k: v for k, v in e.items() if k != "done"} for e in d] for d in copia["days"]]
    return pedido(*dias, routine_id=copia["routine_id"], **cambios)


def test_la_ia_no_propone_la_semana_de_una_rutina_propia(api, entorno, monkeypatch):
    aceptada = propia_cerrada(api)
    falso = usar_gemini(monkeypatch, rutina())

    respuesta = api.post("/proposals/generate", json={"routine_id": aceptada["routine_id"], "days": 3})

    assert respuesta.status_code == 409 and "la armaste vos" in respuesta.json()["detail"]
    assert falso.prompts == [] and contar(api, AiCall) == 0
    assert api.get("/routines").json()[0]["manual"] is True
    assert api.get(f"/weeks/{aceptada['week_id']}").json()["manual"] is True


def test_la_semana_siguiente_copia_la_anterior_con_el_peso_levantado(api):
    con_perfil(api)
    aceptada = crear(api, completa())
    base = f"/weeks/{aceptada['week_id']}/days/1"
    banca = api.get(base).json()["exercises"][0]
    # Dos series con 22,5 y una con 25: arranca en el peso de más series, no en el máximo.
    for serie, (reps, kilos) in zip(banca["sets"], [(12, 22.5), (12, 22.5), (8, 25)], strict=True):
        guardada = api.put(f"{base}/sets/{serie['id']}", json={"reps": reps, "weight_kg": kilos})
        assert guardada.status_code == 200
    cerrar(api, aceptada["week_id"])

    copia = api.get(f"/routines/{aceptada['routine_id']}/next-week").json()

    assert copia["week_number"] == 2
    assert [[e["catalog_id"] for e in d] for d in copia["days"]] == [SEIS] * 3
    dia1, dia2 = copia["days"][0][0], copia["days"][1][0]
    assert (dia1["sets"], dia1["amount"], dia1["weight_kg"], dia1["rest_seconds"]) == (3, 10, 22.5, 90)
    assert [(s["reps"], s["weight_kg"]) for s in dia1["done"]] == [(12, 22.5), (12, 22.5), (8, 25)]
    # El Día 2 no se hizo: queda lo planificado.
    assert dia2["weight_kg"] == 20 and dia2["done"] == [None] * 3
    assert contar(api, PlanProposal) == 1  # pedir la copia no guarda nada


def test_la_semana_2_queda_en_la_misma_rutina_y_sin_ia(api):
    aceptada = propia_cerrada(api)
    copia = api.get(f"/routines/{aceptada['routine_id']}/next-week").json()
    copia["days"][1][0]["weight_kg"] = 22.5
    fuera = copia["days"][2].pop()

    segunda = crear(api, como_pedido(copia))

    assert (segunda["manual"], segunda["kind"], segunda["week_number"]) == (True, "week_close", 2)
    assert segunda["routine_id"] == aceptada["routine_id"]
    dia2 = api.get(f"/weeks/{segunda['week_id']}/days/2").json()
    assert float(dia2["exercises"][0]["sets"][0]["target_weight_kg"]) == 22.5
    dia3 = api.get(f"/weeks/{segunda['week_id']}/days/3").json()
    assert IDS[fuera["catalog_id"]].name not in [e["name"] for e in dia3["exercises"]]
    assert contar(api, Routine) == 1 and contar(api, AiCall) == 0

    cerrar(api, segunda["week_id"])  # y sigue siendo propia en la semana 3
    assert api.get(f"/routines/{aceptada['routine_id']}/next-week").json()["week_number"] == 3


def test_la_semana_siguiente_puede_tener_otra_cantidad_de_dias(api):
    aceptada = propia_cerrada(api)
    copia = api.get(f"/routines/{aceptada['routine_id']}/next-week").json()

    crear(api, como_pedido({**copia, "days": copia["days"] + copia["days"][:1]}))

    assert api.get("/routines").json()[0]["days_per_week"] == 4


def test_una_rutina_manual_de_antes_conserva_su_objetivo_y_su_nivel(api):
    aceptada = propia_cerrada(api)
    with api.session() as db:
        vieja = db.get(Routine, aceptada["routine_id"])
        vieja.goal, vieja.level = Goal.FUERZA, Level.AVANZADO
        db.commit()
    copia = api.get(f"/routines/{aceptada['routine_id']}/next-week").json()

    segunda = crear(api, como_pedido(copia))

    assert (segunda["goal"], segunda["level"]) == ("fuerza", "avanzado")


def test_no_se_puede_copiar_ni_continuar_lo_que_no_corresponde(api):
    con_perfil(api)
    aceptada = crear(api, completa())
    ruta = f"/routines/{aceptada['routine_id']}/next-week"
    assert api.get(ruta).status_code == 409  # la semana sigue activa
    cerrar(api, aceptada["week_id"])
    copia = api.get(ruta).json()

    assert api.post("/proposals/manual", json=completa(routine_id=9999)).status_code == 404
    assert api.get("/routines/9999/next-week").status_code == 404

    otra = crear(api, completa())  # una rutina más nueva: la anterior terminó
    cerrar(api, otra["week_id"])
    assert api.get(ruta).status_code == 409
    assert api.post("/proposals/manual", json=como_pedido(copia)).status_code == 409


def test_una_rutina_de_la_ia_no_se_continua_a_mano(api, entorno, monkeypatch):
    con_perfil(api)
    usar_gemini(monkeypatch, rutina())
    pid = api.post("/proposals/generate", json={"goal": "masa", "level": "principiante", "days": 3}).json()["id"]
    aceptada = api.post(f"/proposals/{pid}/accept").json()
    cerrar(api, aceptada["week_id"])

    assert api.get("/routines").json()[0]["manual"] is False
    assert api.get(f"/routines/{aceptada['routine_id']}/next-week").status_code == 409
    pedida = completa(routine_id=aceptada["routine_id"])
    assert api.post("/proposals/manual", json=pedida).status_code == 409
