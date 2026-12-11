from app.models.notification import Notification

def create_notification(
    db,
    user_id: int,
    ticket_id: int,
    message: str
):

    if user_id is None:
        return None

    notification = Notification(
        user_id=user_id,
        ticket_id=ticket_id,
        message=message
    )

    db.add(notification)

    return notification