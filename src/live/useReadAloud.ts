import { useSyncExternalStore } from 'react'

const KEY = 'read-to-me'
const listeners = new Set<() => void>()

function load(): boolean {
  try {
    return localStorage.getItem(KEY) === 'on'
  } catch {
    return false
  }
}
let on = load()

function set(next: boolean) {
  on = next
  try {
    localStorage.setItem(KEY, next ? 'on' : 'off')
  } catch {
    // Storage is blocked, so the choice lasts until the page closes.
  }
  listeners.forEach((tell) => tell())
}

function subscribe(tell: () => void) {
  listeners.add(tell)
  return () => listeners.delete(tell)
}

/** The "Read to me" switch. It is remembered on each device and starts off. */
export function useReadAloud(): [boolean, (next: boolean) => void] {
  return [useSyncExternalStore(subscribe, () => on), set]
}
