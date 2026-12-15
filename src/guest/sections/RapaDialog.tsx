import { useState, type FormEvent } from 'react'
import { Dialog } from '../../components/Dialog'
import { TextField } from '../../components/Form'
import { useT } from '../../i18n/LanguageProvider'
import { track } from '../../lib/analytics'
import { normalizePhone } from '../../lib/phone'
import { clampQuantity, formatFcfa, rapaTotal } from '../../lib/rapa'
import { errorMessageKey } from '../api'
import { useInvitation } from '../InvitationProvider'
import type { RapaOrder } from '../types'
import { Stepper } from './common'
import { payWays } from './payAccounts'
import { PayWays } from './PayWays'

/**
 * Buying a Rapa in one simple form (structure of Portfolio/wedding's payment
 * dialog): name, phone, quantity with a live total, the account paid, an
 * optional reference and screenshot. The database computes the real total
 * and every order starts "to be checked": nothing is ever marked paid here.
 */
export function RapaDialog({ photo, onClose }: { photo: string; onClose: () => void }) {
  const { t, pick } = useT()
  const { content, invitation, actions } = useInvitation()
  const s = content.settings
  const groups = s.rapa_options
  const ways = payWays(s)

  const [name, setName] = useState(invitation.kind === 'couple' ? invitation.first_name : invitation.name)
  const [phone, setPhone] = useState('')
  const [qty, setQty] = useState(1)
  const [options, setOptions] = useState<Record<string, string>>({})
  const [paidTo, setPaidTo] = useState(ways.length === 1 ? ways[0].number : '')
  const [reference, setReference] = useState('')
  const [file, setFile] = useState<File | null>(null)
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [busy, setBusy] = useState(false)
  const [formError, setFormError] = useState<string | null>(null)
  const [order, setOrder] = useState<RapaOrder | null>(null)
  const [done, setDone] = useState(false)
  const [proofFailed, setProofFailed] = useState(false)
  const [showOrders, setShowOrders] = useState(false)

  const total = rapaTotal(s.rapa_price, qty)
  const productName = pick(s.rapa_name_fr, s.rapa_name_en)
  const orders = invitation.rapa_orders

  const validate = () => {
    const next: Record<string, string> = {}
    if (name.trim().length < 2) next.name = t('order.nameInvalid')
    const p = normalizePhone(phone)
    if (!phone.trim()) next.phone = t('order.required')
    else if (!p.ok) next.phone = t('order.phoneInvalid')
    for (const g of groups) if (!g.choices.includes(options[g.id] ?? '')) next[`opt-${g.id}`] = t('order.optionRequired')
    if (!paidTo) next.paidTo = t('order.payRequired')
    setErrors(next)
    return Object.keys(next).length === 0
  }

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    setFormError(null)
    if (!validate()) return
    setBusy(true)
    try {
      const p = normalizePhone(phone)
      const created =
        order ??
        (await actions.createRapaOrder({
          name: name.trim(),
          phone: p.ok && p.phone ? p.phone : phone,
          quantity: qty,
          options,
          paymentNumber: paidTo,
          reference: reference.trim(),
        }))
      setOrder(created)
      if (file) {
        try {
          await actions.sendRapaProof(created, file)
          setProofFailed(false)
        } catch {
          setProofFailed(true)
        }
      }
      track('rapa_order_sent')
      setDone(true)
    } catch (err) {
      setFormError(t(errorMessageKey(err)))
    } finally {
      setBusy(false)
    }
  }

  const retryProof = async () => {
    if (!order || !file) return
    setBusy(true)
    try {
      await actions.sendRapaProof(order, file)
      setProofFailed(false)
    } catch (err) {
      setFormError(t(errorMessageKey(err)))
    } finally {
      setBusy(false)
    }
  }

  return (
    <Dialog open title={t('order.title')} onClose={onClose} locked={busy} closeLabel={t('order.close')} className="order-dialog">
      {done ? (
        <div className="order-done" role="status">
          <span className="order-check" aria-hidden="true">
            <svg viewBox="0 0 48 48">
              <circle cx="24" cy="24" r="22" />
              <path d="M14 25 21 32 34 17" />
            </svg>
          </span>
          <h3>{t('order.thanksTitle')}</h3>
          <p>{t('order.thanks')}</p>
          {proofFailed && (
            <>
              <p className="form-error">{t('order.proofFailed')}</p>
              <button type="button" className="btn" onClick={retryProof} disabled={busy}>
                {busy ? t('order.sending') : t('order.retryProof')}
              </button>
            </>
          )}
          {formError && <p className="form-error" role="alert">{formError}</p>}
          <button type="button" className="btn btn-gold" onClick={onClose} disabled={busy}>
            {t('order.close')}
          </button>
        </div>
      ) : (
        <form className="order-form" onSubmit={submit} noValidate>
          <div className="order-product">
            <span className="order-product-photo">
              <img src={photo} alt="" width={84} height={84} decoding="async" />
            </span>
            <div>
              <p className="order-product-name">{productName}</p>
              <p className="order-product-price">
                {formatFcfa(s.rapa_price)} · {t('rapa.perUnit')}
              </p>
            </div>
          </div>

          <TextField label={t('order.name')} value={name} onChange={(e) => setName(e.target.value)} error={errors.name} autoComplete="name" maxLength={120} />
          <TextField
            label={t('order.phone')}
            hint={t('order.phoneHint')}
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            error={errors.phone}
            type="tel"
            inputMode="tel"
            autoComplete="tel"
            placeholder="6 XX XX XX XX"
          />

          {groups.map((g) => (
            <fieldset key={g.id} className="order-options">
              <legend>{pick(g.label_fr, g.label_en)}</legend>
              <div className="chips">
                {g.choices.map((c) => (
                  <label key={c} className={`chip${options[g.id] === c ? ' is-on' : ''}`}>
                    <input type="radio" name={`opt-${g.id}`} value={c} checked={options[g.id] === c} onChange={() => setOptions((o) => ({ ...o, [g.id]: c }))} />
                    {c}
                  </label>
                ))}
              </div>
              {errors[`opt-${g.id}`] && <p className="field-error" role="alert">{errors[`opt-${g.id}`]}</p>}
            </fieldset>
          ))}

          <div className="order-qty">
            <span className="order-label">{t('order.quantity')}</span>
            <Stepper id="rapa-qty" value={qty} min={1} max={s.rapa_max_qty} onChange={(n) => setQty(clampQuantity(n, s.rapa_max_qty))} label={t('order.quantity')} lessLabel={t('order.less')} moreLabel={t('order.more')} />
          </div>

          <dl className="order-total">
            <div>
              <dt>{t('order.unitPrice')}</dt>
              <dd>{formatFcfa(s.rapa_price)}</dd>
            </div>
            <div className="is-total">
              <dt>{t('order.total')}</dt>
              <dd aria-live="polite">{formatFcfa(total)}</dd>
            </div>
          </dl>

          <PayWays
            ways={ways}
            name="rapa-paid-to"
            legend={t('order.payWith')}
            hint={t('order.payWithHint')}
            selected={paidTo}
            onSelect={setPaidTo}
            error={errors.paidTo}
          />

          <TextField label={t('order.reference')} hint={t('order.referenceHint')} value={reference} onChange={(e) => setReference(e.target.value)} maxLength={80} autoComplete="off" />

          <div className="order-file">
            <span className="order-label">{t('order.proof')}</span>
            <label className="file-pick">
              <input type="file" accept="image/jpeg,image/png,image/webp,application/pdf" onChange={(e) => setFile(e.target.files?.[0] ?? null)} />
              <span>{file ? t('order.proofChosen', { name: file.name }) : t('order.proofHint')}</span>
            </label>
            {file && (
              <button type="button" className="link" onClick={() => setFile(null)}>
                {t('order.proofRemove')}
              </button>
            )}
          </div>

          {formError && <p className="form-error" role="alert">{formError}</p>}

          <div className="order-actions">
            <button type="submit" className="btn btn-gold btn-block" disabled={busy}>
              {busy ? t('order.sending') : t('order.send')}
            </button>
          </div>

          <p className="order-footnote">{t('order.footnote')}</p>

          {orders.length > 0 && (
            <div className="order-mine">
              <button type="button" className="link" aria-expanded={showOrders} onClick={() => setShowOrders((v) => !v)}>
                {t('order.yourOrders', { n: orders.length })}
              </button>
              {showOrders && (
                <ul>
                  {orders.map((o) => (
                    <li key={o.id} className={`order-row is-${o.status}`}>
                      <span>{t('rapa.orderLine', { qty: o.quantity, total: formatFcfa(o.total) })}</span>
                      <span className="order-status">{t(`rapa.status.${o.status}`)}</span>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          )}
        </form>
      )}
    </Dialog>
  )
}
