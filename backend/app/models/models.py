import uuid
from datetime import datetime
from sqlalchemy import (
    String, Integer, Boolean, Text, DateTime, ForeignKey,
    UniqueConstraint, CheckConstraint, Index
)
from sqlalchemy.dialects.postgresql import UUID, JSONB, TIMESTAMP
TIMESTAMPTZ = TIMESTAMP(timezone=True)
from sqlalchemy.orm import Mapped, mapped_column, relationship
from sqlalchemy.sql import func
from app.database import Base


def uuid_pk():
    return mapped_column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)


class Class(Base):
    __tablename__ = "classes"

    id: Mapped[uuid.UUID] = uuid_pk()
    name: Mapped[str] = mapped_column(String(100), nullable=False)
    teacher_id: Mapped[uuid.UUID | None] = mapped_column(UUID(as_uuid=True), nullable=True)
    school: Mapped[str | None] = mapped_column(String(200))
    invite_code: Mapped[str | None] = mapped_column(String(10), unique=True)
    stage_mode: Mapped[str] = mapped_column(String(10), default="guided")
    created_at: Mapped[datetime] = mapped_column(TIMESTAMPTZ, server_default=func.now())

    __table_args__ = (
        CheckConstraint("stage_mode IN ('free','guided','strict')", name="ck_classes_stage_mode"),
    )


class User(Base):
    __tablename__ = "users"

    id: Mapped[uuid.UUID] = uuid_pk()
    role: Mapped[str] = mapped_column(String(10), nullable=False)
    username: Mapped[str] = mapped_column(String(50), unique=True, nullable=False)
    name: Mapped[str] = mapped_column(String(100), nullable=False)
    email: Mapped[str | None] = mapped_column(String(200), unique=True, nullable=True)
    password_hash: Mapped[str] = mapped_column(String(255), nullable=False)
    school: Mapped[str | None] = mapped_column(String(200))
    grade: Mapped[str | None] = mapped_column(String(20))
    original_class: Mapped[str | None] = mapped_column(String(20))  # e.g. "高二3班", persists in profile
    class_id: Mapped[uuid.UUID | None] = mapped_column(ForeignKey("classes.id"))  # sci club membership
    public_key: Mapped[str | None] = mapped_column(Text)
    profile_public: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False, server_default="false")
    created_at: Mapped[datetime] = mapped_column(TIMESTAMPTZ, server_default=func.now())

    __table_args__ = (
        CheckConstraint("role IN ('student','teacher','mentor','admin')", name="ck_users_role"),
    )


class Project(Base):
    __tablename__ = "projects"

    id: Mapped[uuid.UUID] = uuid_pk()
    title: Mapped[str | None] = mapped_column(String(200))
    team_name: Mapped[str | None] = mapped_column(String(100))
    class_id: Mapped[uuid.UUID | None] = mapped_column(ForeignKey("classes.id"))
    current_stage: Mapped[int] = mapped_column(Integer, default=1)
    status: Mapped[str] = mapped_column(String(20), default="active")
    invite_code: Mapped[str | None] = mapped_column(String(10), unique=True)
    is_public: Mapped[bool] = mapped_column(Boolean, default=False)
    public_slug: Mapped[str | None] = mapped_column(String(100), unique=True)
    created_at: Mapped[datetime] = mapped_column(TIMESTAMPTZ, server_default=func.now())
    updated_at: Mapped[datetime] = mapped_column(TIMESTAMPTZ, server_default=func.now(), onupdate=func.now())

    __table_args__ = (
        CheckConstraint("current_stage BETWEEN 1 AND 7", name="ck_projects_stage"),
        CheckConstraint("status IN ('active','reviewing','completed','archived')", name="ck_projects_status"),
    )


class ProjectMember(Base):
    __tablename__ = "project_members"

    project_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("projects.id", ondelete="CASCADE"), primary_key=True)
    user_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"), primary_key=True)
    role: Mapped[str] = mapped_column(String(20), default="member")


class Stage(Base):
    __tablename__ = "stages"

    id: Mapped[uuid.UUID] = uuid_pk()
    project_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("projects.id", ondelete="CASCADE"))
    stage_number: Mapped[int] = mapped_column(Integer, nullable=False)
    stage_name: Mapped[str] = mapped_column(String(50), nullable=False)
    content: Mapped[dict] = mapped_column(JSONB, default=dict)
    reflection: Mapped[str | None] = mapped_column(Text)
    revision_count: Mapped[int] = mapped_column(Integer, default=0)
    status: Mapped[str] = mapped_column(String(20), default="in_progress")
    teacher_comment: Mapped[str | None] = mapped_column(Text)
    submitted_at: Mapped[datetime | None] = mapped_column(TIMESTAMPTZ)
    approved_at: Mapped[datetime | None] = mapped_column(TIMESTAMPTZ)

    __table_args__ = (
        UniqueConstraint("project_id", "stage_number", name="uq_stages_project_stage"),
        CheckConstraint("stage_number BETWEEN 1 AND 7", name="ck_stages_number"),
        CheckConstraint("status IN ('in_progress','submitted','approved','rejected')", name="ck_stages_status"),
    )


class StageVersion(Base):
    __tablename__ = "stage_versions"

    id: Mapped[uuid.UUID] = uuid_pk()
    stage_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("stages.id", ondelete="CASCADE"))
    project_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("projects.id", ondelete="CASCADE"))
    stage_number: Mapped[int] = mapped_column(Integer, nullable=False)
    version_num: Mapped[int] = mapped_column(Integer, nullable=False)
    content: Mapped[dict] = mapped_column(JSONB, nullable=False)
    change_reason: Mapped[str | None] = mapped_column(Text)
    triggered_from_stage: Mapped[int | None] = mapped_column(Integer)
    created_by: Mapped[uuid.UUID | None] = mapped_column(ForeignKey("users.id"))
    created_at: Mapped[datetime] = mapped_column(TIMESTAMPTZ, server_default=func.now())

    __table_args__ = (
        Index("idx_versions_stage", "stage_id", "version_num"),
    )


class TimelineEntry(Base):
    __tablename__ = "timeline_entries"

    id: Mapped[uuid.UUID] = uuid_pk()
    project_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("projects.id", ondelete="CASCADE"))
    stage_number: Mapped[int] = mapped_column(Integer, nullable=False)
    route_key: Mapped[str | None] = mapped_column(String(30))
    entry_type: Mapped[str] = mapped_column(String(20), nullable=False)
    content: Mapped[str] = mapped_column(Text, nullable=False)
    metadata_: Mapped[dict] = mapped_column("metadata", JSONB, default=dict)
    created_by: Mapped[uuid.UUID | None] = mapped_column(ForeignKey("users.id"))
    created_at: Mapped[datetime] = mapped_column(TIMESTAMPTZ, server_default=func.now())

    __table_args__ = (
        CheckConstraint(
            "entry_type IN ('student_input','ai_response','file_upload','stage_submit',"
            "'stage_revision','teacher_comment','failure_record','bug_fix','reflection')",
            name="ck_timeline_entry_type"
        ),
        Index("idx_timeline_project_stage", "project_id", "stage_number", "created_at"),
        Index("idx_timeline_type", "project_id", "entry_type"),
    )


class File(Base):
    __tablename__ = "files"

    id: Mapped[uuid.UUID] = uuid_pk()
    project_id: Mapped[uuid.UUID | None] = mapped_column(ForeignKey("projects.id"))
    stage_number: Mapped[int | None] = mapped_column(Integer)
    route_key: Mapped[str | None] = mapped_column(String(30))
    file_type: Mapped[str | None] = mapped_column(String(20))
    original_name: Mapped[str | None] = mapped_column(String(255))
    storage_path: Mapped[str | None] = mapped_column(String(500))
    uploaded_by: Mapped[uuid.UUID | None] = mapped_column(ForeignKey("users.id"))
    uploaded_at: Mapped[datetime] = mapped_column(TIMESTAMPTZ, server_default=func.now())


class LearningProgress(Base):
    __tablename__ = "learning_progress"

    id: Mapped[uuid.UUID] = uuid_pk()
    user_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"))
    module_key: Mapped[str] = mapped_column(String(50), nullable=False)
    completed: Mapped[bool] = mapped_column(Boolean, default=False)
    score: Mapped[int | None] = mapped_column(Integer)
    completed_at: Mapped[datetime | None] = mapped_column(TIMESTAMPTZ)

    __table_args__ = (
        UniqueConstraint("user_id", "module_key", name="uq_learning_user_module"),
    )


class AbilitySnapshot(Base):
    __tablename__ = "ability_snapshots"

    id: Mapped[uuid.UUID] = uuid_pk()
    user_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"))
    snapshot_date: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False)
    hands_on: Mapped[int] = mapped_column(Integer, default=0)
    logical: Mapped[int] = mapped_column(Integer, default=0)
    research: Mapped[int] = mapped_column(Integer, default=0)
    collaboration: Mapped[int] = mapped_column(Integer, default=0)
    resilience: Mapped[int] = mapped_column(Integer, default=0)
    presentation: Mapped[int] = mapped_column(Integer, default=0)
    # Per-dimension rating event counts (denominators for the average score)
    hands_on_count: Mapped[int] = mapped_column(Integer, default=0, server_default="0")
    logical_count: Mapped[int] = mapped_column(Integer, default=0, server_default="0")
    research_count: Mapped[int] = mapped_column(Integer, default=0, server_default="0")
    collaboration_count: Mapped[int] = mapped_column(Integer, default=0, server_default="0")
    resilience_count: Mapped[int] = mapped_column(Integer, default=0, server_default="0")
    presentation_count: Mapped[int] = mapped_column(Integer, default=0, server_default="0")
    project_count: Mapped[int] = mapped_column(Integer, default=0)
    revision_count: Mapped[int] = mapped_column(Integer, default=0)
    created_at: Mapped[datetime] = mapped_column(TIMESTAMPTZ, server_default=func.now())


class AbilityHistory(Base):
    __tablename__ = "ability_history"

    id: Mapped[uuid.UUID] = uuid_pk()
    user_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"))
    recorded_at: Mapped[datetime] = mapped_column(TIMESTAMPTZ, server_default=func.now())
    hands_on: Mapped[int] = mapped_column(Integer, default=0)
    logical: Mapped[int] = mapped_column(Integer, default=0)
    research: Mapped[int] = mapped_column(Integer, default=0)
    collaboration: Mapped[int] = mapped_column(Integer, default=0)
    resilience: Mapped[int] = mapped_column(Integer, default=0)
    presentation: Mapped[int] = mapped_column(Integer, default=0)
    project_count: Mapped[int] = mapped_column(Integer, default=0)
    revision_count: Mapped[int] = mapped_column(Integer, default=0)
    trigger_project_id: Mapped[uuid.UUID | None] = mapped_column(ForeignKey("projects.id", ondelete="SET NULL"), nullable=True)
    trigger_stage: Mapped[int | None] = mapped_column(Integer, nullable=True)


class ProjectTemplate(Base):
    __tablename__ = "project_templates"

    id: Mapped[uuid.UUID] = uuid_pk()
    title: Mapped[str] = mapped_column(String(200), nullable=False)
    subject: Mapped[str] = mapped_column(String(20), nullable=False)      # 物理/生物/化学/工程/信息
    difficulty: Mapped[str] = mapped_column(String(10), nullable=False)   # 入门/进阶/挑战
    description: Mapped[str] = mapped_column(Text, nullable=False)
    created_at: Mapped[datetime] = mapped_column(TIMESTAMPTZ, server_default=func.now())


class Signature(Base):
    __tablename__ = "signatures"

    id: Mapped[uuid.UUID] = uuid_pk()
    project_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("projects.id", ondelete="CASCADE"))
    signer_id: Mapped[uuid.UUID | None] = mapped_column(ForeignKey("users.id"))
    signer_role: Mapped[str | None] = mapped_column(String(20))
    signer_name: Mapped[str | None] = mapped_column(String(100))
    signer_org: Mapped[str | None] = mapped_column(String(200))
    comment: Mapped[str | None] = mapped_column(Text)
    signature_hash: Mapped[str | None] = mapped_column(String(512))
    signed_at: Mapped[datetime] = mapped_column(TIMESTAMPTZ, server_default=func.now())

    __table_args__ = (
        CheckConstraint("signer_role IN ('teacher','mentor','peer','admin')", name="ck_signatures_role"),
    )
