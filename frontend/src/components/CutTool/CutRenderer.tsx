// frontend/src/components/CutTool/CutRenderer.tsx
import React from 'react'
import { Rect, Circle, Ellipse, Line } from 'react-konva'
import { Cut } from '../../types'

export interface CutRendererProps {
  cut: Cut
  panel: { x: number; y: number; width: number; height: number }
  image: { heightPx: number }
  mmPerPixel: number
  selected: boolean
  onDragEnd: (e: any) => void
  onTransformEnd: (e: any) => void
  onClick: () => void
}

/**
 * Конвертация мм (относительно панели) → пиксели изображения (Konva, Y=0 сверху)
 */
const mmToPx = (
  mmFromPanelLeft: number,
  mmFromPanelBottom: number,
  panel: { x: number; y: number },
  imageHeightMm: number,
  mmPerPixel: number
) => {
  const mmFromImageLeft = panel.x + mmFromPanelLeft
  const mmFromImageBottom = panel.y + mmFromPanelBottom
  const mmFromImageTop = imageHeightMm - mmFromImageBottom
  return {
    x: mmFromImageLeft / mmPerPixel,
    y: mmFromImageTop / mmPerPixel
  }
}

export const CutRenderer: React.FC<CutRendererProps> = ({
  cut, panel, image, mmPerPixel, selected, onDragEnd, onTransformEnd, onClick
}) => {
  const imageHeightMm = image.heightPx * mmPerPixel
  const strokeColor = selected ? '#2563eb' : (cut.type === 'solid' ? '#ea580c' : '#ef4444')
  const strokeWidth = cut.type === 'solid' ? 4 : (selected ? 3 : 2)

  // ─── Прямоугольник ───
  if (cut.type === 'rect') {
    const w = cut.w || 100, h = cut.h || 100
    const topLeft = mmToPx(cut.x || 0, cut.y || 0, panel, imageHeightMm, mmPerPixel)
    return (
      <Rect
        key={cut.id}
        id={cut.id}
        x={topLeft.x}
        y={topLeft.y}
        width={w / mmPerPixel}
        height={h / mmPerPixel}
        stroke={strokeColor}
        strokeWidth={strokeWidth}
        fill="rgba(239,68,68,0.1)"
        draggable
        onClick={onClick}
        onDragEnd={onDragEnd}
        onTransformEnd={onTransformEnd}
      />
    )
  }

  // ─── Круг ───
  if (cut.type === 'circle') {
    const r = cut.r || 50
    const center = mmToPx(cut.x || 0, cut.y || 0, panel, imageHeightMm, mmPerPixel)
    return (
      <Circle
        key={cut.id}
        id={cut.id}
        x={center.x}
        y={center.y}
        radius={r / mmPerPixel}
        stroke={strokeColor}
        strokeWidth={strokeWidth}
        fill="rgba(239,68,68,0.1)"
        draggable
        onClick={onClick}
        onDragEnd={onDragEnd}
        onTransformEnd={onTransformEnd}
      />
    )
  }

  // ─── Эллипс ───
  if (cut.type === 'ellipse') {
    const rx = cut.rx || 50, ry = cut.ry || 50
    const center = mmToPx(cut.x || 0, cut.y || 0, panel, imageHeightMm, mmPerPixel)
    return (
      <Ellipse
        key={cut.id}
        id={cut.id}
        x={center.x}
        y={center.y}
        radiusX={rx / mmPerPixel}
        radiusY={ry / mmPerPixel}
        stroke={strokeColor}
        strokeWidth={strokeWidth}
        fill="rgba(239,68,68,0.1)"
        draggable
        onClick={onClick}
        onDragEnd={onDragEnd}
        onTransformEnd={onTransformEnd}
      />
    )
  }

  // 🔑 Сплошной рез — ПРОСТОЙ ОТРЕЗОК с абсолютными координатами
  if (cut.type === 'solid') {
    const p1 = mmToPx(cut.x1 ?? 0, cut.y1 ?? 0, panel, imageHeightMm, mmPerPixel)
    const p2 = mmToPx(cut.x2 ?? 0, cut.y2 ?? 0, panel, imageHeightMm, mmPerPixel)
    
    return (
      <Line
        key={cut.id}
        id={cut.id}
        points={[p1.x, p1.y, p2.x, p2.y]}
        stroke={strokeColor}
        strokeWidth={strokeWidth}
        hitStrokeWidth={20}  // Увеличена зона клика для удобства
        lineCap="round"
        lineJoin="round"
        draggable
        onClick={onClick}
        onDragEnd={onDragEnd}
        // Transformer отключён для solid — не меняем длину/угол через ручку
      />
    )
  }

  // ─── Многоугольник ───
  if (cut.type === 'polygon' && cut.points) {
    const pts: number[] = []
    for (let i = 0; i < cut.points.length; i += 2) {
      const px = mmToPx(cut.points[i], cut.points[i + 1], panel, imageHeightMm, mmPerPixel)
      pts.push(px.x, px.y)
    }
    return (
      <Line
        key={cut.id}
        id={cut.id}
        points={pts}
        closed
        stroke={strokeColor}
        strokeWidth={strokeWidth}
        fill="rgba(239,68,68,0.1)"
        draggable
        onClick={onClick}
      />
    )
  }

  return null
}