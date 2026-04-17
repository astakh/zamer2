# backend/app/api/export.py
from fastapi import APIRouter, HTTPException, BackgroundTasks
from fastapi.responses import FileResponse
import zipfile
from pathlib import Path
from app.services.export import generate_export_pack
from app.services.task_manager import task_manager
from app.config import settings

router = APIRouter(prefix="/export", tags=["export"])

@router.post("/")
async def export_project(data: dict, bg_tasks: BackgroundTasks):
    task_id = data.get("task_id")
    panel = data.get("panel", {})
    cuts = data.get("cuts", [])
    
    if not task_id:
        raise HTTPException(400, "task_id обязателен")
    
    task = task_manager.get_task(task_id)
    if not task or task["status"] != "completed":
        raise HTTPException(404, "Задача не найдена или не завершена")
    
    # Генерируем файлы
    result = generate_export_pack(task_id, panel, cuts)
    
    # Создаём ZIP-архив
    zip_path = Path(settings.UPLOAD_DIR) / f"{task_id}_export.zip"
    with zipfile.ZipFile(zip_path, "w", zipfile.ZIP_DEFLATED) as zf:
        for key, fpath in result.items():
            zf.write(fpath, Path(fpath).name)
    
    # Возвращаем файл с автоудалением через 1 час
    def cleanup():
        zip_path.unlink(missing_ok=True)
    bg_tasks.add_task(cleanup)
    
    return FileResponse(
        zip_path,
        filename=f"zamer_{task_id}.zip",
        media_type="application/zip"
    )