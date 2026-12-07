"""add per-dimension count columns to ability_snapshots

Revision ID: 4f8a1c2b9d3e
Revises: 23f2fde4d964
Create Date: 2026-07-02

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


revision: str = '4f8a1c2b9d3e'
down_revision: Union[str, None] = '23f2fde4d964'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None

_COLUMNS = [
    "hands_on_count",
    "logical_count",
    "research_count",
    "collaboration_count",
    "resilience_count",
    "presentation_count",
]


def upgrade() -> None:
    for col in _COLUMNS:
        op.add_column(
            "ability_snapshots",
            sa.Column(col, sa.Integer(), server_default="0", nullable=False),
        )


def downgrade() -> None:
    for col in _COLUMNS:
        op.drop_column("ability_snapshots", col)
