import { describe, expect, it } from 'vitest'
import { invitationUrl, inviteMessage, whatsappUrl } from './whatsapp'

describe('whatsapp', () => {
  it('builds the invitation link', () => {
    expect(invitationUrl('https://site.cm', 'Ab12')).toBe('https://site.cm/i/Ab12')
  })

  it('fills the template', () => {
    expect(
      inviteMessage('Bonjour {name}, {first} & {second} : {link}', {
        guestName: ' Famille Kamga ',
        first: 'Maxwell',
        second: 'Yvanna',
        link: 'https://x/i/t',
      }),
    ).toBe('Bonjour Famille Kamga, Maxwell & Yvanna : https://x/i/t')
  })

  it('adds the Cameroon code to local numbers', () => {
    expect(whatsappUrl('656952779')).toBe('https://wa.me/237656952779')
    expect(whatsappUrl('237690000001', 'Salut')).toBe('https://wa.me/237690000001?text=Salut')
    expect(whatsappUrl(null, 'a b')).toBe('https://wa.me/?text=a%20b')
  })
})
