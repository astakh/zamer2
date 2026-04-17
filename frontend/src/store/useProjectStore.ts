// frontend/src/store/useProjectStore.ts
import { create } from 'zustand'
import { ProjectState, Cut, Panel, Calibration } from '../types'

interface ProjectActions {
  setStep: (step: ProjectState['step']) => void;
  setImage: (data: Partial<ProjectState['image']>) => void;
  setTaskId: (taskId: string) => void;
  setCalibration: (cal: Partial<Calibration>) => void;
  setPanel: (panel: Panel | null) => void;
  setPanelPlaced: (placed: boolean) => void;           // 🔑
  confirmPanelPlacement: () => void;                   // 🔑
  addCut: (cut: Omit<Cut, 'id'>) => void;
  updateCut: (id: string, updates: Partial<Cut>) => void;
  removeCut: (id: string) => void;
  setSelectedCut: (id: string | null) => void;
  resetProject: () => void;
}

const initialState: ProjectState = {
  step: 'upload',
  image: { original: null, aligned: null, filename: null, widthPx: 0, heightPx: 0 },
  taskId: null,
  calibration: { p1: null, p2: null, realDistanceMm: 1000 },
  panel: null,
  panelPlaced: false,  // 🔑
  cuts: [],
  selectedCutId: null
}

export const useProjectStore = create<ProjectState & ProjectActions>((set) => ({
  ...initialState,
  setStep: (step) => set({ step }),
  setImage: (data) => set(state => ({ image: { ...state.image, ...data } })),
  setTaskId: (taskId) => set({ taskId }),
  setCalibration: (cal) => set(state => ({ calibration: { ...state.calibration, ...cal } })),
  setPanel: (panel) => set({ panel }),
  setPanelPlaced: (placed) => set({ panelPlaced: placed }), // 🔑
  confirmPanelPlacement: () => set({ panelPlaced: true, step: 'edit' }), // 🔑
  addCut: (cut) => set(state => ({ cuts: [...state.cuts, { ...cut, id: crypto.randomUUID() }] })),
  updateCut: (id, updates) => set(state => ({ cuts: state.cuts.map(c => c.id === id ? { ...c, ...updates } : c) })),
  removeCut: (id) => set(state => ({ cuts: state.cuts.filter(c => c.id !== id), selectedCutId: state.selectedCutId === id ? null : state.selectedCutId })),
  setSelectedCut: (id) => set({ selectedCutId: id }),
  resetProject: () => set(initialState)
}))