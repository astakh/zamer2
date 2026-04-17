// frontend/src/components/CutTool/CutHandlers.ts
import { Cut } from '../../types'

export interface HandlerContext {
  panel: { x: number; y: number; width: number; height: number }
  image: { heightPx: number }
  mmPerPixel: number
  updateCut: (id: string, updates: Partial<Cut>) => void
}

/**
 * 🔑 Обработка перетаскивания
 * Для solid-реза Konva возвращает смещение (offset) всего отрезка.
 * Мы конвертируем смещение в мм (с инверсией Y) и применяем к x1,y1,x2,y2.
 */
export const handleDragEnd = (
  e: any,
  cut: Cut,
  ctx: HandlerContext
) => {
  if (!ctx.panel) return
  const node = e.target
  
  if (cut.type === 'solid') {
    const offsetX = node.x()
    const offsetY = node.y()
    node.x(0) // Сбрасываем offset Konva
    node.y(0)
    
    // Конвертируем пиксельное смещение в мм
    const dxMm = offsetX * ctx.mmPerPixel
    const dyMm = -offsetY * ctx.mmPerPixel // Инверсия оси Y
    
    ctx.updateCut(cut.id, {
      x1: (cut.x1 ?? 0) + dxMm,
      y1: (cut.y1 ?? 0) + dyMm,
      x2: (cut.x2 ?? 0) + dxMm,
      y2: (cut.y2 ?? 0) + dyMm
    })
    return
  }

  // Остальные типы используют абсолютные координаты
  const imgX = node.x()
  const imgY = node.y()
  const newX = imgX * ctx.mmPerPixel - ctx.panel.x
  const imageHeightMm = ctx.image.heightPx * ctx.mmPerPixel
  
  if (cut.type === 'circle' || cut.type === 'ellipse') {
    const centerMmFromImageBottom = imageHeightMm - (imgY * ctx.mmPerPixel)
    const newY = centerMmFromImageBottom - ctx.panel.y
    ctx.updateCut(cut.id, { x: newX, y: newY })
  } else if (cut.type === 'rect') {
    const cutHeightPx = (cut.h || 100) / ctx.mmPerPixel
    const bottomEdgePx = imgY + cutHeightPx
    const bottomEdgeMmFromImageBottom = imageHeightMm - (bottomEdgePx * ctx.mmPerPixel)
    const newY = bottomEdgeMmFromImageBottom - ctx.panel.y
    ctx.updateCut(cut.id, { x: newX, y: newY })
  }
}

/**
 * Обработка изменения размера (трансформация)
 */
export const handleTransformEnd = (
  e: any,
  cut: Cut,
  ctx: HandlerContext
) => {
  const node = e.target
  const sx = node.scaleX()
  const sy = node.scaleY()
  
  node.scaleX(1)
  node.scaleY(1)
  
  if (cut.type === 'rect') {
    ctx.updateCut(cut.id, {
      w: Math.max(10, (cut.w || 100) * sx),
      h: Math.max(10, (cut.h || 100) * sy)
    })
  } 
  else if (cut.type === 'circle') {
    if (Math.abs(sx - sy) > 0.05) {
      const baseR = cut.r || 50
      ctx.updateCut(cut.id, { type: 'ellipse', rx: Math.max(5, baseR * sx), ry: Math.max(5, baseR * sy), r: undefined })
    } else {
      ctx.updateCut(cut.id, { r: Math.max(5, (cut.r || 50) * Math.sqrt(sx * sy)) })
    }
  } 
  else if (cut.type === 'ellipse') {
    ctx.updateCut(cut.id, {
      rx: Math.max(5, (cut.rx || 50) * sx),
      ry: Math.max(5, (cut.ry || 50) * sy)
    })
  }
  // solid и polygon не поддерживают transform
}