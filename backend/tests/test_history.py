"""La semana anterior que ve la IA: señales por ejercicio calculadas por el código."""

from datetime import date

import pytest
from sqlalchemy import select

from app.ai.history import apply_weights, build_previous_week, weight_jump_warnings
from app.ai.routine import RoutineProposal
from app.enums import PlanStatus
from app.models import Routine, SetEntry, WeekPlan, WorkoutSession
from tests.test_weeks import api, crear_semana  # noqa: F401


@pytest.fixture
def semana(api):
    return crear_semana(api, date(2026, 9, 1))  # cerrada


def registrar(api, week_id, dia, ejercicio, reales):
    """Carga lo realizado de un ejercicio: reales = [(reps, kg), ...] en el orden de las series."""
    with api.session() as db:
        week = db.get(WeekPlan, week_id)
        day = next(d for d in week.days if d.day_index == dia)
        session = db.scalar(select(WorkoutSession).where(WorkoutSession.plan_day_id == day.id))
        if session is None:
            session = WorkoutSession(user_id=week.user_id, plan_day_id=day.id)
            db.add(session)
            db.flush()
        plan_ex = next(e for e in day.exercises if e.exercise.name == ejercicio)
        for plan_set, (reps, kg) in zip(plan_ex.sets, reales):
            db.add(SetEntry(
                session_id=session.id, plan_exercise_id=plan_ex.id, plan_set_id=plan_set.id,
                exercise_id=plan_ex.exercise_id, set_number=plan_set.set_number,
                reps=reps, weight_kg=kg,
            ))
        db.commit()


def anterior(api, week_id):
    with api.session() as db:
        routine_id = db.get(WeekPlan, week_id).routine_id
        return build_previous_week(db, routine_id)


def test_sin_semana_cerrada_no_hay_semana_anterior(api):
    crear_semana(api, date(2026, 9, 1), status=PlanStatus.ACTIVE)
    with api.session() as db:
        assert build_previous_week(db, db.scalar(select(Routine.id))) is None


def test_superar_las_repeticiones_es_superó_y_parte_del_peso_real(api, semana):
    # plan del press: 10, 9, 8, 7 reps con 50, 55, 60, 65 kg
    registrar(api, semana, 1, "Press de banca con barra", [(12, 52.5), (11, 57.5), (10, 62.5), (9, 67.5)])

    previa = anterior(api, semana)

    assert previa.has_data
    assert "Press de banca con barra [fuerza] — señal: superó" in previa.text
    assert "plan 10 reps · 50 kg → real 12 reps · 52.5 kg" in previa.text
    assert previa.last_weights["press de banca con barra"] == 67.5


def test_quedar_corto_es_no_llegó(api, semana):
    registrar(api, semana, 1, "Press de banca con barra", [(8, 50), (7, 55), (6, 60), (5, 65)])

    assert "señal: no llegó" in anterior(api, semana).text


def test_hacerlo_como_estaba_es_cumplió(api, semana):
    registrar(api, semana, 1, "Press de banca con barra", [(10, 50), (9, 55), (8, 60), (7, 65)])

    assert "señal: cumplió" in anterior(api, semana).text


def test_un_dato_aislado_no_cambia_la_señal(api, semana):
    # una sola serie por encima de cuatro: no es "superó"
    registrar(api, semana, 1, "Press de banca con barra", [(10, 50), (9, 55), (8, 60), (9, 65)])

    assert "señal: cumplió" in anterior(api, semana).text


def test_un_dia_o_ejercicio_sin_registrar_es_informacion(api, semana):
    registrar(api, semana, 1, "Press de banca con barra", [(10, 50)])

    texto = anterior(api, semana).text

    assert "Día 2 · Pierna A — no hecho (nada registrado)" in texto
    assert "Sentadilla con barra [fuerza] — señal: sin registrar" in texto
    assert "→ sin registrar" in texto


def test_sin_nada_registrado_pide_repetir_la_semana(api, semana):
    previa = anterior(api, semana)

    assert not previa.has_data
    assert "proponé repetir la misma semana" in previa.text


def test_el_esfuerzo_viaja_si_esta_cargado(api, semana):
    registrar(api, semana, 1, "Press de banca con barra", [(10, 50)])
    with api.session() as db:
        entry = db.scalars(select(SetEntry)).first()
        entry.effort = 9
        db.commit()

    assert "esfuerzo 9/10" in anterior(api, semana).text


def propuesta(kg):
    return RoutineProposal.model_validate({
        "days": [{
            "title": "Torso", "exercises": [{
                "name": "Press de banca con barra", "kind": "strength", "region": "upper",
                "direction": "push", "primary_muscle": "chest", "secondary_muscles": [],
                "mechanic": "compound", "equipment": "barbell", "level": "intermedio",
                "rest_seconds": 120, "sets": [{"reps": 8, "target_weight_kg": kg}],
            }],
        }],
    })


def test_avisa_una_subida_de_mas_de_10_por_ciento(api, semana):
    registrar(api, semana, 1, "Press de banca con barra", [(10, 50), (9, 55), (8, 60), (7, 65)])
    previa = anterior(api, semana)

    avisos = weight_jump_warnings(propuesta(80), previa)  # 65 -> 80 kg: más de 10 %

    assert len(avisos) == 1
    assert avisos[0][0] == "R9"
    assert "Press de banca con barra" in avisos[0][1]
    assert weight_jump_warnings(propuesta(70), previa) == []  # 65 -> 70 kg: dentro de 10 %


def test_el_escalon_depende_del_equipo():
    from types import SimpleNamespace

    from app.ai.history import load_step
    from app.enums import ExerciseEquipment as E

    def ej(equipo, nombre="x"):
        return SimpleNamespace(equipment=equipo, name=nombre)

    assert str(load_step(ej(E.BARBELL))) == "2.5"
    assert str(load_step(ej(E.KETTLEBELL))) == "4"
    assert str(load_step(ej(E.MACHINE, "Prensa de piernas"))) == "2.5"
    assert str(load_step(ej(E.MACHINE, "Press de pecho en máquina"))) == "5"
    assert str(load_step(ej(E.CABLE))) == "5"
    assert load_step(ej(E.BODYWEIGHT)) is None


# --- R9 y R28: el peso de un ejercicio superado lo calcula el código (decisión 163) ---


@pytest.mark.parametrize(
    "equipo, nombre, plan_, real_, esperado",
    [
        ("dumbbell", "Hip thrust con mancuerna", (12, 30), (12, 35), "37.5"),
        ("dumbbell", "Sentadilla goblet con mancuerna", (12, 30), (15, 30), "32.5"),
        ("dumbbell", "Zancadas con mancuernas", (10, 18), (10, 23), "25.5"),  # pasa el 10 %: igual sube
        ("dumbbell", "Peso muerto rumano con mancuernas", (10, 25), (8, 30), "30"),  # faltan reps
        ("barbell", "Peso muerto convencional", (5, 140), (6, 140), "145.0"),  # un escalón es < 2 %
        ("cable", "Face pull en polea", (12, 20), (15, 20), "25"),
        ("bodyweight", "Flexiones", (12, 0), (15, 0), None),
        ("machine", "Dominadas asistidas en máquina", (10, 30), (12, 30), None),  # más peso es más ayuda
    ],
)
def test_el_peso_de_un_ejercicio_superado(equipo, nombre, plan_, real_, esperado):
    from decimal import Decimal
    from types import SimpleNamespace

    from app.ai.history import suggested_raise
    from app.enums import ExerciseEquipment

    def serie(reps, **peso):
        return SimpleNamespace(reps=reps, duration_seconds=None, duration_minutes=None, **peso)

    pares = [
        (serie(plan_[0], target_weight_kg=Decimal(plan_[1])), serie(real_[0], weight_kg=Decimal(real_[1])))
    ] * 3
    resultado = suggested_raise(SimpleNamespace(equipment=ExerciseEquipment(equipo), name=nombre), pares)
    assert (resultado and str(resultado[0])) == esperado


PRESS = "Press de banca con barra"


def pesos(previa, efecto, ia=(1, 1, 1, 1), nombre=PRESS, dia=1):
    """Los pesos con los que queda el press (plan: 50, 55, 60 y 65 kg) si la IA escribió `ia`."""
    rutina = propuesta(1)
    ejercicio = rutina.days[0].exercises[0]
    ejercicio.name = nombre
    ejercicio.sets = [ejercicio.sets[0].model_copy(update={"target_weight_kg": kg}) for kg in ia]
    rutina.days = [rutina.days[0].model_copy(update={"exercises": []})] * (dia - 1) + rutina.days
    previa.has_note = True
    final = apply_weights(rutina, previa, efecto)
    return [s.target_weight_kg for s in final.days[-1].exercises[0].sets]


PLAN = [50, 55, 60, 65]


@pytest.mark.parametrize(
    "reales, normal, cansancio",
    [
        # superó: sube un escalón desde lo levantado; con cansancio queda en lo levantado
        ([(12, 50), (11, 55), (10, 60), (9, 65)], [52.5, 57.5, 62.5, 67.5], PLAN),
        # subió la carga sin llegar a las repeticiones: queda en lo levantado
        ([(8, 52.5), (7, 57.5), (6, 62.5), (5, 67.5)], [52.5, 57.5, 62.5, 67.5], [52.5, 57.5, 62.5, 67.5]),
        # cumplió: igual
        ([(10, 50), (9, 55), (8, 60), (7, 65)], PLAN, PLAN),
        # no llegó: igual; con cansancio baja un escalón (R36)
        ([(8, 50), (7, 55), (6, 60), (5, 65)], PLAN, [47.5, 52.5, 57.5, 62.5]),
        # no llegó y ya había bajado más que un escalón: con cansancio, lo que levantó
        ([(8, 45), (7, 50), (6, 52), (5, 54)], PLAN, [39, 44, 49, 54]),
        # sin registrar
        ([], PLAN, PLAN),
    ],
)
def test_el_codigo_pone_los_pesos_segun_la_señal_y_el_comentario(api, semana, reales, normal, cansancio):
    registrar(api, semana, 1, PRESS, reales)
    previa = anterior(api, semana)

    assert pesos(previa, "ninguno") == normal
    assert pesos(previa, "cansancio") == cansancio


def test_con_dolor_la_ia_puede_bajar_pero_no_subir(api, semana):
    registrar(api, semana, 1, PRESS, [(12, 50), (11, 55), (10, 60), (9, 65)])
    previa = anterior(api, semana)

    assert pesos(previa, "dolor", ia=(30, 55, 80, None)) == [30, 55, 60, 65]


def test_sin_comentario_no_hay_cansancio_que_valga(api, semana):
    registrar(api, semana, 1, PRESS, [(8, 50), (7, 55), (6, 60), (5, 65)])
    previa = anterior(api, semana)

    final = apply_weights(propuesta(1), previa, "cansancio")

    assert previa.has_note is False
    assert final.days[0].exercises[0].sets[0].target_weight_kg == 50


def test_ejercicio_nuevo_de_otro_dia_o_con_mas_series(api, semana):
    previa = anterior(api, semana)

    assert pesos(previa, "ninguno", ia=(33,), nombre="Remo con barra inventado") == [33]  # nuevo: el de la IA
    assert pesos(previa, "ninguno", dia=4) == PLAN  # cambió de día
    assert pesos(previa, "ninguno", ia=(1,) * 5) == [*PLAN, 65]  # una serie más


def test_un_escalon_no_avisa_aunque_pase_el_10_por_ciento(api, semana):
    registrar(api, semana, 1, "Press de banca con barra", [(12, 20)] * 4)

    assert weight_jump_warnings(propuesta(22.5), anterior(api, semana)) == []
    assert len(weight_jump_warnings(propuesta(25), anterior(api, semana))) == 1
