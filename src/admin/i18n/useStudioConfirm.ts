import { useConfirm } from '../../components/Confirm'
import { st } from '.'

/** The shared confirm dialog, with the studio's words for its buttons. */
export function useStudioConfirm() {
  const confirm = useConfirm()
  return (options: Parameters<typeof confirm>[0]) =>
    confirm({ cancelLabel: st('common.cancel'), confirmLabel: st('common.confirm'), ...options })
}
