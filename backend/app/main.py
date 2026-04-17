# backend/app/main.py
import asyncio
import logging
import mimetypes
import os
from pathlib import Path
from contextlib import asynccontextmanager
from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse, FileResponse
from app.config import settings
from app.services.storage import cleanup_old_files
from app.api import upload, tasks, export

# Подавляем шумные логи uvicorn при reload (Windows)
logging.getLogger("uvicorn.error").addFilter(lambda record: "KeyboardInterrupt" not in record.getMessage())

# 🔑 Регистрируем MIME-типы явно
mimetypes.init()
mimetypes.add_type("image/jpeg", ".jpg")
mimetypes.add_type("image/jpeg", ".jpeg")
mimetypes.add_type("image/png", ".png")
mimetypes.add_type("image/webp", ".webp")

@asynccontextmanager
async def lifespan(app: FastAPI):
    async def cleanup_loop():
        while True:
            try:
                cleanup_old_files()
            except Exception as e:
                print(f"[Cleanup Error] {e}")
            await asyncio.sleep(settings.CLEANUP_INTERVAL_HOURS * 3600)
    asyncio.create_task(cleanup_loop())
    yield

app = FastAPI(title="zamer", lifespan=lifespan)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)

# 🔑 Простой и надёжный роут для раздачи файлов
# ВАЖНО: Этот роут должен быть ДО include_router, чтобы иметь приоритет
@app.get("/uploads/{filename:path}")
async def serve_upload_file(filename: str):
    filepath = Path(settings.UPLOAD_DIR) / filename
    
    if not filepath.exists():
        print(f"[StaticFiles] 404: {filepath}")
        return JSONResponse(status_code=404, content={"error": f"File not found: {filename}"})
    
    # 🔑 Явное определение content-type по расширению (надёжнее mimetypes на Windows)
    ext = filepath.suffix.lower()
    content_type_map = {
        '.jpg': 'image/jpeg',
        '.jpeg': 'image/jpeg',
        '.png': 'image/png',
        '.webp': 'image/webp',
        '.gif': 'image/gif',
        '.bmp': 'image/bmp',
        '.svg': 'image/svg+xml',
        '.pdf': 'application/pdf',
        '.zip': 'application/zip',
        '.json': 'application/json',
        '.csv': 'text/csv',
    }
    content_type = content_type_map.get(ext, "application/octet-stream")
    
    print(f"[StaticFiles] Serving: {filename} as {content_type} ({filepath.stat().st_size} bytes)")
    
    return FileResponse(
        filepath,
        media_type=content_type,
        headers={
            "Cache-Control": "no-cache, no-store, must-revalidate",
            "Pragma": "no-cache",
            "Expires": "0",
            "X-File-Path": str(filepath)  # Для отладки
        }
    )

# Роутеры подключаем ПОСЛЕ роута для файлов
app.include_router(upload.router, prefix="/api")
app.include_router(tasks.router, prefix="/api")
app.include_router(export.router, prefix="/api")

@app.get("/")
async def root():
    return {
        "service": "zamer",
        "docs": "http://127.0.0.1:8000/docs",
        "health": "http://127.0.0.1:8000/health"
    }

@app.get("/health")
async def health():
    return {"status": "ok", "service": "zamer-backend"}

# 🔍 Отладочный эндпоинт
@app.get("/debug/uploads")
async def debug_uploads():
    upload_path = Path(settings.UPLOAD_DIR)
    if not upload_path.exists():
        return {"error": f"Directory does not exist: {upload_path}"}
    
    files = []
    for f in upload_path.iterdir():
        if f.is_file():
            files.append({
                "name": f.name,
                "size": f.stat().st_size,
                "modified": f.stat().st_mtime,
                "url": f"/uploads/{f.name}",
                "direct_url": f"http://127.0.0.1:8000/uploads/{f.name}"
            })
    
    return {
        "upload_dir": str(upload_path),
        "exists": upload_path.exists(),
        "writable": os.access(upload_path, os.W_OK),
        "files": files
    }

# Глобальный обработчик ошибок
@app.exception_handler(Exception)
async def global_exception_handler(request: Request, exc: Exception):
    print(f"[ERROR] {request.method} {request.url}: {exc}")
    return JSONResponse(status_code=500, content={"detail": f"Внутренняя ошибка: {str(exc)}"})