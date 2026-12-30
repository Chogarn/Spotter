"""la rutina manual no tiene objetivo ni nivel (decisión 164)

El objetivo y el nivel de `routines` pasan a ser opcionales, y los días por semana van de 1 a 7. La
rutina que arma la IA los sigue exigiendo, pero lo comprueba la API.

Revision ID: 0035
Revises: 0034
Create Date: 2026-12-30
"""
from typing import Sequence, Union

from alembic import op

revision: str = "0035"
down_revision: Union[str, Sequence[str], None] = "0034"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.alter_column("routines", "goal", nullable=True)
    op.alter_column("routines", "level", nullable=True)
    op.drop_constraint("ck_routines_days_per_week", "routines", type_="check")
    op.create_check_constraint("ck_routines_days_per_week", "routines", "days_per_week BETWEEN 1 AND 7")


def downgrade() -> None:
    # Con rutinas manuales sin objetivo, o de 1 o 7 días, volver atrás falla a propósito: no se
    # inventa un valor ni se borran datos.
    op.drop_constraint("ck_routines_days_per_week", "routines", type_="check")
    op.create_check_constraint("ck_routines_days_per_week", "routines", "days_per_week BETWEEN 2 AND 6")
    op.alter_column("routines", "level", nullable=False)
    op.alter_column("routines", "goal", nullable=False)
