import type { ReactNode } from 'react'
import { Icon, type IconName } from './Icon'

export function PageHead({ title, children }: { title: ReactNode; children?: ReactNode }) {
  return (
    <div className="page-head">
      <h1>{title}</h1>
      <div className="spacer" />
      {children}
    </div>
  )
}

export function Empty({ icon = 'inbox', text }: { icon?: IconName; text: string }) {
  return (
    <div className="empty">
      <Icon name={icon} />
      <p>{text}</p>
    </div>
  )
}

export function Loading() {
  return <div className="loading">Загрузка…</div>
}

export function ErrorNote({ text }: { text: string }) {
  return <div className="flash error">{text}</div>
}

export function Pager({
  page,
  count,
  pageSize,
  shown,
  onPage,
}: {
  page: number
  count: number
  pageSize: number
  shown: number
  onPage: (page: number) => void
}) {
  const pages = Math.max(1, Math.ceil(count / pageSize))
  if (pages <= 1) return null
  const numbers = Array.from({ length: pages }, (_, index) => index + 1).filter(
    (number) => number === 1 || number === pages || Math.abs(number - page) <= 2,
  )
  return (
    <div className="pager">
      {page > 1 && (
        <a href="#" onClick={(event) => { event.preventDefault(); onPage(page - 1) }}>‹</a>
      )}
      {numbers.map((number, index) => (
        <span key={number} className="row">
          {index > 0 && number - numbers[index - 1] > 1 && <span>…</span>}
          {number === page ? (
            <b>{number}</b>
          ) : (
            <a href="#" onClick={(event) => { event.preventDefault(); onPage(number) }}>{number}</a>
          )}
        </span>
      ))}
      {page < pages && (
        <a href="#" onClick={(event) => { event.preventDefault(); onPage(page + 1) }}>›</a>
      )}
      <span className="info">Показано {shown} из {count}</span>
    </div>
  )
}

export function Modal({
  title,
  onClose,
  children,
}: {
  title: string
  onClose: () => void
  children: ReactNode
}) {
  return (
    <div className="modal-back" onMouseDown={(event) => event.target === event.currentTarget && onClose()}>
      <div className="card modal" role="dialog" aria-label={title}>
        <h2>{title}</h2>
        {children}
      </div>
    </div>
  )
}
