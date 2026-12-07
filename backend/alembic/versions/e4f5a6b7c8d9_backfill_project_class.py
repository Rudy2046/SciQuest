"""backfill projects.class_id from the owner's class

Projects were created without a class, so teacher views (which find
projects through their class) showed none of them.

Revision ID: e4f5a6b7c8d9
Revises: d3e4f5a6b7c8
Create Date: 2026-10-25

"""
from typing import Sequence, Union

from alembic import op


revision: str = 'e4f5a6b7c8d9'
down_revision: Union[str, None] = 'd3e4f5a6b7c8'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.execute("""
        UPDATE projects p
        SET class_id = u.class_id
        FROM project_members m
        JOIN users u ON u.id = m.user_id
        WHERE m.project_id = p.id
          AND m.role = 'owner'
          AND p.class_id IS NULL
          AND u.class_id IS NOT NULL
    """)


def downgrade() -> None:
    # Data-only backfill; nothing to undo.
    pass
