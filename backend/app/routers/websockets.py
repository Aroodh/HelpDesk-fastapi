import jwt

from fastapi import (
    APIRouter,
    WebSocket,
    WebSocketDisconnect
)

from sqlalchemy.orm import Session

from app.core.config import settings
from app.core.websocket_manager import manager

from app.database.connection import sessionLocal

from app.models.user import User
from app.models.ticket import Ticket

router = APIRouter(
    tags=["Real-time Communication"]
)

@router.websocket("/ws/tickets/{ticket_id}")
async def ticket_websocket(
    websocket: WebSocket,
    ticket_id: int,
    token: str
):

    db: Session = sessionLocal()

    try:

        # Verify JWT
        try:

            payload = jwt.decode(
                token,
                settings.SECRET_KEY,
                algorithms=[settings.ALGORITHM]
            )

            user_id = int(payload["sub"])

        except (jwt.InvalidTokenError, KeyError, TypeError, ValueError):

            await websocket.close(code=1008)
            return

        # Find user
        user = db.query(User).filter(
            User.id == user_id,
            User.is_active.is_(True)
        ).first()

        if not user:

            await websocket.close(code=1008)
            return

        # Find ticket
        ticket = db.query(Ticket).filter(
            Ticket.id == ticket_id
        ).first()

        if not ticket:

            await websocket.close(code=1008)
            return

        # Verify ticket access
        has_access = (
            user.role == "admin"
            or (
                user.role == "customer"
                and ticket.created_by_id == user.id
            )
            or (
                user.role == "agent"
                and ticket.assigned_to_id == user.id
            )
        )

        if not has_access:

            await websocket.close(code=1008)
            return

        # Connect user
        await manager.connect(websocket, ticket_id)

        await websocket.send_json({
            "type": "connected",
            "message": f"Connected to ticket {ticket_id}"
        })

        while True:

            # Keep connection alive
            await websocket.receive_text()

    except WebSocketDisconnect:

        manager.disconnect(websocket, ticket_id)

    finally:

        db.close()