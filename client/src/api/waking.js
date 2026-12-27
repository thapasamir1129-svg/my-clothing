import { useSyncExternalStore } from 'react'

// The hosted server sleeps when nobody uses it, and needs up to about a minute to wake up.
// Reading is tried again until it answers. Requests that change something, such as placing an order, never come here.
export const GIVE_UP_MS = 90_000
const TRY_MS = 20_000, PAUSE_MS = 3000, SLOW_MS = 6000

let since = 0 // when the server stopped answering, shared by all requests so they give up together. 0: it answers
let waking = false
const listeners = new Set()
const show = (value) => { if (waking !== value) { waking = value; listeners.forEach((tell) => tell()) } }
const answered = () => { since = 0; show(false) }

export const isWaking = () => waking
export const useWaking = () => useSyncExternalStore((tell) => { listeners.add(tell); return () => listeners.delete(tell) }, isWaking)
// For "Try again" buttons: wait the full time once more.
export const startOver = () => { since = 0 }

// No answer at all, or an error page from the host in front of our server. Our own errors always have a code.
export const noAnswer = (e) => e.status === 0 || (e.status >= 500 && e.code === 'UNKNOWN')
const offline = () => globalThis.navigator?.onLine === false

// ask(timeout) sends the request once.
export async function untilAwake(ask) {
  if (since && Date.now() - since > GIVE_UP_MS + TRY_MS) since = 0 // that was an earlier sleep
  const slow = setTimeout(() => show(true), SLOW_MS) // the host may hold the request instead of refusing it
  try {
    for (;;) {
      const began = Date.now(), left = since ? since + GIVE_UP_MS - began : GIVE_UP_MS
      try {
        const answer = await ask(Math.min(TRY_MS, Math.max(5000, left)))
        answered()
        return answer
      } catch (error) {
        if (!noAnswer(error)) { answered(); throw error }
        since ||= began
        if (offline() || Date.now() + PAUSE_MS - since >= GIVE_UP_MS) { show(false); throw error }
        show(true)
        await new Promise((resolve) => setTimeout(resolve, PAUSE_MS))
      }
    }
  } finally { clearTimeout(slow) }
}
