// frontend/src/App.tsx
// import React from 'react'
import { Layout } from './components/Layout'
import { UploadZone } from './components/UploadZone'
import { CalibrationTool } from './components/CalibrationTool'
import { PanelTool } from './components/PanelTool'
import { CutTool } from './components/CutTool/CutTool'
import { ExportPanel } from './components/ExportPanel'
import { useProjectStore } from './store/useProjectStore'

function App() {
  const step = useProjectStore(state => state.step)
  const panelPlaced = useProjectStore(state => state.panelPlaced)  // 🔑

  if (step === 'edit' && !panelPlaced) {
    return (
      <Layout>
        <div className="grid grid-cols-1 lg:grid-cols-4 gap-4 h-[85vh]">
          <div className="lg:col-span-3 flex flex-col">
            <div className="flex-1 overflow-hidden">
              <PanelTool />
            </div>
          </div>
        </div>
      </Layout>
    )
  }

  return (
    <Layout>
      {step === 'upload' && <UploadZone />}
      {step === 'calibrate' && <CalibrationTool />}
      {(step === 'edit' && panelPlaced) && <CutTool />}
      {step === 'export' && <ExportPanel />}
    </Layout>
  )
}

export default App