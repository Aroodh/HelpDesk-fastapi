from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from app.core.config import settings
from app.database.connection import engine
from sqlalchemy import text
from app.database.base import Base
from app.routers import auth
from app.models.ticket import Ticket
from app.routers import tickets
from app.routers import comments
from app.routers import attachments
from app.routers import notifications
from app.routers import websockets
from app.routers import admin


Base.metadata.create_all(bind=engine)

app=FastAPI(
    title=settings.PROJECT_NAME,
    description="Customer Support Management System API",
    version="1.0.0"
    
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "https://helpdesk-fastapi.onrender.com",
        "http://127.0.0.1:5500"
        ],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"]
)

app.include_router(auth.router)
app.include_router(tickets.router)
app.include_router(comments.router)
app.include_router(attachments.router)
app.include_router(notifications.router)
app.include_router(websockets.router)
app.include_router(admin.router)

@app.get("/")
def root():
    return {
        "message":"Welcome to Deskhelp API"
    }
    
@app.get('/health')
def health():
    
    try:
        with engine.connect() as connection:
            connection.execute(text('SELECT 1'))
            return {"status": "healthy"}
    except Exception as e:
        return {"status": "unhealthy", "error": str(e)}
    



