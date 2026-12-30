import {
  collection,
  deleteDoc,
  doc,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  where,
  type Firestore,
} from 'firebase/firestore'
import { useEffect, useState } from 'react'
import type { DateText } from '../plan/types'
import type { Role } from '../useSession'

export interface Member {
  db: Firestore
  uid: string
  role: Role
}

/** Done marks for one day, kept up to date. */
export function useDone({ db, uid, role }: Member, date: DateText) {
  const [done, setDone] = useState<ReadonlySet<string>>(new Set())
  const [failed, setFailed] = useState(false)

  useEffect(() => {
    const marks = collection(db, 'completions')
    const onDate = where('date', '==', date)
    // The rules let her read only her own marks, so her search must say so.
    const search =
      role === 'student' ? query(marks, where('studentId', '==', uid), onDate) : query(marks, onDate)
    return onSnapshot(
      search,
      (snapshot) => setDone(new Set(snapshot.docs.map((mark) => String(mark.data().lessonId)))),
      () => setFailed(true),
    )
  }, [db, uid, role, date])

  function toggle(lessonId: string) {
    setFailed(false)
    const mark = doc(db, 'completions', `${date}_${lessonId}`)
    const saving = done.has(lessonId)
      ? deleteDoc(mark)
      : setDoc(mark, { date, lessonId, studentId: uid, doneAt: serverTimestamp() })
    saving.catch(() => setFailed(true))
  }

  return { done, toggle, failed }
}

/** The journal note for one day. Null until it has loaded. */
export function useNote(db: Firestore, date: DateText) {
  const [saved, setSaved] = useState<string | null>(null)

  useEffect(
    () =>
      onSnapshot(
        doc(db, 'journal', date),
        (snapshot) => setSaved(String(snapshot.data()?.text ?? '')),
        () => setSaved(null),
      ),
    [db, date],
  )

  const save = (text: string) =>
    setDoc(doc(db, 'journal', date), { text, updatedAt: serverTimestamp() })

  return { saved, save }
}
