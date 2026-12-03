import { useRef, useState } from 'react'

/**
 * NOT MOUNTED. Kept, with its worker endpoint, for whenever dictation is
 * wanted somewhere — it was built for the request composer and taken back
 * out of it. The worker's `STT_ENABLED` defaults to false to match, so
 * turning this on means rendering a button that calls it *and* enabling it
 * there.
 *
 * Hold to record, release to transcribe.
 *
 * The clip goes to the worker's Gemini transcription endpoint and comes back
 * as text for the caller to put in the input. Nothing is stored anywhere:
 * the recording lives in memory for the length of one request.
 *
 * `MediaRecorder` picks the container; whatever it chose is sent as the
 * part's content type, because the worker needs a real mime type to decode
 * the clip and browsers differ (Chrome gives webm/opus, Safari mp4).
 */
export type VoiceStatus = 'idle' | 'recording' | 'transcribing'

/** Below this a "hold" was really a tap: too short to hold any speech. */
const MIN_CLIP_MS = 400
/** The worker refuses anything longer; stop before it is wasted effort. */
const MAX_CLIP_MS = 60_000

export function useVoiceInput({
  onText,
  onError,
}: {
  onText: (text: string) => void
  onError: (message: string) => void
}) {
  const [status, setStatus] = useState<VoiceStatus>('idle')
  const recorderRef = useRef<MediaRecorder | null>(null)
  const chunksRef = useRef<Blob[]>([])
  /** Set once the hold has lasted long enough to hold speech. */
  const longEnoughRef = useRef(false)
  const minTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const stopTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  /** A release that landed before the recorder was ready. */
  const cancelledRef = useRef(false)

  const supported =
    typeof navigator !== 'undefined' &&
    !!navigator.mediaDevices?.getUserMedia &&
    typeof MediaRecorder !== 'undefined'

  const release = (recorder: MediaRecorder) => {
    recorder.stream.getTracks().forEach((track) => track.stop())
    recorderRef.current = null
    for (const timer of [minTimerRef, stopTimerRef]) {
      if (timer.current) clearTimeout(timer.current)
      timer.current = null
    }
  }

  const send = async (blob: Blob) => {
    setStatus('transcribing')
    try {
      const form = new FormData()
      // A filename is required for the part to arrive as a file upload.
      form.append('audio', blob, 'clip')
      const response = await fetch('/worker/stt/transcribe', {
        method: 'POST',
        body: form,
      })
      if (!response.ok) {
        onError(
          response.status === 429
            ? 'tooMany'
            : response.status === 503
              ? 'unavailable'
              : 'failed',
        )
        return
      }
      const data = (await response.json()) as { text?: string }
      const text = (data.text ?? '').trim()
      if (!text) {
        onError('nothingHeard')
        return
      }
      onText(text)
    } catch {
      onError('failed')
    } finally {
      setStatus('idle')
    }
  }

  const start = async () => {
    if (!supported || recorderRef.current || status !== 'idle') return
    cancelledRef.current = false
    let stream: MediaStream
    try {
      stream = await navigator.mediaDevices.getUserMedia({ audio: true })
    } catch {
      onError('micDenied')
      return
    }
    // Let go while the permission prompt was up: drop the stream rather than
    // leaving the microphone open with nobody holding the button.
    if (cancelledRef.current) {
      stream.getTracks().forEach((track) => track.stop())
      return
    }

    const recorder = new MediaRecorder(stream)
    recorderRef.current = recorder
    chunksRef.current = []
    longEnoughRef.current = false
    minTimerRef.current = setTimeout(() => {
      longEnoughRef.current = true
    }, MIN_CLIP_MS)

    recorder.ondataavailable = (event) => {
      if (event.data.size > 0) chunksRef.current.push(event.data)
    }
    recorder.onstop = () => {
      const chunks = chunksRef.current
      chunksRef.current = []
      const tooShort = !longEnoughRef.current
      release(recorder)
      if (tooShort || chunks.length === 0) {
        setStatus('idle')
        if (tooShort) onError('tooShort')
        return
      }
      void send(new Blob(chunks, { type: recorder.mimeType || 'audio/webm' }))
    }

    recorder.start()
    setStatus('recording')
    stopTimerRef.current = setTimeout(() => stop(), MAX_CLIP_MS)
  }

  const stop = () => {
    cancelledRef.current = true
    const recorder = recorderRef.current
    if (!recorder) return
    if (recorder.state !== 'inactive') recorder.stop()
    else release(recorder)
  }

  return { status, supported, start, stop }
}
