"""add ability_history table

Revision ID: b1c2d3e4f5a6
Revises: 4f8a1c2b9d3e
Create Date: 2026-07-02

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


revision: str = 'b1c2d3e4f5a6'
down_revision: Union[str, None] = '4f8a1c2b9d3e'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.create_table(
        'ability_history',
        sa.Column('id', sa.UUID(), nullable=False),
        sa.Column('user_id', sa.UUID(), nullable=False),
        sa.Column('recorded_at', sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
        sa.Column('hands_on', sa.Integer(), nullable=False),
        sa.Column('logical', sa.Integer(), nullable=False),
        sa.Column('research', sa.Integer(), nullable=False),
        sa.Column('collaboration', sa.Integer(), nullable=False),
        sa.Column('resilience', sa.Integer(), nullable=False),
        sa.Column('presentation', sa.Integer(), nullable=False),
        sa.Column('project_count', sa.Integer(), nullable=False),
        sa.Column('revision_count', sa.Integer(), nullable=False),
        sa.Column('trigger_project_id', sa.UUID(), nullable=True),
        sa.Column('trigger_stage', sa.Integer(), nullable=True),
        sa.ForeignKeyConstraint(['user_id'], ['users.id'], ondelete='CASCADE'),
        sa.ForeignKeyConstraint(['trigger_project_id'], ['projects.id'], ondelete='SET NULL'),
        sa.PrimaryKeyConstraint('id'),
    )


def downgrade() -> None:
    op.drop_table('ability_history')
