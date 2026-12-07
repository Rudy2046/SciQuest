from pydantic import BaseModel, Field
from uuid import UUID

class LoginRequest(BaseModel):
    username: str  # username or email
    password: str

class ChangePasswordRequest(BaseModel):
    old_password: str
    new_password: str = Field(min_length=6)

class UserResponse(BaseModel):
    id: UUID
    username: str
    name: str
    email: str | None
    role: str
    school: str | None
    grade: str | None
    original_class: str | None
    profile_public: bool

    model_config = {"from_attributes": True}
