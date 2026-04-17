// frontend/src/components/UploadZone.tsx
import React, { useCallback, useState } from 'react'
import { useProjectStore } from '../store/useProjectStore'
import { uploadPhoto } from '../api/client'
import { useTaskPolling } from '../hooks/useTaskPolling'

export const UploadZone: React.FC = () => {
  const [dragOver, setDragOver] = useState(false)
  const [uploading, setUploading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const { setImage, setTaskId, setStep } = useProjectStore()

  const handleFile = useCallback(async (file: File) => {
    if (!file.type.startsWith('image/')) {
      setError('Только изображения (JPEG, PNG, WebP)')
      return
    }
    setUploading(true)
    setError(null)
    try {
      const preview = URL.createObjectURL(file)
      setImage({ original: preview })
      const { task_id } = await uploadPhoto(file)
      setTaskId(task_id)
    } catch (e: any) {
      setError(e.message || 'Ошибка загрузки')
      setUploading(false)
    }
  }, [setImage, setTaskId])

  const onDrop = useCallback((e: React.DragEvent) => {
    e.preventDefault()
    setDragOver(false)
    if (e.dataTransfer.files[0]) handleFile(e.dataTransfer.files[0])
  }, [handleFile])

  useTaskPolling(
    useProjectStore(s => s.taskId),
    (data) => {
      setImage({
        aligned: data.aligned_path ? `${data.aligned_path}?t=${Date.now()}` : null,
        widthPx: data.width_px || 0,
        heightPx: data.height_px || 0
      })
      setUploading(false)
      
      if (!data.laser_detected) {
        setError(
          '❌ Вертикальный лазер не обнаружен.\n' +
          'Проверьте: луч зелёный, стена контрастная, нет сильных бликов.'
        )
      } else {
        setStep('calibrate')
      }
    },
    (err) => { setError(err); setUploading(false) }
  )

  return (
    <div className="max-w-2xl mx-auto">
      {/* Зона загрузки */}
      <div
        onDragOver={e => { e.preventDefault(); setDragOver(true) }}
        onDragLeave={() => setDragOver(false)}
        onDrop={onDrop}
        className={`border-2 border-dashed rounded-xl p-12 text-center transition-colors 
                    ${dragOver ? 'border-blue-500 bg-blue-50' : 'border-gray-300 hover:border-blue-400'}`}
      >
        <input
          type="file"
          accept="image/*"
          className="hidden"
          id="file-input"
          onChange={e => e.target.files?.[0] && handleFile(e.target.files[0])}
        />
        <label htmlFor="file-input" className="cursor-pointer flex flex-col items-center gap-4">
          <div className="w-16 h-16 bg-blue-100 rounded-full flex items-center justify-center">
            <span className="text-3xl">📐</span>
          </div>
          <div>
            <p className="font-medium">Загрузите фото стены</p>
            <p className="text-sm text-gray-500 mt-1">
              С <strong>вертикальным зелёным лазером</strong> и рулеткой на 100 см
            </p>
          </div>
        </label>
      </div>

      {/* Инструкция */}
      <div className="mt-6 p-4 bg-surface rounded-lg text-sm text-slate-600 space-y-2">
        <p className="font-medium">📋 Требования к фото:</p>
        <ul className="list-disc list-inside space-y-1 ml-2">
          <li>Лазерный луч — <strong>вертикальный</strong>, зелёный, хорошо виден</li>
          <li>Рулетка — отрезок <strong>ровно 100 см</strong>, размещён на стене</li>
          <li>Камера — максимально перпендикулярно стене (без сильного наклона)</li>
          <li>Освещение — без сильных бликов и теней на луче</li>
        </ul>
      </div>

      {/* Статус */}
      {uploading && (
        <div className="mt-6 text-center text-blue-600 animate-pulse">
          🔍 Детекция лазера и выравнивание...
        </div>
      )}
      
      {error && (
        <div className="mt-4 p-3 bg-red-50 text-red-700 rounded-lg whitespace-pre-line">
          {error}
        </div>
      )}
    </div>
  )
}