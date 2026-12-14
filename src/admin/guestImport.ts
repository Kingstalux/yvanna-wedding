import { normalizePhone } from '../lib/phone'
import { st } from './i18n'

/*
 * Turns the rows of an uploaded spreadsheet into invitations before anything
 * is sent to the database. Free of React and SheetJS so it can be tested.
 * Adapted from Portfolio/wedding.
 *
 * Columns (any order, French or English, case ignored):
 *   Nom / Name                               (required)
 *   Téléphone / Phone / WhatsApp…            (optional)
 *   Nom 2 / Name 2 / Conjoint / Partner      (optional: makes it a couple invitation)
 *   Téléphone 2 / Phone 2                    (optional: the second person's number)
 *   Langue / Language                        (optional: fr | en, French by default)
 * An older "Places" column is ignored: an invitation is for one person (1 place)
 * or a couple (2 places).
 */

export type ImportRow = {
  name: string
  phone: string | null
  partner_name?: string
  partner_phone?: string | null
  lang?: 'fr' | 'en'
}

export type ParseResult = {
  rows: ImportRow[]
  problems: Array<{ row: number; message: string }>
  duplicates: Array<{ row: number; name: string }>
}

const NAME_HEADERS = ['nom', 'name', 'nom complet', 'full name', 'invité', 'invite', 'guest', 'nom 1', 'name 1', 'invité 1']
const PHONE_HEADERS = ['téléphone', 'telephone', 'tél', 'tel', 'phone', 'mobile', 'whatsapp', 'numéro', 'numero', 'téléphone 1', 'telephone 1', 'phone 1']
const PARTNER_HEADERS = ['nom 2', 'name 2', 'invité 2', 'invite 2', 'conjoint', 'conjointe', 'partner', 'partenaire', 'second invité']
const PARTNER_PHONE_HEADERS = ['téléphone 2', 'telephone 2', 'tél 2', 'tel 2', 'phone 2', 'mobile 2', 'whatsapp 2', 'numéro 2', 'numero 2']
const LANG_HEADERS = ['langue', 'language', 'lang']

const clean = (v: unknown) =>
  String(v ?? '')
    .trim()
    .toLowerCase()
    .replace(/[.:]/g, '')
    .replace(/\s+/g, ' ')

const deaccent = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '')

/** "Français", "FR", "anglais", "English"… → fr | en. */
export function parseLang(value: unknown): 'fr' | 'en' | null {
  const v = deaccent(clean(value))
  if (!v) return null
  if (['fr', 'francais', 'french', 'fra'].includes(v)) return 'fr'
  if (['en', 'anglais', 'english', 'eng', 'ang'].includes(v)) return 'en'
  return null
}

export class ImportFormatError extends Error {}

const text = (v: unknown) =>
  String(v ?? '')
    .trim()
    .replace(/\s+/g, ' ')

/** `table` is the first sheet as rows (row 0 = headers). */
export function parseGuestRows(table: unknown[][]): ParseResult {
  const [header = [], ...body] = table
  const headers = header.map(clean)
  const col = (names: string[]) => headers.findIndex((h) => names.includes(h))
  const nameCol = col(NAME_HEADERS)
  const phoneCol = col(PHONE_HEADERS)
  const partnerCol = col(PARTNER_HEADERS)
  const partnerPhoneCol = col(PARTNER_PHONE_HEADERS)
  const langCol = col(LANG_HEADERS)
  if (nameCol === -1) throw new ImportFormatError(st('import.needName'))

  const result: ParseResult = { rows: [], problems: [], duplicates: [] }
  const seen = new Set<string>()
  const cell = (cells: unknown[], i: number) => (i === -1 ? '' : cells[i])

  body.forEach((cells, i) => {
    const rowNumber = i + 2
    const name = text(cells[nameCol])
    const partner = text(cell(cells, partnerCol))
    const rawPhone = cell(cells, phoneCol)
    const rawPartnerPhone = cell(cells, partnerPhoneCol)
    const rawLang = cell(cells, langCol)
    if (!name && !partner && !text(rawPhone) && !text(rawPartnerPhone)) return // blank line

    if (!name) return void result.problems.push({ row: rowNumber, message: st('import.noName') })
    if (name.length > 120 || partner.length > 120)
      return void result.problems.push({ row: rowNumber, message: st('import.nameTooLong') })

    const phone = normalizePhone(rawPhone as string | number | null)
    if (!phone.ok) return void result.problems.push({ row: rowNumber, message: st('import.badPhone', { phone: phone.input }) })
    const partnerPhone = normalizePhone(partner ? (rawPartnerPhone as string | number | null) : '')
    if (!partnerPhone.ok)
      return void result.problems.push({ row: rowNumber, message: st('import.badPhone', { phone: partnerPhone.input }) })

    let lang: 'fr' | 'en' | undefined
    if (text(rawLang)) {
      const l = parseLang(rawLang)
      if (!l) return void result.problems.push({ row: rowNumber, message: st('import.badLang', { value: text(rawLang) }) })
      lang = l
    }

    const key = phone.phone ?? partnerPhone.phone ?? `name:${name.toLowerCase()}`
    if (seen.has(key)) return void result.duplicates.push({ row: rowNumber, name })
    seen.add(key)
    if (partnerPhone.phone) seen.add(partnerPhone.phone)

    const row: ImportRow = { name, phone: phone.phone }
    if (partner) {
      row.partner_name = partner
      row.partner_phone = partnerPhone.phone
    }
    if (lang) row.lang = lang
    result.rows.push(row)
  })

  return result
}
