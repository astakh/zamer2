// frontend/src/components/CutTool/constants.ts
import { Cut } from '../../types'

export const CUT_TYPES: Array<{ type: Cut['type']; label: string; icon: string }> = [
  { type: 'rect', label: 'Прямоугольник', icon: '▭' },
  { type: 'circle', label: 'Круг', icon: '○' },
  { type: 'ellipse', label: 'Овал', icon: '⬭' },
  { type: 'solid', label: 'Сплошной рез', icon: '📏' },
  { type: 'polygon', label: 'Многоугольник', icon: '⬡' },
  { type: 'preset', label: 'Шаблон', icon: '★' }
]

export const PRESET_CUTS = [
  { label: 'Розетка ∅70', type: 'circle' as const, r: 35 },
  { label: 'Труба ∅50', type: 'circle' as const, r: 25 },
  { label: 'Люк 100×100', type: 'rect' as const, w: 100, h: 100 },
  { label: 'Вент 150×150', type: 'rect' as const, w: 150, h: 150 }
]