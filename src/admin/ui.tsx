import { useRef, useState, type ReactNode } from 'react'
import { Button } from '../components/Button'
import { TextAreaField, TextField } from '../components/Form'
import { useToast } from '../components/Toast'
import { cx } from '../lib/cx'
import { mediaUrl } from '../lib/media'
import { removeMedia, uploadAudio, uploadPhoto, type MediaFolder, type Uploaded } from '../lib/upload'
import { st } from './i18n'
import { studioErrorMessage } from './queries'
import styles from './studio.module.css'

/* Small building blocks shared by the studio pages. */

export function PageHead({
  title,
  lede,
  actions,
}: {
  title: string
  lede?: ReactNode
  actions?: ReactNode
}) {
  return (
    <header className={styles.pageHead}>
      <div>
        <h1 className="section-title">{title}</h1>
        {lede && <p>{lede}</p>}
      </div>
      {actions && <div className={styles.row}>{actions}</div>}
    </header>
  )
}

export function Card({
  title,
  lede,
  actions,
  className,
  children,
}: {
  title?: string
  lede?: ReactNode
  actions?: ReactNode
  className?: string
  children: ReactNode
}) {
  return (
    <section className={cx(styles.card, className)}>
      {(title || actions) && (
        <div className={styles.cardHead}>
          <div>
            {title && <h2>{title}</h2>}
            {lede && <p className={styles.lede}>{lede}</p>}
          </div>
          {actions && <div className={styles.row}>{actions}</div>}
        </div>
      )}
      {children}
    </section>
  )
}

/** Loading / error states for a page's main query. */
export function QueryState({ error, loading }: { error: unknown; loading: boolean }) {
  if (error) return <p className={styles.error}>{studioErrorMessage(error)}</p>
  if (loading)
    return (
      <p className={styles.loading} role="status">
        {st('ui.loading')}
      </p>
    )
  return null
}

export function Badge({
  tone = 'neutral',
  children,
}: {
  tone?: 'neutral' | 'ok' | 'warn' | 'bad' | 'gold'
  children: ReactNode
}) {
  return <span className={cx(styles.badge, styles[`badge_${tone}`])}>{children}</span>
}

export function Empty({ children }: { children: ReactNode }) {
  return <p className={styles.empty}>{children}</p>
}

/** A French + English pair of inputs side by side. English may stay empty (falls back to French). */
export function Bilingual({
  label,
  fr,
  en,
  onFr,
  onEn,
  multiline,
  rows = 4,
  maxLength,
  hint,
  required,
}: {
  label: string
  fr: string
  en: string
  onFr: (v: string) => void
  onEn: (v: string) => void
  multiline?: boolean
  rows?: number
  maxLength?: number
  hint?: ReactNode
  required?: boolean
}) {
  const one = (lang: 'fr' | 'en') => {
    const props = {
      look: 'box' as const,
      label: `${label} · ${lang === 'fr' ? st('ui.french') : st('ui.english')}`,
      value: lang === 'fr' ? fr : en,
      maxLength,
      required: lang === 'fr' ? required : undefined,
      hint: lang === 'fr' ? hint : st('ui.enOptional'),
    }
    const change = (v: string) => (lang === 'fr' ? onFr(v) : onEn(v))
    return multiline ? (
      <TextAreaField {...props} rows={rows} onChange={(e) => change(e.target.value)} />
    ) : (
      <TextField {...props} onChange={(e) => change(e.target.value)} />
    )
  }
  return (
    <div className={styles.bilingual}>
      {one('fr')}
      {one('en')}
    </div>
  )
}

/**
 * Upload / replace / remove one file of the media bucket.
 * `onChange` receives the new path (or null); the old file is removed after
 * the caller has saved the new path.
 */
export function MediaField({
  label,
  path,
  folder,
  kind = 'photo',
  onChange,
  hint,
  aspect = '4 / 3',
  draft = false,
}: {
  label: string
  path: string | null
  folder: MediaFolder
  kind?: 'photo' | 'audio'
  onChange: (uploaded: Uploaded | null) => Promise<void> | void
  hint?: ReactNode
  aspect?: string
  /** In a form that is saved later: never delete the previous file here (the form does it on save). */
  draft?: boolean
}) {
  const input = useRef<HTMLInputElement>(null)
  const [busy, setBusy] = useState(false)
  const toast = useToast()
  const url = mediaUrl(path)

  const pick = async (file: File | undefined) => {
    if (!file) return
    setBusy(true)
    try {
      const uploaded = kind === 'audio' ? await uploadAudio(file) : await uploadPhoto(folder, file)
      await onChange(uploaded)
      if (!draft) await removeMedia(path)
    } catch (err) {
      toast(studioErrorMessage(err), 'error')
    } finally {
      setBusy(false)
      if (input.current) input.current.value = ''
    }
  }

  const clear = async () => {
    setBusy(true)
    try {
      await onChange(null)
      if (!draft) await removeMedia(path)
    } catch (err) {
      toast(studioErrorMessage(err), 'error')
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className={styles.media}>
      <p className={styles.mediaLabel}>{label}</p>
      {kind === 'photo' ? (
        <div className={styles.mediaPreview} style={{ aspectRatio: aspect }}>
          {url ? <img src={url} alt="" /> : <span>{st('ui.noPhoto')}</span>}
          {busy && <span className={styles.mediaBusy}>{st('ui.uploading')}</span>}
        </div>
      ) : url ? (
        <audio controls preload="none" src={url} className={styles.audio} />
      ) : (
        <p className={styles.hint}>{busy ? st('ui.uploading') : st('ui.noFile')}</p>
      )}
      <div className={styles.row}>
        <Button size="sm" variant="ghost" loading={busy} onClick={() => input.current?.click()}>
          {path ? st('ui.replace') : st('ui.chooseFile')}
        </Button>
        {path && (
          <Button size="sm" variant="danger" disabled={busy} onClick={clear}>
            {st('ui.remove')}
          </Button>
        )}
      </div>
      {hint && <p className={styles.hint}>{hint}</p>}
      <input
        ref={input}
        type="file"
        hidden
        accept={kind === 'audio' ? 'audio/mpeg,audio/mp4,audio/aac,audio/ogg,audio/wav' : 'image/*'}
        onChange={(e) => pick(e.target.files?.[0])}
      />
    </div>
  )
}


/** A small set of mutually exclusive choices, shown as pills. */
export function Segmented<V extends string>({
  label,
  hint,
  value,
  options,
  onChange,
}: {
  label: string
  hint?: string
  value: V
  options: Array<{ value: V; label: string }>
  onChange: (v: V) => void
}) {
  return (
    <div className={styles.segmented} role="group" aria-label={label}>
      <span className={styles.segLabel}>{label}</span>
      <div className={styles.filters}>
        {options.map((o) => (
          <button key={o.value} type="button" aria-pressed={value === o.value} onClick={() => onChange(o.value)}>
            {o.label}
          </button>
        ))}
      </div>
      {hint && <span className={styles.segHint}>{hint}</span>}
    </div>
  )
}
