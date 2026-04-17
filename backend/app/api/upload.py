# backend/app/api/upload.py
from fastapi import APIRouter, UploadFile, File, HTTPException, BackgroundTasks
import uuid
from app.services.storage import save_upload_file, get_filepath
from app.services.cv import detect_and_align_laser
from app.services.task_manager import task_manager
from app.config import settings

router = APIRouter(prefix="/upload", tags=["upload"])

def _process_align_sync(task_id: str, filename: str):
    """Фоновая задача: детекция лучей и выравнивание."""
    from app.services.storage import get_filepath
    try:
        print(f"[Background] Starting alignment task {task_id}")
        task_manager.update_task(task_id, "processing_align")
        
        filepath = get_filepath(filename)
        if not filepath.exists():
            raise FileNotFoundError(f"Файл не найден: {filepath}")
            
        result = detect_and_align_laser(filepath)
        print(f"[Background] ✓ Alignment done for {task_id}")
        
        task_manager.update_task(task_id, "completed", data=result)
        
    except Exception as e:
        print(f"[Background ERROR] Task {task_id} failed: {e}")
        task_manager.update_task(task_id, "failed", error=str(e))

@router.post("/")
async def upload_photo(
    file: UploadFile = File(...),
    bg_tasks: BackgroundTasks = None
):
    """Загрузка изображения и запуск выравнивания по лазеру."""
    print(f"[Upload] Received file: {file.filename} ({file.content_type})")
    
    if not file.content_type or not file.content_type.startswith("image/"):
        raise HTTPException(400, "Допустимы только изображения (JPEG, PNG, WebP)")
        
    try:
        data = await file.read()
        if len(data) > settings.MAX_FILE_SIZE_MB * 1024 * 1024:
            raise HTTPException(413, f"Файл больше {settings.MAX_FILE_SIZE_MB} МБ")
            
        filename = save_upload_file(data, file.filename)
        task_id = uuid.uuid4().hex
        task_manager.create_task(task_id, "queued")
        
        print(f"[Upload] ✓ Saved as {filename}, task {task_id} queued")
        
        if bg_tasks:
            bg_tasks.add_task(_process_align_sync, task_id, filename)
            
        return {
            "task_id": task_id,
            "filename": filename,
            "status": "queued",
            "message": "Изображение загружено, начинается выравнивание по лазеру"
        }
        
    except HTTPException:
        raise
    except Exception as e:
        print(f"[Upload ERROR] {e}")
        raise HTTPException(500, f"Ошибка обработки: {str(e)}")