# backend/app/services/cv.py
import cv2
import numpy as np
import math
from pathlib import Path
from PIL import Image, ImageOps
from scipy.optimize import minimize
from typing import Dict, List, Tuple, Optional

# ---------------------------------------------------------------------------
# Константы
# ---------------------------------------------------------------------------
BG_COLOR: Tuple[int, int, int] = (248, 250, 252)
MAX_ROTATION_DEG = 45.0
MIN_LINE_FRACTION = 0.25
TOP_N_VERTICAL_LINES = 8
GREEN_LASER_HSV = (
    np.array([35, 80, 80], dtype=np.uint8),
    np.array([85, 255, 255], dtype=np.uint8)
)

# ---------------------------------------------------------------------------
# I/O
# ---------------------------------------------------------------------------
def _load_image(filepath: Path) -> np.ndarray:
    """Загрузка изображения с учётом EXIF-ориентации."""
    try:
        pil = Image.open(filepath)
        pil = ImageOps.exif_transpose(pil)
        img = cv2.cvtColor(np.array(pil), cv2.COLOR_RGB2BGR)
    except Exception:
        img = cv2.imread(str(filepath))
    if img is None:
        raise ValueError(f"Не удалось прочитать изображение: {filepath.name}")
    return img

def _save_aligned(img: np.ndarray, filepath: Path) -> Path:
    """Сохранение выровненного изображения с высоким качеством."""
    out_path = filepath.with_name(filepath.stem + "_aligned.jpg")
    ok = cv2.imwrite(
        str(out_path), img,
        [cv2.IMWRITE_JPEG_QUALITY, 95, cv2.IMWRITE_JPEG_OPTIMIZE, 1]
    )
    if not ok:
        raise RuntimeError(f"Не удалось записать файл: {out_path}")
    return out_path

def _url(path: Path) -> str:
    return f"/uploads/{path.name}"

def _fallback_result(img: np.ndarray, filepath: Path, reason: str, lines_count: int = 0) -> Dict:
    out_path = _save_aligned(img, filepath)
    h, w = img.shape[:2]
    print(f"[CV] ⚠ Fallback ({reason}): saved original as {out_path.name}")
    return {
        "aligned_path": _url(out_path), "width_px": w, "height_px": h,
        "rotation_angle": 0.0, "laser_detected": False,
        "lines_count": lines_count, "error": reason,
    }

# ---------------------------------------------------------------------------
# 🔍 Автокалибровка дисторсии по лазерному лучу
# ---------------------------------------------------------------------------
def _extract_laser_points(mask: np.ndarray, max_points: int = 300) -> np.ndarray:
    """Извлекает точки лазерного луча из маски. Прореживает для скорости."""
    pts = cv2.findNonZero(mask)
    if pts is None:
        return np.array([], dtype=np.float32)
    pts = pts.reshape(-1, 2).astype(np.float32)
    if len(pts) > max_points:
        idx = np.random.choice(len(pts), max_points, replace=False)
        pts = pts[idx]
    return pts

def _estimate_and_correct_distortion(img: np.ndarray, mask: np.ndarray) -> Tuple[np.ndarray, np.ndarray]:
    """
    Оценивает радиальную дисторсию (k1, k2) по кривизне лазерного луча.
    Возвращает скорректированное изображение и матрицу дисторсии D=[k1,k2,0,0,0].
    """
    h, w = img.shape[:2]
    pts = _extract_laser_points(mask)
    if len(pts) < 20:
        return img, np.zeros(5, dtype=np.float32)

    # 1. Оцениваем начальную кривизну (дисперсию отклонений от прямой)
    [vx, vy, cx, cy] = cv2.fitLine(pts.reshape(-1, 1, 2), cv2.DIST_L2, 0, 0.01, 0.01).flatten()
    line_pt = np.array([cx, cy])
    line_dir = np.array([vx, vy])
    line_dir /= np.linalg.norm(line_dir)
    initial_var = np.var(np.abs(np.cross(pts - line_pt, line_dir)))

    if initial_var < 4.0:  # Луч уже достаточно прямой, дисторсия минимальна
        return img, np.zeros(5, dtype=np.float32)

    # 2. Аппроксимация матрицы камеры (квадратные пиксели, оптический центр в середине)
    K = np.array([[w, 0, w/2], [0, w, h/2], [0, 0, 1]], dtype=np.float32)

    # 3. Целевая функция: минимизировать кривизну после коррекции
    def distortion_cost(params):
        k1, k2 = params
        D = np.array([k1, k2, 0, 0, 0], dtype=np.float32)
        # Undistort points в пиксельные координаты того же размера
        u_pts = cv2.undistortPoints(
            pts.reshape(1, -1, 2), K, D, P=K
        ).reshape(-1, 2)
        
        [vx, vy, cx, cy] = cv2.fitLine(u_pts.reshape(-1, 1, 2), cv2.DIST_L2, 0, 0.01, 0.01).flatten()
        lp = np.array([cx, cy])
        ld = np.array([vx, vy])
        ld /= np.linalg.norm(ld)
        return np.var(np.abs(np.cross(u_pts - lp, ld)))

    # 4. Оптимизация L-BFGS-B (быстрая, поддерживает границы)
    res = minimize(distortion_cost, x0=[0, 0], bounds=[(-1.0, 1.0), (-1.0, 1.0)], method='L-BFGS-B')
    k1, k2 = res.x
    
    # Если улучшение < 15%, считаем дисторсию незначительной
    if res.fun >= initial_var * 0.85:
        return img, np.zeros(5, dtype=np.float32)

    print(f"[CV] 🐟 Distortion corrected: k1={k1:.4f}, k2={k2:.4f}, curvature ↓ {((initial_var-res.fun)/initial_var)*100:.1f}%")
    D = np.array([k1, k2, 0, 0, 0], dtype=np.float32)
    corrected = cv2.undistort(img, K, D)
    return corrected, D

# ---------------------------------------------------------------------------
# Детекция вертикального лазера
# ---------------------------------------------------------------------------
def _build_green_laser_mask(img: np.ndarray) -> np.ndarray:
    """Создание бинарной маски для зелёного лазерного луча."""
    hsv = cv2.cvtColor(img, cv2.COLOR_BGR2HSV)
    lo, hi = GREEN_LASER_HSV
    mask = cv2.inRange(hsv, lo, hi)
    
    # Морфология: удаление шума + усиление линий
    k3 = cv2.getStructuringElement(cv2.MORPH_RECT, (3, 3))
    kv = cv2.getStructuringElement(cv2.MORPH_RECT, (1, 9))
    mask = cv2.morphologyEx(mask, cv2.MORPH_OPEN, k3, iterations=1)
    mask = cv2.morphologyEx(mask, cv2.MORPH_CLOSE, kv, iterations=2)
    mask = cv2.dilate(mask, k3, iterations=1)
    return mask

def _hough_vertical_lines(mask: np.ndarray, img_w: int, img_h: int) -> Optional[np.ndarray]:
    """Детекция только вертикальных линий через HoughLinesP."""
    min_side = min(img_w, img_h)
    lines = cv2.HoughLinesP(
        mask,
        rho=1,
        theta=np.pi / 180,
        threshold=max(30, int(min_side * 0.04)),
        minLineLength=int(min_side * MIN_LINE_FRACTION),
        maxLineGap=int(min_side * 0.06)
    )
    if lines is None:
        return None
    
    # Фильтрация: оставляем только вертикали (70°–110°)
    vertical = []
    for seg in lines[:, 0]:
        x1, y1, x2, y2 = seg
        angle = math.degrees(math.atan2(y2 - y1, x2 - x1))
        if angle > 90:
            angle -= 180
        elif angle <= -90:
            angle += 180
        if abs(angle) > 70:
            vertical.append(seg.tolist())
    
    if not vertical:
        return None
    
    vertical.sort(key=lambda s: math.hypot(s[2]-s[0], s[3]-s[1]), reverse=True)
    return np.array(vertical[:TOP_N_VERTICAL_LINES], dtype=np.int32)

def _fit_line_subpixel(segments: List[List[int]]) -> Optional[Tuple[float, float, float, float]]:
    """Линейная регрессия с субпиксельной точностью."""
    if not segments:
        return None
    
    pts = []
    for s in segments:
        pts.extend([(s[0], s[1]), (s[2], s[3])])
    
    if len(pts) < 2:
        return None
    
    pts_arr = np.array(pts, dtype=np.float64)
    vx = np.var(pts_arr[:, 0])
    vy = np.var(pts_arr[:, 1])
    
    if vx > vy:
        x_mean, y_mean = pts_arr[:, 0].mean(), pts_arr[:, 1].mean()
        num = np.sum((pts_arr[:, 0] - x_mean) * (pts_arr[:, 1] - y_mean))
        den = np.sum((pts_arr[:, 0] - x_mean) ** 2)
        if abs(den) < 1e-9: return None
        k = num / den
        b = y_mean - k * x_mean
        x1, x2 = 0.0, float(pts_arr[:, 0].max() - pts_arr[:, 0].min())
        y1, y2 = k * x1 + b, k * x2 + b
    else:
        x_mean, y_mean = pts_arr[:, 0].mean(), pts_arr[:, 1].mean()
        num = np.sum((pts_arr[:, 0] - x_mean) * (pts_arr[:, 1] - y_mean))
        den = np.sum((pts_arr[:, 1] - y_mean) ** 2)
        if abs(den) < 1e-9: return None
        k = num / den
        b = x_mean - k * y_mean
        y1, y2 = 0.0, float(pts_arr[:, 1].max() - pts_arr[:, 1].min())
        x1, x2 = k * y1 + b, k * y2 + b
    
    return (x1, y1, x2, y2)

def _calc_vertical_deviation(fitted_line: Tuple[float, float, float, float]) -> float:
    x1, y1, x2, y2 = fitted_line
    dx = x2 - x1
    dy = y2 - y1
    if abs(dy) < 1e-9:
        return 90.0
    return math.degrees(math.atan2(dx, dy))

# ---------------------------------------------------------------------------
# Поворот изображения
# ---------------------------------------------------------------------------
def _rotate_image_subpixel(img: np.ndarray, angle_deg: float) -> np.ndarray:
    h, w = img.shape[:2]
    center = (w / 2, h / 2)
    M = cv2.getRotationMatrix2D(center, angle_deg, 1.0)
    
    cos_a, sin_a = abs(M[0, 0]), abs(M[0, 1])
    nw = int(h * sin_a + w * cos_a)
    nh = int(h * cos_a + w * sin_a)
    
    M[0, 2] += (nw / 2) - center[0]
    M[1, 2] += (nh / 2) - center[1]
    
    return cv2.warpAffine(
        img, M, (nw, nh),
        flags=cv2.INTER_CUBIC,
        borderMode=cv2.BORDER_CONSTANT,
        borderValue=BG_COLOR
    )

def _draw_laser_overlay(img: np.ndarray, segments: List[List[int]]) -> np.ndarray:
    overlay = img.copy()
    for s in segments:
        cv2.line(overlay, (s[0], s[1]), (s[2], s[3]), (0, 255, 0), 2)
    return overlay

# ---------------------------------------------------------------------------
# Публичный API
# ---------------------------------------------------------------------------
def detect_and_align_laser(filepath: Path) -> Dict:
    print(f"[CV] Processing: {filepath.name}")
    
    img = _load_image(filepath)
    h, w = img.shape[:2]
    
    # 1. Первичная маска для оценки дисторсии
    mask_initial = _build_green_laser_mask(img)
    
    # 2. Автокоррекция «рыбьего глаза»
    img_corrected, D = _estimate_and_correct_distortion(img, mask_initial)
    if np.any(D):
        img = img_corrected  # Заменяем на скорректированное
    
    # 3. Повторная маска на чистом изображении
    mask = _build_green_laser_mask(img)
    lines = _hough_vertical_lines(mask, img.shape[1], img.shape[0])
    
    if lines is None or len(lines) == 0:
        return _fallback_result(img, filepath, "Вертикальный лазер не найден", 0)
    
    print(f"[CV] Found {len(lines)} vertical segments")
    
    segments_list = lines.tolist()
    fitted = _fit_line_subpixel(segments_list)
    
    if fitted is None:
        return _fallback_result(img, filepath, "Не удалось аппроксимировать линию", len(lines))
    
    deviation = _calc_vertical_deviation(fitted)
    print(f"[CV] Vertical deviation: {deviation:.4f}°")
    
    # 4. Поворот
    if abs(deviation) > 0.05:
        rotated = _rotate_image_subpixel(img, -deviation)
        out_path = _save_aligned(rotated, filepath)
        nh, nw = rotated.shape[:2]
        print(f"[CV] ✓ Rotated: {img.shape[1]}×{img.shape[0]} → {nw}×{nh}, angle={-deviation:.4f}°")
        
        overlay = _draw_laser_overlay(rotated, segments_list)
        overlay_path = out_path.with_name(out_path.stem + "_debug.jpg")
        cv2.imwrite(str(overlay_path), overlay, [cv2.IMWRITE_JPEG_QUALITY, 85])
        
        return {
            "aligned_path": _url(out_path),
            "width_px": nw,
            "height_px": nh,
            "rotation_angle": round(-deviation, 4),
            "laser_detected": True,
            "vertical_line_angle": round(90.0 + deviation, 4),
            "lines_count": len(lines),
            "error": None
        }
    
    out_path = _save_aligned(img, filepath)
    print(f"[CV] ✓ No rotation needed (deviation < 0.05°)")
    
    return {
        "aligned_path": _url(out_path),
        "width_px": img.shape[1],
        "height_px": img.shape[0],
        "rotation_angle": 0.0,
        "laser_detected": True,
        "vertical_line_angle": 90.0,
        "lines_count": len(lines),
        "error": None
    }