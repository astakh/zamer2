# app/api/tasks.py
from fastapi import APIRouter, HTTPException
from app.services.task_manager import task_manager

router = APIRouter(prefix="/tasks", tags=["tasks"])

@router.get("/{task_id}")
async def get_task_status(task_id: str):
    task = task_manager.get_task(task_id)
    if not task:
        return {"task_id": task_id, "status": "not_found"}
    return {"task_id": task_id, **task}