// frontend/src/utils/coordinates.ts
/**
* Конвертация координат: пиксели холста → миллиметры панели
*
* @param canvasPx - координата на Konva-холсте (пиксели)
* @param visualScale - масштаб отображения холста (напр. 0.5 = уменьшено в 2 раза)
* @param mmPerPixel - масштаб изображения: мм на 1 пиксель исходного изображения
* @param panelOriginMm - смещение панели в мм от левого нижнего угла изображения
* @returns координата в миллиметрах относительно левого нижнего угла панели
*/
export const canvasPxToMm = (
  canvasPx: number,
  visualScale: number,
  mmPerPixel: number,
  panelOriginMm: number
): number => {
  // 1. Убираем визуальный масштаб холста → пиксели исходного изображения
  const imagePx = canvasPx / visualScale;
  // 2. Конвертируем пиксели изображения → мм
  const mmFromOrigin = imagePx * mmPerPixel;
  // 3. Вычитаем смещение панели → координата относительно панели
  return mmFromOrigin - panelOriginMm;
};

/**
* Обратная конвертация: миллиметры панели → пиксели холста
*/
export const mmToCanvasPx = (
  mm: number,
  visualScale: number,
  mmPerPixel: number,
  panelOriginMm: number
): number => {
  // 1. Добавляем смещение панели
  const mmFromOrigin = panelOriginMm + mm;
  // 2. Конвертируем мм → пиксели изображения
  const imagePx = mmFromOrigin / mmPerPixel;
  // 3. Применяем визуальный масштаб холста
  return imagePx * visualScale;
};

/**
* Конвертация точки {x, y}
*/
export const pointCanvasPxToMm = (
  point: { x: number; y: number },
  visualScale: number,
  mmPerPixel: number,
  panel: { x: number; y: number }
) => ({
  x: canvasPxToMm(point.x, visualScale, mmPerPixel, panel.x),
  y: canvasPxToMm(point.y, visualScale, mmPerPixel, panel.y),
});

export const pointMmToCanvasPx = (
  point: { x: number; y: number },
  visualScale: number,
  mmPerPixel: number,
  panel: { x: number; y: number }
) => ({
  x: mmToCanvasPx(point.x, visualScale, mmPerPixel, panel.x),
  y: mmToCanvasPx(point.y, visualScale, mmPerPixel, panel.y),
});

/**
* Расчёт масштаба мм/пиксель по двум точкам
* @param p1, p2 - координаты в пикселях холста
* @param realDistanceMm - реальное расстояние в мм (для нас всегда 1000)
*/
export const calculateScale = (
  p1: { x: number; y: number },
  p2: { x: number; y: number },
  realDistanceMm: number
): number => {
  const pxDist = Math.hypot(p2.x - p1.x, p2.y - p1.y);
  return pxDist > 0 ? realDistanceMm / pxDist : 1.0;
};