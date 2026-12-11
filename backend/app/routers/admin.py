
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session


from app.models.user import User
from app.core.dependencies import get_current_user
from app.database.connection import get_db
router = APIRouter(
    prefix="/admin",
    tags=["Admin"]
)


@router.get("/agents")
def get_all_agents(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    # Only admins can access this endpoint
    if current_user.role != "admin":
        raise HTTPException(
            status_code=403,
            detail="Only admins can view agents"
        )

    agents = db.query(User).filter(
        User.role == "agent"
    ).all()

    return [
        {
            "id": agent.id,
            "name": agent.full_name,
            "email": agent.email
        }
        for agent in agents
    ]


@router.get("/users")
def get_all_users(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    if current_user.role != "admin":
        raise HTTPException(
            status_code=403,
            detail="Admin access required"
        )

    users = db.query(User).all()

    return [
        {
            "id": user.id,
            "full_name": user.full_name,
            "email": user.email,
            "role": user.role
        }
        for user in users
    ]
    


from pydantic import BaseModel
from typing import Literal

class UpdateUserRole(BaseModel):
    role: Literal["customer", "agent", "admin"]


@router.patch("/users/{user_id}/role")
def update_user_role(
    user_id: int,
    data: UpdateUserRole,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    if current_user.role != "admin":
        raise HTTPException(
            status_code=403,
            detail="Admin access required"
        )

    user = db.query(User).filter(User.id == user_id).first()

    if not user:
        raise HTTPException(
            status_code=404,
            detail="User not found"
        )

    if user.id == current_user.id:
        raise HTTPException(
            status_code=400,
            detail="You cannot change your own role"
        )

    user.role = data.role

    db.commit()
    db.refresh(user)

    return {
        "message": "User role updated successfully",
        "user_id": user.id,
        "new_role": user.role
    }
