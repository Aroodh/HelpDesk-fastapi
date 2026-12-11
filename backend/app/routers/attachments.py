from pathlib import Path
from uuid import uuid4

from fastapi import (
    APIRouter,
    Depends,
    HTTPException,
    UploadFile,
    File
)

from fastapi.responses import FileResponse

from sqlalchemy.orm import Session

from app.database.connection import get_db

from app.models.user import User
from app.models.ticket import Ticket
from app.models.attachment import Attachment

from app.core.dependencies import get_current_user

router = APIRouter(
    prefix="/tickets",
    tags=["Attachments"]
)

UPLOAD_DIR = Path("uploads")
UPLOAD_DIR.mkdir(exist_ok=True)

MAX_FILE_SIZE = 5 * 1024 * 1024

ALLOWED_TYPES = {
    "image/jpeg": ".jpg",
    "image/png": ".png",
    "application/pdf": ".pdf",
    "text/plain": ".txt"
}

def check_access(ticket, user):

    if user.role == "admin":
        return True

    if user.role == "customer":
        return ticket.created_by_id == user.id

    if user.role == "agent":
        return ticket.assigned_to_id == user.id

    return False

# Upload attachment
@router.post("/{ticket_id}/attachments")
async def upload_attachment(
    ticket_id: int,
    file: UploadFile = File(...),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):

    ticket = db.query(Ticket).filter(
        Ticket.id == ticket_id
    ).first()

    if not ticket:
        raise HTTPException(404, "Ticket not found")

    if not check_access(ticket, current_user):
        raise HTTPException(403, "Access denied")

    extension = ALLOWED_TYPES.get(file.content_type)

    if not extension:
        raise HTTPException(
            400,
            "Only JPG, PNG, PDF and TXT files are allowed"
        )

    # Read at most 5 MB + 1 byte
    content = await file.read(MAX_FILE_SIZE + 1)

    if len(content) > MAX_FILE_SIZE:
        raise HTTPException(
            413,
            "File size must not exceed 5 MB"
        )

    if not content:
        raise HTTPException(400, "Empty files are not allowed")

    stored_filename = f"{uuid4().hex}{extension}"

    file_path = UPLOAD_DIR / stored_filename

    try:

        file_path.write_bytes(content)

        attachment = Attachment(
            ticket_id=ticket_id,
            uploaded_by_id=current_user.id,
            original_filename=Path(file.filename or "upload").name,
            stored_filename=stored_filename,
            content_type=file.content_type,
            file_size=len(content)
        )

        db.add(attachment)
        db.commit()
        db.refresh(attachment)

    except Exception:

        db.rollback()
        file_path.unlink(missing_ok=True)
        raise HTTPException(
            500,
            "Could not save attachment"
        )

    finally:
        await file.close()

    return {
        "message": "File uploaded successfully",
        "attachment_id": attachment.id,
        "filename": attachment.original_filename,
        "size": attachment.file_size
    }
    
    


# Get all attachments for a ticket
@router.get("/{ticket_id}/attachments")
def get_attachments(
    ticket_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    ticket = db.query(Ticket).filter(
        Ticket.id == ticket_id
    ).first()

    if not ticket:
        raise HTTPException(404, "Ticket not found")

    if not check_access(ticket, current_user):
        raise HTTPException(403, "Access denied")

    attachments = db.query(Attachment).filter(
        Attachment.ticket_id == ticket_id
    ).order_by(Attachment.id.asc()).all()

    return [
        {
            "id": attachment.id,
            "filename": attachment.original_filename,
            "content_type": attachment.content_type,
            "file_size": attachment.file_size,
            "uploaded_by_id": attachment.uploaded_by_id
        }
        for attachment in attachments
    ]


# Download attachment
@router.get("/attachments/{attachment_id}/download")
def download_attachment(
    attachment_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):

    attachment = db.query(Attachment).filter(
        Attachment.id == attachment_id
    ).first()

    if not attachment:
        raise HTTPException(404, "Attachment not found")

    ticket = db.query(Ticket).filter(
        Ticket.id == attachment.ticket_id
    ).first()

    if not ticket or not check_access(ticket, current_user):
        raise HTTPException(403, "Access denied")

    file_path = UPLOAD_DIR / attachment.stored_filename

    if not file_path.is_file():
        raise HTTPException(404, "File not found on server")

    return FileResponse(
        path=file_path,
        filename=attachment.original_filename,
        media_type=attachment.content_type
    )