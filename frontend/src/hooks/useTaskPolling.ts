// frontend/src/hooks/useTaskPolling.ts
import { useEffect, useRef } from 'react'
import { pollTask } from '../api/client'

export const useTaskPolling = (taskId: string | null, onDone: (data: any) => void, onError: (err: string) => void) => {
  const intervalRef = useRef<NodeJS.Timeout>()

  useEffect(() => {
    if (!taskId) return

    const poll = async () => {
      try {
        const result = await pollTask(taskId)
        if (result.status === 'completed') {
          clearInterval(intervalRef.current)
          onDone(result.data)
        } else if (result.status === 'failed') {
          clearInterval(intervalRef.current)
          onError(result.error || 'Ошибка обработки')
        }
      } catch (e: any) {
        onError(e.message || 'Ошибка сети')
      }
    }

    poll() // первый запрос сразу
    intervalRef.current = setInterval(poll, 1500)

    return () => clearInterval(intervalRef.current)
  }, [taskId, onDone, onError])
}