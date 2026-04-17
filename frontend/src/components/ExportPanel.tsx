// frontend/src/components/ExportPanel.tsx
import React, { useState } from 'react'
import { useProjectStore } from '../store/useProjectStore'
import { api } from '../api/client'

export const ExportPanel: React.FC = () => {
  const { image, taskId, panel, cuts, resetProject } = useProjectStore()
  const [exporting, setExporting] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const handleExport = async () => {
    if (!taskId || !panel) return
    setExporting(true)
    setError(null)
    
    try {
      const { data } = await api.post('/export/', {
        task_id: taskId,
        panel: { width_mm: panel.width, height_mm: panel.height },
        cuts: cuts.map(({ id, ...c }) => c)
      }, { responseType: 'blob' })
      
      // Создаем ссылку для скачивания
      const url = window.URL.createObjectURL(new Blob([data]))
      const link = document.createElement('a')
      link.href = url
      link.download = `zamer_${taskId}.zip`
      link.click()
      window.URL.revokeObjectURL(url)
      
      resetProject()
    } catch (e: any) {
      setError(e.message || 'Ошибка экспорта')
    } finally {
      setExporting(false)
    }
  }

  return (
    <div className="max-w-2xl mx-auto text-center">
      <div className="p-8 bg-white rounded-xl border shadow-sm">
        <div className="w-16 h-16 mx-auto rounded-full bg-green-100 flex items-center justify-center mb-4">
          <svg className="w-8 h-8 text-green-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
          </svg>
        </div>
        <h2 className="text-xl font-bold mb-2">Разметка завершена!</h2>
        <p className="text-slate-600 mb-6">
          Найдено вырезов: <strong>{cuts.length}</strong><br />
          Размер панели: <strong>{panel?.width}×{panel?.height} мм</strong>
        </p>

        <div className="space-y-3">
          <button
            onClick={handleExport}
            disabled={exporting}
            className="w-full py-3 bg-primary text-white rounded-lg font-medium hover:bg-primaryHover transition disabled:opacity-50"
          >
            {exporting ? 'Генерация файлов...' : '📥 Скачать результат (PDF + CSV + JSON)'}
          </button>
          
          <button
            onClick={() => window.open(`/api/tasks/${taskId}`, '_blank')}
            className="w-full py-2 text-sm text-slate-500 hover:text-primary"
          >
            Просмотреть данные задачи
          </button>
        </div>

        {error && (
          <p className="mt-4 text-sm text-red-600">{error}</p>
        )}
      </div>

      <div className="mt-6 p-4 bg-surface rounded-lg text-sm text-slate-600">
        <p className="font-medium mb-2">Что вы получите:</p>
        <ul className="text-left list-disc list-inside space-y-1">
          <li><strong>PDF 1:1</strong> — шаблон для печати на A4 с метками совмещения</li>
          <li><strong>CSV</strong> — таблица координат вырезов в мм для ЧПУ</li>
          <li><strong>JSON</strong> — проект для повторного редактирования</li>
        </ul>
        <p className="mt-3 text-xs text-slate-400">
          Файлы доступны 24 часа, затем автоматически удаляются
        </p>
      </div>
    </div>
  )
}