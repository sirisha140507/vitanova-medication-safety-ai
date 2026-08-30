"""FastAPI Main Application Entrypoint.

Lead: Kamalini (P3: Backend & API Lead)
Project: AI-Based Medication Error Detection and Intelligent Safety Monitoring System (Team VitaNova)
"""

from pathlib import Path
from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from fastapi.staticfiles import StaticFiles

from backend_p3.routes.analyze import router as analyze_router
from backend_p3.routes.audit import router as audit_router
from backend_p3.schemas import HealthResponse

# App instance
app = FastAPI(
    title="VitaNova Medication Safety Engine API",
    description="Intelligent AI-based Medication Error Detection, DDI Analysis, and Clinical Safety Monitoring.",
    version="1.0.0",
    docs_url="/docs",
    redoc_url="/redoc"
)

# CORS Middleware configuration
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Register API Routers
app.include_router(analyze_router)
app.include_router(audit_router)


@app.get("/api/v1/health", response_model=HealthResponse, tags=["System Health"])
def health_check() -> HealthResponse:
    """System health and module readiness verification."""
    return HealthResponse()


# Global Exception Handler
@app.exception_handler(Exception)
async def global_exception_handler(request: Request, exc: Exception):
    return JSONResponse(
        status_code=500,
        content={
            "status": "ERROR",
            "message": "An internal error occurred in the VitaNova safety processing engine.",
            "detail": str(exc),
            "path": str(request.url)
        }
    )


# Mount static frontend directory
FRONTEND_DIR = Path(__file__).resolve().parent.parent / "frontend_p2"
if FRONTEND_DIR.exists():
    app.mount("/", StaticFiles(directory=str(FRONTEND_DIR), html=True), name="frontend")


if __name__ == "__main__":
    import uvicorn
    uvicorn.run("backend_p3.main:app", host="0.0.0.0", port=8000, reload=True)
