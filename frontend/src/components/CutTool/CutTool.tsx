// frontend/src/components/CutTool/CutTool.tsx
import React, { useState, useRef, useEffect } from 'react'
import { Stage, Layer, Image as KonvaImage, Line, Transformer, Group, Rect as KonvaRect } from 'react-konva'
import { useProjectStore } from '../../store/useProjectStore'
import { Cut } from '../../types'
import { CutRenderer } from './CutRenderer'
import { handleDragEnd, handleTransformEnd, HandlerContext } from './CutHandlers'
import { CUT_TYPES, PRESET_CUTS } from './constants'

export const CutTool: React.FC = () => {
  const { 
    image, panel, cuts, addCut, updateCut, removeCut, 
    selectedCutId, setSelectedCut, setStep, calibration 
  } = useProjectStore()
  
  const [imgEl, setImgEl] = useState<HTMLImageElement | null>(null)
  const [activeTool, setActiveTool] = useState<Cut['type'] | null>(null)
  const [polyPoints, setPolyPoints] = useState<number[]>([])
  const [showPresets, setShowPresets] = useState(false)
  const [solidStart, setSolidStart] = useState<{x: number; y: number} | null>(null)
  
  const trRef = useRef<any>(null)
  const stageRef = useRef<any>(null)
  const containerRef = useRef<HTMLDivElement>(null)
  const [containerSize, setContainerSize] = useState({ w: 1200, h: 800 })
  
  const mmPerPixel = calibration.mmPerPixel || 1.0

  // Отслеживание размера контейнера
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
      // Центрируем после загрузки DOM
      setTimeout(() => {
        const stage = stageRef.current
        if (!stage || !img) return
        const scale = Math.min(
          containerSize.w / image.widthPx, 
          containerSize.h / image.heightPx, 
          0.9
        )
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
    const mousePointTo = { 
      x: (pointer.x - stage.x()) / oldScale, 
      y: (pointer.y - stage.y()) / oldScale 
    }
    
    const delta = e.evt.deltaY > 0 ? -0.1 : 0.1
    const newScale = Math.max(0.1, Math.min(5, oldScale + delta))
    
    stage.scale({ x: newScale, y: newScale })
    stage.position({
      x: pointer.x - mousePointTo.x * newScale,
      y: pointer.y - mousePointTo.y * newScale,
    })
    stage.batchDraw()
  }

  // 🔑 Получение координат в пространстве изображения (0,0 = верхний левый угол)
  const getImgCoords = () => {
    const stage = stageRef.current
    if (!stage) return { x: 0, y: 0 }
    const transform = stage.getAbsoluteTransform().copy()
    transform.invert()
    return transform.point(stage.getPointerPosition())
  }

  // Контекст для обработчиков
  const handlerCtx: HandlerContext = { 
    panel: panel!, 
    image, 
    mmPerPixel, 
    updateCut 
  }

  // Обработка клика по холсту
  const handleStageClick = (e: any) => {
    if (!panel || !activeTool || e.target !== e.target.getStage() || !stageRef.current) return
    
    const imgPos = getImgCoords()
    const imageHeightMm = image.heightPx * mmPerPixel
    
    // Конвертируем пиксели изображения → мм относительно панели
    const mmFromImageLeft = imgPos.x * mmPerPixel
    const mmFromImageTop = imgPos.y * mmPerPixel
    const mmFromImageBottom = imageHeightMm - mmFromImageTop
    
    const xMm = mmFromImageLeft - panel.x
    const yMm = mmFromImageBottom - panel.y

    // 🔑 Создание сплошного реза в 2 клика
    if (activeTool === 'solid') {
      if (!solidStart) {
        // Первый клик — запоминаем начало отрезка
        setSolidStart({ x: xMm, y: yMm })
      } else {
        // Второй клик — создаём отрезок
        const dx = Math.abs(xMm - solidStart.x)
        const dy = Math.abs(yMm - solidStart.y)
        
        // Игнорируем случайные двойные клики в одну точку
        if (dx < 2 && dy < 2) return
        
        addCut({ 
          type: 'solid', 
          name: `Рез ${cuts.length + 1}`, 
          x: 0, y: 0,  // не используются для solid
          x1: solidStart.x, y1: solidStart.y,  // начало в мм от панели
          x2: xMm, y2: yMm  // конец в мм от панели
        })
        setSolidStart(null)
        setActiveTool(null)
      }
      return
    }

    // Создание полигона: накапливаем точки
    if (activeTool === 'polygon') {
      setPolyPoints([...polyPoints, imgPos.x, imgPos.y])
      return
    }

    // Создание остальных типов вырезов
    addCut({
      type: activeTool, 
      name: `Вырез ${cuts.length + 1}`, 
      x: xMm, y: yMm,
      w: activeTool === 'rect' ? 100 : undefined, 
      h: activeTool === 'rect' ? 100 : undefined,
      r: activeTool === 'circle' ? 50 : undefined,
      rx: activeTool === 'ellipse' ? 50 : undefined, 
      ry: activeTool === 'ellipse' ? 50 : undefined
    })
    setActiveTool(null)
  }

  // Добавление выреза из шаблона
  const addPresetCut = (preset: typeof PRESET_CUTS[0]) => {
    if (!panel) return
    addCut({ 
      type: preset.type, 
      name: preset.label, 
      x: panel.width / 2, 
      y: panel.height / 2, 
      w: preset.w, 
      h: preset.h, 
      r: preset.r 
    })
    setShowPresets(false)
  }

  // Завершение рисования полигона
  const finishPolygon = () => {
    if (!panel || polyPoints.length < 6) return
    
    const pointsMm: number[] = []
    const imageHeightMm = image.heightPx * mmPerPixel
    
    for (let i = 0; i < polyPoints.length; i += 2) {
      const mmFromImageLeft = polyPoints[i] * mmPerPixel
      const mmFromImageTop = polyPoints[i+1] * mmPerPixel
      const mmFromImageBottom = imageHeightMm - mmFromImageTop
      
      pointsMm.push(
        mmFromImageLeft - panel.x,      // x в мм от панели
        mmFromImageBottom - panel.y     // y в мм от панели
      )
    }
    
    addCut({ 
      type: 'polygon', 
      name: `Полигон ${cuts.length + 1}`, 
      x: 0, y: 0, 
      points: pointsMm 
    })
    setPolyPoints([])
    setActiveTool(null)
  }

  // Обновление Transformer при выборе выреза
  useEffect(() => {
    if (selectedCutId && trRef.current && stageRef.current) {
      const node = stageRef.current.findOne(`#${selectedCutId}`)
      if (node) { 
        trRef.current.nodes([node])
        trRef.current.getLayer()?.batchDraw() 
      }
    }
  }, [selectedCutId, cuts, mmPerPixel])

  if (!imgEl || !panel) {
    return <div className="p-8 text-center text-slate-500">Сначала укажите параметры панели</div>
  }

  // Подсказка для режима solid
  const solidHint = solidStart 
    ? '✋ Кликните в точке окончания реза' 
    : '✋ Кликните в точке начала реза'

  // Рендер панели (для визуализации границ)
  const imageHeightMm = image.heightPx * mmPerPixel
  const panelXpx = panel.x / mmPerPixel
  const panelYpx = (imageHeightMm - panel.y - panel.height) / mmPerPixel

  return (
    <div className="grid grid-cols-1 lg:grid-cols-4 gap-6 h-full">
      {/* Холст */}
      <div ref={containerRef} className="lg:col-span-3 border rounded-lg overflow-hidden bg-white relative">
        <Stage 
          ref={stageRef} 
          width={containerSize.w} 
          height={containerSize.h} 
          onWheel={handleWheel} 
          onClick={handleStageClick} 
          draggable 
          style={{ cursor: activeTool ? 'crosshair' : 'default' }}
        >
          <Layer>
            <Group>
              {/* Фоновое изображение */}
              <KonvaImage 
                image={imgEl} 
                width={image.widthPx} 
                height={image.heightPx} 
                listening={false} 
              />
              
              {/* Границы панели */}
              <KonvaRect 
                x={panelXpx} 
                y={panelYpx} 
                width={panel.width / mmPerPixel} 
                height={panel.height / mmPerPixel} 
                stroke="#2563eb" 
                strokeWidth={2} 
                fill="rgba(37,99,235,0.03)" 
                listening={false} 
              />
              
              {/* Рендер всех вырезов */}
              {cuts.map(cut => (
                <CutRenderer 
                  key={cut.id} 
                  cut={cut} 
                  panel={panel} 
                  image={image} 
                  mmPerPixel={mmPerPixel} 
                  selected={selectedCutId === cut.id} 
                  onDragEnd={(e) => handleDragEnd(e, cut, handlerCtx)} 
                  onTransformEnd={(e) => handleTransformEnd(e, cut, handlerCtx)} 
                  onClick={() => setSelectedCut(cut.id)} 
                />
              ))}
              
              {/* Предпросмотр полигона в процессе рисования */}
              {activeTool === 'polygon' && polyPoints.length > 1 && (
                <Line 
                  points={polyPoints} 
                  stroke="#22c55e" 
                  strokeWidth={2} 
                  dash={[4, 4]}
                />
              )}
              
              {/* Transformer для выделения и ресайза */}
              <Transformer 
                ref={trRef} 
                boundBoxFunc={(old: any, newBox: any) => 
                  newBox.width < 20 || newBox.height < 20 ? old : newBox
                } 
              />
            </Group>
          </Layer>
        </Stage>
        
        {/* Подсказка режима */}
        {activeTool && (
          <div className="absolute top-2 left-1/2 -translate-x-1/2 bg-black/70 text-white px-3 py-1 rounded-full text-sm pointer-events-none">
            {activeTool === 'solid' ? solidHint : 'Кликните для размещения'}
          </div>
        )}
      </div>

      {/* Панель управления */}
      <div className="space-y-4 overflow-y-auto pr-2">
        {/* Выбор типа реза */}
        <div className="p-4 bg-surface rounded-lg">
          <p className="text-sm font-medium mb-3">Тип реза</p>
          <div className="grid grid-cols-2 gap-2">
            {CUT_TYPES.map(t => (
              <button 
                key={t.type} 
                onClick={() => {
                  if (t.type === 'preset') { 
                    setShowPresets(!showPresets)
                    setActiveTool(null) 
                  } else if (t.type === 'solid') {
                    setActiveTool(activeTool === t.type ? null : t.type)
                    setSolidStart(null)
                    setPolyPoints([])
                    setShowPresets(false)
                  } else { 
                    setActiveTool(activeTool === t.type ? null : t.type)
                    setSolidStart(null)
                    setPolyPoints([])
                    setShowPresets(false)
                  }
                }} 
                className={`p-3 border rounded text-sm flex items-center gap-2 transition
                  ${(activeTool === t.type || (t.type === 'preset' && showPresets)) 
                    ? 'border-primary bg-blue-50 text-primary' 
                    : 'hover:border-primary/50'}`}
              >
                <span>{t.icon}</span> {t.label}
              </button>
            ))}
          </div>
          
          {/* Шаблоны */}
          {showPresets && (
            <div className="mt-3 space-y-2">
              {PRESET_CUTS.map(p => (
                <button 
                  key={p.label} 
                  onClick={() => addPresetCut(p)} 
                  className="w-full px-3 py-2 text-left text-sm border rounded hover:bg-primary hover:text-white transition"
                >
                  {p.label}
                </button>
              ))}
            </div>
          )}
          
          {/* Кнопка завершения полигона */}
          {activeTool === 'polygon' && polyPoints.length >= 6 && (
            <button 
              onClick={finishPolygon} 
              className="mt-3 w-full py-2 bg-green-600 text-white rounded text-sm hover:bg-green-700"
            >
              ✓ Завершить полигон
            </button>
          )}
          
          {/* Кнопка отмены для solid */}
          {activeTool === 'solid' && solidStart && (
            <button 
              onClick={() => { setSolidStart(null); setActiveTool(null) }} 
              className="mt-2 w-full py-1 text-xs text-slate-500 hover:text-red-600"
            >
              Отменить рез
            </button>
          )}
        </div>

        {/* Свойства выбранного выреза */}
        {selectedCutId && (() => {
          const cut = cuts.find(c => c.id === selectedCutId)
          if (!cut) return null
          
          return (
            <div className="p-4 bg-surface rounded-lg space-y-3">
              <p className="text-sm font-medium">Свойства</p>
              
              {/* Название */}
              <input 
                type="text" 
                value={cut.name} 
                onChange={e => updateCut(cut.id, { name: e.target.value })} 
                className="w-full px-3 py-2 border rounded text-sm" 
                placeholder="Название"
              />
              
              {/* Размеры для rect */}
              {cut.type === 'rect' && (
                <div className="grid grid-cols-2 gap-2">
                  <input 
                    type="number" 
                    value={cut.w || 100} 
                    onChange={e => updateCut(cut.id, { w: +e.target.value })} 
                    className="px-3 py-2 border rounded text-sm" 
                    placeholder="Ширина"
                  />
                  <input 
                    type="number" 
                    value={cut.h || 100} 
                    onChange={e => updateCut(cut.id, { h: +e.target.value })} 
                    className="px-3 py-2 border rounded text-sm" 
                    placeholder="Высота"
                  />
                </div>
              )}
              
              {/* Радиусы для circle/ellipse */}
              {(cut.type === 'circle' || cut.type === 'ellipse') && (
                <div className="grid grid-cols-2 gap-2">
                  <input 
                    type="number" 
                    value={cut.r || cut.rx || 50} 
                    onChange={e => updateCut(cut.id, { r: +e.target.value, rx: +e.target.value })} 
                    className="px-3 py-2 border rounded text-sm" 
                    placeholder="Радиус / Rx"
                  />
                  <input 
                    type="number" 
                    value={cut.ry || 50} 
                    onChange={e => updateCut(cut.id, { ry: +e.target.value })} 
                    className="px-3 py-2 border rounded text-sm" 
                    placeholder="Ry"
                  />
                </div>
              )}
              
              {/* Координаты для solid */}
              {cut.type === 'solid' && (
                <div className="text-xs text-slate-500 space-y-1">
                  <div>📍 Начало: ({cut.x1?.toFixed(1)}, {cut.y1?.toFixed(1)}) мм</div>
                  <div>📍 Конец: ({cut.x2?.toFixed(1)}, {cut.y2?.toFixed(1)}) мм</div>
                  <div>📏 Длина: {Math.hypot(
                    (cut.x2 || 0) - (cut.x1 || 0), 
                    (cut.y2 || 0) - (cut.y1 || 0)
                  ).toFixed(0)} мм</div>
                </div>
              )}
              
              {/* Кнопка удаления */}
              <button 
                onClick={() => removeCut(cut.id)} 
                className="w-full py-2 text-sm text-red-600 hover:text-red-800"
              >
                🗑️ Удалить
              </button>
            </div>
          )
        })()}

        {/* Список всех резов */}
        <div className="p-4 bg-surface rounded-lg max-h-48 overflow-y-auto">
          <p className="text-sm font-medium mb-2">Резы ({cuts.length})</p>
          {cuts.length === 0 ? (
            <p className="text-sm text-slate-500">Нет резов</p>
          ) : (
            <ul className="space-y-2">
              {cuts.map(c => (
                <li 
                  key={c.id} 
                  className={`p-2 border rounded text-sm cursor-pointer transition
                    ${selectedCutId === c.id 
                      ? 'border-primary bg-blue-50' 
                      : 'hover:border-primary/50'}`} 
                  onClick={() => setSelectedCut(c.id)}
                >
                  <div className="flex justify-between">
                    <span className="font-medium">{c.name}</span>
                    {selectedCutId === c.id && <span className="text-primary">●</span>}
                  </div>
                  <span className="text-xs text-slate-500">{c.type}</span>
                </li>
              ))}
            </ul>
          )}
        </div>

        {/* Кнопка экспорта */}
        <button 
          onClick={() => setStep('export')} 
          disabled={cuts.length === 0} 
          className="w-full py-3 bg-primary text-white rounded-lg font-medium disabled:opacity-50 hover:bg-primaryHover transition"
        >
          Экспортировать →
        </button>
      </div>
    </div>
  )
}