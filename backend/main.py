import os

from fastapi import Depends, FastAPI, HTTPException, status
from fastapi.middleware.cors import CORSMiddleware
from sqlalchemy import text
from sqlalchemy.exc import SQLAlchemyError
from sqlalchemy.orm import Session

from database import engine, Base, get_db
from routers.auth import router as auth_router
from routers.courses import router as courses_router
import models

app = FastAPI(title="WASTS API")


# CORS: which websites are allowed to call this API from a browser.
# Without this, the browser blocks every request from your pages.
# To add another website, put it in the CORS_ORIGINS line of your .env file,
# separated by commas, with no trailing slash and no path.
DEFAULT_ORIGINS = [
    "http://127.0.0.1:5500",                      # VS Code Live Server
    "http://localhost:5500",                      # Live Server, other spelling
    "https://thandilemamiana10-dev.github.io",    # GitHub Pages
]
origins = [o.strip() for o in os.getenv("CORS_ORIGINS", "").split(",") if o.strip()] or DEFAULT_ORIGINS

app.add_middleware(
    CORSMiddleware,
    allow_origins=origins,
    allow_methods=["GET", "POST", "PUT", "DELETE"],
    allow_headers=["Authorization", "Content-Type"],
)

app.include_router(auth_router)
app.include_router(courses_router)

# Create database tables
Base.metadata.create_all(bind=engine)


@app.get("/")
def home():
    return {
        "message": "WASTS backend is running"
    }


@app.get("/test-db")
def test_database(db: Session = Depends(get_db)):
    # Ask the database a tiny question. If it can't answer, the connection is broken.
    try:
        db.execute(text("SELECT 1"))
    except SQLAlchemyError:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Cannot connect to the WASTS database"
        )

    return {
        "status": "success",
        "message": "Connected to WASTS PostgreSQL database"
    }