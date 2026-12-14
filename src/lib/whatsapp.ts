import { fill } from './template'

/*
 * WhatsApp "click to chat": https://wa.me/<phone>?text=<message>
 * Opens WhatsApp (app or web) with the message typed in, ready to send.
 * Nothing is ever sent automatically.
 */

/** A guest's private invitation address. */
export function invitationUrl(origin: string, token: string): string {
  return `${origin}/i/${encodeURIComponent(token)}`
}

/** The couple's template with this guest's details: {name} {first} {second} {link}. */
export function inviteMessage(
  template: string,
  values: { guestName: string; first: string; second: string; link: string },
): string {
  return fill(template, {
    name: values.guestName.trim(),
    first: values.first,
    second: values.second,
    link: values.link,
  })
}

/** Without a phone, WhatsApp opens with the message and lets you pick the contact. */
export function whatsappUrl(phone: string | null, message = ''): string {
  let to = phone ? phone.replace(/\D/g, '') : ''
  // Cameroonian numbers stored without the country code (e.g. 656952779).
  if (/^[62]\d{8}$/.test(to)) to = `237${to}`
  return message ? `https://wa.me/${to}?text=${encodeURIComponent(message)}` : `https://wa.me/${to}`
}
