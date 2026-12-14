import { useMemo, useState } from 'react'
import { Button } from '../../components/Button'
import { Dialog, DialogActions } from '../../components/Dialog'
import { SelectField, Switch, TextAreaField, TextField } from '../../components/Form'
import { Icon } from '../../components/Icon'
import { IconButton } from '../../components/IconButton'
import { useToast } from '../../components/Toast'
import { formatPhone } from '../../lib/phone'
import { formatFcfa, formatPayNumber, type RapaOptionGroup } from '../../lib/rapa'
import { supabase } from '../../lib/supabase'
import { PROOF_BUCKET } from '../../lib/upload'
import { whatsappUrl } from '../../lib/whatsapp'
import { fill } from '../../lib/template'
import { st, type StudioKey } from '../i18n'
import { rapaAuth } from '../i18n/messages/rapaAuth'
import { useStudioT } from '../i18n/StudioLanguage'
import {
  studioErrorMessage,
  useGuestList,
  useRows,
  useSettings,
  useTableActions,
  useUpdateSettings,
  type Row,
} from '../queries'
import mtnLogo from '../../assets/pay/mtn-momo.svg'
import orangeLogo from '../../assets/pay/orange-money.svg'
import { Badge, Bilingual, Card, Empty, MediaField, PageHead, QueryState } from '../ui'
import { formatStamp } from '../helpers'
import { useSettingsForm } from '../useSettingsForm'
import styles from '../studio.module.css'

type Order = Row<'rapa_orders'>
type Filter = 'pending' | 'verified' | 'rejected' | 'all'

const STATUS: Record<string, { label: StudioKey; tone: 'warn' | 'ok' | 'bad' }> = {
  pending: { label: 'rapa.status.pending', tone: 'warn' },
  verified: { label: 'rapa.status.verified', tone: 'ok' },
  rejected: { label: 'rapa.status.rejected', tone: 'bad' },
}
const statusLabel = (status: string) => (STATUS[status] ? st(STATUS[status].label) : status)

const FILTER_LABELS: Record<Filter, StudioKey> = {
  pending: 'rapa.filter.pending',
  verified: 'rapa.filter.verified',
  rejected: 'rapa.filter.rejected',
  all: 'rapa.filter.all',
}

const loadXlsx = () => import('xlsx')

function optionGroups(value: unknown): RapaOptionGroup[] {
  return Array.isArray(value) ? (value as RapaOptionGroup[]) : []
}

function describeOptions(options: unknown, groups: RapaOptionGroup[]) {
  if (!options || typeof options !== 'object') return ''
  return Object.entries(options as Record<string, string>)
    .map(([id, choice]) => st('rapa.orders.optionPair', { label: groups.find((g) => g.id === id)?.label_fr ?? id, choice }))
    .join(' · ')
}

/** The WhatsApp message to a customer: in their invitation's language, French otherwise. */
function contactMessage(o: Order, lang: string | undefined) {
  const dict = lang === 'en' ? rapaAuth.en : rapaAuth.fr
  const values = { name: o.customer_name, total: formatFcfa(o.total), quantity: String(o.quantity) }
  return fill(o.status === 'verified' ? dict['rapa.wa.verified'] : dict['rapa.wa.other'], values)
}

export function RapaPage() {
  const { t } = useStudioT()
  return (
    <>
      <PageHead title={t('rapa.title')} lede={t('rapa.lede')} />
      <Orders />
      <ProductSettings />
      <OptionsEditor />
      <PaymentSettings />
    </>
  )
}

/* ---------------- Orders ---------------- */

function Orders() {
  const orders = useRows('rapa_orders', [['created_at', false]])
  const guests = useGuestList()
  const settings = useSettings().data
  const actions = useTableActions('rapa_orders')
  const toast = useToast()
  const { t } = useStudioT()
  const [filter, setFilter] = useState<Filter>('pending')
  const [review, setReview] = useState<{ order: Order; status: 'verified' | 'rejected' | 'pending'; note: string } | null>(null)
  const [proof, setProof] = useState<{ url: string; pdf: boolean } | null>(null)
  const [opening, setOpening] = useState<string | null>(null)

  const all = useMemo(() => orders.data ?? [], [orders.data])
  const groups = optionGroups(settings?.rapa_options)
  const names = useMemo(() => new Map((guests.data ?? []).map((g) => [g.id, g.name])), [guests.data])
  const langs = useMemo(() => new Map((guests.data ?? []).map((g) => [g.id, g.lang])), [guests.data])
  const list = filter === 'all' ? all : all.filter((o) => o.status === filter)
  const count = (s: Filter) => (s === 'all' ? all.length : all.filter((o) => o.status === s).length)
  const verified = all.filter((o) => o.status === 'verified')
  const units = all.filter((o) => o.status !== 'rejected').reduce((n, o) => n + o.quantity, 0)

  const openProof = async (o: Order) => {
    if (!o.proof_path) return
    setOpening(o.id)
    try {
      const { data, error } = await supabase.storage.from(PROOF_BUCKET).createSignedUrl(o.proof_path, 300)
      if (error) throw error
      setProof({ url: data.signedUrl, pdf: o.proof_path.endsWith('.pdf') })
    } catch (err) {
      toast(studioErrorMessage(err), 'error')
    } finally {
      setOpening(null)
    }
  }

  const saveReview = async () => {
    if (!review) return
    try {
      await actions.update.mutateAsync({
        id: review.order.id,
        patch: { status: review.status, admin_note: review.note.trim().slice(0, 500) },
      })
      toast(
        review.status === 'verified'
          ? t('rapa.review.toastVerified')
          : review.status === 'rejected'
            ? t('rapa.review.toastRejected')
            : t('rapa.review.toastPending'),
      )
      setReview(null)
    } catch (err) {
      toast(studioErrorMessage(err), 'error')
    }
  }

  const contact = (o: Order) => {
    const msg = contactMessage(o, o.guest_id ? langs.get(o.guest_id) : undefined)
    window.open(whatsappUrl(o.phone, msg), '_blank', 'noopener')
  }

  const exportXlsx = async () => {
    const XLSX = await loadXlsx()
    const date = (iso: string | null) => (iso ? formatStamp(iso) : '')
    const rows = all.map((o) => ({
      [t('rapa.x.date')]: date(o.created_at),
      [t('rapa.x.name')]: o.customer_name,
      [t('rapa.x.phone')]: formatPhone(o.phone),
      [t('rapa.x.invitation')]: o.guest_id ? (names.get(o.guest_id) ?? '') : '',
      [t('rapa.x.quantity')]: o.quantity,
      [t('rapa.x.options')]: describeOptions(o.options, groups),
      [t('rapa.x.unitPrice')]: o.unit_price,
      [t('rapa.x.total')]: o.total,
      [t('rapa.x.paidNumber')]: formatPayNumber(o.payment_number),
      [t('rapa.x.ref')]: o.transaction_ref,
      [t('rapa.x.proof')]: o.proof_path ? t('rapa.x.yes') : t('rapa.x.no'),
      [t('rapa.x.status')]: statusLabel(o.status),
      [t('rapa.x.verifiedAt')]: date(o.verified_at),
      [t('rapa.x.note')]: o.admin_note,
    }))
    const book = XLSX.utils.book_new()
    XLSX.utils.book_append_sheet(book, XLSX.utils.json_to_sheet(rows), t('rapa.x.sheet'))
    XLSX.writeFile(book, `${t('rapa.x.file')}-${new Date().toISOString().slice(0, 10)}.xlsx`)
  }

  return (
    <Card
      title={t('rapa.orders.title')}
      actions={
        <Button size="sm" variant="ghost" onClick={exportXlsx} disabled={!all.length}>
          <Icon name="download" /> {t('rapa.orders.export')}
        </Button>
      }
    >
      <div className={styles.tiles} style={{ marginBottom: 20 }}>
        <div className={styles.tile}>
          <strong>{units}</strong>
          <span>{t('rapa.orders.units')}</span>
        </div>
        <div className={styles.tile}>
          <strong>{verified.reduce((n, o) => n + o.quantity, 0)}</strong>
          <span>{t('rapa.orders.paidUnits')}</span>
        </div>
        <div className={`${styles.tile} ${styles.tileGold}`}>
          <strong>{formatFcfa(verified.reduce((n, o) => n + o.total, 0))}</strong>
          <span>{t('rapa.orders.verifiedAmount')}</span>
        </div>
      </div>

      <div className={styles.filters} role="group" aria-label={t('rapa.filter.label')} style={{ marginBottom: 16 }}>
        {(Object.keys(FILTER_LABELS) as Filter[]).map((f) => (
          <button key={f} type="button" aria-pressed={filter === f} onClick={() => setFilter(f)}>
            {t('rapa.filter.count', { label: t(FILTER_LABELS[f]), n: count(f) })}
          </button>
        ))}
      </div>

      <QueryState error={orders.error} loading={orders.isLoading} />
      {orders.data && list.length === 0 && <Empty>{t('rapa.orders.empty')}</Empty>}
      <div className={styles.list}>
        {list.map((o) => (
          <div key={o.id} className={styles.item}>
            <div className={styles.itemMain}>
              <strong>{o.customer_name}</strong> <Badge tone={STATUS[o.status]?.tone}>{statusLabel(o.status)}</Badge>
              <span className={styles.sub}>
                {formatStamp(o.created_at)} · {formatPhone(o.phone)}
                {o.guest_id && names.get(o.guest_id) && names.get(o.guest_id) !== o.customer_name && t('rapa.orders.invitation', { name: names.get(o.guest_id) ?? '' })}
              </span>
              <span className={styles.sub}>
                <strong>
                  {o.quantity} × {formatFcfa(o.unit_price)} = {formatFcfa(o.total)}
                </strong>
                {describeOptions(o.options, groups) && ` · ${describeOptions(o.options, groups)}`}
              </span>
              <span className={styles.sub}>
                {t('rapa.orders.paidTo', { number: formatPayNumber(o.payment_number) })}
                {o.transaction_ref ? t('rapa.orders.ref', { ref: o.transaction_ref }) : t('rapa.orders.noRef')}
                {!o.proof_path && t('rapa.orders.noProof')}
              </span>
              {o.admin_note && <span className={styles.sub}>{t('rapa.orders.note', { note: o.admin_note })}</span>}
              {o.verified_at && <span className={styles.sub}>{t('rapa.orders.decidedOn', { date: formatStamp(o.verified_at) })}</span>}
            </div>
            <div className={styles.actions}>
              {o.proof_path && (
                <Button size="sm" variant="ghost" loading={opening === o.id} onClick={() => openProof(o)}>
                  <Icon name="eye" /> {t('rapa.orders.proof')}
                </Button>
              )}
              <IconButton icon="whatsapp" size="sm" label={t('rapa.orders.contact', { name: o.customer_name })} onClick={() => contact(o)} />
              {o.status !== 'verified' && (
                <Button size="sm" onClick={() => setReview({ order: o, status: 'verified', note: o.admin_note })}>
                  <Icon name="check" /> {t('rapa.orders.verify')}
                </Button>
              )}
              {o.status !== 'rejected' && (
                <Button size="sm" variant="danger" onClick={() => setReview({ order: o, status: 'rejected', note: o.admin_note })}>
                  {t('rapa.orders.reject')}
                </Button>
              )}
              {o.status !== 'pending' && (
                <Button size="sm" variant="ghost" onClick={() => setReview({ order: o, status: 'pending', note: o.admin_note })}>
                  {t('rapa.orders.reopen')}
                </Button>
              )}
            </div>
          </div>
        ))}
      </div>

      <Dialog
        open={Boolean(review)}
        title={
          review?.status === 'verified'
            ? t('rapa.review.titleVerified')
            : review?.status === 'rejected'
              ? t('rapa.review.titleRejected')
              : t('rapa.review.titlePending')
        }
        onClose={() => setReview(null)}
      >
        {review && (
          <div className={styles.stack}>
            {review.status === 'verified' ? (
              <p>
                {t('rapa.review.verifiedBefore')}
                <strong>{formatFcfa(review.order.total)}</strong>
                {t('rapa.review.verifiedMiddle')}
                <strong>{formatPayNumber(review.order.payment_number)}</strong>
                {review.order.transaction_ref && t('rapa.review.verifiedRef', { ref: review.order.transaction_ref })}
                {t('rapa.review.verifiedAfter')}
              </p>
            ) : review.status === 'rejected' ? (
              <p>{t('rapa.review.rejectedText')}</p>
            ) : (
              <p>{t('rapa.review.pendingText')}</p>
            )}
            <TextAreaField
              look="box"
              label={t('rapa.review.note')}
              hint={t('rapa.review.noteHint')}
              rows={3}
              maxLength={500}
              value={review.note}
              onChange={(e) => setReview({ ...review, note: e.target.value })}
            />
            <DialogActions>
              <Button variant="ghost" onClick={() => setReview(null)}>
                {t('common.cancel')}
              </Button>
              <Button variant={review.status === 'rejected' ? 'destructive' : 'primary'} loading={actions.update.isPending} onClick={saveReview}>
                {review.status === 'verified'
                  ? t('rapa.review.confirmVerified')
                  : review.status === 'rejected'
                    ? t('rapa.review.confirmRejected')
                    : t('common.confirm')}
              </Button>
            </DialogActions>
          </div>
        )}
      </Dialog>

      <Dialog open={Boolean(proof)} title={t('rapa.proof.title')} wide onClose={() => setProof(null)}>
        {proof && (
          <div className={styles.stack}>
            {proof.pdf ? (
              <p>
                {t('rapa.proof.pdf')}{' '}
                <a className="link" href={proof.url} target="_blank" rel="noreferrer">
                  {t('rapa.proof.open')}
                </a>
              </p>
            ) : (
              <img src={proof.url} alt={t('rapa.proof.alt')} style={{ maxHeight: '70vh', objectFit: 'contain' }} />
            )}
            <p className={styles.hint}>{t('rapa.proof.expires')}</p>
          </div>
        )}
      </Dialog>
    </Card>
  )
}

/* ---------------- Product ---------------- */

const PRODUCT_KEYS = [
  'rapa_enabled',
  'show_rapa',
  'rapa_name_fr',
  'rapa_name_en',
  'rapa_description_fr',
  'rapa_description_en',
  'rapa_price',
  'rapa_max_qty',
] as const

function ProductSettings() {
  const { values, set, bar, query } = useSettingsForm(PRODUCT_KEYS)
  const update = useUpdateSettings()
  const toast = useToast()
  const { t } = useStudioT()
  if (!values) return <QueryState error={query.error} loading />
  return (
    <Card title={t('rapa.product.title')} lede={t('rapa.product.lede')}>
      <div className={styles.stack}>
        <Switch label={t('rapa.product.visible')} checked={values.show_rapa} onChange={(e) => set('show_rapa', e.target.checked)} />
        <Switch label={t('rapa.product.open')} checked={values.rapa_enabled} onChange={(e) => set('rapa_enabled', e.target.checked)} />
        <Bilingual label={t('rapa.product.name')} required maxLength={120} fr={values.rapa_name_fr} en={values.rapa_name_en} onFr={(v) => set('rapa_name_fr', v)} onEn={(v) => set('rapa_name_en', v)} />
        <Bilingual
          label={t('rapa.product.description')}
          multiline
          rows={5}
          maxLength={2000}
          fr={values.rapa_description_fr}
          en={values.rapa_description_en}
          onFr={(v) => set('rapa_description_fr', v)}
          onEn={(v) => set('rapa_description_en', v)}
        />
        <div className={styles.formGrid}>
          <TextField
            look="box"
            type="number"
            label={t('rapa.product.price')}
            min={1}
            value={values.rapa_price}
            hint={formatFcfa(values.rapa_price || 0)}
            onChange={(e) => set('rapa_price', Math.max(0, Math.floor(Number(e.target.value) || 0)))}
          />
          <TextField
            look="box"
            type="number"
            label={t('rapa.product.maxQty')}
            min={1}
            max={100}
            value={values.rapa_max_qty}
            onChange={(e) => set('rapa_max_qty', Math.min(100, Math.max(1, Math.floor(Number(e.target.value) || 1))))}
          />
        </div>
        <MediaField
          label={t('rapa.product.photo')}
          folder="rapa"
          path={query.data?.rapa_image_path ?? null}
          hint={t('rapa.product.photoHint')}
          onChange={async (u) => {
            await update.mutateAsync({ rapa_image_path: u?.path ?? null })
            toast(t('rapa.product.photoSaved'))
          }}
        />
      </div>
      {bar({ inline: true, validate: (v) => (v.rapa_price < 1 ? t('rapa.product.errPrice') : !v.rapa_name_fr.trim() ? t('rapa.product.errName') : null) })}
    </Card>
  )
}

/* ---------------- Options ---------------- */

function OptionsEditor() {
  const { values, set, bar, query } = useSettingsForm(['rapa_options'] as const)
  const { t } = useStudioT()
  if (!values) return <QueryState error={query.error} loading />
  const groups = optionGroups(values.rapa_options)
  const write = (next: RapaOptionGroup[]) => set('rapa_options', next)
  const patch = (i: number, p: Partial<RapaOptionGroup>) => write(groups.map((g, j) => (j === i ? { ...g, ...p } : g)))

  return (
    <Card
      title={t('rapa.options.title')}
      lede={t('rapa.options.lede')}
      actions={
        <Button size="sm" variant="ghost" onClick={() => write([...groups, { id: crypto.randomUUID().slice(0, 8), label_fr: '', label_en: '', choices: [] }])}>
          <Icon name="plus" /> {t('rapa.options.add')}
        </Button>
      }
    >
      {groups.length === 0 && <Empty>{t('rapa.options.empty')}</Empty>}
      <div className={styles.stack}>
        {groups.map((g, i) => (
          <div key={g.id} className={styles.stack} style={{ paddingBottom: 18, borderBottom: '1px solid var(--line)' }}>
            <Bilingual label={t('rapa.options.name')} maxLength={60} fr={g.label_fr} en={g.label_en} onFr={(v) => patch(i, { label_fr: v })} onEn={(v) => patch(i, { label_en: v })} />
            <ChoicesField choices={g.choices} onChange={(choices) => patch(i, { choices })} />
            <div>
              <Button size="sm" variant="danger" onClick={() => write(groups.filter((_, j) => j !== i))}>
                {t('rapa.options.remove')}
              </Button>
            </div>
          </div>
        ))}
      </div>
      {bar({ inline: true, validate: (v) => {
        const gs = optionGroups(v.rapa_options)
        if (gs.some((g) => !g.label_fr.trim())) return t('rapa.options.errName')
        if (gs.some((g) => g.choices.length === 0)) return t('rapa.options.errChoices')
        return null
      } })}
    </Card>
  )
}

/** Choices typed as "S, M, L"; kept as text while typing, split on blur. */
function ChoicesField({ choices, onChange }: { choices: string[]; onChange: (c: string[]) => void }) {
  const { t } = useStudioT()
  const [text, setText] = useState(choices.join(', '))
  const commit = (value: string) => {
    const list = [...new Set(value.split(',').map((c) => c.trim()).filter(Boolean))].slice(0, 30)
    onChange(list)
  }
  return (
    <TextField
      look="box"
      label={t('rapa.options.choices')}
      placeholder={t('rapa.options.choicesPlaceholder')}
      value={text}
      onChange={(e) => {
        setText(e.target.value)
        commit(e.target.value)
      }}
      onBlur={() => setText(choices.join(', '))}
    />
  )
}

/* ---------------- Payment ---------------- */

const LOGOS = { mtn: mtnLogo, orange: orangeLogo }

/** The network of a number: MTN Mobile Money, Orange Money, or not set. */
function ProviderSelect({ n, value, onChange }: { n: 1 | 2; value: string | null; onChange: (v: 'mtn' | 'orange' | null) => void }) {
  const { t } = useStudioT()
  return (
    <div className={styles.providerField}>
      <SelectField
        look="box"
        label={t('rapa.pay.provider', { n })}
        hint={t('rapa.pay.providerHint')}
        value={value ?? ''}
        options={[
          { value: '', label: t('rapa.pay.providerNone') },
          { value: 'mtn', label: 'MTN Mobile Money' },
          { value: 'orange', label: 'Orange Money' },
        ]}
        onChange={(v) => onChange(v === 'mtn' || v === 'orange' ? v : null)}
      />
      {(value === 'mtn' || value === 'orange') && <img className={styles.providerLogo} src={LOGOS[value]} alt="" width={54} height={36} />}
    </div>
  )
}

const PAY_KEYS = ['pay_holder', 'pay_number_1', 'pay_provider_1', 'pay_number_2', 'pay_provider_2'] as const

function PaymentSettings() {
  const { values, set, bar, query } = useSettingsForm(PAY_KEYS)
  const { t } = useStudioT()
  if (!values) return <QueryState error={query.error} loading />
  const digits = (v: string) => v.replace(/\D/g, '') || null
  return (
    <Card
      title={t('rapa.pay.title')}
      lede={t('rapa.pay.lede')}
    >
      <div className={styles.stack}>
        <TextField look="box" label={t('rapa.pay.holder')} maxLength={120} value={values.pay_holder} onChange={(e) => set('pay_holder', e.target.value)} />
        <div className={styles.formGrid}>
          <TextField look="box" label={t('rapa.pay.number', { n: 1 })} inputMode="numeric" value={values.pay_number_1 ?? ''} onChange={(e) => set('pay_number_1', digits(e.target.value))} />
          <ProviderSelect n={1} value={values.pay_provider_1} onChange={(v) => set('pay_provider_1', v)} />
          <TextField look="box" label={t('rapa.pay.number', { n: 2 })} inputMode="numeric" value={values.pay_number_2 ?? ''} onChange={(e) => set('pay_number_2', digits(e.target.value))} />
          <ProviderSelect n={2} value={values.pay_provider_2} onChange={(v) => set('pay_provider_2', v)} />
        </div>
      </div>
      {bar({ inline: true, validate: (v) => {
        for (const n of [v.pay_number_1, v.pay_number_2]) if (n && !/^\d{8,15}$/.test(n)) return t('rapa.pay.errNumber', { number: n })
        if (!v.pay_number_1 && !v.pay_number_2) return t('rapa.pay.errNone')
        return null
      } })}
    </Card>
  )
}
