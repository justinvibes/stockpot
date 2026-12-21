// One icon set, drawn for Stockpot: 24px grid, 1.75 stroke, round caps.
const PATHS = {
  deals: 'M3.5 12.6V5a1.5 1.5 0 0 1 1.5-1.5h7.6a1.5 1.5 0 0 1 1.06.44l6.9 6.9a1.5 1.5 0 0 1 0 2.12l-7.6 7.6a1.5 1.5 0 0 1-2.12 0l-6.9-6.9a1.5 1.5 0 0 1-.44-1.06Z M8.5 8.5h.01',
  list: 'M9 6.5h11 M9 12h11 M9 17.5h11 M4.5 6.5h.01 M4.5 12h.01 M4.5 17.5h.01',
  pantry: 'M7 3.5h10 M8 3.5v2.2c0 .5-.3 1-.7 1.3A4.5 4.5 0 0 0 5.5 10.6V19a1.5 1.5 0 0 0 1.5 1.5h10a1.5 1.5 0 0 0 1.5-1.5v-8.4a4.5 4.5 0 0 0-1.8-3.6c-.4-.3-.7-.8-.7-1.3V3.5 M5.5 13h13',
  cook: 'M3.5 10.5h17 M5 10.5v7a3 3 0 0 0 3 3h8a3 3 0 0 0 3-3v-7 M20.5 12.5h1 M2.5 12.5h1 M9 7.5c0-1.5 1.5-1.5 1.5-3 M13.5 7.5c0-1.5 1.5-1.5 1.5-3',
  stores: 'M12 21s-6.5-5.6-6.5-11a6.5 6.5 0 0 1 13 0c0 5.4-6.5 11-6.5 11Z M12 12.2a2.2 2.2 0 1 0 0-4.4 2.2 2.2 0 0 0 0 4.4Z',
  settings: 'M4 7h9 M17 7h3 M4 17h3 M11 17h9 M15 9a2 2 0 1 0 0-4 2 2 0 0 0 0 4Z M9 19a2 2 0 1 0 0-4 2 2 0 0 0 0 4Z',
  search: 'M10.5 18a7.5 7.5 0 1 0 0-15 7.5 7.5 0 0 0 0 15Z M16 16l4.5 4.5',
  plus: 'M12 5v14 M5 12h14',
  close: 'M6 6l12 12 M18 6 6 18',
  check: 'M5 12.5l4.5 4.5L19 7.5',
  chevron: 'M9 6l6 6-6 6',
  back: 'M15 6l-6 6 6 6',
  down: 'M6 9l6 6 6-6',
  external: 'M14 4.5h5.5V10 M19.5 4.5 11 13 M17.5 13.5v4.5a1.5 1.5 0 0 1-1.5 1.5H6a1.5 1.5 0 0 1-1.5-1.5V8A1.5 1.5 0 0 1 6 6.5h4.5',
  locate: 'M12 19a7 7 0 1 0 0-14 7 7 0 0 0 0 14Z M12 2.5v2.5 M12 19v2.5 M2.5 12H5 M19 12h2.5 M12 14.5a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5Z',
  refresh: 'M19.5 12a7.5 7.5 0 1 1-2.2-5.3 M19.5 4.5v4h-4',
  clock: 'M12 20.5a8.5 8.5 0 1 0 0-17 8.5 8.5 0 0 0 0 17Z M12 7.5V12l3 2',
  people: 'M9 11a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7Z M2.5 20a6.5 6.5 0 0 1 13 0 M16 4.3a3.5 3.5 0 0 1 0 6.4 M18.5 14.2A6.5 6.5 0 0 1 21.5 20',
  trash: 'M4.5 7h15 M9.5 7V4.5h5V7 M6.5 7l.9 11.6a1.5 1.5 0 0 0 1.5 1.4h6.2a1.5 1.5 0 0 0 1.5-1.4L17.5 7',
  cart: 'M3 4h2.2l2.3 11h10.2l2-7.5H6.4 M9 20h.01 M17 20h.01',
  bookmark: 'M7 3.5h10a1 1 0 0 1 1 1v16l-6-4-6 4v-16a1 1 0 0 1 1-1Z',
  eyeOff: 'M3.5 3.5l17 17 M10.6 6.1A9 9 0 0 1 12 6c5 0 8.5 6 8.5 6a15 15 0 0 1-2.4 3.1 M6.4 7.6A15.4 15.4 0 0 0 3.5 12s3.5 6 8.5 6a8.6 8.6 0 0 0 3.9-.9 M9.9 10a3 3 0 0 0 4.2 4.2',
  low: 'M12 4v12 M7 11l5 5 5-5 M5 20h14',
  sync: 'M4.5 12A7.5 7.5 0 0 1 17.8 7.2 M19.5 12a7.5 7.5 0 0 1-13.3 4.8 M18 3.5v4h-4 M6 20.5v-4h4',
} as const

export type IconName = keyof typeof PATHS

export function Icon({ name, size = 20, className }: { name: IconName; size?: number; className?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.75}
      strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className={className}>
      {PATHS[name].split(' M').map((d, i) => <path key={i} d={i === 0 ? d : 'M' + d} />)}
    </svg>
  )
}
