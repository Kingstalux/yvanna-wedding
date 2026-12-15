import { useRef, useState } from 'react'
import { Button } from '../../components/Button'
import { Dialog, DialogActions } from '../../components/Dialog'
import { Icon } from '../../components/Icon'
import { useToast } from '../../components/Toast'
import { supabase } from '../../lib/supabase'
import { formatPhone } from '../../lib/phone'
import { formatShortDateTime } from '../../lib/time'
import { invitationUrl } from '../../lib/whatsapp'
import { ImportFormatError, parseGuestRows, type ImportRow, type ParseResult } from '../guestImport'
import { useStudioT } from '../i18n/StudioLanguage'
import { studioErrorMessage, useRpc, type GuestListRow } from '../queries'
import studio from '../studio.module.css'
import styles from './ImportPanel.module.css'

/** SheetJS is big, so it's loaded only when a spreadsheet button is used. */
const loadXlsx = () => import('xlsx')

type Person = { id?: string; name: string; phone: string | null }
type ImportSummary = {
  added: Array<Person & { max_attendees: number }>
  changed: Array<
    Person & { id: string; old_name: string; old_phone: string | null; max_attendees: number; old_max_attendees: number }
  >
  missing: Array<Person & { id: string }>
  unchanged: number
}

type Preview = { fileName: string; parsed: ParseResult; summary: ImportSummary }

async function importGuests(rows: ImportRow[], apply: boolean, removeMissing = false) {
  const { data, error } = await supabase.rpc('import_guests', {
    p_rows: rows,
    p_apply: apply,
    p_remove_missing: removeMissing,
  })
  if (error) throw error
  return data as unknown as ImportSummary
}

export function ImportPanel({ guests }: { guests: GuestListRow[] }) {
  const { t } = useStudioT()
  const toast = useToast()
  const inputRef = useRef<HTMLInputElement>(null)
  const apply = useRpc((a: { rows: ImportRow[]; removeMissing: boolean }) =>
    supabase.rpc('import_guests', { p_rows: a.rows, p_apply: true, p_remove_missing: a.removeMissing }),
  )
  const [reading, setReading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [preview, setPreview] = useState<Preview | null>(null)
  const [removeMissing, setRemoveMissing] = useState(false)
  const active = guests.filter((g) => !g.deleted_at)

  async function readFile(file: File) {
    setReading(true)
    setError(null)
    try {
      const XLSX = await loadXlsx()
      const book = XLSX.read(await file.arrayBuffer(), { type: 'array' })
      const sheet = book.Sheets[book.SheetNames[0]]
      const table = XLSX.utils.sheet_to_json<unknown[]>(sheet, { header: 1, raw: true, defval: '' })
      const parsed = parseGuestRows(table)
      if (parsed.rows.length === 0) throw new ImportFormatError(t('import.noGuests'))
      const summary = await importGuests(parsed.rows, false) // preview only: nothing saved yet
      setRemoveMissing(false)
      setPreview({ fileName: file.name, parsed, summary })
    } catch (err) {
      setError(err instanceof ImportFormatError ? err.message : studioErrorMessage(err))
    } finally {
      setReading(false)
      if (inputRef.current) inputRef.current.value = ''
    }
  }

  async function confirm() {
    if (!preview) return
    try {
      await apply.mutateAsync({ rows: preview.parsed.rows, removeMissing })
      const { added, changed, missing } = preview.summary
      toast(
        t('import.applied', { added: added.length, changed: changed.length }) +
          (removeMissing && missing.length ? t('import.appliedRemoved', { n: missing.length }) : ''),
      )
      setPreview(null)
    } catch (err) {
      toast(studioErrorMessage(err), 'error')
    }
  }

  async function downloadTemplate() {
    const XLSX = await loadXlsx()
    const sheet = XLSX.utils.aoa_to_sheet([
      [t('import.col.name'), t('import.col.phone'), t('import.col.name2'), t('import.col.phone2'), t('import.col.lang')],
      [t('import.example1'), '677123456', '', '', 'fr'],
      [t('import.example2'), '+237 6 99 88 77 66', t('import.example2b'), '690000000', 'fr'],
      [t('import.example3'), '', '', '', 'en'],
    ])
    sheet['!cols'] = [{ wch: 28 }, { wch: 20 }, { wch: 24 }, { wch: 20 }, { wch: 10 }]
    const book = XLSX.utils.book_new()
    XLSX.utils.book_append_sheet(book, sheet, t('import.sheet'))
    XLSX.writeFile(book, t('import.templateFile'))
  }

  async function downloadList() {
    const XLSX = await loadXlsx()
    const reply = (g: GuestListRow) =>
      g.attending === true ? t('import.reply.yes') : g.attending === false ? t('import.reply.no') : t('import.reply.none')
    const occasions = (g: GuestListRow) =>
      g.attending ? [g.attend_traditional && 'Batcham', g.attend_yaounde && 'Yaoundé'].filter(Boolean).join(' + ') : ''
    const rows = active.map((g) => ({
      [t('import.col.name')]: g.name,
      [t('import.col.phone')]: formatPhone(g.phone),
      [t('import.col.name2')]: g.partner_name ?? '',
      [t('import.col.phone2')]: formatPhone(g.partner_phone),
      [t('import.col.places')]: g.max_attendees,
      [t('import.col.lang')]: g.lang ?? 'fr',
      [t('import.col.reply')]: reply(g),
      [t('import.col.people')]: g.attending ? (g.attendees ?? '') : '',
      [t('import.col.occasions')]: occasions(g),
      [t('import.col.table')]: g.table_name ?? '',
      [t('import.col.message')]: g.rsvp_message ?? '',
      [t('import.col.sent')]: formatShortDateTime(g.invite_sent_at),
      [t('import.col.firstOpen')]: formatShortDateTime(g.first_opened_at),
      [t('import.col.lastOpen')]: formatShortDateTime(g.last_opened_at),
      [t('import.col.opens')]: g.open_count,
      [t('import.col.replied')]: formatShortDateTime(g.responded_at),
      [t('import.col.link')]: invitationUrl(window.location.origin, g.token),
    }))
    const book = XLSX.utils.book_new()
    XLSX.utils.book_append_sheet(book, XLSX.utils.json_to_sheet(rows), t('import.sheet'))
    XLSX.writeFile(book, `${t('import.listFile')}-${new Date().toISOString().slice(0, 10)}.xlsx`)
  }

  const summary = preview?.summary
  const nothingToDo =
    summary && !summary.added.length && !summary.changed.length && !(removeMissing && summary.missing.length)

  return (
    <section className={studio.card} aria-labelledby="import-title">
      <h2 id="import-title">{t('import.title')}</h2>
      <p className={studio.lede} style={{ marginBottom: 20 }}>
        {t('import.lede')}
      </p>

      <div className={styles.dropzone}>
        <div>
          <p className={styles.count}>{t('import.count', { n: active.length })}</p>
          <p className={studio.hint} style={{ marginTop: 2 }}>
            {t('import.cameroon')}
          </p>
        </div>
        <div className={studio.row}>
          <Button variant="ghost" size="sm" onClick={downloadTemplate}>
            <Icon name="download" /> {t('import.template')}
          </Button>
          <Button variant="ghost" size="sm" onClick={downloadList} disabled={!active.length}>
            <Icon name="download" /> {t('import.exportList')}
          </Button>
          <input
            ref={inputRef}
            className="sr-only"
            type="file"
            accept=".xlsx,.xls,.csv"
            aria-label={t('import.chooseFile')}
            onChange={(e) => e.target.files?.[0] && readFile(e.target.files[0])}
          />
          <Button size="sm" loading={reading} onClick={() => inputRef.current?.click()}>
            <Icon name="upload" /> {t('import.import')}
          </Button>
        </div>
      </div>

      {error && (
        <p className={studio.error} role="alert" style={{ marginTop: 16 }}>
          {error}
        </p>
      )}

      <Dialog open={Boolean(preview)} title={t('import.checkTitle')} wide closeLabel={t('common.close')} onClose={() => setPreview(null)}>
        {preview && summary && (
          <>
            <p className={studio.lede}>{t('import.checkLede', { file: preview.fileName })}</p>

            <div className={styles.summary}>
              <div>
                <strong>{summary.added.length}</strong> {t('import.new')}
              </div>
              <div>
                <strong>{summary.changed.length}</strong> {t('import.changed')}
              </div>
              <div>
                <strong>{summary.unchanged}</strong> {t('import.unchanged')}
              </div>
              <div>
                <strong>{summary.missing.length}</strong> {t('import.missing')}
              </div>
            </div>

            {summary.added.length > 0 && (
              <details className={styles.details}>
                <summary>{t('import.newGuests', { n: summary.added.length })}</summary>
                <ul>
                  {summary.added.map((g, i) => (
                    <li key={i}>
                      {g.name} <span className={studio.sub}>{formatPhone(g.phone)}</span>
                    </li>
                  ))}
                </ul>
              </details>
            )}

            {summary.changed.length > 0 && (
              <details className={styles.details}>
                <summary>{t('import.changedGuests', { n: summary.changed.length })}</summary>
                <ul>
                  {summary.changed.map((g) => (
                    <li key={g.id}>
                      {g.old_name !== g.name ? (
                        <>
                          {g.old_name} → <strong>{g.name}</strong>
                        </>
                      ) : (
                        g.name
                      )}{' '}
                      {g.old_phone !== g.phone && (
                        <span className={studio.sub}>
                          {formatPhone(g.old_phone) || t('import.noNumber')} → {formatPhone(g.phone)}
                        </span>
                      )}
                    </li>
                  ))}
                </ul>
              </details>
            )}

            {summary.missing.length > 0 && (
              <div className={styles.missing}>
                <details className={styles.details}>
                  <summary>{t('import.missingGuests', { n: summary.missing.length })}</summary>
                  <ul>
                    {summary.missing.map((g) => (
                      <li key={g.id}>
                        {g.name} <span className={studio.sub}>{formatPhone(g.phone)}</span>
                      </li>
                    ))}
                  </ul>
                </details>
                <label className={styles.check}>
                  <input
                    type="checkbox"
                    checked={removeMissing}
                    onChange={(e) => setRemoveMissing(e.target.checked)}
                  />
                  {t('import.removeMissing')}
                </label>
              </div>
            )}

            {(preview.parsed.problems.length > 0 || preview.parsed.duplicates.length > 0) && (
              <div className={studio.error}>
                <p style={{ marginBottom: 6 }}>{t('import.ignored')}</p>
                <ul className={styles.problems}>
                  {preview.parsed.problems.map((p) => (
                    <li key={`p${p.row}`}>
                      {t('import.line', { row: p.row, message: p.message })}
                    </li>
                  ))}
                  {preview.parsed.duplicates.map((d) => (
                    <li key={`d${d.row}`}>
                      {t('import.lineDuplicate', { row: d.row, name: d.name })}
                    </li>
                  ))}
                </ul>
              </div>
            )}

            <DialogActions>
              <Button variant="ghost" onClick={() => setPreview(null)}>
                {t('common.cancel')}
              </Button>
              <Button onClick={confirm} loading={apply.isPending} disabled={Boolean(nothingToDo)}>
                {nothingToDo ? t('import.nothing') : t('import.apply')}
              </Button>
            </DialogActions>
          </>
        )}
      </Dialog>
    </section>
  )
}
