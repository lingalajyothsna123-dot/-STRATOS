
from contextlib import asynccontextmanager
from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse

from .database import init_db
from .routes import calc, data, ai


@asynccontextmanager
async def lifespan(app):
    init_db()
    yield


app = FastAPI(
    title="STRATOS API",
    version="1.0.0",
    lifespan=lifespan,
    description=(
        "Educational civil engineering simulation API. "
        "Results are not certified design calculations."
    ),
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://localhost:5173",
        "http://127.0.0.1:5173",
        "https://stratos-web-dttz.onrender.com",
    ],
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.exception_handler(ValueError)
async def value_error(_: Request, exc: ValueError):
    return JSONResponse(
        status_code=422,
        content={"detail": str(exc)},
    )


@app.get("/api/health")
def health():
    return {
        "status": "ok",
        "service": "STRATOS",
        "disclaimer": "Educational simulations only.",
    }


for router in (calc.router, data.router, ai.router):
    app.include_router(router, prefix="/api")
