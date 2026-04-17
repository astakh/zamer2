# backend/app/services/export.py
import os, json, csv, time
from pathlib import Path
from reportlab.lib.units import mm
from reportlab.lib.pagesizes import A4
from reportlab.pdfgen import canvas
from reportlab.lib.colors import black, red
from app.config import settings

def generate_export_pack(task_id: str, panel: dict, cuts: list) -> dict:
    out_dir = Path(settings.UPLOAD_DIR) / task_id
    out_dir.mkdir(parents=True, exist_ok=True)
    
    panel_w = panel.get("width_mm", 1200)
    panel_h = panel.get("height_mm", 2400)
    
    # 🔑 Обновлённый CSV с поддержкой solid резов
    csv_path = out_dir / "cuts.csv"
    with open(csv_path, "w", newline="", encoding="utf-8") as f:
        writer = csv.writer(f)
        writer.writerow(["name", "type", "x_mm", "y_mm", "w_mm", "h_mm", "radius_mm", "x1_mm", "y1_mm", "x2_mm", "y2_mm"])
        for c in cuts:
            writer.writerow([
                c.get("name", ""), c["type"], c.get("x", 0), c.get("y", 0),
                c.get("w", 0), c.get("h", 0), c.get("r", 0),
                c.get("x1", 0), c.get("y1", 0), c.get("x2", 0), c.get("y2", 0)
            ])
            
    json_path = out_dir / "project.json"
    with open(json_path, "w", encoding="utf-8") as f:
        json.dump({"panel": panel, "cuts": cuts, "timestamp": time.time()}, f, indent=2, ensure_ascii=False)
        
    # PDF 1:1 с тайлингом
    pdf_path = out_dir / "template_1to1.pdf"
    a4_w, a4_h = A4
    tile_w = (a4_w / mm) - 2 * settings.MARGIN_MM
    tile_h = (a4_h / mm) - 2 * settings.MARGIN_MM
    tiles_x = max(1, int(panel_w / tile_w) + 1)
    tiles_y = max(1, int(panel_h / tile_h) + 1)
    c = canvas.Canvas(str(pdf_path), pagesize=A4)
    
    for ty in range(tiles_y):
        for tx in range(tiles_x):
            c.rect(settings.MARGIN_MM * mm, settings.MARGIN_MM * mm, tile_w * mm, tile_h * mm)
            c.setFont("Helvetica", 8)
            c.drawString(settings.MARGIN_MM*mm, a4_h - 10*mm, f"Лист {tx+1}x{ty+1} из {tiles_x}x{tiles_y}")
            
            c.setLineWidth(2)
            for cut in cuts:
                if cut["type"] == "solid":
                    x1 = settings.MARGIN_MM * mm + cut.get("x1", 0) * mm
                    y1 = settings.MARGIN_MM * mm + cut.get("y1", 0) * mm
                    x2 = settings.MARGIN_MM * mm + cut.get("x2", 0) * mm
                    y2 = settings.MARGIN_MM * mm + cut.get("y2", 0) * mm
                    c.setDash([4, 2])
                    c.setStrokeColor(red)
                    c.line(x1, y1, x2, y2)
                    c.setDash([])
            c.showPage()
    c.save()
    
    return {"pdf": str(pdf_path), "csv": str(csv_path), "json": str(json_path)}