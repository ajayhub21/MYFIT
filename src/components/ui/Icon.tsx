import type { SVGProps } from 'react'

/** Small inline icon set, drawn like the portfolio's: 24 × 24, round strokes, currentColor. */
const paths = {
  arrowRight: <path d="M5 12h14M13 6l6 6-6 6" />,
  arrowUpRight: <path d="M7 17 17 7M8 7h9v9" />,
  bell: (
    <>
      <path d="M6 10a6 6 0 0 1 12 0c0 5 2 6.5 2 6.5H4S6 15 6 10Z" />
      <path d="M10 20a2.2 2.2 0 0 0 4 0" />
    </>
  ),
  bowl: (
    <>
      <path d="M3.5 11.5h17a8.5 8.5 0 0 1-5 7.7V20h-7v-.8a8.5 8.5 0 0 1-5-7.7Z" />
      <path d="M9 8.2c-1-1.2.8-2 0-3.7M13.5 8.2c-1-1.2.8-2 0-3.7" />
    </>
  ),
  calendar: (
    <>
      <rect x="3.5" y="5" width="17" height="15.5" rx="2.5" />
      <path d="M3.5 10h17M8 3v4M16 3v4" />
    </>
  ),
  camera: (
    <>
      <path d="M4.5 7.5h3l1.6-2.6h5.8l1.6 2.6h3a1.5 1.5 0 0 1 1.5 1.5v9a1.5 1.5 0 0 1-1.5 1.5h-15A1.5 1.5 0 0 1 3 18V9a1.5 1.5 0 0 1 1.5-1.5Z" />
      <circle cx="12" cy="13" r="3.6" />
    </>
  ),
  chart: <path d="M4 4v14.5A1.5 1.5 0 0 0 5.5 20H20M7.5 15l4-4.5 3 2.5L20 6.5" />,
  check: <path d="m5 12.5 4.5 4.5L19 7.5" />,
  chevronDown: <path d="m6 9.5 6 6 6-6" />,
  chevronLeft: <path d="m14.5 6-6 6 6 6" />,
  chevronRight: <path d="m9.5 6 6 6-6 6" />,
  clock: (
    <>
      <circle cx="12" cy="12" r="8.5" />
      <path d="M12 7.5V12l3 2" />
    </>
  ),
  close: <path d="M6 6l12 12M18 6 6 18" />,
  copy: (
    <>
      <rect x="8" y="8" width="12" height="12" rx="2" />
      <path d="M16 8V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h2" />
    </>
  ),
  cube: (
    <>
      <path d="M12 3 4 7.4v9.2L12 21l8-4.4V7.4Z" />
      <path d="M4.2 7.5 12 12l7.8-4.5M12 12v8.8" />
    </>
  ),
  download: <path d="M12 4v11M7 10l5 5 5-5M5 20h14" />,
  drop: <path d="M12 3.5s6.5 6.6 6.5 11a6.5 6.5 0 0 1-13 0c0-4.4 6.5-11 6.5-11Z" />,
  dumbbell: <path d="M3 10v4M6.2 7v10M17.8 7v10M21 10v4M6.2 12h11.6" />,
  edit: <path d="m4 20 .8-4L16.4 4.4a1.9 1.9 0 0 1 2.7 0l.5.5a1.9 1.9 0 0 1 0 2.7L8 19.2ZM14.5 6.3l3.2 3.2" />,
  gear: (
    <>
      <path d="M12.7 3h-1.4l-.6 2.3-1.8.8-2.1-1.2-1.9 1.9 1.2 2.1-.8 1.8L3 11.3v1.4l2.3.6.8 1.8-1.2 2.1 1.9 1.9 2.1-1.2 1.8.8.6 2.3h1.4l.6-2.3 1.8-.8 2.1 1.2 1.9-1.9-1.2-2.1.8-1.8 2.3-.6v-1.4l-2.3-.6-.8-1.8 1.2-2.1-1.9-1.9-2.1 1.2-1.8-.8Z" />
      <circle cx="12" cy="12" r="2.8" />
    </>
  ),
  grip: (
    <g fill="currentColor" stroke="none">
      <circle cx="9" cy="6" r="1.5" />
      <circle cx="15" cy="6" r="1.5" />
      <circle cx="9" cy="12" r="1.5" />
      <circle cx="15" cy="12" r="1.5" />
      <circle cx="9" cy="18" r="1.5" />
      <circle cx="15" cy="18" r="1.5" />
    </g>
  ),
  home: <path d="M4 11.2 12 4.5l8 6.7V19a1 1 0 0 1-1 1h-4.8v-5.5H9.8V20H5a1 1 0 0 1-1-1Z" />,
  info: (
    <>
      <circle cx="12" cy="12" r="8.5" />
      <path d="M12 11.2V16M12 8v.1" />
    </>
  ),
  minus: <path d="M5.5 12h13" />,
  moon: <path d="M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5Z" />,
  more: (
    <g fill="currentColor" stroke="none">
      <circle cx="5.5" cy="12" r="1.6" />
      <circle cx="12" cy="12" r="1.6" />
      <circle cx="18.5" cy="12" r="1.6" />
    </g>
  ),
  move: <path d="M4 8.5h13M13.5 5 17 8.5 13.5 12M20 15.5H7M10.5 12 7 15.5l3.5 3.5" />,
  note: (
    <>
      <path d="M14 3.5H7A2 2 0 0 0 5 5.5v13a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8.5Z" />
      <path d="M14 3.5v5h5M8.5 13h7M8.5 16.5h4.5" />
    </>
  ),
  pause: <path d="M8.5 5.5v13M15.5 5.5v13" />,
  play: <path d="M7.5 5.2v13.6L18.6 12Z" />,
  plus: <path d="M12 5.5v13M5.5 12h13" />,
  question: (
    <>
      <circle cx="12" cy="12" r="8.5" />
      <path d="M9.6 9.6a2.5 2.5 0 1 1 3.6 2.3c-.8.4-1.2.9-1.2 1.8M12 16.6v.1" />
    </>
  ),
  search: (
    <>
      <circle cx="10.8" cy="10.8" r="6.3" />
      <path d="m15.5 15.5 5 5" />
    </>
  ),
  scale: (
    <>
      <rect x="3.5" y="4.5" width="17" height="15.5" rx="3" />
      <path d="M7.5 10.5a6.5 6.5 0 0 1 9 0l-2.4 2.4a3.1 3.1 0 0 0-4.2 0ZM12 11.5l1.3-2.3" />
    </>
  ),
  sun: (
    <>
      <circle cx="12" cy="12" r="4" />
      <path d="M12 2.5v2M12 19.5v2M4.6 4.6 6 6M18 18l1.4 1.4M2.5 12h2M19.5 12h2M4.6 19.4 6 18M18 6l1.4-1.4" />
    </>
  ),
  swap: <path d="M7.5 4.5 4 8l3.5 3.5M4 8h12.5M16.5 12.5 20 16l-3.5 3.5M20 16H7.5" />,
  timer: (
    <>
      <circle cx="12" cy="13.5" r="7.5" />
      <path d="M12 9.5v4M9.5 2.8h5M18 6.2l1.3 1.3" />
    </>
  ),
  trash: <path d="M4 7h16M9 7V4.5h6V7M6.5 7l1 13h9l1-13" />,
  trophy: <path d="M7.5 4h9v5.5a4.5 4.5 0 0 1-9 0ZM7.5 5.5H4.2c0 3 1.2 4.7 3.6 5M16.5 5.5h3.3c0 3-1.2 4.7-3.6 5M12 14v3.2M8.3 20h7.4M9.6 20a2.4 2.4 0 0 1 4.8 0" />,
  undo: <path d="M8.5 5 4.5 9l4 4M4.5 9H14a5.5 5.5 0 0 1 0 11h-3.5" />,
  upload: <path d="M12 15V4M7 9l5-5 5 5M5 20h14" />,
  user: (
    <>
      <circle cx="12" cy="8.2" r="3.9" />
      <path d="M4.8 20c.6-3.7 3.5-5.7 7.2-5.7s6.6 2 7.2 5.7" />
    </>
  ),
  video: (
    <>
      <rect x="3" y="6" width="12.5" height="12" rx="2.2" />
      <path d="m15.5 11 5.5-3.2v8.4L15.5 13" />
    </>
  ),
  warning: <path d="M12 4 2.8 19.5h18.4ZM12 10v4.4M12 16.9v.1" />,
} as const

export type IconName = keyof typeof paths

interface IconProps extends Omit<SVGProps<SVGSVGElement>, 'name'> {
  name: IconName
  size?: number
  /** Only when the icon carries meaning on its own. */
  label?: string
}

export function Icon({ name, size = 18, label, ...rest }: IconProps) {
  const a11y = label ? { role: 'img', 'aria-label': label } : { 'aria-hidden': true as const }
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.75} strokeLinecap="round" strokeLinejoin="round" focusable="false" {...a11y} {...rest}>
      {paths[name]}
    </svg>
  )
}
