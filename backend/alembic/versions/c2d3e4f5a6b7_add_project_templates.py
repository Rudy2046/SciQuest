"""add project_templates table

Revision ID: c2d3e4f5a6b7
Revises: b1c2d3e4f5a6
Create Date: 2026-07-02

"""
from typing import Sequence, Union
import uuid

from alembic import op
import sqlalchemy as sa


revision: str = 'c2d3e4f5a6b7'
down_revision: Union[str, None] = 'b1c2d3e4f5a6'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.create_table(
        'project_templates',
        sa.Column('id', sa.UUID(), nullable=False),
        sa.Column('title', sa.String(length=200), nullable=False),
        sa.Column('subject', sa.String(length=20), nullable=False),
        sa.Column('difficulty', sa.String(length=10), nullable=False),
        sa.Column('description', sa.Text(), nullable=False),
        sa.Column('created_at', sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
        sa.PrimaryKeyConstraint('id'),
    )

    templates_table = sa.table(
        "project_templates",
        sa.column("id", sa.UUID()),
        sa.column("title", sa.String),
        sa.column("subject", sa.String),
        sa.column("difficulty", sa.String),
        sa.column("description", sa.Text),
    )

    op.bulk_insert(templates_table, [
        {"id": uuid.uuid4(), "title": "校园噪音对专注力的影响", "subject": "物理", "difficulty": "入门",
         "description": "测量校园不同区域的噪音水平，探究其与学生专注力之间的关系。"},
        {"id": uuid.uuid4(), "title": "自制简易分光计观察光谱", "subject": "物理", "difficulty": "进阶",
         "description": "用光盘和纸盒制作分光计，观察并比较不同光源的发射光谱。"},
        {"id": uuid.uuid4(), "title": "太阳能小车的能量转换效率", "subject": "物理", "difficulty": "挑战",
         "description": "设计并搭建太阳能小车，测量并优化其光能到机械能的转换效率。"},
        {"id": uuid.uuid4(), "title": "不同光照条件下绿豆的萌发速度", "subject": "生物", "difficulty": "入门",
         "description": "设置对照实验，记录不同光照强度下绿豆种子的萌发率与生长速度。"},
        {"id": uuid.uuid4(), "title": "校园池塘水样的微生物多样性调查", "subject": "生物", "difficulty": "进阶",
         "description": "采集校园水体样本，用显微镜观察并统计其中的微生物种类与数量。"},
        {"id": uuid.uuid4(), "title": "自制指示剂检测常见溶液的酸碱性", "subject": "化学", "difficulty": "入门",
         "description": "用紫甘蓝提取天然指示剂，检测生活中常见液体的酸碱性并绘制色卡。"},
        {"id": uuid.uuid4(), "title": "探究温度对维生素C含量的影响", "subject": "化学", "difficulty": "进阶",
         "description": "用碘滴定法测定不同加热温度处理后果汁中维生素C的含量变化。"},
        {"id": uuid.uuid4(), "title": "智能垃圾分类识别装置", "subject": "工程", "difficulty": "挑战",
         "description": "结合传感器与机械结构，设计一个能自动识别并分类投放垃圾的装置。"},
        {"id": uuid.uuid4(), "title": "基于Arduino的智能浇花系统", "subject": "工程", "difficulty": "进阶",
         "description": "用土壤湿度传感器与水泵搭建自动浇花系统，实现按需灌溉。"},
        {"id": uuid.uuid4(), "title": "用Python分析班级考试成绩趋势", "subject": "信息", "difficulty": "入门",
         "description": "收集匿名成绩数据，用Python绘制图表分析各科成绩的分布与变化趋势。"},
    ])


def downgrade() -> None:
    op.drop_table('project_templates')
