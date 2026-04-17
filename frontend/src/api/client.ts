// frontend/src/api/client.ts
import axios from 'axios'
export const api = axios.create({ baseURL: '/api', headers: { 'Content-Type': 'application/json' } })

export const uploadPhoto = async (
  file: File,
  calibration?: { px_dist: number; mm_dist: number },
  laserPoints?: { horizontal: [number, number][], vertical: [number, number][] },
  srcPoints?: [number, number][] // 4 точки для гомографии
) => {
  const formData = new FormData()
  formData.append('file', file)
  if (calibration) formData.append('calibration', JSON.stringify(calibration))
  if (laserPoints) formData.append('laser_points', JSON.stringify(laserPoints))
  if (srcPoints) formData.append('src_points', JSON.stringify(srcPoints))
  const { data } = await api.post('/upload/', formData, { headers: { 'Content-Type': 'multipart/form-data' } })
  return data
}

export const pollTask = async (taskId: string) => (await api.get(`/tasks/${taskId}`)).data
export const exportProject = async (taskId: string, panel: any, cuts: any[]) => (await api.post('/export/', { task_id: taskId, panel, cuts })).data