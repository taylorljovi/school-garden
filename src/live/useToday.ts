import { useEffect, useState } from 'react'
import { todayIn } from '../plan/dates'

/** Today's date. It moves on by itself, because the iPad may stay open overnight. */
export function useToday(timeZone: string): string {
  const [today, setToday] = useState(() => todayIn(timeZone))
  useEffect(() => {
    const check = () => setToday(todayIn(timeZone))
    check()
    const timer = setInterval(check, 30_000)
    document.addEventListener('visibilitychange', check)
    return () => {
      clearInterval(timer)
      document.removeEventListener('visibilitychange', check)
    }
  }, [timeZone])
  return today
}
