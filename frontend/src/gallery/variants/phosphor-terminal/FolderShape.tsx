// A folder's outline, filled up with lines as far as its share of the memory.

export type FolderItem = { id: string; name: string; dots: boolean[]; fill: number; tag: string; on: boolean; aria: string; pick: () => void; onTag?: () => void; tagOn?: boolean; tagAria?: string; tagHot?: boolean }

export function FolderShape({ id, fill = 0, onClick }: { id: string; fill?: number; onClick?: () => void }) {
  return (
    <svg viewBox="0 0 132 74" preserveAspectRatio="none" aria-hidden onClick={onClick}>
      <defs>
        <clipPath id={`pt-f-${id}`}>
          <rect x="0" y={73 - fill * 60} width="132" height="80" />
        </clipPath>
      </defs>
      <path className="pt-folder-line" d="M1 73V7L6 1H46L55 13H131V73Z" />
      {fill > 0 && <path className="pt-folder-fill" clipPath={`url(#pt-f-${id})`} d={Array.from({ length: 20 }, (_, i) => `M${6 + i * 6.4} 68V18`).join('')} />}
    </svg>
  )
}
