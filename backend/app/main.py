"""FastAPI 应用入口。"""
from pathlib import Path

from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import RedirectResponse
from fastapi.staticfiles import StaticFiles

from app.api import admin, auth, contents, orders

app = FastAPI(title="工程报价管理系统", version="0.1.0")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.middleware("http")
async def no_cache_for_frontend(request: Request, call_next):
    """前端页面禁用缓存，避免改动后浏览器仍加载旧版。"""
    response = await call_next(request)
    path = request.url.path
    if path == "/" or path.startswith("/saas"):
        response.headers["Cache-Control"] = "no-store, no-cache, must-revalidate, max-age=0"
        response.headers["Pragma"] = "no-cache"
        response.headers["Expires"] = "0"
    return response


@app.get("/health", tags=["system"])
def health() -> dict:
    return {"status": "ok"}


@app.get("/", include_in_schema=False)
def root() -> RedirectResponse:
    return RedirectResponse(url="/saas/")


app.include_router(auth.router)
app.include_router(orders.router)
app.include_router(contents.router)
app.include_router(admin.router)

# 前端静态页面（挂到 /saas，挂在最后避免覆盖 /api 与 /docs）
_static_dir = Path(__file__).resolve().parent.parent / "static"
if _static_dir.exists():
    app.mount("/saas", StaticFiles(directory=str(_static_dir), html=True), name="static")
