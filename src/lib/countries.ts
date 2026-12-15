/*
 * Countries and their international dialling codes, for phone numbers.
 * Names are not stored here: Intl.DisplayNames gives them in the reader's
 * language. Where several countries share a code (+1, +7, +44…), the first
 * one listed for that code is used to read a stored number back.
 */

export type Country = { iso: string; dial: string }

// "ISO:dial", most-populous first where a code is shared.
const DATA =
  'CM:237 US:1 CA:1 RU:7 KZ:7 EG:20 ZA:27 GR:30 NL:31 BE:32 FR:33 ES:34 HU:36 IT:39 RO:40 CH:41 AT:43 GB:44 ' +
  'GG:44 IM:44 JE:44 DK:45 SE:46 NO:47 SJ:47 PL:48 DE:49 PE:51 MX:52 CU:53 AR:54 BR:55 CL:56 CO:57 VE:58 ' +
  'MY:60 AU:61 CX:61 CC:61 ID:62 PH:63 NZ:64 SG:65 TH:66 JP:81 KR:82 VN:84 CN:86 TR:90 IN:91 PK:92 AF:93 ' +
  'LK:94 MM:95 IR:98 SS:211 MA:212 EH:212 DZ:213 TN:216 LY:218 GM:220 SN:221 MR:222 ML:223 GN:224 CI:225 ' +
  'BF:226 NE:227 TG:228 BJ:229 MU:230 LR:231 SL:232 GH:233 NG:234 TD:235 CF:236 CV:238 ST:239 GQ:240 ' +
  'GA:241 CG:242 CD:243 AO:244 GW:245 IO:246 SC:248 SD:249 RW:250 ET:251 SO:252 DJ:253 KE:254 TZ:255 ' +
  'UG:256 BI:257 MZ:258 ZM:260 MG:261 RE:262 YT:262 ZW:263 NA:264 MW:265 LS:266 BW:267 SZ:268 KM:269 ' +
  'SH:290 ER:291 AW:297 FO:298 GL:299 GI:350 PT:351 LU:352 IE:353 IS:354 AL:355 MT:356 CY:357 FI:358 ' +
  'AX:358 BG:359 LT:370 LV:371 EE:372 MD:373 AM:374 BY:375 AD:376 MC:377 SM:378 VA:379 UA:380 RS:381 ' +
  'ME:382 XK:383 HR:385 SI:386 BA:387 MK:389 CZ:420 SK:421 LI:423 FK:500 BZ:501 GT:502 SV:503 HN:504 ' +
  'NI:505 CR:506 PA:507 PM:508 HT:509 BL:590 GP:590 MF:590 BO:591 GY:592 EC:593 GF:594 PY:595 MQ:596 ' +
  'SR:597 UY:598 CW:599 BQ:599 TL:670 NF:672 BN:673 NR:674 PG:675 TO:676 SB:677 VU:678 FJ:679 PW:680 ' +
  'WF:681 CK:682 NU:683 WS:685 KI:686 NC:687 TV:688 PF:689 TK:690 FM:691 MH:692 KP:850 HK:852 MO:853 ' +
  'KH:855 LA:856 BD:880 TW:886 MV:960 LB:961 JO:962 SY:963 IQ:964 KW:965 SA:966 YE:967 OM:968 PS:970 ' +
  'AE:971 IL:972 BH:973 QA:974 BT:975 MN:976 NP:977 TJ:992 TM:993 AZ:994 GE:995 KG:996 UZ:998 ' +
  'BS:1242 BB:1246 AI:1264 AG:1268 VG:1284 VI:1340 KY:1345 BM:1441 GD:1473 TC:1649 MS:1664 MP:1670 ' +
  'GU:1671 AS:1684 SX:1721 LC:1758 DM:1767 VC:1784 PR:1787 DO:1809 TT:1868 KN:1869 JM:1876'

export const COUNTRIES: Country[] = DATA.split(' ').map((pair) => {
  const [iso, dial] = pair.split(':')
  return { iso, dial }
})

export const DEFAULT_COUNTRY = 'CM'

const byIso = new Map(COUNTRIES.map((c) => [c.iso, c]))
export const countryByIso = (iso: string) => byIso.get(iso) ?? byIso.get(DEFAULT_COUNTRY)!

/** The country a full number (digits with the code) belongs to: the longest matching code. */
export function countryOfNumber(digits: string): Country | null {
  let best: Country | null = null
  for (const c of COUNTRIES) {
    if (digits.startsWith(c.dial) && (!best || c.dial.length > best.dial.length)) best = c
  }
  return best
}

/** 🇨🇲 from "CM". */
export const flagOf = (iso: string) =>
  String.fromCodePoint(...[...iso.toUpperCase()].map((ch) => 0x1f1e6 + ch.charCodeAt(0) - 65))

/** The country's name in the given language ("Cameroun", "Cameroon"). */
export function countryName(iso: string, locale: string): string {
  try {
    return new Intl.DisplayNames([locale], { type: 'region' }).of(iso) ?? iso
  } catch {
    return iso
  }
}

/** Cameroon first, then every country by name in that language. */
export function sortedCountries(locale: string): (Country & { name: string })[] {
  const named = COUNTRIES.map((c) => ({ ...c, name: countryName(c.iso, locale) }))
  const collator = new Intl.Collator(locale)
  return [
    ...named.filter((c) => c.iso === DEFAULT_COUNTRY),
    ...named.filter((c) => c.iso !== DEFAULT_COUNTRY).sort((a, b) => collator.compare(a.name, b.name)),
  ]
}
