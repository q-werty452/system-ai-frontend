export type IconName =
  | 'logo' | 'grid' | 'inbox' | 'chat' | 'gear' | 'key' | 'megaphone' | 'chart' | 'pin'
  | 'people' | 'book' | 'shield' | 'exit' | 'search' | 'plus' | 'send' | 'pencil'
  | 'clock' | 'check' | 'cross' | 'photo' | 'download' | 'bell' | 'bot' | 'dots' | 'arrow-r'

export function Icon({ name, className = 'i' }: { name: IconName; className?: string }) {
  return (
    <svg className={className} aria-hidden="true">
      <use href={`/icons.svg#${name}`} />
    </svg>
  )
}
