import {
  collection,
  deleteDoc,
  doc,
  getDocs,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  where,
  type Firestore,
} from 'firebase/firestore'
import { useEffect, useState } from 'react'
import type { DateText, Lesson } from '../plan/types'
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
  // Marks always belong to her. Parents learn her ID from any mark she has made.
  const [studentId, setStudentId] = useState(role === 'student' ? uid : null)

  useEffect(() => {
    if (role === 'student') return
    let current = true
    getDocs(query(collection(db, 'completions'), limit(1))).then(
      (found) => {
        const id: unknown = found.docs[0]?.data().studentId
        if (current && typeof id === 'string') setStudentId(id)
      },
      () => undefined, // Parents can still look at the day.
    )
    return () => {
      current = false
    }
  }, [db, role])

  useEffect(() => {
    const marks = collection(db, 'completions')
    const onDate = where('date', '==', date)
    // The rules let her read only her own marks, so her search must say so.
    const search =
      role === 'student' ? query(marks, where('studentId', '==', uid), onDate) : query(marks, onDate)
    return onSnapshot(
      search,
      (snapshot) => {
        setDone(new Set(snapshot.docs.map((mark) => String(mark.data().lessonId))))
        const id: unknown = snapshot.docs[0]?.data().studentId
        if (role === 'parent' && typeof id === 'string') setStudentId(id)
      },
      () => setFailed(true),
    )
  }, [db, uid, role, date])

  function toggle(lesson: Lesson) {
    if (!studentId) return
    setFailed(false)
    const mark = doc(db, 'completions', `${date}_${lesson.id}`)
    const saving = done.has(lesson.id)
      ? deleteDoc(mark)
      : setDoc(mark, {
          date,
          lessonId: lesson.id,
          studentId,
          doneAt: serverTimestamp(),
          subject: lesson.subject.slice(0, 60),
          title: lesson.title.slice(0, 300),
          minutes: lesson.minutes,
        })
    saving.catch(() => setFailed(true))
  }

  return { done, toggle, failed, canMark: studentId !== null }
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
