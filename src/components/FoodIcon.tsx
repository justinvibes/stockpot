// Small drawn illustrations, one per aisle, used wherever a food has no product photo.
import type { ReactNode } from 'react'
import { CATALOG_BY_ID, type CategoryId } from '../data/catalog.ts'

const S = { strokeLinecap: 'round', strokeLinejoin: 'round', fill: 'none' } as const

const ART: Record<CategoryId, { tint: string; art: ReactNode }> = {
  'produce-veg': { tint: '#FFE9D2', art: <>
    <path d="M9 23.5 19.5 13c1.6-1.6 4.2-1.4 5.3.6.7 1.2.4 2.8-.6 3.8L13.7 27.9c-1.6 1.6-4.4 1-5.2-1.1-.4-1.1-.2-2.4.5-3.3Z" fill="#F28C28" />
    <path d="M13 20.5l2 2 M16.2 17.4l1.8 1.8 M11.2 24.4l1.4 1.4" stroke="#C9661A" strokeWidth="1.4" {...S} />
    <path d="M21.5 11.5c-.3-3 1-5.5 3.5-6.5.4 2.8-.8 5.2-3.5 6.5Z" fill="#3FA34D" />
    <path d="M22.5 12.5c2.2-2 5-2.4 7-1.2-1.8 2.2-4.6 2.6-7 1.2Z" fill="#2E8B3D" />
  </> },
  'produce-fruit': { tint: '#FDE2E2', art: <>
    <path d="M16 10.5c-2-1.6-5.5-1.8-7.6.2-2.6 2.5-2.4 7.4-.3 11 1.6 2.7 4 4.6 5.6 4 .9-.3 1.5-.5 2.3-.5s1.4.2 2.3.5c1.6.6 4-1.3 5.6-4 2.1-3.6 2.3-8.5-.3-11-2.1-2-5.6-1.8-7.6-.2Z" fill="#E5484D" />
    <path d="M20.5 12.3c1.8 1.5 2.4 4.6 1.2 7.6" stroke="#B9303A" strokeWidth="1.4" {...S} />
    <ellipse cx="11.6" cy="14.6" rx="1.2" ry="2.2" fill="#fff" opacity=".55" transform="rotate(20 11.6 14.6)" />
    <path d="M16 10.5c0-2 .6-3.6 1.8-4.8" stroke="#6B4423" strokeWidth="1.6" {...S} />
    <path d="M17.5 7.6c1.6-1.7 4-2.2 5.8-1.4-1 1.9-3.6 2.8-5.8 1.4Z" fill="#3FA34D" />
  </> },
  meat: { tint: '#F6E3D3', art: <>
    <path d="M19.8 5.5c3.8 0 6.7 3 6.7 6.7 0 4.6-4.3 7.4-8.2 7.2l-2.9 2.9-3.1-3.1 2.9-2.9c-.3-3.9 0-10.8 4.6-10.8Z" fill="#C8743A" />
    <path d="M20.3 8.4c2 .1 3.4 1.4 3.8 3.2" stroke="#E9A56A" strokeWidth="1.6" {...S} />
    <path d="M14.2 20.4 10.2 24.4" stroke="#F3E7D7" strokeWidth="3.2" {...S} />
    <circle cx="8.3" cy="23.6" r="2.3" fill="#F3E7D7" stroke="#D6C3A6" strokeWidth=".8" />
    <circle cx="10.4" cy="26" r="2.3" fill="#F3E7D7" stroke="#D6C3A6" strokeWidth=".8" />
  </> },
  seafood: { tint: '#DDEEFB', art: <>
    <path d="M4.5 16c3-4.5 7.5-7 12.5-7 4.2 0 7.3 2.4 8.8 4.4l3.2-3.4v12l-3.2-3.4c-1.5 2-4.6 4.4-8.8 4.4-5 0-9.5-2.5-12.5-7Z" fill="#3B8FD9" />
    <path d="M7.4 17.8c3 2.4 6.3 3.6 9.6 3.6 3 0 5.3-1.1 6.9-2.5" stroke="#9BCBF2" strokeWidth="1.6" {...S} />
    <path d="M14.6 12.3c1 2.3 1 5 0 7.4" stroke="#2667A6" strokeWidth="1.4" {...S} />
    <circle cx="10.6" cy="14.6" r="1.4" fill="#0F2E4A" />
  </> },
  dairy: { tint: '#E3EDF7', art: <>
    <path d="M12.4 4.2h7.2a.8.8 0 0 1 .8.8V7h-8.8V5a.8.8 0 0 1 .8-.8Z" fill="#D5E1EC" />
    <path d="M9 12.5 12 7h8l3 5.5V26a1.5 1.5 0 0 1-1.5 1.5h-11A1.5 1.5 0 0 1 9 26V12.5Z" fill="#fff" stroke="#BFCDDB" />
    <path d="M9 12.5h14" stroke="#BFCDDB" />
    <path d="M9 16h14v6.5H9z" fill="#3B82C4" />
    <path d="M16 17.4c.9 1.2 1.6 2.1 1.6 2.9a1.6 1.6 0 0 1-3.2 0c0-.8.7-1.7 1.6-2.9Z" fill="#fff" />
  </> },
  'eggs-plant': { tint: '#F8EEDB', art: <>
    <path d="M16 4.5c-4.6 0-8.5 7.4-8.5 13 0 5.4 3.8 9 8.5 9s8.5-3.6 8.5-9c0-5.6-3.9-13-8.5-13Z" fill="#F7E8CF" />
    <path d="M19.6 8.8c2 2.6 3.2 6.1 3.2 8.9 0 4-2.4 6.8-5.6 7.5 4.7-1.6 6.3-8.6 2.4-16.4Z" fill="#E4C99E" />
    <ellipse cx="12.6" cy="12.4" rx="1.4" ry="2.5" fill="#fff" opacity=".85" transform="rotate(18 12.6 12.4)" />
  </> },
  bakery: { tint: '#F6E6D2', art: <>
    <path d="M5 15.5c0-4.4 4.9-7.5 11-7.5s11 3.1 11 7.5c0 1.2-.8 2-1.8 2.3V25a1.5 1.5 0 0 1-1.5 1.5H8.3A1.5 1.5 0 0 1 6.8 25v-7.2C5.8 17.5 5 16.7 5 15.5Z" fill="#D9954A" />
    <path d="M7.2 15.3c0-3.2 4-5.4 8.8-5.4s8.8 2.2 8.8 5.4" stroke="#EFBE7E" strokeWidth="1.6" {...S} />
    <path d="M11.4 12.6l1.8 2.6 M15.4 11.8l1.8 2.6 M19.4 12.6l1.8 2.6" stroke="#A4652A" strokeWidth="1.6" {...S} />
  </> },
  grains: { tint: '#DFEEF5', art: <>
    <path d="M6.5 17c0-4 4.3-7 9.5-7s9.5 3 9.5 7Z" fill="#fff" stroke="#DCD8C8" />
    <path d="M11 13.6l1 .6 M15 12.4l1 .4 M19.6 13.4l.9.7 M13 15.4l1 .4 M18 15.4l1 .3 M22 15.6l.8.4" stroke="#CFC7AE" strokeWidth="1.2" {...S} />
    <path d="M4.5 17h23c0 5.5-4.4 9.5-11.5 9.5S4.5 22.5 4.5 17Z" fill="#2F7FA8" />
    <path d="M5.6 19h20.8" stroke="#64ACD2" strokeWidth="1.4" {...S} />
  </> },
  canned: { tint: '#F9E2DE', art: <>
    <path d="M9 8.5h14V24a1.5 1.5 0 0 1-1.5 1.5h-11A1.5 1.5 0 0 1 9 24Z" fill="#C3C9CF" />
    <path d="M9 12h14v9H9z" fill="#D94B3D" />
    <path d="M9 14.6h14" stroke="#F2C14E" strokeWidth="1.4" />
    <path d="M11.6 12v9" stroke="#fff" strokeWidth="1.4" opacity=".35" />
    <path d="M9 8.5c0-1.1 3.1-2 7-2s7 .9 7 2-3.1 2-7 2-7-.9-7-2Z" fill="#E6E9EC" stroke="#A9B0B7" strokeWidth=".8" />
  </> },
  condiments: { tint: '#FAE4DD', art: <>
    <path d="M13.6 3.5h4.8v3h-4.8z" fill="#2B2B2B" />
    <path d="M14.2 6.5h3.6v2h-3.6z" fill="#9E2E1B" />
    <path d="M12.4 9.6c.3-.7.9-1.1 1.7-1.1h3.8c.8 0 1.4.4 1.7 1.1l1.9 3.2V26a1.5 1.5 0 0 1-1.5 1.5h-8A1.5 1.5 0 0 1 10.5 26V12.8Z" fill="#C0392B" />
    <path d="M10.5 16h11v6h-11z" fill="#F7EBD3" />
    <path d="M14 19h4" stroke="#C0392B" strokeWidth="1.6" {...S} />
    <path d="M12.6 13.2v11.6" stroke="#fff" strokeWidth="1.4" opacity=".3" {...S} />
  </> },
  baking: { tint: '#F4EDDD', art: <>
    <path d="M9 9.5c1.6-1 3.8-1.5 7-1.5s5.4.5 7 1.5l1.3 15c.1 1.3-.9 2.5-2.3 2.5H10a2.3 2.3 0 0 1-2.3-2.5Z" fill="#F3E9D6" stroke="#D3C09C" />
    <path d="M11 9.5c.6-2 2.7-3.5 5-3.5s4.4 1.5 5 3.5" fill="#E8DABD" />
    <path d="M11.8 10c2.8.8 5.6.8 8.4 0" stroke="#B5452F" strokeWidth="1.6" {...S} />
    <path d="M16 24v-8" stroke="#C08A30" strokeWidth="1.3" {...S} />
    <path d="M16 18c-1.6-.3-2.4-1.3-2.4-2.6 1.4 0 2.4.9 2.4 2.6Z M16 18c1.6-.3 2.4-1.3 2.4-2.6-1.4 0-2.4.9-2.4 2.6Z M16 21c-1.6-.3-2.4-1.3-2.4-2.6 1.4 0 2.4.9 2.4 2.6Z M16 21c1.6-.3 2.4-1.3 2.4-2.6-1.4 0-2.4.9-2.4 2.6Z" fill="#D9A84E" />
  </> },
  spices: { tint: '#F9E4DE', art: <>
    <rect x="10.5" y="5.5" width="11" height="5" rx="1.5" fill="#7D868E" />
    <circle cx="13" cy="8" r=".8" fill="#4B5258" /><circle cx="16" cy="8" r=".8" fill="#4B5258" /><circle cx="19" cy="8" r=".8" fill="#4B5258" />
    <path d="M10 10.5h12V25a2 2 0 0 1-2 2h-8a2 2 0 0 1-2-2Z" fill="#fff" stroke="#C5CCD2" />
    <path d="M10.5 16.5h11V25a1.6 1.6 0 0 1-1.6 1.6h-7.8A1.6 1.6 0 0 1 10.5 25Z" fill="#C8432B" />
    <circle cx="13.5" cy="20" r=".7" fill="#7A2414" /><circle cx="17.5" cy="22.5" r=".7" fill="#7A2414" /><circle cx="18.8" cy="18.8" r=".7" fill="#E8835F" /><circle cx="14" cy="24" r=".7" fill="#E8835F" />
  </> },
  frozen: { tint: '#DDF1FB', art: <>
    <path d="M16 5 26 10 16 15 6 10Z" fill="#D2ECFB" />
    <path d="M6 10l10 5v12L6 22Z" fill="#8DCBF0" />
    <path d="M26 10 16 15v12l10-5Z" fill="#5AACE2" />
    <path d="M8.6 13.4l2.4 1.2 M8.6 16.4l1.4.7" stroke="#fff" strokeWidth="1.3" opacity=".8" {...S} />
  </> },
  snacks: { tint: '#F6EAD6', art: <>
    <circle cx="16" cy="16" r="10.5" fill="#D9A35B" stroke="#BF8840" />
    <path d="M10 19.5c1.6 2.6 4.4 4 7.4 3.8" stroke="#E9BD7D" strokeWidth="1.4" {...S} />
    {[[12, 11.5], [19, 10.6], [20.6, 17.6], [13.2, 19], [16.6, 14.8], [10.4, 15.6], [17.4, 21.2]].map(([x, y]) => <circle key={`${x}`} cx={x} cy={y} r="1.3" fill="#5B3A1E" />)}
  </> },
  drinks: { tint: '#FFEBD3', art: <>
    <path d="M17.6 9.2 19 3.6h3" stroke="#E5484D" strokeWidth="1.8" {...S} />
    <path d="M9.5 11h13l-1.6 14.2a2 2 0 0 1-2 1.8h-5.8a2 2 0 0 1-2-1.8Z" fill="#fff" stroke="#D3DBE2" />
    <path d="M10.1 15.2h11.8l-1.1 10a2 2 0 0 1-2 1.8h-5.6a2 2 0 0 1-2-1.8Z" fill="#F4A63A" />
    <path d="M8.5 9h15a1 1 0 0 1 1 1v1h-17v-1a1 1 0 0 1 1-1Z" fill="#E3E9EE" />
  </> },
  international: { tint: '#F9E0DC', art: <>
    <path d="M18.2 3.6 12.8 15 M22.2 4.2 15.4 15.4" stroke="#8B5A2B" strokeWidth="1.6" {...S} />
    <path d="M7 16.4c1.5-1.4 3-1.4 4.5 0s3 1.4 4.5 0 3-1.4 4.5 0 3 1.4 4.5 0" stroke="#EFCB86" strokeWidth="1.8" {...S} />
    <path d="M4.5 16.5h23c0 5.5-4.4 9.8-11.5 9.8S4.5 22 4.5 16.5Z" fill="#C9372C" />
    <path d="M6 19h20" stroke="#E6675B" strokeWidth="1.3" {...S} />
  </> },
  other: { tint: '#F1E9DE', art: <>
    <circle cx="12.8" cy="11" r="2.6" fill="#4CAF50" /><circle cx="18.6" cy="10.6" r="2.6" fill="#E5484D" />
    <path d="M10 12.5c0-4 2.7-6.8 6-6.8s6 2.8 6 6.8" stroke="#8C5A28" strokeWidth="1.8" {...S} />
    <path d="M5.5 14h21l-2 10.8a2 2 0 0 1-2 1.7H9.5a2 2 0 0 1-2-1.7Z" fill="#C98B4A" />
    <path d="M11 17v7 M16 17v7 M21 17v7" stroke="#A86E33" strokeWidth="1.4" {...S} />
    <rect x="3.5" y="12" width="25" height="3" rx="1.2" fill="#A86E33" />
  </> },
}

export function categoryOf(itemId: string): CategoryId {
  return CATALOG_BY_ID[itemId]?.category ?? 'other'
}

/** A tile with the aisle illustration for a food (by catalog id) or an aisle (by category id). */
export function FoodIcon({ id, category, size = 40 }: { id?: string; category?: CategoryId; size?: number }) {
  const cat = category ?? (id ? categoryOf(id) : 'other')
  const a = ART[cat] ?? ART.other
  return (
    <span className="food-icon" style={{ width: size, height: size, ['--tint' as string]: a.tint }} aria-hidden="true">
      <svg viewBox="0 0 32 32" width={size * 0.72} height={size * 0.72}>{a.art}</svg>
    </span>
  )
}
