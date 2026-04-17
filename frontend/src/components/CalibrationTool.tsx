// frontend/src/components/CalibrationTool.tsx
import React, { useState, useEffect, useRef } from 'react'
import { Stage, Layer, Image as KonvaImage, Circle, Line, Text, Group } from 'react-konva'
import { useProjectStore } from '../store/useProjectStore'
import { calculateScale } from '../utils/coordinates'

const CALIBRATION_DISTANCE_MM = 1000

export const CalibrationTool: React.FC = () => {
  const { image, calibration, setCalibration, setStep } = useProjectStore()
  const [imgEl, setImgEl] = useState<HTMLImageElement | null>(null)
  const [hint, setHint] = useState<'p1' | 'p2' | 'done'>('p1')
  const stageRef = useRef<any>(null)
  const containerRef = useRef<HTMLDivElement>(null)
  const [containerSize, setContainerSize] = useState({ w: 1200, h: 800 })

  // Определяем размер контейнера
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
    const mousePointTo = {
      x: (pointer.x - stage.x()) / oldScale,
      y: (pointer.y - stage.y()) / oldScale,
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

  // Получение координат в пространстве изображения
  const getImgCoords = () => {
    const stage = stageRef.current
    if (!stage) return { x: 0, y: 0 }
    const pointer = stage.getPointerPosition()
    return {
      x: (pointer.x - stage.x()) / stage.scaleX(),
      y: (pointer.y - stage.y()) / stage.scaleY()
    }
  }

  const handleStageClick = (e: any) => {
    if (e.target !== e.target.getStage()) return
    const imgPos = getImgCoords()
    if (!calibration.p1) {
      setCalibration({ p1: imgPos })
      setHint('p2')
    } else if (!calibration.p2) {
      setCalibration({ p2: imgPos })
      setHint('done')
    }
  }

  const mmPerPixel = calibration.p1 && calibration.p2
    ? calculateScale(calibration.p1, calibration.p2, CALIBRATION_DISTANCE_MM)
    : undefined

  const handleConfirm = () => {
    if (!mmPerPixel) return
    setCalibration({ mmPerPixel })
    setStep('edit')
  }

  const handleReset = () => {
    setCalibration({ p1: null, p2: null })
    setHint('p1')
  }

  if (!imgEl) return <div className="p-8 text-center text-slate-500">Загрузка изображения...</div>

  return (
    <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 h-[85vh]">
      {/* Холст */}
      <div ref={containerRef} className="lg:col-span-2 border rounded-lg overflow-hidden bg-white relative">
        <Stage
          ref={stageRef}
          width={containerSize.w}
          height={containerSize.h}
          onWheel={handleWheel}
          onClick={handleStageClick}
          draggable
          style={{ cursor: hint === 'done' ? 'grab' : 'crosshair' }}
        >
          <Layer>
            {/* 🔑 ВСЕ элементы в одном Group — трансформация применяется ко всем автоматически */}
            <Group>
              <KonvaImage image={imgEl} width={image.widthPx} height={image.heightPx} listening={false} />
              
              {/* Точка 1 */}
              {calibration.p1 && (
                <Circle 
                  x={calibration.p1.x} 
                  y={calibration.p1.y} 
                  radius={6} 
                  fill="#ef4444" 
                  stroke="#fff" 
                  strokeWidth={2}
                  perfectDrawEnabled={false}
                  shadowForStrokeEnabled={false}
                  hitStrokeWidth={20}
                />
              )}
              
              {/* Точка 2 и линия */}
              {calibration.p1 && calibration.p2 && (
                <>
                  <Line
                    points={[calibration.p1.x, calibration.p1.y, calibration.p2.x, calibration.p2.y]}
                    stroke="#3b82f6" 
                    strokeWidth={2} 
                    dash={[6, 4]}
                    perfectDrawEnabled={false}
                  />
                  <Circle 
                    x={calibration.p2.x} 
                    y={calibration.p2.y} 
                    radius={6} 
                    fill="#ef4444" 
                    stroke="#fff" 
                    strokeWidth={2}
                    perfectDrawEnabled={false}
                    shadowForStrokeEnabled={false}
                    hitStrokeWidth={20}
                  />
                  <Text
                    x={(calibration.p1.x + calibration.p2.x) / 2}
                    y={(calibration.p1.y + calibration.p2.y) / 2 - 10}
                    text={`${CALIBRATION_DISTANCE_MM} мм`}
                    fontSize={14} 
                    fill="#1e40af"
                    background="rgba(255,255,255,0.9)" 
                    padding={4} 
                    cornerRadius={4}
                  />
                </>
              )}
            </Group>
          </Layer>
        </Stage>
        <div className="absolute bottom-2 left-2 bg-white/80 px-2 py-1 text-xs rounded text-slate-500 pointer-events-none">
          Колесо: зум • Перетаскивание: сдвиг
        </div>
      </div>

      {/* Панель управления */}
      <div className="space-y-4 overflow-y-auto pr-2">
        <div className="p-4 bg-surface rounded-lg">
          <h3 className="font-medium mb-2">Калибровка масштаба</h3>
          <p className="text-sm text-slate-600 mb-3">
            Отметьте на фото два конца отрезка <strong>ровно 100 см</strong> на рулетке.
          </p>
          <div className="text-xs text-slate-500 space-y-1">
            <div>• Кликните в первую точку</div>
            <div>• Кликните во вторую точку</div>
            <div>• Нажмите "Подтвердить"</div>
          </div>
        </div>

        {mmPerPixel && (
          <div className="p-4 bg-green-50 rounded-lg border border-green-200">
            <div className="text-sm text-green-800 space-y-1">
              <div>📏 Масштаб: <strong>{mmPerPixel.toFixed(4)} мм/пкс</strong></div>
              <div className="text-xs text-green-600">
                Точность разметки: ±{(1 / mmPerPixel * 2).toFixed(1)} мм
              </div>
            </div>
          </div>
        )}

        <div className="flex flex-col gap-2">
          <button 
            onClick={handleConfirm} 
            disabled={hint !== 'done' || !mmPerPixel}
            className="w-full py-3 bg-primary text-white rounded-lg font-medium disabled:opacity-50 hover:bg-primaryHover transition"
          >
            Подтвердить и продолжить →
          </button>
          <button 
            onClick={handleReset} 
            className="w-full py-2 text-sm text-slate-500 hover:text-primary"
          >
            Сбросить
          </button>
        </div>
      </div>
    </div>
  )
}