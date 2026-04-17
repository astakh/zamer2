# backend/app/services/storage.py
import os
import time
import uuid
from pathlib import Path
from app.config import settings

def save_upload_file(file_bytes: bytes, original_name: str) -> str:
    """Сохраняет файл и возвращает имя. Бросает исключение при ошибке."""
    upload_path = Path(settings.UPLOAD_DIR)
    
    # 🔑 Создаем папку, если нет
    try:
        upload_path.mkdir(parents=True, exist_ok=True)
        print(f"[Storage] Upload directory ready: {upload_path}")
    except Exception as e:
        print(f"[Storage ERROR] Cannot create directory {upload_path}: {e}")
        raise RuntimeError(f"Не удалось создать папку загрузок: {e}")
    
    file_id = uuid.uuid4().hex
    ext = Path(original_name).suffix or ".jpg"
    filename = f"{file_id}{ext}"
    filepath = upload_path / filename
    
    try:
        filepath.write_bytes(file_bytes)
        print(f"[Storage] ✓ Saved: {filepath} ({len(file_bytes)} bytes)")
        return filename
    except Exception as e:
        print(f"[Storage ERROR] Cannot write file {filepath}: {e}")
        raise RuntimeError(f"Не удалось сохранить файл: {e}")

def get_filepath(filename: str) -> Path:
    return Path(settings.UPLOAD_DIR) / filename

def cleanup_old_files():
    """Удаляет файлы старше 24 часов"""
    threshold = time.time() - (settings.FILE_TTL_HOURS * 3600)
    upload_dir = Path(settings.UPLOAD_DIR)
    
    if not upload_dir.exists():
        return
    
    for f in upload_dir.iterdir():
        if f.is_file() and f.name != "_tasks_state.json" and f.stat().st_mtime < threshold:
            try:
                f.unlink()
                print(f"[Cleanup] Deleted: {f.name}")
            except Exception as e:
                print(f"[Cleanup ERROR] Cannot delete {f}: {e}")
    
    # Чистим папки экспорта
    for d in upload_dir.iterdir():
        if d.is_dir() and d.stat().st_mtime < threshold:
            import shutil
            try:
                shutil.rmtree(d, ignore_errors=True)
                print(f"[Cleanup] Deleted folder: {d.name}")
            except Exception as e:
                print(f"[Cleanup ERROR] Cannot delete folder {d}: {e}")