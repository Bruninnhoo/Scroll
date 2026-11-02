import type { SVGProps } from 'react'

type IconProps = SVGProps<SVGSVGElement> & { size?: number }

function base({ size = 20, ...rest }: IconProps) {
  return {
    width: size,
    height: size,
    viewBox: '0 0 24 24',
    fill: 'none',
    stroke: 'currentColor',
    strokeWidth: 1.75,
    strokeLinecap: 'round' as const,
    strokeLinejoin: 'round' as const,
    'aria-hidden': true,
    focusable: false,
    ...rest,
  }
}

/** Marca do Scrollforge: d20 com face frontal cheia. */
export function Logo({ size = 28, ...rest }: IconProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" aria-hidden focusable={false} {...rest}>
      <rect width="64" height="64" rx="14" fill="#22201d" />
      <polygon points="32,10 51,21 51,43 32,54 13,43 13,21" fill="none" stroke="#f2683c" strokeWidth="3" strokeLinejoin="round" />
      <polygon points="32,20 43,38 21,38" fill="#f2683c" />
    </svg>
  )
}

export const IconD20 = (p: IconProps) => (
  <svg {...base(p)}>
    <path d="M12 2.5 20.2 7.25v9.5L12 21.5 3.8 16.75v-9.5L12 2.5Z" />
    <path d="M12 8.25 16.3 15.5H7.7L12 8.25Z" />
    <path d="M12 2.5v5.75M20.2 7.25 16.3 15.5M3.8 7.25l3.9 8.25M12 21.5v-6M20.2 16.75 16.3 15.5M3.8 16.75l3.9-1.25" />
  </svg>
)

export const IconSheet = (p: IconProps) => (
  <svg {...base(p)}>
    <path d="M7 3.5h7l4 4V20a.5.5 0 0 1-.5.5h-10.5A.5.5 0 0 1 6.5 20V4a.5.5 0 0 1 .5-.5Z" />
    <path d="M14 3.5v4h4M9.5 12h5M9.5 15.5h5M9.5 8.5h2" />
  </svg>
)

export const IconUsers = (p: IconProps) => (
  <svg {...base(p)}>
    <circle cx="9" cy="8" r="3.25" />
    <path d="M3.5 19.5c.4-3.4 2.6-5.25 5.5-5.25s5.1 1.85 5.5 5.25" />
    <path d="M15.5 5.25a3.25 3.25 0 0 1 0 5.5M17.25 14.5c2.1.5 3.2 2.2 3.5 5" />
  </svg>
)

export const IconLibrary = (p: IconProps) => (
  <svg {...base(p)}>
    <path d="M4 5.5A1.5 1.5 0 0 1 5.5 4H9v16H5.5A1.5 1.5 0 0 1 4 18.5v-13Z" />
    <path d="M9 4h4.5v16H9zM13.5 6.5l4.3-1.2 3.7 13.4-4.3 1.2z" />
  </svg>
)

export const IconMap = (p: IconProps) => (
  <svg {...base(p)}>
    <path d="M3.5 6.5 9 4l6 2.5L20.5 4v13.5L15 20l-6-2.5-5.5 2.5z" />
    <path d="M9 4v13.5M15 6.5V20" />
  </svg>
)

export const IconGrid = (p: IconProps) => (
  <svg {...base(p)}>
    <rect x="3.5" y="3.5" width="17" height="17" rx="2" />
    <path d="M3.5 9h17M3.5 15h17M9 3.5v17M15 3.5v17" />
  </svg>
)

export const IconChat = (p: IconProps) => (
  <svg {...base(p)}>
    <path d="M4 6.5A2.5 2.5 0 0 1 6.5 4h11A2.5 2.5 0 0 1 20 6.5v7a2.5 2.5 0 0 1-2.5 2.5H10l-4.5 3.5V16A2.5 2.5 0 0 1 4 13.5v-7Z" />
    <path d="M8 9h8M8 12.5h5" />
  </svg>
)

export const IconBolt = (p: IconProps) => (
  <svg {...base(p)}>
    <path d="M13 2.5 5.5 13.5H12l-1 8 7.5-11H12l1-8Z" />
  </svg>
)

export const IconCheck = (p: IconProps) => (
  <svg {...base(p)}>
    <path d="m5 12.5 4.5 4.5L19 7.5" />
  </svg>
)

export const IconArrowRight = (p: IconProps) => (
  <svg {...base(p)}>
    <path d="M4.5 12h15M13.5 6l6 6-6 6" />
  </svg>
)

export const IconKey = (p: IconProps) => (
  <svg {...base(p)}>
    <circle cx="8" cy="15" r="4.5" />
    <path d="m11.5 11.5 8-8M16 7l2.5 2.5M13.5 9.5 16 12" />
  </svg>
)

export const IconBag = (p: IconProps) => (
  <svg {...base(p)}>
    <path d="M5.5 8.5h13l-1 11.5h-11l-1-11.5Z" />
    <path d="M9 8.5V7a3 3 0 0 1 6 0v1.5" />
  </svg>
)

export const IconBook = (p: IconProps) => (
  <svg {...base(p)}>
    <path d="M4.5 5.5A1.5 1.5 0 0 1 6 4h4.5a2 2 0 0 1 1.5.7A2 2 0 0 1 13.5 4H18a1.5 1.5 0 0 1 1.5 1.5v13A1.5 1.5 0 0 1 18 20h-4.5a1.5 1.5 0 0 0-1.5 1.5A1.5 1.5 0 0 0 10.5 20H6a1.5 1.5 0 0 1-1.5-1.5v-13Z" />
    <path d="M12 6v15.5" />
  </svg>
)

export const IconHeart = (p: IconProps) => (
  <svg {...base(p)}>
    <path d="M12 20s-7.5-4.6-7.5-10A4 4 0 0 1 12 7.6 4 4 0 0 1 19.5 10c0 5.4-7.5 10-7.5 10Z" />
  </svg>
)

export const IconDownload = (p: IconProps) => (
  <svg {...base(p)}>
    <path d="M12 4v11M7.5 10.5 12 15l4.5-4.5M5 19.5h14" />
  </svg>
)

export const IconStar = (p: IconProps) => (
  <svg {...base(p)}>
    <path d="m12 3.5 2.6 5.4 5.9.8-4.3 4.1 1.1 5.9L12 16.9l-5.3 2.8 1.1-5.9-4.3-4.1 5.9-.8L12 3.5Z" />
  </svg>
)

export const IconPlus = (p: IconProps) => (
  <svg {...base(p)}>
    <path d="M12 5v14M5 12h14" />
  </svg>
)

export const IconMenu = (p: IconProps) => (
  <svg {...base(p)}>
    <path d="M4 7h16M4 12h16M4 17h16" />
  </svg>
)

export const IconClose = (p: IconProps) => (
  <svg {...base(p)}>
    <path d="m6 6 12 12M18 6 6 18" />
  </svg>
)

export const IconChevronDown = (p: IconProps) => (
  <svg {...base(p)}>
    <path d="m6 9 6 6 6-6" />
  </svg>
)

export const IconSync = (p: IconProps) => (
  <svg {...base(p)}>
    <path d="M20 12a8 8 0 0 1-13.7 5.6M4 12a8 8 0 0 1 13.7-5.6" />
    <path d="M17.5 2.5v4h-4M6.5 21.5v-4h4" />
  </svg>
)

export const IconUser = (p: IconProps) => (
  <svg {...base(p)}>
    <circle cx="12" cy="8" r="3.75" />
    <path d="M4.5 20.5c0-3.6 3.35-6.25 7.5-6.25s7.5 2.65 7.5 6.25" />
  </svg>
)

export const IconCamera = (p: IconProps) => (
  <svg {...base(p)}>
    <path d="M4 8.5h3l1.5-2.5h7L17 8.5h3a1 1 0 0 1 1 1V18a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V9.5a1 1 0 0 1 1-1Z" />
    <circle cx="12" cy="13.5" r="3.25" />
  </svg>
)

export const IconAlert = (p: IconProps) => (
  <svg {...base(p)}>
    <path d="M12 3.5 21 19.5H3L12 3.5Z" />
    <path d="M12 10v4M12 16.75v.5" />
  </svg>
)

export const IconInfo = (p: IconProps) => (
  <svg {...base(p)}>
    <circle cx="12" cy="12" r="8.5" />
    <path d="M12 11v5M12 8v.5" />
  </svg>
)

export const IconMore = (p: IconProps) => (
  <svg {...base(p)}>
    <path d="M12 5.5v.5M12 11.75v.5M12 18v.5" strokeWidth="2.5" />
  </svg>
)

export const IconEdit = (p: IconProps) => (
  <svg {...base(p)}>
    <path d="M11 4.5H5a1.5 1.5 0 0 0-1.5 1.5v13A1.5 1.5 0 0 0 5 20.5h13a1.5 1.5 0 0 0 1.5-1.5v-6" />
    <path d="M17.5 3.5a2.1 2.1 0 0 1 3 3L12 15l-4 1 1-4 8.5-8.5Z" />
  </svg>
)

export const IconTrash = (p: IconProps) => (
  <svg {...base(p)}>
    <path d="M4 6.5h16M9.5 6.5v-2a1 1 0 0 1 1-1h3a1 1 0 0 1 1 1v2" />
    <path d="M6 6.5l1 13a1 1 0 0 0 1 1h8a1 1 0 0 0 1-1l1-13M10 11v6M14 11v6" />
  </svg>
)

export const IconLogout = (p: IconProps) => (
  <svg {...base(p)}>
    <path d="M14 4.5h4.5a1 1 0 0 1 1 1v13a1 1 0 0 1-1 1H14" />
    <path d="M9.5 16.5 14 12 9.5 7.5M14 12H3.5" />
  </svg>
)

export const IconRestore = (p: IconProps) => (
  <svg {...base(p)}>
    <path d="M3.5 5v5h5" />
    <path d="M4.6 14.5A8 8 0 1 0 5.2 8.3L3.5 10" />
  </svg>
)

export const IconEye = (p: IconProps) => (
  <svg {...base(p)}>
    <path d="M2.5 12s3.5-6.5 9.5-6.5 9.5 6.5 9.5 6.5-3.5 6.5-9.5 6.5S2.5 12 2.5 12Z" />
    <circle cx="12" cy="12" r="2.75" />
  </svg>
)

export const IconEyeOff = (p: IconProps) => (
  <svg {...base(p)}>
    <path d="M3.5 3.5l17 17" />
    <path d="M10 6.1A10 10 0 0 1 12 5.5c6 0 9.5 6.5 9.5 6.5a16.6 16.6 0 0 1-3 3.9M6.6 7.2A16.3 16.3 0 0 0 2.5 12s3.5 6.5 9.5 6.5a9.4 9.4 0 0 0 3.9-.9" />
    <path d="M9.6 9.8a2.75 2.75 0 0 0 3.8 3.8" />
  </svg>
)

export const IconCopy = (p: IconProps) => (
  <svg {...base(p)}>
    <rect x="9" y="9" width="11.5" height="11.5" rx="1.5" />
    <path d="M5.5 15h-1a1 1 0 0 1-1-1V4.5a1 1 0 0 1 1-1H14a1 1 0 0 1 1 1v1" />
  </svg>
)

export const IconCalendar = (p: IconProps) => (
  <svg {...base(p)}>
    <rect x="3.5" y="5" width="17" height="15.5" rx="1.5" />
    <path d="M3.5 9.5h17M8 3v4M16 3v4" />
  </svg>
)

export const IconPlay = (p: IconProps) => (
  <svg {...base(p)}>
    <path d="M7.5 5.5v13l10-6.5-10-6.5Z" />
  </svg>
)

export const IconImage = (p: IconProps) => (
  <svg {...base(p)}>
    <rect x="3.5" y="4.5" width="17" height="15" rx="1.5" />
    <circle cx="9" cy="9.5" r="1.5" />
    <path d="M20.5 15.5 15.5 11l-6 6.5M3.5 17l4-4 3 3" />
  </svg>
)

export const IconSearch = (p: IconProps) => (
  <svg {...base(p)}>
    <circle cx="11" cy="11" r="6.5" />
    <path d="m20 20-4.4-4.4" />
  </svg>
)

/* Domínio da mesa: mesmo traço 1.75 do resto do conjunto. */

export const IconShield = (p: IconProps) => (
  <svg {...base(p)}>
    <path d="M12 3 19 5.75v5.5c0 4.6-3 8-7 9.75-4-1.75-7-5.15-7-9.75v-5.5L12 3Z" />
    <path d="M12 3v18" />
  </svg>
)

export const IconSword = (p: IconProps) => (
  <svg {...base(p)}>
    <path d="M14.5 3.5H20.5V9.5L10 20" />
    <path d="m6 14.5 3.5 3.5M4 20l3-3M3.5 16.5l4 4" />
  </svg>
)

export const IconClaw = (p: IconProps) => (
  <svg {...base(p)}>
    <path d="M5 20c0-6 2-11 5.5-15-1 4.5-1 8 .5 11" />
    <path d="M10 20c.5-5 2.5-9 6-12-1 3.5-1 6.5 0 9" />
    <path d="M15 20c.7-3.2 2.3-5.6 4.5-7-.4 2.4-.3 4.5.4 6.5" />
  </svg>
)

export const IconSpell = (p: IconProps) => (
  <svg {...base(p)}>
    <path d="M12 3c.6 3.6 2.4 5.4 6 6-3.6.6-5.4 2.4-6 6-.6-3.6-2.4-5.4-6-6 3.6-.6 5.4-2.4 6-6Z" />
    <path d="M18.5 15.5c.3 1.6 1 2.3 2.5 2.5-1.5.2-2.2.9-2.5 2.5-.3-1.6-1-2.3-2.5-2.5 1.5-.2 2.2-.9 2.5-2.5Z" />
  </svg>
)

export const IconBoot = (p: IconProps) => (
  <svg {...base(p)}>
    <path d="M7 3.5h5v8.25l6.25 2.5A2.5 2.5 0 0 1 20 16.6V19.5H5.5L7 3.5Z" />
    <path d="M5.5 16.5H20M12 11.75l-1.75 1.5" />
  </svg>
)

export const IconInitiative = (p: IconProps) => (
  <svg {...base(p)}>
    <path d="M13 2.5 5.5 13.5H12l-1 8 7.5-11H12l1-8Z" />
  </svg>
)

export const IconPin = (p: IconProps) => (
  <svg {...base(p)}>
    <path d="M9 3.5h6l-1 5.5 3.5 3v1.5h-11V12l3.5-3L9 3.5Z" />
    <path d="M12 13.5v7" />
  </svg>
)

/** Entrar numa mesa (código da campanha): porta com seta. A chave fica para o convite de cadastro. */
export const IconJoin = (p: IconProps) => (
  <svg {...base(p)}>
    <path d="M14 3.5h4.5a1 1 0 0 1 1 1v15a1 1 0 0 1-1 1H14" />
    <path d="M4 12h10.5M11 8.5 14.5 12 11 15.5" />
  </svg>
)
