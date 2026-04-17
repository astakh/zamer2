// frontend/src/components/Layout.tsx
import React from 'react'
import { useProjectStore } from '../store/useProjectStore'

export const Layout: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { step, resetProject } = useProjectStore()

  return (
    <div className="min-h-screen flex flex-col">
      <header className="bg-white border-b border-border px-6 py-4 flex items-center justify-between">
        <h1 className="text-xl font-bold text-primary">zamer</h1>
        <div className="flex items-center gap-4">
          <span className="text-sm text-slate-500">
            Шаг: {step === 'upload' && 'Загрузка'}
            {step === 'calibrate' && 'Калибровка'}
            {step === 'edit' && 'Разметка'}
            {step === 'export' && 'Экспорт'}
          </span>
          {step !== 'upload' && (
            <button 
              onClick={resetProject}
              className="text-sm text-slate-500 hover:text-primary"
            >
              Начать заново
            </button>
          )}
        </div>
      </header>
      <main className="flex-1 p-6">
        {children}
      </main>
    </div>
  )
}