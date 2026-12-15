import { useOutletContext } from 'react-router'

export interface LayoutContext {
  reloadUnread: () => void
}

export function useLayout(): LayoutContext {
  return useOutletContext<LayoutContext>()
}
