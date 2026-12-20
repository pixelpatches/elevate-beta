import type { SVGProps } from 'react'

const paths = {
  close: <path d="M6 6l12 12M18 6L6 18" />,
  back: <path d="M15 5l-7 7 7 7" />,
  check: <path d="M5 12.5l4.5 4.5L19 7.5" />,
  plus: <path d="M12 5v14M5 12h14" />,
  minus: <path d="M5 12h14" />,
  menu: <path d="M4 7h16M4 12h16M4 17h16" />,
  chevron: <path d="M9 5l7 7-7 7" />,
  alert: (
    <>
      <path d="M12 3l10 18H2L12 3z" />
      <path d="M12 10v5M12 18h.01" />
    </>
  ),
  info: (
    <>
      <circle cx="12" cy="12" r="9" />
      <path d="M12 11v5M12 8h.01" />
    </>
  ),
  refresh: (
    <>
      <path d="M20 11a8 8 0 1 0-2.3 5.7" />
      <path d="M20 4v7h-7" />
    </>
  ),
  inbox: (
    <>
      <path d="M3 13l3-8h12l3 8" />
      <path d="M3 13v6h18v-6h-6a3 3 0 0 1-6 0H3z" />
    </>
  ),
  offline: (
    <>
      <path d="M3 3l18 18" />
      <path d="M8.5 16.5a5 5 0 0 1 7 0" />
      <path d="M5 12.9a10 10 0 0 1 5.2-2.7" />
      <path d="M14.8 10.3A10 10 0 0 1 19 12.9" />
      <path d="M2 8.8a15 15 0 0 1 4.2-2.6" />
      <path d="M10.7 5.1A15 15 0 0 1 22 8.8" />
      <path d="M12 20h.01" />
    </>
  ),
  wand: (
    <>
      <path d="M4 20L15 9" />
      <path d="M15 9l2-2 2 2-2 2z" />
      <path d="M18 3v2M21 6h-2M12 4v2M11 5h2" />
    </>
  ),
} as const

export type IconName = keyof typeof paths
// oxlint-disable-next-line react/only-export-components -- the icon list is part of the Icon API
export const iconNames = Object.keys(paths) as IconName[]

export type IconProps = Omit<SVGProps<SVGSVGElement>, 'name'> & {
  /** Which icon to draw. */
  name: IconName
  /** Size in px. 20 by default; 16 or 18 inside small text. */
  size?: 16 | 18 | 20 | 24 | 32
  /** Stroke width. Thicker reads better at small sizes. */
  strokeWidth?: number
}

/**
 * Line icons drawn in the text color (currentColor). Always decorative:
 * the control around an icon carries the accessible name.
 */
export function Icon({ name, size = 20, strokeWidth = 2.5, ...rest }: IconProps) {
  return (
    <svg
      aria-hidden="true"
      focusable="false"
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={strokeWidth}
      strokeLinecap="round"
      strokeLinejoin="round"
      {...rest}
    >
      {paths[name]}
    </svg>
  )
}
