// frontend/src/components/LaserCorrectionTool.tsx
import React, { useState, useEffect } from 'react'
import { Stage, Layer, Image as KonvaImage, Circle, Text } from 'react-konva'
import { useProjectStore } from '../store/useProjectStore'
import { uploadPhoto } from '../api/client'
import { useTaskPolling } from '../hooks/useTaskPolling'

export const LaserCorrectionTool: React.FC = () => {
  const { image, setImage, setTaskId, setStep, laserCorrection, setLaserCorrection } = useProjectStore()
  const [imgEl, setImgEl] = useState<HTMLImageElement | null>(null)
  const [points, setPoints] = useState<[number, number][]>([])
  const [uploading, setUploading] = useState(false)

  useEffect(() => {
    if (!image.original) return
    const img = new window.Image()
    img.onload = () => setImgEl(img)
    img.src = image.original
  }, [image.original])

  const handleStageClick = (e: any) => {
    if (points.length >= 4) return
    const pos = e.target.getStage()?.getPointerPosition()
    if (pos) setPoints(prev => [...prev, [pos.x, pos.y]])
  }

  const handleSubmit = async () => {
    if (points.length !== 4) return
    setUploading(true)
    setLaserCorrection({ points })
    const fileInput = document.querySelector('input[type="file"]') as HTMLInputElement
    const file = fileInput?.files?.[0] || new File([], 'dummy.jpg')
    try {
      const { task_id } = await uploadPhoto(file, undefined, undefined, points)
      setTaskId(task_id)
    } catch (e: any) { console.error(e); setUploading(false) }
  }

  useTaskPolling(useProjectStore(s => s.taskId), (data) => {
    const name = data.corrected_path?.split(/[\\/]/).pop()
    setImage({ corrected: `/uploads/${name}?t=${Date.now()}`, widthPx: data.width_px, heightPx: data.height_px, scale: data.scale_factor })
    setLaserCorrection({ points: null })
    setPoints([])
    setUploading(false)
    setStep('calibrate')
  }, () => { setUploading(false) })

  if (!imgEl) return <div className="p-8 text-center text-slate-500">Загрузка...</div>

  return (
    <div className="max-w-4xl mx-auto space-y-4">
      <div className="p-3 bg-blue-50 text-blue-800 rounded text-sm">
        Кликните <strong>4 угла</strong> лазерного креста: Верх-Лево → Верх-Право → Низ-Право → Низ-Лево.
      </div>
      <div className="border rounded-lg overflow-hidden bg-white">
        <Stage width={image.widthPx * 0.5} height={image.heightPx * 0.5} onClick={handleStageClick} style={{ cursor: points.length < 4 ? 'crosshair' : 'default' }}>
          <Layer>
            <KonvaImage image={imgEl} width={image.widthPx} height={image.heightPx} scaleX={0.5} scaleY={0.5} />
            {points.map((p, i) => <Circle key={i} x={p[0]} y={p[1]} radius={8} fill="#ef4444" stroke="#fff" strokeWidth={2} />)}
            <Text x={10} y={10} text={`${points.length}/4`} fontSize={16} fill="#fff" background="rgba(0,0,0,0.5)" padding={4} />
          </Layer>
        </Stage>
      </div>
      <div className="flex gap-3">
        <button onClick={() => setPoints([])} className="px-4 py-2 border rounded">Сбросить</button>
        <button onClick={handleSubmit} disabled={points.length !== 4 || uploading} className="flex-1 py-2 bg-primary text-white rounded disabled:opacity-50">
          {uploading ? 'Обработка...' : 'Выпрямить и продолжить'}
        </button>
        <button onClick={() => setStep('calibrate')} className="px-4 py-2 border rounded text-slate-600">Пропустить (авто)</button>
      </div>
    </div>
  )
}