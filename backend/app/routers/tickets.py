from fastapi import (
    APIRouter,
    Depends,
    HTTPException,
    Query,
    status
)

from sqlalchemy.orm import Session
from sqlalchemy import or_

from app.database.connection import get_db

from app.models.user import User
from app.models.ticket import Ticket

from app.schemas.ticket import (
    TicketCreate,
    TicketUpdate,
    TicketAssign,
    TicketResponse
)

from app.core.dependencies import (
    get_current_user,
    require_role
)


router = APIRouter(
    prefix="/tickets",
    tags=["Ticket Management"]
)


# Helper: check whether user can access ticket
def check_ticket_access(ticket, user):

    if user.role == "admin":
        return True

    if user.role == "customer":
        return ticket.created_by_id == user.id

    if user.role == "agent":
        return ticket.assigned_to_id == user.id

    return False


# 1. CREATE TICKET
@router.post(
    "/",
    response_model=TicketResponse,
    status_code=status.HTTP_201_CREATED
)
def create_ticket(
    ticket_data: TicketCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):

    new_ticket = Ticket(
        title=ticket_data.title,
        description=ticket_data.description,
        category=ticket_data.category,
        priority=ticket_data.priority,
        status="open",
        created_by_id=current_user.id
    )

    db.add(new_ticket)
    db.commit()
    db.refresh(new_ticket)

    return new_ticket


# 2. GET ALL ACCESSIBLE TICKETS
@router.get(
    "/",
    response_model=list[TicketResponse]
)
def get_tickets(
    status_filter: str | None = Query(default=None, alias="status"),
    priority: str | None = None,
    search: str | None = None,
    skip: int = Query(default=0, ge=0),
    limit: int = Query(default=10, ge=1, le=100),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):

    query = db.query(Ticket)

    # Role-based filtering
    if current_user.role == "customer":

        query = query.filter(
            Ticket.created_by_id == current_user.id
        )

    elif current_user.role == "agent":

        query = query.filter(
            Ticket.assigned_to_id == current_user.id
        )

    elif current_user.role != "admin":

        raise HTTPException(
            status_code=403,
            detail="Access denied"
        )

    # Filter by status
    if status_filter:

        allowed_statuses = [
            "open",
            "in_progress",
            "resolved",
            "closed"
        ]

        if status_filter not in allowed_statuses:
            raise HTTPException(
                status_code=422,
                detail="Invalid ticket status"
            )

        query = query.filter(
            Ticket.status == status_filter
        )

    # Filter by priority
    if priority:

        allowed_priorities = [
            "low",
            "medium",
            "high",
            "critical"
        ]

        if priority not in allowed_priorities:
            raise HTTPException(
                status_code=422,
                detail="Invalid ticket priority"
            )

        query = query.filter(
            Ticket.priority == priority
        )

    # Search by title or description
    if search:

        search_term = f"%{search}%"

        query = query.filter(
            or_(
                Ticket.title.ilike(search_term),
                Ticket.description.ilike(search_term)
            )
        )

    return (
        query.order_by(Ticket.created_at.desc())
        .offset(skip)
        .limit(limit)
        .all()
    )


# 3. GET SINGLE TICKET
@router.get(
    "/{ticket_id}",
    response_model=TicketResponse
)
def get_ticket(
    ticket_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):

    ticket = db.query(Ticket).filter(
        Ticket.id == ticket_id
    ).first()

    if not ticket:
        raise HTTPException(
            status_code=404,
            detail="Ticket not found"
        )

    if not check_ticket_access(ticket, current_user):

        raise HTTPException(
            status_code=403,
            detail="You cannot access this ticket"
        )

    return ticket


# 4. UPDATE TICKET
@router.patch(
    "/{ticket_id}",
    response_model=TicketResponse
)
def update_ticket(
    ticket_id: int,
    ticket_data: TicketUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):

    ticket = db.query(Ticket).filter(
        Ticket.id == ticket_id
    ).first()

    if not ticket:
        raise HTTPException(
            status_code=404,
            detail="Ticket not found"
        )

    if not check_ticket_access(ticket, current_user):

        raise HTTPException(
            status_code=403,
            detail="You cannot update this ticket"
        )

    update_data = ticket_data.model_dump(exclude_unset=True)

    # Customers can only edit their own open tickets.
    if current_user.role == "customer":

        if ticket.status != "open":
            raise HTTPException(
                status_code=403,
                detail="Only open tickets can be edited by customers"
            )

        allowed_fields = {
            "title",
            "description",
            "category"
        }

    # Assigned agents can manage ticket status and priority.
    elif current_user.role == "agent":

        allowed_fields = {
            "status",
            "priority"
        }

    # Admin can update all supported fields.
    elif current_user.role == "admin":

        allowed_fields = {
            "title",
            "description",
            "category",
            "status",
            "priority"
        }

    else:

        raise HTTPException(
            status_code=403,
            detail="Access denied"
        )

    invalid_fields = set(update_data.keys()) - allowed_fields

    if invalid_fields:
        raise HTTPException(
            status_code=403,
            detail=f"Not allowed to update: {', '.join(sorted(invalid_fields))}"
        )

    for field, value in update_data.items():

        setattr(ticket, field, value)

    db.commit()
    db.refresh(ticket)

    return ticket


# 5. DELETE TICKET
@router.delete("/{ticket_id}")
def delete_ticket(
    ticket_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):

    ticket = db.query(Ticket).filter(
        Ticket.id == ticket_id
    ).first()

    if not ticket:
        raise HTTPException(
            status_code=404,
            detail="Ticket not found"
        )

    is_admin = current_user.role == "admin"

    is_owner_of_open_unassigned_ticket = (
        current_user.role == "customer"
        and ticket.created_by_id == current_user.id
        and ticket.status == "open"
        and ticket.assigned_to_id is None
    )

    if not (
        is_admin or is_owner_of_open_unassigned_ticket
    ):

        raise HTTPException(
            status_code=403,
            detail="You cannot delete this ticket"
        )

    db.delete(ticket)
    db.commit()

    return {
        "message": "Ticket deleted successfully"
    }


# 6. ASSIGN TICKET TO AGENT
@router.post(
    "/{ticket_id}/assign",
    response_model=TicketResponse
)
def assign_ticket(
    ticket_id: int,
    assignment: TicketAssign,
    db: Session = Depends(get_db),
    current_user: User = Depends(
        require_role("admin")
    )
):

    ticket = db.query(Ticket).filter(
        Ticket.id == ticket_id
    ).first()

    if not ticket:
        raise HTTPException(
            status_code=404,
            detail="Ticket not found"
        )

    agent = db.query(User).filter(
        User.id == assignment.agent_id,
        User.role == "agent",
        User.is_active.is_(True)
    ).first()

    if not agent:
        raise HTTPException(
            status_code=404,
            detail="Active support agent not found"
        )

    ticket.assigned_to_id = agent.id

    db.commit()
    db.refresh(ticket)

    return ticket