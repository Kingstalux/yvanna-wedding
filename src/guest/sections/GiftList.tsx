import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useMemo, useState } from 'react'
import { useConfirm } from '../../components/Confirm'
import { useToast } from '../../components/Toast'
import { useT } from '../../i18n/LanguageProvider'
import { track } from '../../lib/analytics'
import * as api from '../api'
import { useInvitation } from '../InvitationProvider'
import { PhotoPlaceholder } from '../ornaments/Ornaments'
import type { RegistryGift } from '../types'

/** The gift list with category chips; any number of guests may reserve a gift. */
export function GiftList() {
  const { t, pick } = useT()
  const { token } = useInvitation()
  const toast = useToast()
  const confirm = useConfirm()
  const queryClient = useQueryClient()
  const key = ['registry', token]
  const [cat, setCat] = useState<string>('all')

  const query = useQuery({ queryKey: key, queryFn: () => api.loadRegistry(token) })

  const mutation = useMutation({
    mutationFn: ({ gift, reserve }: { gift: RegistryGift; reserve: boolean }) =>
      reserve ? api.reserveGift(token, gift.id) : api.cancelGiftReservation(token, gift.id),
    onSuccess: (_d, { reserve }) => toast(t(reserve ? 'gifts.reservedToast' : 'gifts.cancelledToast')),
    // A conflict (someone else was faster) also refreshes the list.
    onError: (err) => toast(t(api.errorMessageKey(err)), 'error'),
    onSettled: () => queryClient.invalidateQueries({ queryKey: key }),
  })

  const gifts = useMemo(() => query.data ?? [], [query.data])
  const categories = useMemo(() => {
    const seen = new Map<string, string>()
    for (const g of gifts) if (g.category_id) seen.set(g.category_id, pick(g.category_fr, g.category_en))
    return [...seen.entries()]
  }, [gifts, pick])
  const shown = cat === 'all' ? gifts : gifts.filter((g) => g.category_id === cat)

  const reserve = async (g: RegistryGift) => {
    const title = pick(g.title_fr, g.title_en)
    const ok = await confirm({
      title: t('gifts.confirmTitle'),
      message: t('gifts.confirmText', { title }),
      confirmLabel: t('gifts.confirm'),
      cancelLabel: t('gifts.keep'),
    })
    if (ok) {
      track('gift_reserve')
      mutation.mutate({ gift: g, reserve: true })
    }
  }

  return (
    <div className="gift-list">
        {query.isPending && <p className="center muted">{t('gifts.loading')}</p>}
        {query.isError && (
          <p className="center">
            {t('error.generic')}{' '}
            <button type="button" className="link" onClick={() => query.refetch()}>
              {t('state.retry')}
            </button>
          </p>
        )}
        {query.isSuccess && gifts.length === 0 && <p className="center muted">{t('gifts.empty')}</p>}

        {categories.length > 1 && (
          <div className="gift-filters" role="group" aria-label={t('gifts.title').replace(/<\/?em>/g, '')}>
            <button type="button" aria-pressed={cat === 'all'} onClick={() => setCat('all')}>
              {t('gifts.all')}
            </button>
            {categories.map(([id, name]) => (
              <button key={id} type="button" aria-pressed={cat === id} onClick={() => setCat(id)}>
                {name}
              </button>
            ))}
          </div>
        )}

        <ul className="gift-grid">
          {shown.map((g) => {
            const busy = mutation.isPending && mutation.variables?.gift.id === g.id
            const title = pick(g.title_fr, g.title_en)
            return (
              <li key={g.id} className={`gift${g.mine ? ' is-mine' : ''}`} data-reveal>
                <div className="gift-photo">
                  {g.photo_url ? (
                    <img src={g.photo_url} alt="" loading="lazy" decoding="async" width={600} height={450} />
                  ) : (
                    <PhotoPlaceholder tone="ivory" />
                  )}
                  {g.mine && <span className="gift-badge">{t('gifts.mine')}</span>}
                </div>
                <div className="gift-body">
                  {g.category_fr && <p className="eyebrow">{pick(g.category_fr, g.category_en)}</p>}
                  <h3>{title}</h3>
                  {pick(g.description_fr, g.description_en) && <p className="gift-desc">{pick(g.description_fr, g.description_en)}</p>}
                  <p className="gift-count">
                    {g.mine
                      ? g.taken > 1
                        ? t('gifts.mineCount', { n: g.taken - 1 })
                        : t('gifts.mine')
                      : g.taken === 0
                        ? t('gifts.none')
                        : g.taken === 1
                          ? t('gifts.countOne')
                          : t('gifts.count', { n: g.taken })}
                  </p>
                  <div className="gift-action">
                    {g.mine ? (
                      <button type="button" className="link" disabled={busy} onClick={() => mutation.mutate({ gift: g, reserve: false })}>
                        {t('gifts.cancel')}
                      </button>
                    ) : (
                      <button type="button" className="btn btn-gold btn-small" disabled={busy} onClick={() => reserve(g)}>
                        {t('gifts.reserve')}
                      </button>
                    )}
                  </div>
                </div>
              </li>
            )
          })}
        </ul>
    </div>
  )
}
