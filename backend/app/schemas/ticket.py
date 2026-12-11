from datetime import datetime
from typing import Literal

from pydantic import BaseModel, Field, ConfigDict


TicketStatus = Literal[
    "open",
    "in_progress",
    "resolved",
    "closed"
]

TicketPriority = Literal[
    "low",
    "medium",
    "high",
    "critical"
]


# Create ticket
class TicketCreate(BaseModel):

    title: str = Field(min_length=5, max_length=200)

    description: str = Field(min_length=10)

    category: str = Field(min_length=2, max_length=100)

    priority: TicketPriority = "medium"


# Update ticket
class TicketUpdate(BaseModel):

    title: str | None = Field(default=None, min_length=5, max_length=200)

    description: str | None = Field(default=None, min_length=10)

    category: str | None = Field(default=None, min_length=2, max_length=100)

    status: TicketStatus | None = None

    priority: TicketPriority | None = None


# Assign ticket
class TicketAssign(BaseModel):

    agent_id: int = Field(gt=0)


# Ticket response
class TicketResponse(BaseModel):

    id: int

    title: str

    description: str

    category: str

    status: str

    priority: str

    created_by_id: int

    assigned_to_id: int | None

    created_at: datetime

    updated_at: datetime | None

    model_config = ConfigDict(from_attributes=True)