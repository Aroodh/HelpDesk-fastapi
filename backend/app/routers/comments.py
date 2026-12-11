
from fastapi import (
    APIRouter,
    Depends,
    HTTPException,
    status
)

from sqlalchemy.orm import Session

from app.database.connection import get_db

from app.models.user import User
from app.models.ticket import Ticket
from app.models.comment import Comment
from app.core.websocket_manager import manager

from app.schemas.comment import (
    CommentCreate,
    CommentResponse
)

from app.core.dependencies import get_current_user
from app.services.notification_service import create_notification
from app.core.websocket_manager import manager


router = APIRouter(
    prefix="/tickets",
    tags=["Comments"]
)


# Check whether the user can access the ticket
def can_access_ticket(ticket, user):

    if user.role == "admin":
        return True

    if user.role == "customer":
        return ticket.created_by_id == user.id

    if user.role == "agent":
        return ticket.assigned_to_id == user.id

    return False


# Add a comment
@router.post(
    "/{ticket_id}/comments",
    response_model=CommentResponse,
    status_code=status.HTTP_201_CREATED
)
async def add_comment(
    ticket_id: int,
    comment_data: CommentCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):

    # Find ticket
    ticket = db.query(Ticket).filter(
        Ticket.id == ticket_id
    ).first()

    if not ticket:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Ticket not found"
        )

    # Check ticket access
    if not can_access_ticket(ticket, current_user):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="You cannot access this ticket"
        )

    # Only agents and admins can create internal notes
    if (
        comment_data.is_internal
        and current_user.role not in ("agent", "admin")
    ):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Only agents and admins can create internal notes"
        )

    # Create new comment
    new_comment = Comment(
        ticket_id=ticket_id,
        user_id=current_user.id,
        message=comment_data.message,
        is_internal=comment_data.is_internal
    )

    db.add(new_comment)

    # Identify notification recipient
    recipient_id = None

    if current_user.role == "customer":
        recipient_id = ticket.assigned_to_id

    elif current_user.role in ("agent", "admin"):
        recipient_id = ticket.created_by_id

    # Create notification for public comments only
    if recipient_id and not comment_data.is_internal:

        create_notification(
            db=db,
            user_id=recipient_id,
            ticket_id=ticket.id,
            message=f"New comment on ticket #{ticket.id}"
        )

    # Save comment and notification
    db.commit()
    db.refresh(new_comment)
    
    

    # Broadcast public comments through WebSocket
    if not comment_data.is_internal:

        await manager.broadcast(
            ticket_id,
            {
                "type": "new_comment",
                "comment": CommentResponse.model_validate(
                    new_comment
                ).model_dump(mode="json")
            }
        )

    return new_comment


# Get ticket comments
@router.get(
    "/{ticket_id}/comments",
    response_model=list[CommentResponse]
)
def get_comments(
    ticket_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):

    # Find ticket
    ticket = db.query(Ticket).filter(
        Ticket.id == ticket_id
    ).first()

    if not ticket:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Ticket not found"
        )

    # Check ticket access
    if not can_access_ticket(ticket, current_user):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="You cannot access this ticket"
        )

    # Get comments
    query = db.query(Comment).filter(
        Comment.ticket_id == ticket_id
    )

    # Customers must not see internal notes
    if current_user.role == "customer":

        query = query.filter(
            Comment.is_internal.is_(False)
        )

    return query.order_by(
        Comment.created_at.asc()
    ).all()
