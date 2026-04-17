// frontend/src/components/PanelTool.tsx
import React, { useState, useEffect, useRef } from 'react'
import { Stage, Layer, Image as KonvaImage, Rect, Text, Group } from 'react-konva'
import { useProjectStore } from '../store/useProjectStore'

const PRESETS = [
  { label: '1200×2400', w: 1200, h: 2400 },
  { label: '600×1200', w: 600, h: 1200 },
  { label: '900×1800', w: 900, h: 1800 }
]

export const PanelTool: React.FC = () => {
  const { image, panel, calibration, setPanel, confirmPanelPlacement } = useProjectStore()
  const [imgEl, setImgEl] = useState<HTMLImageElement | null>(null)
  const [width, setWidth] = useState('1200')
  const [height, setHeight] = useState('2400')
  
  const stageRef = useRef<any>(null)
  const containerRef = useRef<HTMLDivElement>(null)
  const [containerSize, setContainerSize] = useState({ w: 1200, h: 800 })

  const mmPerPixel = calibration.mmPerPixel || 1.0
  const imageHeightMm = image.heightPx * mmPerPixel

  // Отслеживаем размер контейнера
  useEffect(() => {
    const updateSize = () => {
      if (containerRef.current) {
        setContainerSize({
          w: containerRef.current.clientWidth,
          h: containerRef.current.clientHeight
        })
      }
    }
    updateSize()
    window.addEventListener('resize', updateSize)
    return () => window.removeEventListener('resize', updateSize)
  }, [])

  // Загрузка изображения и начальное центрирование
  useEffect(() => {
    if (!image.aligned) return
    const img = new window.Image()
    img.onload = () => {
      setImgEl(img)
      setTimeout(() => {
        const stage = stageRef.current
        if (!stage || !img) return
        const scale = Math.min(containerSize.w / image.widthPx, containerSize.h / image.heightPx, 0.9)
        stage.scale({ x: scale, y: scale })
        stage.position({
          x: (containerSize.w - image.widthPx * scale) / 2,
          y: (containerSize.h - image.heightPx * scale) / 2
        })
        stage.batchDraw()
      }, 50)
    }
    img.src = image.aligned
    return () => { img.onload = null }
  }, [image.aligned, containerSize])

  // Зум колесом мыши
  const handleWheel = (e: any) => {
    e.evt.preventDefault()
    const stage = stageRef.current
    if (!stage) return

    const oldScale = stage.scaleX()
    const pointer = stage.getPointerPosition()
    if (!pointer) return
    
    // 🔑 Надёжное получение локальной точки
    const transform = stage.getAbsoluteTransform().copy()
    transform.invert()
    const mousePointTo = transform.point(pointer)

    const delta = e.evt.deltaY > 0 ? -0.1 : 0.1
    const newScale = Math.max(0.1, Math.min(5, oldScale + delta))

    stage.scale({ x: newScale, y: newScale })
    stage.position({
      x: pointer.x - mousePointTo.x * newScale,
      y: pointer.y - mousePointTo.y * newScale,
    })
    stage.batchDraw()
  }

  // Клик по холсту — установка угла панели
  const handleStageClick = (e: any) => {
    if (panel || e.target !== e.target.getStage() || !stageRef.current) return
    
    const stage = stageRef.current
    const pointer = stage.getPointerPosition()
    if (!pointer) return

    // 🔑 Координаты в пространстве изображения (0,0 = верхний левый угол фото)
    const transform = stage.getAbsoluteTransform().copy()
    transform.invert()
    const imgPos = transform.point(pointer)

    console.log(`[PanelTool] 🔍 Клик (пиксели изображения, 0,0=верх лево):`, { 
      x: imgPos.x.toFixed(2), 
      y: imgPos.y.toFixed(2) 
    })

    // Игнорируем клики за пределами фото
    if (imgPos.x < 0 || imgPos.x > image.widthPx || imgPos.y < 0 || imgPos.y > image.heightPx) {
      console.warn(`[PanelTool] ⚠️ Клик за пределами фото, игнорировано`)
      return
    }

    // 🔑 Y инвертируем: Konva 0 сверху, панель задаётся от НИЖНЕГО края изображения
    const xMm = imgPos.x * mmPerPixel
    const yMm = imageHeightMm - (imgPos.y * mmPerPixel)

    console.log(`[PanelTool] 📏 Панель (мм от левого нижнего угла фото):`, { 
      x: xMm.toFixed(2), 
      y: yMm.toFixed(2), 
      w: width, 
      h: height 
    })

    setPanel({
      x: xMm,
      y: yMm,
      width: parseFloat(width) || 1200,
      height: parseFloat(height) || 2400
    })
  }

  // 🔑 Перетаскивание панели
  const handleDragEnd = (e: any) => {
    if (!panel) return
    
    // e.target.x/y — координаты ВЕРХНЕГО левого угла в пикселях изображения (Konva Y растёт вниз)
    const imgX = e.target.x()
    const imgY = e.target.y()

    console.log(`[PanelTool] 🖱️ Drag end (пиксели, верхний край):`, { x: imgX.toFixed(2), y: imgY.toFixed(2) })

    // 1. Верхний край в мм от НИЖНЕГО края изображения
    const topEdgeMm = imageHeightMm - (imgY * mmPerPixel)
    // 2. panel.y — это координата НИЖНЕГО края. Вычитаем высоту панели.
    const newBottomY = topEdgeMm - panel.height

    console.log(`[PanelTool] 📏 Обновлено (мм от нижнего края):`, { x: (imgX * mmPerPixel).toFixed(2), y: newBottomY.toFixed(2) })

    setPanel({ ...panel, x: imgX * mmPerPixel, y: newBottomY })
  }

  if (!imgEl) return <div className="p-8 text-center text-slate-500">Загрузка изображения...</div>

  // 🔑 Координаты панели для рендера в пикселях изображения (Konva: Y=0 сверху)
  const panelXpx = panel ? panel.x / mmPerPixel : 0
  // panelYpx — координата ВЕРХНЕГО края (т.к. Y растёт вниз в Konva)
  const panelYpx = panel ? (imageHeightMm - panel.y - panel.height) / mmPerPixel : 0
  const panelWpx = panel ? panel.width / mmPerPixel : 0
  const panelHpx = panel ? panel.height / mmPerPixel : 0

  console.log(`[PanelTool] 🎨 Рендер панели (пиксели, верхний угол):`, { 
    x: panelXpx.toFixed(2), 
    y: panelYpx.toFixed(2), 
    w: panelWpx.toFixed(2), 
    h: panelHpx.toFixed(2) 
  })

  return (
    <div className="flex flex-col h-full gap-4">
      {/* Холст */}
      <div ref={containerRef} className="flex-1 min-h-[300px] border rounded-lg overflow-hidden bg-white relative">
        <Stage
          ref={stageRef}
          width={containerSize.w}
          height={containerSize.h}
          onWheel={handleWheel}
          onClick={handleStageClick}
          draggable
          style={{ cursor: panel ? 'grab' : 'crosshair' }}
        >
          <Layer>
            {/* 🔑 Группа гарантирует синхронную трансформацию всех элементов */}
            <Group>
              <KonvaImage image={imgEl} width={image.widthPx} height={image.heightPx} listening={false} />
              
              {panel && (
                <Rect
                  x={panelXpx}
                  y={panelYpx}
                  width={panelWpx}
                  height={panelHpx}
                  stroke="#2563eb"
                  strokeWidth={2}
                  dash={[5, 5]}
                  fill="rgba(37, 99, 235, 0.1)"
                  draggable={true}
                  onDragEnd={handleDragEnd}
                  hitStrokeWidth={15}
                />
              )}
              
              {!panel && (
                <Text
                  x={20} y={20}
                  text="👉 Кликните в левый НИЖНИЙ угол панели"
                  fontSize={14} fill="#64748b"
                  background="rgba(255,255,255,0.9)" padding={8} cornerRadius={4}
                  listening={false}
                />
              )}
            </Group>
          </Layer>
        </Stage>
        <div className="absolute bottom-2 left-2 bg-white/80 px-2 py-1 text-xs rounded text-slate-500 pointer-events-none">
          Колесо: зум • Перетаскивание фона: сдвиг • Панель: можно двигать
        </div>
      </div>

      {/* Панель управления */}
      <div className="bg-white p-4 rounded-lg border max-h-[40vh] overflow-y-auto">
        {!panel ? (
          <>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-4">
              <div>
                <label className="block text-sm font-medium mb-1">Ширина (мм)</label>
                <input type="number" value={width} onChange={e => setWidth(e.target.value)} className="w-full px-3 py-2 border rounded" min="100" max="5000" />
              </div>
              <div>
                <label className="block text-sm font-medium mb-1">Высота (мм)</label>
                <input type="number" value={height} onChange={e => setHeight(e.target.value)} className="w-full px-3 py-2 border rounded" min="100" max="5000" />
              </div>
              <div className="flex flex-wrap gap-2 items-end">
                {PRESETS.map(p => (
                  <button key={p.label} onClick={() => { setWidth(p.w.toString()); setHeight(p.h.toString()) }} className="px-3 py-2 text-sm border rounded hover:bg-primary hover:text-white transition">
                    {p.label}
                  </button>
                ))}
              </div>
            </div>
            <div className="text-xs text-slate-500 mb-3">
              💡 Укажите размеры, затем кликните в угол панели на фото.
            </div>
          </>
        ) : (
          <div className="text-center space-y-3">
            <div className="p-3 bg-blue-50 text-blue-800 rounded text-sm">
              ✅ Панель размещена: {panel?.width}×{panel?.height} мм.<br/>
              Переместите её мышью, если нужно подогнать.
            </div>
            <button
              onClick={confirmPanelPlacement}
              className="w-full py-3 bg-green-600 text-white rounded-lg font-medium hover:bg-green-700 transition shadow-sm"
            >
              → Подтвердить расположение и перейти к вырезам
            </button>
            <button
              onClick={() => setPanel(null)}
              className="text-sm text-slate-500 hover:text-primary"
            >
              Переместить заново
            </button>
          </div>
        )}
      </div>
    </div>
  )
}