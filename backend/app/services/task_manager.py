# backend/app/services/task_manager.py
import json
import os
from typing import Dict, Any, Optional
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
from app.config import settings

TASKS_FILE = os.path.join(settings.UPLOAD_DIR, "_tasks_state.json")

class TaskManager:
    def __init__(self):
        self.tasks: Dict[str, Dict[str, Any]] = {}
        self.executor = ThreadPoolExecutor(max_workers=4)
        self._load()

    def _load(self):
        try:
            Path(settings.UPLOAD_DIR).mkdir(parents=True, exist_ok=True)
            if os.path.exists(TASKS_FILE):
                with open(TASKS_FILE, "r", encoding="utf-8") as f:
                    self.tasks = json.load(f)
                print(f"[TaskManager] Loaded {len(self.tasks)} tasks from {TASKS_FILE}")
        except Exception as e:
            print(f"[TaskManager WARNING] Cannot load state: {e}")
            self.tasks = {}

    def _save(self):
        try:
            Path(settings.UPLOAD_DIR).mkdir(parents=True, exist_ok=True)
            with open(TASKS_FILE, "w", encoding="utf-8") as f:
                json.dump(self.tasks, f, ensure_ascii=False, indent=2)
        except Exception as e:
            print(f"[TaskManager ERROR] Cannot save state: {e}")

    def create_task(self, task_id: str, status: str = "pending", data: Optional[dict] = None):
        self.tasks[task_id] = {"status": status, "data": data, "error": None}
        self._save()
        print(f"[TaskManager] Created task {task_id}: {status}")

    def update_task(self, task_id: str, status: str, data: Optional[dict] = None, error: Optional[str] = None):
        if task_id in self.tasks:
            self.tasks[task_id].update({"status": status, "data": data, "error": error})
            self._save()
            print(f"[TaskManager] Updated task {task_id}: {status}")

    def get_task(self, task_id: str) -> Optional[Dict]:
        return self.tasks.get(task_id)

task_manager = TaskManager()