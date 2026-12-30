import { onAuthStateChanged } from 'firebase/auth'
import { doc, getDoc } from 'firebase/firestore'
import { useCallback, useEffect, useState } from 'react'
import type { Backend } from './firebase'

export type Role = 'parent' | 'student'

export type Session =
  | { status: 'loading' }
  | { status: 'signedOut' }
  | { status: 'notMember' }
  | { status: 'error' }
  | { status: 'member'; uid: string; role: Role }

function isRole(value: unknown): value is Role {
  return value === 'parent' || value === 'student'
}

/** Follows who is signed in and looks up their role in members/{uid}. */
export function useSession({ auth, db }: Backend): { session: Session; retry: () => void } {
  const [session, setSession] = useState<Session>({ status: 'loading' })
  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    // Goes up on every sign-in change, so a slow, older lookup is ignored.
    let latest = 0
    const stop = onAuthStateChanged(auth, async (user) => {
      const mine = ++latest
      if (!user) {
        setSession({ status: 'signedOut' })
        return
      }
      setSession({ status: 'loading' })
      let next: Session
      try {
        const role: unknown = (await getDoc(doc(db, 'members', user.uid))).data()?.role
        next = isRole(role) ? { status: 'member', uid: user.uid, role } : { status: 'notMember' }
      } catch {
        next = { status: 'error' }
      }
      if (mine === latest) setSession(next)
    })
    return () => {
      latest = -1
      stop()
    }
  }, [auth, db, attempt])

  const retry = useCallback(() => {
    setSession({ status: 'loading' })
    setAttempt((n) => n + 1)
  }, [])

  return { session, retry }
}
