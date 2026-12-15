import { useState, type FormEvent } from 'react'
import { Dialog } from '../../components/Dialog'
import { TextAreaField, TextField } from '../../components/Form'
import { useT } from '../../i18n/LanguageProvider'
import { track } from '../../lib/analytics'
import { containsLink } from '../../lib/validation'
import { errorMessageKey } from '../api'
import { useInvitation } from '../InvitationProvider'
import type { PayProvider } from '../types'
import { payWays } from './payAccounts'
import { PayWays } from './PayWays'

/**
 * A monetary gift, after Portfolio/wedding: the couple's Mobile Money
 * accounts to copy, then a short "we sent it" note so they can thank the
 * guest. Nothing here moves money.
 */
export function DonationDialog({ onClose }: { onClose: () => void }) {
  const { t } = useT()
  const { content, actions } = useInvitation()
  const ways = payWays(content.settings).filter((w) => w.provider)
  const [via, setVia] = useState(ways.length === 1 ? ways[0].key : '')
  const [amount, setAmount] = useState('')
  const [message, setMessage] = useState('')
  const [busy, setBusy] = useState(false)
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [formError, setFormError] = useState<string | null>(null)
  const [sent, setSent] = useState(false)

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    const next: Record<string, string> = {}
    const way = ways.find((w) => w.key === via)
    if (!way) next.via = t('error.method_invalid')
    const digits = amount.replace(/\D/g, '')
    const value = digits ? Number(digits) : null
    if (value !== null && (value < 1 || value > 100_000_000)) next.amount = t('error.amount_invalid')
    if (containsLink(message)) next.message = t('error.links_not_allowed')
    setErrors(next)
    if (Object.keys(next).length || !way) return
    setBusy(true)
    setFormError(null)
    try {
      await actions.announceDonation({ method: way.provider as PayProvider, amount: value, message: message.trim() })
      track('donation_sent', { method: way.provider ?? '' })
      setSent(true)
    } catch (err) {
      setFormError(t(errorMessageKey(err)))
    } finally {
      setBusy(false)
    }
  }

  return (
    <Dialog open title={t('donate.title')} onClose={onClose} locked={busy} closeLabel={t('order.close')} className="order-dialog donate-dialog">
      {ways.length === 0 ? (
        <p className="lede">{t('donate.unavailable')}</p>
      ) : sent ? (
        <div className="order-done" role="status">
          <span className="order-check" aria-hidden="true">
            <svg viewBox="0 0 48 48">
              <circle cx="24" cy="24" r="22" />
              <path d="M14 25 21 32 34 17" />
            </svg>
          </span>
          <h3>{t('donate.thanksTitle')}</h3>
          <p>{t('donate.thanks')}</p>
          <button
            type="button"
            className="link"
            onClick={() => {
              setSent(false)
              setAmount('')
              setMessage('')
            }}
          >
            {t('donate.another')}
          </button>
          <button type="button" className="btn btn-gold" onClick={onClose}>
            {t('order.close')}
          </button>
        </div>
      ) : (
        <form className="order-form" onSubmit={submit} noValidate>
          <p className="donate-lede">{t('donate.lede')}</p>
          <PayWays ways={ways} name="donate-ways" legend={t('donate.via')} />
          <div className="donate-tell">
            <h3>{t('donate.tellTitle')}</h3>
            <p className="field-hint">{t('donate.tellLede')}</p>
          </div>
          {ways.length > 1 ? (
            <fieldset className="order-options">
              <legend>{t('donate.via')}</legend>
              <div className="chips">
                {ways.map((w) => (
                  <label key={w.key} className={`chip${via === w.key ? ' is-on' : ''}`}>
                    <input type="radio" name="donate-via" value={w.key} checked={via === w.key} onChange={() => setVia(w.key)} />
                    {t(`pay.${w.provider!}`)}
                  </label>
                ))}
              </div>
              {errors.via && <p className="field-error" role="alert">{errors.via}</p>}
            </fieldset>
          ) : null}
          <TextField
            label={t('donate.amount')}
            value={amount}
            onChange={(e) => setAmount(e.target.value.replace(/[^\d\s]/g, ''))}
            inputMode="numeric"
            maxLength={13}
            placeholder={t('donate.amountPlaceholder')}
            error={errors.amount}
          />
          <TextAreaField label={t('donate.message')} value={message} onChange={(e) => setMessage(e.target.value)} rows={3} maxLength={300} error={errors.message} />
          {formError && <p className="form-error" role="alert">{formError}</p>}
          <div className="order-actions">
            <button type="submit" className="btn btn-gold btn-block" disabled={busy}>
              {busy ? t('donate.sending') : t('donate.submit')}
            </button>
          </div>
        </form>
      )}
    </Dialog>
  )
}
