from datetime import datetime, timedelta, timezone

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.ai.gemini import AiConfigError, AiLimitError
from app.ai.generate import (
    ActiveWeekExists,
    AiUpstreamError,
    GenerationFailed,
    GenerationInProgress,
    ProfileMissing,
    generate_proposal,
    save_proposal,
)
from app.ai.catalog import find
from app.ai.changes import compare
from app.ai.history import last_closed_week
from app.ai.manual import ManualError, build_routine
from app.ai.plan_writer import active_week, write_plan
from app.ai.routine import RoutineProposal
from app.ai.rules import allowed_days, estimate_day_minutes, validate_routine
from app.ai.splits import compatible_splits, default_split
from app.ai.swap import SwapError, alternatives, swap
from app.db import get_db
from app.deps import get_current_user
from app.enums import Goal, Level, ProposalKind, ProposalStatus, RoutineSplit
from app.models import PlanProposal, Routine, User
from app.records import manual_routines
from app.routines import create_routine
from app.routers.weeks import current_routine_id, routine_weeks
from app.schemas import (
    AlternativeOut,
    ExerciseChangeOut,
    GenerateIn,
    ManualRoutineIn,
    ProposalChangesOut,
    ProposalOut,
    SetShapeOut,
    SwapIn,
    WarningOut,
)

router = APIRouter(prefix="/proposals", tags=["proposals"])


def to_out(proposal: PlanProposal) -> ProposalOut:
    changes = proposal.proposed_changes
    routine = RoutineProposal.model_validate(changes["routine"])
    return ProposalOut(
        id=proposal.id,
        kind=proposal.kind.value,
        status=proposal.status.value,
        created_at=proposal.created_at,
        routine=routine,
        split=RoutineSplit(changes["split"]) if changes.get("split") else None,
        day_minutes=[round(estimate_day_minutes(day)) for day in routine.days],
        warnings=[WarningOut(**w) for w in changes.get("warnings", [])],
        manual=changes.get("manual", False),
        goal=changes["goal"],
        level=changes["level"],
        routine_id=changes.get("routine_id"),
    )


def get_own_proposal(db: Session, user: User, proposal_id: int) -> PlanProposal:
    proposal = db.get(PlanProposal, proposal_id)
    if proposal is None or proposal.user_id != user.id:
        raise HTTPException(status_code=404, detail="No existe esa propuesta")
    return proposal


def require_allowed_days(level: Level, days: int) -> None:
    permitidos = allowed_days(level)  # decisión 126: de 3 a 6 para todos
    if days not in permitidos:
        raise HTTPException(
            status_code=422,
            detail=f"Con nivel {level.value} se entrena de {permitidos[0]} a {permitidos[-1]} días por semana",
        )


def require_pending(proposal: PlanProposal) -> None:
    if proposal.status != ProposalStatus.PENDING:
        raise HTTPException(status_code=409, detail="Esa propuesta ya fue resuelta")


# Encabezado con el motivo de una generación fallida, para que la pantalla explique cada caso a su
# manera: "ia_no_respondio" (la IA caída, saturada o lenta), "tope_minuto", "tope_dia" y "reglas" (la
# rutina no pasó la validación). El mensaje (`detail`) sigue igual para quien lea la API.
ERROR_CODE = "X-Error-Code"
# En el tope diario: cuándo vuelve a haber cuota (ISO 8601, UTC). Cada proveedor reinicia a otra hora
# (Gemini, medianoche del Pacífico; Cloudflare, 00:00 UTC; decisión 139).
RESET_AT = "X-Reset-At"


@router.post("/generate", response_model=ProposalOut, status_code=201)
def generate(
    data: GenerateIn,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> ProposalOut:
    """Pide a la IA una semana: de una rutina existente o de una nueva. Solo guarda una propuesta."""
    goal, level = data.goal, data.level
    # Sin consentimiento de salud no se manda nada a la IA (art. 9 RGPD; decisión del 2026-11-12).
    if user.profile is not None and user.profile.health_consent_at is None:
        raise HTTPException(
            status_code=403,
            detail="Para generar rutinas hace falta tu consentimiento para los datos de salud. "
            "Podés darlo en Perfil › Cuenta › Datos de salud.",
            headers={ERROR_CODE: "sin_consentimiento"},
        )
    if data.routine_id is not None:
        routine = db.get(Routine, data.routine_id)
        if routine is None or routine.user_id != user.id:
            raise HTTPException(status_code=404, detail="No existe esa rutina")
        if routine.id != current_routine_id(db, user.id):
            raise HTTPException(
                status_code=409,
                detail="Esa rutina ya terminó: solo se continúa la más reciente. Empezá una rutina nueva.",
            )
        if routine.id in manual_routines(db, user.id):
            raise HTTPException(
                status_code=409,
                detail="Esta rutina la armaste vos: la semana siguiente también la armás vos. "
                "Para que la arme la IA, empezá una rutina nueva.",
            )
        goal, level = routine.goal, routine.level  # el nivel queda fijo mientras sigue la rutina
    else:
        if goal is None or level is None:
            raise HTTPException(status_code=422, detail="Falta el objetivo y el nivel")
    require_allowed_days(level, data.days)
    split = data.split or (routine.split_type if data.routine_id is not None else None) or default_split(data.days, level, goal)
    compatible = compatible_splits(data.days, level, goal)
    if split not in compatible:
        labels = {
            RoutineSplit.FULL_BODY: "Cuerpo completo",
            RoutineSplit.UPPER_LOWER: "Torso y pierna",
            RoutineSplit.PPL: "Empuje, tirón y piernas",
        }
        raise HTTPException(
            status_code=422,
            detail="Split incompatible con los días o el nivel. Opciones: "
            + ", ".join(labels[s] for s in compatible),
        )
    try:
        return to_out(
            # `minutes` se acepta por compatibilidad con clientes viejos, pero la decisión 90 lo apagó:
            # R18 es referencia, no objetivo ni límite.
            generate_proposal(db, user, goal, level, data.routine_id, data.days, None, split)
        )
    except ProfileMissing:
        raise HTTPException(status_code=409, detail="Completá tu perfil primero") from None
    except ActiveWeekExists:
        raise HTTPException(status_code=409, detail="Ya tenés una semana activa") from None
    except GenerationInProgress:
        raise HTTPException(
            status_code=409,
            detail="Ya se está generando una rutina. Esperá a que termine para pedir otra.",
        ) from None
    except AiConfigError:
        raise HTTPException(status_code=503, detail="La IA no está configurada") from None
    except AiLimitError as error:
        if error.scope == "minute":
            raise HTTPException(
                status_code=429,
                detail="Llegaste al tope de llamadas por minuto. Probá de nuevo en un minuto.",
                headers={"Retry-After": "60", ERROR_CODE: "tope_minuto"},
            ) from None
        headers = {ERROR_CODE: "tope_dia"}
        if error.reset_at is not None:
            headers[RESET_AT] = error.reset_at.isoformat()
        raise HTTPException(
            status_code=429,
            detail="Llegaste al tope diario de la IA. Probá mañana.",
            headers=headers,
        ) from None
    except AiUpstreamError as error:
        if error.quota_exhausted:
            # El cupo diario de Cloudflare se acabó (cuenta toda la cuenta, no solo la app): misma
            # pantalla que el tope diario propio, con el reinicio de las 00:00 UTC.
            ahora = datetime.now(timezone.utc)
            reinicio = (ahora + timedelta(days=1)).replace(hour=0, minute=0, second=0, microsecond=0)
            raise HTTPException(
                status_code=429,
                detail="Se acabó el cupo diario de la IA. Probá mañana.",
                headers={ERROR_CODE: "tope_dia", RESET_AT: reinicio.isoformat()},
            ) from None
        if error.overloaded:
            detail = "La IA está saturada en este momento. Probá de nuevo en un rato."
        else:
            detail = "La IA no respondió (puede haber tardado demasiado). Probá de nuevo."
        raise HTTPException(status_code=502, detail=detail, headers={ERROR_CODE: "ia_no_respondio"}) from None
    except GenerationFailed as error:
        # Mostrar algunos motivos concretos evita que un rechazo por reglas parezca una caída
        # de la IA. La respuesta de la IA ya se recibió; se agotaron los intentos de corrección.
        motivos = " ".join(error.problems[:3])
        if len(error.problems) > 3:
            motivos += f" (y {len(error.problems) - 3} problemas más)"
        raise HTTPException(
            status_code=502,
            detail=(
                "La IA respondió, pero la rutina no pasó las reglas. "
                f"Motivos: {motivos or 'la propuesta no cumplió la validación.'}"
            ),
            headers={ERROR_CODE: "reglas"},
        ) from None


def continued_manual_routine(db: Session, user: User, routine_id: int) -> Routine:
    """La rutina propia que se continúa (decisión 162): la más reciente y armada por la persona."""
    routine = db.get(Routine, routine_id)
    if routine is None or routine.user_id != user.id:
        raise HTTPException(status_code=404, detail="No existe esa rutina")
    if routine.id not in manual_routines(db, user.id):
        raise HTTPException(status_code=409, detail="Esa rutina la arma la IA")
    if routine.id != current_routine_id(db, user.id):
        raise HTTPException(
            status_code=409,
            detail="Esa rutina ya terminó: solo se continúa la más reciente. Empezá una rutina nueva.",
        )
    return routine


@router.post("/manual", response_model=ProposalOut, status_code=201)
def create_manual(
    data: ManualRoutineIn,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> ProposalOut:
    """La semana que armó la persona: la primera de una rutina nueva (decisión 160) o la siguiente de
    una rutina propia (decisión 162). Sin IA, sin avisos y sin revisión: guardarla la deja lista para
    entrenar (decisión 164). La propuesta queda aceptada: es lo que dice que la rutina es propia."""
    if user.profile is None:
        raise HTTPException(status_code=409, detail="Completá tu perfil primero")
    if active_week(db, user.id) is not None:
        raise HTTPException(status_code=409, detail="Ya tenés una semana activa")
    # Las rutinas manuales anteriores a la decisión 164 conservan su objetivo y su nivel.
    goal = level = None
    if data.routine_id is not None:
        plan_routine = continued_manual_routine(db, user, data.routine_id)
        goal, level = plan_routine.goal, plan_routine.level
    try:
        routine = build_routine(data.days)
    except ManualError as error:
        raise HTTPException(status_code=422, detail=str(error)) from None
    proposal = save_proposal(
        db, user, routine, [], goal, level,
        routine_id=data.routine_id, days=len(data.days),
        kind=ProposalKind.GENERATE if data.routine_id is None else ProposalKind.WEEK_CLOSE,
        manual=True, commit=False,
    )
    return apply_proposal(db, user, proposal)


# /pending va antes que /{proposal_id}, si no "pending" se tomaría como un id.
@router.get("/pending", response_model=ProposalOut)
def get_pending(
    user: User = Depends(get_current_user), db: Session = Depends(get_db)
) -> ProposalOut:
    """La propuesta de rutina que quedó pendiente (hay una sola), para volver a verla."""
    proposal = db.scalar(
        select(PlanProposal)
        .where(
            PlanProposal.user_id == user.id,
            PlanProposal.kind.in_((ProposalKind.GENERATE, ProposalKind.WEEK_CLOSE)),
            PlanProposal.status == ProposalStatus.PENDING,
        )
        .order_by(PlanProposal.id.desc())
    )
    if proposal is None:
        raise HTTPException(status_code=404, detail="No tenés una propuesta pendiente")
    return to_out(proposal)


@router.get("/{proposal_id}", response_model=ProposalOut)
def get_proposal(
    proposal_id: int, user: User = Depends(get_current_user), db: Session = Depends(get_db)
) -> ProposalOut:
    return to_out(get_own_proposal(db, user, proposal_id))


@router.get("/{proposal_id}/changes", response_model=ProposalChangesOut)
def get_changes(
    proposal_id: int, user: User = Depends(get_current_user), db: Session = Depends(get_db)
) -> ProposalChangesOut:
    """Antes y después (#49): lo planificado en la semana anterior de la rutina frente a lo que
    propone la IA. La primera rutina no tiene semana anterior (`has_base` falso)."""
    proposal = get_own_proposal(db, user, proposal_id)
    routine_id = proposal.proposed_changes.get("routine_id")
    base = last_closed_week(db, routine_id) if routine_id is not None else None
    if base is None:
        return ProposalChangesOut(has_base=False)
    by_day = proposal.proposed_changes.get("manual", False)
    changes = compare(
        base, RoutineProposal.model_validate(proposal.proposed_changes["routine"]), by_day=by_day
    )
    number = [w.id for w in routine_weeks(db, routine_id)].index(base.id) + 1
    return ProposalChangesOut(
        has_base=True,
        by_day=by_day,
        base_week_number=number,
        exercises=[
            ExerciseChangeOut(
                name=c.name,
                day_index=c.day_index,
                status=c.status,
                sets_before=[SetShapeOut(**vars(s)) for s in c.sets_before],
                sets_after=[SetShapeOut(**vars(s)) for s in c.sets_after],
                load=c.load,
                sets_changed=c.sets_changed,
                rest_before=c.rest_before,
                rest_after=c.rest_after,
                rest_changed=c.rest_changed,
            )
            for c in changes.exercises
        ],
        removed=changes.removed,
    )


@router.get("/{proposal_id}/alternatives", response_model=list[AlternativeOut])
def get_alternatives(
    proposal_id: int,
    name: str,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> list[AlternativeOut]:
    """Los ejercicios del catálogo por los que se puede cambiar `name` (decisión 65)."""
    proposal = get_own_proposal(db, user, proposal_id)
    require_pending(proposal)
    changes = proposal.proposed_changes
    if changes.get("manual"):
        raise HTTPException(status_code=409, detail="Esta rutina la armaste vos: cambiala con Seguir editando")
    routine = RoutineProposal.model_validate(changes["routine"])
    try:
        options = alternatives(routine, name, Goal(changes["goal"]), Level(changes["level"]))
    except SwapError as error:
        raise HTTPException(status_code=error.status, detail=str(error)) from None
    return [
        AlternativeOut(
            id=c.id,
            name=c.name,
            description=c.description,
            equipment=c.equipment.value,
            level=c.level.value,
            mechanic=c.mechanic.value,
        )
        for c in options
    ]


@router.post("/{proposal_id}/swap", response_model=ProposalOut)
def swap_exercise(
    proposal_id: int,
    data: SwapIn,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> ProposalOut:
    """Cambia un ejercicio de la propuesta por otro del catálogo, en todos los días donde está.

    Sin IA. Solo en la propuesta pendiente: la semana ya aceptada no cambia (decisión 45).
    """
    proposal = get_own_proposal(db, user, proposal_id)
    require_pending(proposal)
    changes = proposal.proposed_changes
    if changes.get("manual"):
        raise HTTPException(status_code=409, detail="Esta rutina la armaste vos: cambiala con Seguir editando")
    goal, level = Goal(changes["goal"]), Level(changes["level"])
    routine = RoutineProposal.model_validate(changes["routine"])
    try:
        new_routine = swap(routine, data.from_name, data.to_id, goal, level)
    except SwapError as error:
        raise HTTPException(status_code=error.status, detail=str(error)) from None

    # Se vuelven a comprobar las reglas con la rutina nueva. Los ejercicios que ya venían de la
    # semana anterior (fuera del catálogo) se permiten, igual que al generar.
    legacy = [e.name for d in new_routine.days for e in d.exercises if find(e.name) is None]
    result = validate_routine(
        new_routine, goal, level, changes.get("days"), catalog_extra_names=legacy,
        minutes=None,
        split=RoutineSplit(changes["split"]) if changes.get("split") else None,
    )
    if result.errors:
        raise HTTPException(
            status_code=422,
            detail="Con ese cambio la rutina rompe una regla: "
            + "; ".join(f"{e.rule}: {e.message}" for e in result.errors),
        )

    # Los avisos de saltos de peso (R9) siguen valiendo salvo el del ejercicio que se fue.
    kept = [
        w
        for w in changes.get("warnings", [])
        if w["rule"] == "R9" and not w["message"].startswith(f"{data.from_name}:")
    ]
    proposal.proposed_changes = {
        **changes,
        "routine": new_routine.model_dump(mode="json"),
        "warnings": kept + [{"rule": w.rule, "message": w.message} for w in result.warnings],
    }
    db.commit()
    return to_out(proposal)


@router.post("/{proposal_id}/accept", response_model=ProposalOut)
def accept(
    proposal_id: int, user: User = Depends(get_current_user), db: Session = Depends(get_db)
) -> ProposalOut:
    """Recién acá la propuesta pasa a ser el plan de la semana."""
    proposal = get_own_proposal(db, user, proposal_id)
    require_pending(proposal)
    if active_week(db, user.id) is not None:
        raise HTTPException(status_code=409, detail="Ya tenés una semana activa")
    return apply_proposal(db, user, proposal)


def apply_proposal(db: Session, user: User, proposal: PlanProposal) -> ProposalOut:
    """Escribe la propuesta en el plan: crea la semana activa y, si es nueva, la rutina."""
    routine = RoutineProposal.model_validate(proposal.proposed_changes["routine"])
    changes = proposal.proposed_changes
    if changes.get("routine_id") is not None:
        plan_routine = db.get(Routine, changes["routine_id"])
        if plan_routine is None or plan_routine.user_id != user.id:
            raise HTTPException(status_code=409, detail="La rutina de esta propuesta ya no existe")
    else:
        # Recién acá nace la rutina nueva: si el usuario descarta la propuesta, no queda nada.
        plan_routine = create_routine(
            db, user.id, Goal(changes["goal"]) if changes["goal"] else None,
            Level(changes["level"]) if changes["level"] else None, changes.get("days"),
            changes.get("minutes"), RoutineSplit(changes["split"]) if changes.get("split") else None,
        )
    # Al continuar con otra cantidad de días, la rutina se queda con la nueva (decisión 52).
    if changes.get("days") is not None:
        plan_routine.days_per_week = changes["days"]
    if changes.get("split") is not None:
        plan_routine.split_type = RoutineSplit(changes["split"])
    elif changes.get("manual"):
        plan_routine.split_type = None  # la rutina manual no sigue una estructura (decisión 164)
    week = write_plan(db, user.id, routine, plan_routine)
    proposal.week_plan_id = week.id
    proposal.status = ProposalStatus.ACCEPTED
    proposal.resolved_at = datetime.now(timezone.utc)
    db.commit()  # una sola transacción: o se crea todo el plan o nada
    out = to_out(proposal)
    # Qué quedó creado, para la pantalla de "aceptado": la semana, su número y la rutina.
    out.week_id = week.id
    out.week_number = [w.id for w in routine_weeks(db, plan_routine.id)].index(week.id) + 1
    out.routine_id = plan_routine.id
    out.routine_name = plan_routine.name
    return out


@router.post("/{proposal_id}/discard", response_model=ProposalOut)
def discard(
    proposal_id: int, user: User = Depends(get_current_user), db: Session = Depends(get_db)
) -> ProposalOut:
    proposal = get_own_proposal(db, user, proposal_id)
    require_pending(proposal)
    proposal.status = ProposalStatus.DISCARDED
    proposal.resolved_at = datetime.now(timezone.utc)
    db.commit()
    return to_out(proposal)
