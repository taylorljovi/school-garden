import { useEffect, useRef, useState } from 'react'

/** An English voice that runs on the device, so words are never sent to another company. */
function findVoice(): SpeechSynthesisVoice | null {
  if (!('speechSynthesis' in window) || !('SpeechSynthesisUtterance' in window)) return null
  const voices = window.speechSynthesis
    .getVoices()
    .filter((voice) => voice.localService && voice.lang.toLowerCase().startsWith('en'))
  const american = voices.filter((voice) => /^en[-_]us$/i.test(voice.lang))
  return american.find((voice) => voice.default) ?? american[0] ?? voices[0] ?? null
}

/** Null when speech is unavailable. Some browsers take a moment to list their voices. */
export function useVoice(): SpeechSynthesisVoice | null {
  const [voice, setVoice] = useState(findVoice)
  useEffect(() => {
    if (voice) return
    let tries = 0
    const timer = setInterval(() => {
      const found = findVoice()
      if (found) setVoice(found)
      if (found || ++tries >= 10) clearInterval(timer)
    }, 300)
    return () => clearInterval(timer)
  }, [voice])
  return voice
}

interface Props {
  /** What this reads, for people using a screen reader. */
  about: string
  text: string
  onReading?: (reading: boolean) => void
}

export function ReadButton({ about, text, onReading }: Props) {
  const voice = useVoice()
  const [reading, setReading] = useState(false)
  const current = useRef<SpeechSynthesisUtterance | null>(null)

  useEffect(
    () => () => {
      if (current.current) window.speechSynthesis.cancel()
    },
    [],
  )

  if (!voice) return null

  function finish(speech: SpeechSynthesisUtterance) {
    if (current.current !== speech) return
    current.current = null
    setReading(false)
    onReading?.(false)
  }

  function press() {
    // This also stops any other card that is being read.
    window.speechSynthesis.cancel()
    if (current.current) return finish(current.current)

    const speech = new SpeechSynthesisUtterance(text)
    speech.voice = voice
    speech.lang = voice?.lang ?? 'en-US'
    speech.rate = 0.9
    speech.onend = () => finish(speech)
    speech.onerror = () => finish(speech)
    current.current = speech
    setReading(true)
    onReading?.(true)
    window.speechSynthesis.speak(speech)
  }

  return (
    <button type="button" className="button button-quiet" onClick={press}>
      <span aria-hidden="true">{reading ? '■ ' : '▶ '}</span>
      {reading ? 'Stop' : 'Read to me'}
      <span className="sr-only">: {about}</span>
    </button>
  )
}
