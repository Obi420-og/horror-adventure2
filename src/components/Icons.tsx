type IconProps = { size?: number; className?: string }

const base = (size = 20) => ({
  width: size,
  height: size,
  viewBox: '0 0 24 24',
  fill: 'none',
  stroke: 'currentColor',
  strokeWidth: 1.4,
  strokeLinecap: 'round' as const,
  strokeLinejoin: 'round' as const,
  'aria-hidden': true,
})

export function IconBook({ size, className }: IconProps) {
  return (
    <svg {...base(size)} className={className}>
      <path d="M4 5.5A2.5 2.5 0 0 1 6.5 3H20v15H6.5A2.5 2.5 0 0 0 4 20.5z" />
      <path d="M4 20.5A2.5 2.5 0 0 1 6.5 18H20v3H6.5" />
      <path d="M8 7h8M8 10.5h6" />
    </svg>
  )
}

export function IconSound({ size, className }: IconProps) {
  return (
    <svg {...base(size)} className={className}>
      <path d="M4 9.5h3l4-3.5v12l-4-3.5H4z" />
      <path d="M15 8.5a5 5 0 0 1 0 7" />
      <path d="M17.8 6a8.5 8.5 0 0 1 0 12" />
    </svg>
  )
}

export function IconMute({ size, className }: IconProps) {
  return (
    <svg {...base(size)} className={className}>
      <path d="M4 9.5h3l4-3.5v12l-4-3.5H4z" />
      <path d="M16 9l5 6M21 9l-5 6" />
    </svg>
  )
}

export function IconMenu({ size, className }: IconProps) {
  return (
    <svg {...base(size)} className={className}>
      <path d="M4 7h16M4 12h16M4 17h16" />
    </svg>
  )
}

export function IconClose({ size, className }: IconProps) {
  return (
    <svg {...base(size)} className={className}>
      <path d="M6 6l12 12M18 6L6 18" />
    </svg>
  )
}

export function IconBell({ size, className }: IconProps) {
  return (
    <svg {...base(size)} className={className}>
      <path d="M6 16.5h12l-1.4-2.2V10a4.6 4.6 0 0 0-9.2 0v4.3z" />
      <path d="M10 19a2 2 0 0 0 4 0M12 3.5V2" />
    </svg>
  )
}

export function IconLock({ size, className }: IconProps) {
  return (
    <svg {...base(size)} className={className}>
      <rect x="5" y="10" width="14" height="10" rx="1.5" />
      <path d="M8.5 10V7.5a3.5 3.5 0 0 1 7 0V10" />
    </svg>
  )
}

export function IconArrow({ size, className }: IconProps) {
  return (
    <svg {...base(size)} className={className}>
      <path d="M4 12h15M13 6l6 6-6 6" />
    </svg>
  )
}

export function IconEye({ size, className }: IconProps) {
  return (
    <svg {...base(size)} className={className}>
      <path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12z" />
      <circle cx="12" cy="12" r="2.6" />
    </svg>
  )
}

export function IconFlame({ size, className }: IconProps) {
  return (
    <svg {...base(size)} className={className}>
      <path d="M12 21c4 0 6-2.6 6-5.6C18 11 13.5 8 13.5 3c0 0-5.5 3.4-5.5 8 0 1.4.6 2.4 1.2 3.2C8 13.8 7 12.8 6.5 11.5 5.6 13 5 15 5 16.5 5 19 7.5 21 12 21z" />
    </svg>
  )
}
