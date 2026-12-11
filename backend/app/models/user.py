from sqlalchemy import Column, Integer, String, Boolean, DateTime
from sqlalchemy.sql import func
from sqlalchemy.orm import relationship
from app.database.base import Base

from app.models.ticket import Ticket


class User(Base):

    __tablename__ = "users"

    id = Column(Integer, primary_key=True, index=True)

    full_name = Column(String(100), nullable=False)

    email = Column(
        String(255),
        unique=True,
        index=True,
        nullable=False
    )

    hashed_password = Column(String(255), nullable=False)

    role = Column(
        String(20),
        default="customer",
        nullable=False
    )

    is_active = Column(Boolean, default=True, nullable=False)

    created_at = Column(
        DateTime(timezone=True),
        server_default=func.now()
    )
    created_tickets = relationship(
    "Ticket",
    foreign_keys="Ticket.created_by_id",
    back_populates="creator"
)

    assigned_tickets = relationship(
    "Ticket",
    foreign_keys="Ticket.assigned_to_id",
    back_populates="assigned_agent"
)