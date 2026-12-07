from contextlib import asynccontextmanager
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from app.config import settings
from app.database import AsyncSessionLocal
from app.services.bootstrap import ensure_initial_teacher
from app.api.auth import router as auth_router
from app.api.projects import router as projects_router
from app.api.stages import router as stages_router
from app.api.timeline import router as timeline_router
from app.api.chat import router as chat_router
from app.api.teacher import router as teacher_router
from app.api.files import router as files_router
from app.api.export import router as export_router
from app.api.learning import router as learning_router
from app.api.ability import router as ability_router
from app.api.profile import router as profile_router
from app.api.badges import router as badges_router
from app.api.templates import router as templates_router
from app.api.certificate import router as certificate_router

@asynccontextmanager
async def lifespan(app: FastAPI):
    async with AsyncSessionLocal() as db:
        await ensure_initial_teacher(
            db, settings.init_teacher_username, settings.init_teacher_password, settings.init_teacher_name
        )
        await db.commit()
    yield


app = FastAPI(title="SciQuest API", lifespan=lifespan)

app.add_middleware(
    CORSMiddleware,
    allow_origins=[settings.frontend_url],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(auth_router)
app.include_router(projects_router)
app.include_router(stages_router)
app.include_router(timeline_router)
app.include_router(chat_router)
app.include_router(teacher_router)
app.include_router(files_router)
app.include_router(export_router)
app.include_router(learning_router)
app.include_router(ability_router)
app.include_router(profile_router)
app.include_router(badges_router)
app.include_router(templates_router)
app.include_router(certificate_router)

@app.get("/api/health")
async def health():
    return {"status": "ok"}
