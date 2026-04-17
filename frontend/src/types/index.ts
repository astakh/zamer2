// frontend/src/types/index.ts
export type CutType = 'rect' | 'circle' | 'ellipse' | 'polygon' | 'preset' | 'solid';

export interface Cut {
  id: string;
  type: CutType;
  name: string;
  x: number;  // мм от левого края панели (для rect/circle/ellipse/polygon)
  y: number;  // мм от нижнего края панели
  w?: number;
  h?: number;
  r?: number;
  rx?: number;
  ry?: number;
  points?: number[];
  // 🔑 Для solid: координаты начала и конца в мм от левого нижнего угла панели
  x1?: number;
  y1?: number;
  x2?: number;
  y2?: number;
}

export interface Panel {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface Calibration {
  p1: { x: number; y: number } | null;
  p2: { x: number; y: number } | null;
  realDistanceMm: 1000;
  mmPerPixel?: number;
}

export interface ProjectState {
  step: 'upload' | 'calibrate' | 'edit' | 'export';
  image: { original: string | null; aligned: string | null; filename: string | null; widthPx: number; heightPx: number };
  taskId: string | null;
  calibration: Calibration;
  panel: Panel | null;
  panelPlaced: boolean;
  cuts: Cut[];
  selectedCutId: string | null;
}