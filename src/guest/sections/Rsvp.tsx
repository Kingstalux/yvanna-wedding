import { useRef, useState, type FormEvent } from 'react'
import { useT } from '../../i18n/LanguageProvider'
import { track } from '../../lib/analytics'
import { formatDate } from '../../lib/time'
import { containsLink } from '../../lib/validation'
import { errorMessageKey } from '../api'
import { useInvitation } from '../InvitationProvider'
import { Blossom } from '../ornaments/Botanical'
import type { Rsvp as SavedRsvp } from '../types'
import { dayFacts } from '../weddingFacts'
import { SectionHead, WithAmp } from './common'

const MAX_MESSAGE = 600

/**
 * The reply, after Portfolio/demo-invite: two choice cards, then (when
 * accepting) the occasions and, for a couple, who is coming; plus an optional
 * wish for the couple, all sent together. An individual invitation is for one
 * person, a couple's for two. The dates and places come from the Programme.
 * The database checks every limit again.
 */
export function Rsvp({ deadline }: { deadline: string | null }) {
  const { t, lang, pick } = useT()
  const { invitation, actions, content } = useInvitation()
  const couple = invitation.kind === 'couple'
  const scope = invitation.scope
  const saved = invitation.rsvp
  const autoPublish = content.settings.wishes_auto_publish
  const tradDay = dayFacts(content.events, 'traditional', lang, pick)
  const yaoDay = dayFacts(content.events, 'yaounde', lang, pick)

  const [editing, setEditing] = useState(!saved)
  const [answer, setAnswer] = useState<boolean | null>(saved ? saved.attending : null)
  const [trad, setTrad] = useState(saved?.attending ? saved.attend_traditional : scope === 'traditional')
  const [yao, setYao] = useState(saved?.attending ? saved.attend_yaounde : scope === 'yaounde')
  const [mainIn, setMainIn] = useState(saved?.attending ? saved.main_present !== false : true)
  const [partnerIn, setPartnerIn] = useState(saved?.attending ? saved.partner_present !== false : true)
  const [message, setMessage] = useState(saved?.message ?? '')
  const [busy, setBusy] = useState(false)
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [error, setError] = useState<string | null>(null)
  const [thanks, setThanks] = useState(false)
  const done = useRef<HTMLHeadingElement>(null)
  const occasionsRef = useRef<HTMLFieldSetElement>(null)
  // Accepting without a date: a gentle reminder under the button, before sending.
  const needsDate = answer === true && scope === 'all' && !trad && !yao

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    const next: Record<string, string> = {}
    if (answer === null) next.answer = t('rsvp.choose')
    if (answer && couple && !mainIn && !partnerIn) next.who = t('rsvp.whoRequired')
    const msg = message.trim()
    if (msg && (msg.length < 2 || msg.length > MAX_MESSAGE)) next.message = t('error.message_length')
    else if (containsLink(msg)) next.message = t('error.links_not_allowed')
    setErrors(next)
    if (needsDate) {
      occasionsRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' })
      occasionsRef.current?.querySelector('input')?.focus({ preventScroll: true })
      return
    }
    if (Object.keys(next).length) return
    setBusy(true)
    setError(null)
    try {
      await actions.submitRsvp({
        attending: answer!,
        attendees: couple ? Number(mainIn) + Number(partnerIn) : 1,
        traditional: scope === 'traditional' || (scope === 'all' && trad),
        yaounde: scope === 'yaounde' || (scope === 'all' && yao),
        mainPresent: couple ? mainIn : null,
        partnerPresent: couple ? partnerIn : null,
        message: msg,
      })
      track('rsvp_sent')
      setThanks(true)
      setEditing(false)
      window.setTimeout(() => done.current?.focus(), 50)
    } catch (err) {
      setError(t(errorMessageKey(err)))
    } finally {
      setBusy(false)
    }
  }

  const choices: [boolean, string, string][] = [
    [true, couple ? t('rsvp.yes') : t('rsvp.yesOne'), t('rsvp.yesSub')],
    [false, couple ? t('rsvp.no') : t('rsvp.noOne'), t('rsvp.noSub')],
  ]

  return (
    <section className="section band band-royal band-seam on-dark rsvp" id="rsvp" aria-labelledby="rsvp-title">
      <div className="narrow">
        <SectionHead id="rsvp-title" eyebrow="rsvp.eyebrow" title="rsvp.title" lede="rsvp.lede">
          {deadline && invitation.rsvp_open && (
            <p className="rsvp-deadline" data-reveal>
              {t('rsvp.deadline', { date: formatDate(deadline, lang) })}
            </p>
          )}
        </SectionHead>

        <div className="reply-card" data-reveal>
          {!invitation.rsvp_open ? (
            <div className="reply-thanks">
              {saved && <Summary saved={saved} />}
              <p className="thanks-text">{t('rsvp.closed')}</p>
            </div>
          ) : !editing && saved ? (
            <div className="reply-thanks" role="status">
              <span className="thanks-seal" aria-hidden="true">
                <Blossom size={26} />
              </span>
              <h3 className="thanks-title" ref={done} tabIndex={-1}>
                <WithAmp text={t('rsvp.thanksTitle', { name: invitation.name })} />
              </h3>
              {thanks && <p className="thanks-text">{saved.attending ? t('rsvp.thanksYes') : t('rsvp.thanksNo')}</p>}
              <Summary saved={saved} />
              <button
                type="button"
                className="link"
                onClick={() => {
                  setThanks(false)
                  setEditing(true)
                }}
              >
                {t('rsvp.edit')}
              </button>
            </div>
          ) : (
            <form className="reply-form" onSubmit={submit} noValidate>
              <fieldset className="choice-group">
                <legend className="sr-only">{t('rsvp.title').replace(/<\/?em>/g, '')}</legend>
                <div className="choices">
                  {choices.map(([v, label, sub]) => (
                    <label key={String(v)} className={`choice${answer === v ? ' is-on' : ''}`}>
                      <input type="radio" name="attending" checked={answer === v} onChange={() => setAnswer(v)} />
                      <span className="choice-mark" aria-hidden="true">
                        <Blossom size={20} />
                      </span>
                      <span className="choice-label">{label}</span>
                      <span className="choice-sub">{sub}</span>
                    </label>
                  ))}
                </div>
                {errors.answer && <p className="field-error" role="alert">{errors.answer}</p>}
              </fieldset>

              <div className={`accept-only${answer === true ? ' is-open' : ''}`} inert={answer !== true || undefined}>
                <div className="accept-inner">
                  {scope === 'all' ? (
                    <fieldset className="occasions" ref={occasionsRef} aria-describedby={needsDate ? 'rsvp-need-date' : undefined}>
                      <legend className="reply-legend">{t('rsvp.occasions')}</legend>
                      <p className="reply-hint">{t('rsvp.occasionsHint')}</p>
                      <div className="occasion-grid">
                        <Occasion on={trad} onChange={setTrad} title={t('rsvp.trad.title')} when={tradDay?.when} detail={tradDay?.detail} />
                        <Occasion on={yao} onChange={setYao} title={t('rsvp.yao.title')} when={yaoDay?.when} detail={yaoDay?.detail} />
                      </div>
                    </fieldset>
                  ) : (
                    <div className="occasion-grid is-one">
                      {scope === 'traditional' ? (
                        <Occasion on fixed title={t('rsvp.trad.title')} when={tradDay?.when} detail={tradDay?.detail} />
                      ) : (
                        <Occasion on fixed title={t('rsvp.yao.title')} when={yaoDay?.when} detail={yaoDay?.detail} />
                      )}
                    </div>
                  )}

                  {couple ? (
                    <fieldset className="who">
                      <legend className="reply-legend">{t('rsvp.who')}</legend>
                      <p className="reply-hint">{t('rsvp.whoHint')}</p>
                      <div className="who-list">
                        <Person name={invitation.first_name} on={mainIn} onChange={setMainIn} />
                        <Person name={invitation.partner_name ?? ''} on={partnerIn} onChange={setPartnerIn} />
                      </div>
                      {errors.who && <p className="field-error" role="alert">{errors.who}</p>}
                    </fieldset>
                  ) : null}
                </div>
              </div>

              <div className="reply-field">
                <label htmlFor="rsvp-message" className="reply-legend">
                  {t('rsvp.message')} <span className="optional">({t('rsvp.optional')})</span>
                </label>
                <textarea
                  id="rsvp-message"
                  rows={3}
                  maxLength={MAX_MESSAGE}
                  value={message}
                  placeholder={t('rsvp.messagePlaceholder')}
                  onChange={(e) => setMessage(e.target.value)}
                  aria-invalid={errors.message ? true : undefined}
                  aria-describedby="rsvp-message-hint"
                />
                <p id="rsvp-message-hint" className="reply-hint reply-hint-row">
                  <span>{autoPublish ? t('rsvp.messageHintAuto') : t('rsvp.messageHint')}</span>
                  <span>{t('rsvp.chars', { n: message.length })}</span>
                </p>
                {errors.message && <p className="field-error" role="alert">{errors.message}</p>}
              </div>

              {error && <p className="form-error center" role="alert">{error}</p>}

              <div className="reply-actions">
                <button type="submit" className="btn btn-gold btn-large" disabled={busy} aria-describedby={needsDate ? 'rsvp-need-date' : undefined}>
                  {busy ? t('rsvp.sending') : saved ? t('rsvp.update') : t('rsvp.send')}
                </button>
                {needsDate && (
                  <p className="need-date" id="rsvp-need-date" role="status">
                    <Blossom size={16} />
                    <span>{t('rsvp.needDate')}</span>
                  </p>
                )}
                {saved && (
                  <button type="button" className="link" onClick={() => setEditing(false)} disabled={busy}>
                    {t('order.close')}
                  </button>
                )}
              </div>
            </form>
          )}
        </div>
      </div>
    </section>
  )
}

function Occasion({
  on,
  onChange,
  fixed = false,
  title,
  when,
  detail,
}: {
  on: boolean
  onChange?: (v: boolean) => void
  fixed?: boolean
  title: string
  when?: string
  detail?: string
}) {
  const body = (
    <>
      <span className="occ-tick" aria-hidden="true">
        <svg viewBox="0 0 16 16">
          <path d="M3.5 8.5 6.5 11.5 12.5 4.5" />
        </svg>
      </span>
      <span className="occ-title">{title}</span>
      {when && <span className="occ-when">{when}</span>}
      {detail && <span className="occ-detail">{detail}</span>}
    </>
  )
  if (fixed) return <div className="occasion is-on is-fixed">{body}</div>
  return (
    <label className={`occasion${on ? ' is-on' : ''}`}>
      <input type="checkbox" checked={on} onChange={(e) => onChange?.(e.target.checked)} />
      {body}
    </label>
  )
}

function Person({ name, on, onChange }: { name: string; on: boolean; onChange: (v: boolean) => void }) {
  return (
    <label className={`person${on ? ' is-on' : ''}`}>
      <input type="checkbox" checked={on} onChange={(e) => onChange(e.target.checked)} />
      <span className="person-box" aria-hidden="true">
        <svg viewBox="0 0 16 16">
          <path d="M3.5 8.5 6.5 11.5 12.5 4.5" />
        </svg>
      </span>
      <span className="person-name">{name}</span>
    </label>
  )
}

/** What the guest answered, in a few calm lines. */
function Summary({ saved }: { saved: SavedRsvp }) {
  const { t } = useT()
  const { invitation } = useInvitation()
  if (!saved.attending)
    return (
      <div className="reply-summary">
        <p>{t('rsvp.yourAnswerNo')}</p>
        <MessageStatus saved={saved} />
      </div>
    )
  const occasions = [saved.attend_traditional && t('rsvp.trad.title'), saved.attend_yaounde && t('rsvp.yao.title')].filter(Boolean).join(' · ')
  const names =
    invitation.kind === 'couple'
      ? [saved.main_present !== false && invitation.first_name, saved.partner_present !== false && invitation.partner_name]
          .filter(Boolean)
          .join(' & ')
      : null
  return (
    <div className="reply-summary">
      <p>{names ? <WithAmp text={names} /> : t('rsvp.yourAnswerYes')}</p>
      {occasions && <p className="reply-occasions">{t('rsvp.summaryOccasions', { list: occasions })}</p>}
      <MessageStatus saved={saved} />
    </div>
  )
}

function MessageStatus({ saved }: { saved: SavedRsvp }) {
  const { t } = useT()
  if (!saved.message) return null
  return (
    <>
      <blockquote className="reply-quote">{saved.message}</blockquote>
      <p className="reply-hint">{saved.message_status === 'approved' ? t('rsvp.msgPublished') : t('rsvp.msgPending')}</p>
    </>
  )
}
