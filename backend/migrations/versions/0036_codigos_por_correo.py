"""códigos de 6 números por correo en vez de enlaces (decisión 168)

- `attempts` en las tres tablas de pedidos: cuántas veces se probó el código (5 como máximo).
- `password_resets.token_hash` deja de ser único: ahí quedan los códigos usados y, con 6 números, a
  una misma persona le puede volver a tocar uno viejo.
- `login_attempts.kind`: los códigos fallidos se cuentan aparte de los intentos de login.

La versión anterior de la app sigue andando con esta migración aplicada.

Revision ID: 0036
Revises: 0035
Create Date: 2026-12-30
"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa

revision: str = "0036"
down_revision: Union[str, Sequence[str], None] = "0035"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None

TABLES = ("pending_registrations", "password_resets", "email_changes")


def upgrade() -> None:
    for table in TABLES:
        op.add_column(table, sa.Column("attempts", sa.Integer(), server_default="0", nullable=False))
    op.drop_constraint("password_resets_token_hash_key", "password_resets", type_="unique")
    op.add_column(
        "login_attempts", sa.Column("kind", sa.String(length=16), server_default="login", nullable=False)
    )


def downgrade() -> None:
    op.drop_column("login_attempts", "kind")
    op.create_unique_constraint("password_resets_token_hash_key", "password_resets", ["token_hash"])
    for table in reversed(TABLES):
        op.drop_column(table, "attempts")
