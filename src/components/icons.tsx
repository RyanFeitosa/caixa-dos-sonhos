import type { SVGProps } from 'react'

type P = SVGProps<SVGSVGElement>
const base = (p: P) => ({ width: 22, height: 22, viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', strokeWidth: 1.5, strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const, ...p })

export const IconLogo = (p: P) => (
  <svg {...base(p)} viewBox="0 0 32 32" strokeWidth={1.4}>
    <path d="M6 15h20l-1.6 11H7.6z" fill="var(--crimson)" stroke="var(--gold)" />
    <path d="M5 14.5 8.5 10h15L27 14.5" stroke="var(--gold)" />
    <path d="M16 15v11" stroke="var(--gold)" />
    <path d="M16 2.5l1.3 3.2L20.5 7l-3.2 1.3L16 11.5l-1.3-3.2L11.5 7l3.2-1.3z" fill="var(--gold)" stroke="none" />
  </svg>
)
export const IconLibrary = (p: P) => (<svg {...base(p)}><path d="M4 19V5.5A1.5 1.5 0 0 1 5.5 4H8v15" /><path d="M8 19V4h3.5v15" /><path d="m13 6 3-.8 3.6 13.4-3 .8z" /><path d="M3 20h18" /></svg>)
export const IconUniverse = (p: P) => (<svg {...base(p)}><circle cx="12" cy="12" r="8.5" /><path d="M3.5 12h17M12 3.5c2.4 2.3 3.6 5.1 3.6 8.5s-1.2 6.2-3.6 8.5c-2.4-2.3-3.6-5.1-3.6-8.5S9.6 5.8 12 3.5z" /></svg>)
export const IconLayout = (p: P) => (<svg {...base(p)}><path d="M2.5 5.5c3-1 6-1 9.5 1v13c-3.5-2-6.5-2-9.5-1z" /><path d="M21.5 5.5c-3-1-6-1-9.5 1v13c3.5-2 6.5-2 9.5-1z" /><path d="M5 9h4M5 12h4M15 9h4M15 12h4" /></svg>)
export const IconProgress = (p: P) => (<svg {...base(p)}><path d="M4 20V10M10 20V4M16 20v-7M22 20H2" /><path d="m4 8 6-4 6 7 4-3" /></svg>)
export const IconQuill = (p: P) => (<svg {...base(p)}><path d="M20 3c-7 1-12 6-14 13l-2 5" /><path d="M20 3c0 6-4 11-10 12" /><path d="M9 11h5" /></svg>)
export const IconBoard = (p: P) => (<svg {...base(p)}><rect x="3" y="4" width="18" height="16" rx="2" /><path d="M9 4v16M15 4v16" /><path d="M5 8h2M11 8h2M11 11h2M17 8h2" /></svg>)
export const IconMusic = (p: P) => (<svg {...base(p)}><path d="M9 18V5l11-2v13" /><circle cx="6.5" cy="18" r="2.5" /><circle cx="17.5" cy="16" r="2.5" /></svg>)
export const IconTower = (p: P) => (<svg {...base(p)}><path d="M7 21V9l5-5 5 5v12" /><path d="M5 21h14M10 21v-4h4v4M10 11h4" /></svg>)
export const IconScroll = (p: P) => (<svg {...base(p)}><path d="M7 4h11a2 2 0 0 1 2 2v1h-4" /><path d="M16 6v12a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2v-1h10" /><path d="M7 4a2 2 0 0 0-2 2v11M9 9h4M9 12h4" /></svg>)
export const IconVault = (p: P) => (<svg {...base(p)}><rect x="4" y="10" width="16" height="11" rx="2" /><path d="M8 10V7a4 4 0 0 1 8 0v3" /><circle cx="12" cy="15.5" r="1.5" /></svg>)
export const IconSun = (p: P) => (<svg {...base(p)}><circle cx="12" cy="12" r="4" /><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" /></svg>)
export const IconMoon = (p: P) => (<svg {...base(p)}><path d="M20 14.5A8 8 0 1 1 9.5 4a6.5 6.5 0 0 0 10.5 10.5z" /></svg>)
export const IconLock = IconVault
export const IconPlus = (p: P) => (<svg {...base(p)}><path d="M12 5v14M5 12h14" /></svg>)
export const IconX = (p: P) => (<svg {...base(p)}><path d="M6 6l12 12M18 6 6 18" /></svg>)
export const IconSpark = (p: P) => (<svg {...base(p)}><path d="M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8z" /><path d="M19 16l.7 1.8 1.8.7-1.8.7L19 21l-.7-1.8-1.8-.7 1.8-.7z" /></svg>)
export const IconPlay = (p: P) => (<svg {...base(p)}><path d="M7 4.5v15l12-7.5z" fill="currentColor" /></svg>)
export const IconPause = (p: P) => (<svg {...base(p)}><path d="M8 5v14M16 5v14" strokeWidth={3} /></svg>)
export const IconNext = (p: P) => (<svg {...base(p)}><path d="M5 5l10 7-10 7z" fill="currentColor" /><path d="M19 5v14" strokeWidth={2.2} /></svg>)
export const IconPrev = (p: P) => (<svg {...base(p)}><path d="M19 5 9 12l10 7z" fill="currentColor" /><path d="M5 5v14" strokeWidth={2.2} /></svg>)
export const IconTrash = (p: P) => (<svg {...base(p)}><path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3" /></svg>)
export const IconFocus = (p: P) => (<svg {...base(p)}><path d="M4 9V5h4M20 9V5h-4M4 15v4h4M20 15v4h-4" /></svg>)
export const IconUpload = (p: P) => (<svg {...base(p)}><path d="M12 16V4M7 9l5-5 5 5M4 20h16" /></svg>)
export const IconDownload = (p: P) => (<svg {...base(p)}><path d="M12 4v12M7 11l5 5 5-5M4 20h16" /></svg>)
export const IconChevron = (p: P) => (<svg {...base(p)}><path d="m9 6 6 6-6 6" /></svg>)
export const IconOut = (p: P) => (<svg {...base(p)}><path d="M15 4h4v16h-4M10 8l-4 4 4 4M6 12h10" /></svg>)
export const IconLink = (p: P) => (<svg {...base(p)}><path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1" /><path d="M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1" /></svg>)
export const IconCloud = (p: P) => (<svg {...base(p)}><path d="M7 18a4 4 0 0 1-.6-8A6 6 0 0 1 18 9a4.5 4.5 0 0 1-.5 9z" /></svg>)
export const IconPin = (p: P) => (<svg {...base(p)}><path d="M12 21s-6-5.5-6-11a6 6 0 0 1 12 0c0 5.5-6 11-6 11z" /><circle cx="12" cy="10" r="2" /></svg>)
export const IconGear = (p: P) => (<svg {...base(p)}><circle cx="12" cy="12" r="3" /><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z" /></svg>)
export const IconGlass = (p: P) => (<svg {...base(p)}><rect x="3.5" y="3.5" width="17" height="17" rx="4" /><path d="M7 14l6-6M10 17l7-7" /></svg>)
export const IconImage = (p: P) => (<svg {...base(p)}><rect x="3" y="4" width="18" height="16" rx="2" /><circle cx="9" cy="10" r="2" /><path d="m21 16-5-5-9 9" /></svg>)
export const IconArrowRight = (p: P) => (<svg {...base(p)}><path d="M5 12h14M13 6l6 6-6 6" /></svg>)
export const IconShelf = (p: P) => (<svg {...base(p)}><path d="M3 20h18M5 20V6h3v14M9 20V4h3v16M13.5 20l2.5-13 3 .6-2.4 12.4" /></svg>)
export const IconUser = (p: P) => (<svg {...base(p)}><circle cx="12" cy="8" r="4" /><path d="M4 21a8 8 0 0 1 16 0" /></svg>)
export const IconShield = (p: P) => (<svg {...base(p)}><path d="M12 3 4.5 6v6c0 4.5 3.2 7.8 7.5 9 4.3-1.2 7.5-4.5 7.5-9V6z" /></svg>)
export const IconDatabase = (p: P) => (<svg {...base(p)}><ellipse cx="12" cy="5.5" rx="7.5" ry="2.5" /><path d="M4.5 5.5v13c0 1.4 3.4 2.5 7.5 2.5s7.5-1.1 7.5-2.5v-13M4.5 12c0 1.4 3.4 2.5 7.5 2.5s7.5-1.1 7.5-2.5" /></svg>)
export const IconInfo = (p: P) => (<svg {...base(p)}><circle cx="12" cy="12" r="9" /><path d="M12 11v6M12 7.5v.5" /></svg>)
export const IconPalette = (p: P) => (<svg {...base(p)}><path d="M12 3a9 9 0 1 0 0 18c1.2 0 2-.8 2-1.8 0-.5-.2-.9-.5-1.2-.3-.3-.5-.7-.5-1.2 0-1 .8-1.8 1.8-1.8H17a4 4 0 0 0 4-4C21 6.6 17 3 12 3z" /><circle cx="7.5" cy="11" r="1" /><circle cx="10" cy="7" r="1" /><circle cx="15" cy="7.5" r="1" /></svg>)
export const IconUndo = (p: P) => (<svg {...base(p)}><path d="M9 14 4 9l5-5" /><path d="M4 9h10a6 6 0 0 1 0 12h-3" /></svg>)
export const IconRedo = (p: P) => (<svg {...base(p)}><path d="m15 14 5-5-5-5" /><path d="M20 9H10a6 6 0 0 0 0 12h3" /></svg>)
export const IconHand = (p: P) => (<svg {...base(p)}><path d="M8 13V5.5a1.5 1.5 0 0 1 3 0V12M11 11.5v-7a1.5 1.5 0 0 1 3 0V12M14 6.5a1.5 1.5 0 0 1 3 0V13M17 9.5a1.5 1.5 0 0 1 3 0v4.5a7 7 0 0 1-7 7h-1a7 7 0 0 1-5.5-2.7L3.4 15a1.5 1.5 0 0 1 2.3-1.9L8 15" /></svg>)
export const IconText = (p: P) => (<svg {...base(p)}><path d="M5 6V4h14v2M12 4v16M9 20h6" /></svg>)
export const IconBrush = (p: P) => (<svg {...base(p)}><path d="M18.4 2.6a2 2 0 0 1 2.9 2.9L12 14.8 9.2 12z" /><path d="M9 12.5c-2.5 0-4 1.6-4 3.8 0 1.6-1 2.7-2.5 3.2 4.6 1.4 9.2-.3 9.5-4.2" /></svg>)
export const IconRiver = (p: P) => (<svg {...base(p)}><path d="M4 4c4 2 1 6 5 8s1 6 5 8" /><path d="M11 3c3 2 1 5 4 7s1 6 5 8" /></svg>)
export const IconCube = (p: P) => (<svg {...base(p)}><path d="M12 2.8 20.5 7.5v9L12 21.2 3.5 16.5v-9z" /><path d="M3.5 7.5 12 12l8.5-4.5M12 12v9.2" /></svg>)
export const IconCursor = (p: P) => (<svg {...base(p)}><path d="m5 3 14 7-6 2-2 6z" /></svg>)
export const IconMap = (p: P) => (<svg {...base(p)}><path d="M9 4 3 6.5v13L9 17l6 2.5 6-2.5V4l-6 2.5z" /><path d="M9 4v13M15 6.5v13" /></svg>)
