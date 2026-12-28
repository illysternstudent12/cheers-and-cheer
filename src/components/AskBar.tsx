import { useEffect, useRef, useState, type FormEvent } from 'react'
import { IconMic, IconSearch } from './Icons'
import { LANG, t } from '../lib/i18n'
import { toast } from './Social'

interface Recognition {
  lang: string
  interimResults: boolean
  onresult: (e: { results: ArrayLike<ArrayLike<{ transcript: string }> & { isFinal: boolean }> }) => void
  onerror: (e: { error: string }) => void
  onend: () => void
  start(): void
  stop(): void
}
const Speech = (window as unknown as Record<string, (new () => Recognition) | undefined>).SpeechRecognition ?? (window as unknown as Record<string, (new () => Recognition) | undefined>).webkitSpeechRecognition

/** Type it or say it. Speech follows the language toggle, since browsers can't listen for two at once. */
export function AskBar({ value = '', onAsk, autoFocus, placeholder = t`Try Maccabi tonight` }: { value?: string; placeholder?: string; onAsk: (q: string) => void; autoFocus?: boolean }) {
  const [q, setQ] = useState(value)
  const [lang, setLang] = useState<'en-US' | 'he-IL'>(() => (LANG === 'he' ? 'he-IL' : 'en-US'))
  const [hearing, setHearing] = useState(false)
  const rec = useRef<Recognition | null>(null)
  useEffect(() => setQ(value), [value])
  useEffect(() => () => rec.current?.stop(), [])

  const submit = (e: FormEvent) => {
    e.preventDefault()
    if (q.trim()) onAsk(q.trim())
  }
  const listen = () => {
    if (hearing) return rec.current?.stop()
    if (!Speech) return
    const r = new Speech()
    rec.current = r
    r.lang = lang
    r.interimResults = true
    r.onresult = (e) => {
      const last = e.results[e.results.length - 1]
      const text = Array.from(e.results, (x) => x[0].transcript).join(' ')
      setQ(text)
      if (last.isFinal) onAsk(text.trim())
    }
    r.onerror = (e) => {
      if (e.error !== 'aborted' && e.error !== 'no-speech') toast(t`Voice isn’t available here. Type it instead.`, 'err')
    }
    r.onend = () => setHearing(false)
    setHearing(true)
    try {
      r.start()
    } catch {
      setHearing(false)
    }
  }

  return (
    <form className={`askbar${hearing ? ' is-hearing' : ''}`} onSubmit={submit} role="search">
      <input
        value={q}
        onChange={(e) => setQ(e.target.value)}
        dir="auto"
        aria-label={t`What do you want to watch?`}
        placeholder={hearing ? t`Listening…` : placeholder}
        enterKeyHint="search"
        autoComplete="off"
        autoFocus={autoFocus}
      />
      {Speech && (
        <>
          <button type="button" className="askbar-lang" onClick={() => setLang(lang === 'en-US' ? 'he-IL' : 'en-US')} aria-label={t`Voice language: ${lang === 'en-US' ? t`English` : t`Hebrew`}. Switch`}>
            {lang === 'en-US' ? t`EN` : 'עב'}
          </button>
          <button type="button" className="askbar-mic" onClick={listen} aria-pressed={hearing} aria-label={hearing ? t`Stop listening` : t`Say it`}>
            <IconMic size={22} />
          </button>
        </>
      )}
      <button className="askbar-go" aria-label={t`Find my bar`}>
        <IconSearch size={22} />
      </button>
    </form>
  )
}
