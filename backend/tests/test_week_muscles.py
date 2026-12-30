"""Series hechas por grupo muscular en la última semana, para el radar de Estadísticas."""

from datetime import date

from app.enums import PlanStatus
from tests.test_weeks import api, crear_semana, fuerza  # noqa: F401  (fixture y ayudantes)


def musculos(api):
    respuesta = api.get("/weeks/muscles")
    assert respuesta.status_code == 200
    return respuesta.json()


def series(cuerpo):
    return {m["muscle"]: m["sets"] for m in cuerpo["muscles"]}


def hacer_press(api, semana, cuantas):
    """Marca como hechas las primeras series del press de banca del día 1."""
    dia = api.get(f"/weeks/{semana}/days/1").json()["exercises"]
    press = next(e for e in dia if e["name"] == "Press de banca con barra")
    for s in press["sets"][:cuantas]:
        api.post(f"/weeks/{semana}/days/1/sets/{s['id']}/done")


def test_sin_semanas_responde_404(api):
    assert api.get("/weeks/muscles").status_code == 404


def test_cuenta_solo_las_series_hechas_de_los_seis_grupos_grandes(api):
    semana = crear_semana(api, date(2026, 9, 1), status=PlanStatus.ACTIVE)
    hacer_press(api, semana, 3)
    # La plancha (core) y la cinta (cardio) no son grupos grandes: no entran.
    plancha = next(
        e for e in api.get(f"/weeks/{semana}/days/1").json()["exercises"] if e["name"] == "Plancha"
    )
    api.post(f"/weeks/{semana}/days/1/sets/{plancha['sets'][0]['id']}/done")

    cuerpo = musculos(api)

    assert cuerpo["week_id"] == semana
    assert cuerpo["minimum"] == 10
    assert [m["muscle"] for m in cuerpo["muscles"]] == [
        "chest", "back", "shoulders", "quadriceps", "hamstrings", "glutes",
    ]
    assert series(cuerpo) == {
        "chest": 3, "back": 0, "shoulders": 0, "quadriceps": 0, "hamstrings": 0, "glutes": 0,
    }
    assert cuerpo["has_previous"] is False
    assert all(m["previous_sets"] is None for m in cuerpo["muscles"])
    # Los complementos van aparte (para el mapa muscular): la plancha cuenta como core.
    assert {m["muscle"]: m["sets"] for m in cuerpo["others"]} == {
        "biceps": 0, "triceps": 0, "calves": 0, "core": 1, "adductors": 0, "forearm": 0, "tibialis": 0,
    }


def test_el_pecho_se_cuenta_tambien_por_partes_segun_el_catalogo(api):
    semana = crear_semana(api, date(2026, 9, 1), status=PlanStatus.ACTIVE)
    hacer_press(api, semana, 3)

    cuerpo = musculos(api)

    # El press de banca está etiquetado como pecho bajo; el pecho alto queda en cero.
    assert {m["muscle"]: m["sets"] for m in cuerpo["details"]} == {
        "chest_upper": 0, "chest_lower": 3, "delt_front": 0, "delt_side": 0, "delt_rear": 0,
        "back_lats": 0, "back_mid": 0, "back_low": 0, "glute_max": 0, "glute_med": 0,
        "triceps_long": 0, "triceps_side": 0, "calf_gastro": 0, "calf_soleus": 0,
    }


def test_las_partes_finas_del_catalogo_son_las_aprobadas():
    from app.ai.catalog import load_catalog

    etiquetados = {e.id: e.detail_muscles for e in load_catalog() if e.detail_muscles}

    def con(parte):
        return {i for i, d in etiquetados.items() if d == [parte]}

    assert con("chest_upper") == {
        "press_inclinado_barra", "press_inclinado_mancuernas", "press_inclinado_maquina", "flexiones_declinadas",
        "press_inclinado_smith", "cruce_poleas_abajo_arriba",
    }
    assert len(con("chest_lower")) == 11
    assert con("delt_front") == {
        "press_hombros_barra", "press_hombros_mancuernas", "press_hombros_maquina", "press_arnold",
        "elevaciones_frontales_mancuernas", "press_hombros_smith", "press_hombros_polea", "elevaciones_frontales_polea",
    }
    assert con("delt_side") == {
        "elevaciones_laterales_mancuernas", "elevaciones_laterales_polea", "elevaciones_laterales_banda",
        "elevaciones_laterales_maquina", "remo_menton_barra_z",
    }
    assert con("delt_rear") == {"pajaros_mancuernas", "pajaros_maquina", "pajaros_polea", "face_pull"}
    assert con("back_lats") == {
        "jalon_pecho_polea", "jalon_agarre_neutro", "dominadas", "dominadas_asistidas", "dominadas_negativas",
        "pullover_polea", "pullover_mancuerna", "jalon_pecho_supino", "dominadas_supinas",
    }
    assert len(con("back_mid")) == 13  # los 11 remos y los 2 encogimientos
    assert con("back_low") == {"hiperextensiones_banco", "superman_suelo"}
    assert len(con("glute_max")) == 9
    assert con("glute_med") == {"abduccion_cadera_maquina", "abduccion_cadera_polea", "caminata_lateral_banda"}
    assert con("triceps_long") == {
        "extension_triceps_sobre_cabeza", "press_frances_barra_z", "extension_triceps_nuca_polea_baja_barra",
        "extension_triceps_nuca_polea_baja_cuerda", "extension_triceps_adelante_polea_alta_cuerda",
    }
    assert len(con("triceps_side")) == 9
    assert len(con("calf_gastro")) == 5
    assert con("calf_soleus") == {"elevacion_talones_sentado_maquina"}
    assert len(etiquetados) == 90
    # Cada parte pertenece a su músculo; el cruce de poleas queda sin etiqueta a propósito.
    musculo = {"chest_upper": "chest", "chest_lower": "chest", "delt_front": "shoulders", "delt_side": "shoulders", "delt_rear": "shoulders",
        "back_lats": "back", "back_mid": "back", "back_low": "back",
        "glute_max": "glutes", "glute_med": "glutes",
        "triceps_long": "triceps", "triceps_side": "triceps", "calf_gastro": "calves", "calf_soleus": "calves",
    }
    assert all(
        musculo[parte] == e.primary_muscle.value for e in load_catalog() for parte in e.detail_muscles
    )
    assert "cruce_poleas" not in etiquetados


def test_compara_con_la_semana_cerrada_anterior_de_la_rutina(api):
    primera = crear_semana(api, date(2026, 9, 1), status=PlanStatus.ACTIVE)
    hacer_press(api, primera, 4)
    api.post(f"/weeks/{primera}/close", json={})
    segunda = crear_semana(api, date(2026, 9, 8), status=PlanStatus.ACTIVE)
    hacer_press(api, segunda, 2)

    cuerpo = musculos(api)

    assert cuerpo["week_id"] == segunda
    assert cuerpo["number"] == 2
    assert cuerpo["has_previous"] is True
    pecho = next(m for m in cuerpo["muscles"] if m["muscle"] == "chest")
    assert (pecho["sets"], pecho["previous_sets"]) == (2, 4)


def test_sin_semana_activa_usa_la_ultima_cerrada(api):
    primera = crear_semana(api, date(2026, 9, 1), status=PlanStatus.ACTIVE)
    hacer_press(api, primera, 1)
    api.post(f"/weeks/{primera}/close", json={})
    segunda = crear_semana(api, date(2026, 9, 8), status=PlanStatus.ACTIVE)
    hacer_press(api, segunda, 3)
    api.post(f"/weeks/{segunda}/close", json={})

    cuerpo = musculos(api)

    assert cuerpo["week_id"] == segunda
    assert cuerpo["status"] == "closed"
    assert series(cuerpo)["chest"] == 3


def test_no_mezcla_las_series_de_otro_usuario(api):
    crear_semana(api, date(2026, 9, 1), status=PlanStatus.ACTIVE, email="otro@example.com")

    assert api.get("/weeks/muscles").status_code == 404
