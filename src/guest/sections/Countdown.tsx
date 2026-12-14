import { useEffect, useState } from 'react'
import { useT } from '../../i18n/LanguageProvider'
import { countdown } from '../../lib/time'

const pad2 = (n: number) => String(n).padStart(2, '0')

/** Ticks on the second boundary. After the moment: a message, never negatives. */
export function Countdown({ target }: { target: string }) {
  const { t } = useT()
  const [now, setNow] = useState(() => new Date())

  useEffect(() => {
    let id = 0
    const tick = () => {
      setNow(new Date())
      id = window.setTimeout(tick, 1000 - (Date.now() % 1000) + 5)
    }
    id = window.setTimeout(tick, 1000 - (Date.now() % 1000) + 5)
    return () => window.clearTimeout(id)
  }, [])

  const c = countdown(target, now)
  if (c.done) {
    const sameDay = now.getTime() - new Date(target).getTime() < 8 * 86_400_000
    return <p className="cd-done">{sameDay ? t('countdown.today') : t('countdown.after')}</p>
  }

  const units = [
    [c.days, 'countdown.days'],
    [pad2(c.hours), 'countdown.hours'],
    [pad2(c.minutes), 'countdown.minutes'],
    [pad2(c.seconds), 'countdown.seconds'],
  ] as const

  return (
    <div className="cd" role="timer" aria-live="off">
      {units.map(([n, key], i) => (
        <div className="cd-unit" key={key} aria-hidden="true">
          {i > 0 && <span className="cd-dot" />}
          <span className="cd-ring">
            <span className="cd-num">{n}</span>
          </span>
          <span className="cd-label">{t(key)}</span>
        </div>
      ))}
      <span className="sr-only">
        {t('countdown.sr', { days: c.days, hours: c.hours, minutes: c.minutes })}
      </span>
    </div>
  )
}
