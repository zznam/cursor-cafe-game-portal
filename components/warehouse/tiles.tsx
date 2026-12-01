import { Box, Coffee, Target } from 'lucide-react'
import { useState, type CSSProperties, type KeyboardEvent } from 'react'
import styles from '@/app/warehouse/warehouse.module.css'

export const tileNames: Record<string, string> = {
  '#': 'Wall',
  '-': 'Floor',
  ' ': 'Floor',
  '.': 'Loading bay',
  $: 'Crate',
  '*': 'Delivered crate',
  '@': 'Porter',
  '+': 'Porter on bay',
}
export const coord = (cell: number, width: number) =>
  'row ' + (Math.floor(cell / width) + 1) + ', column ' + ((cell % width) + 1)
export function Tiles({
  rows,
  onPick,
  onKey,
  editor = false,
  selected = -1,
  dead,
  ghost,
  label,
}: {
  rows: string[]
  onPick?: (cell: number) => void
  onKey?: (event: KeyboardEvent<HTMLDivElement>) => void
  editor?: boolean
  selected?: number
  dead?: Set<number>
  ghost?: number
  label: string
}) {
  const width = rows[0].length
  const [active, setActive] = useState(0)
  const cells = [...rows.join('')]
  const description = onPick
    ? label
    : [
        label,
        ...cells.flatMap((tile, cell) =>
          '.$*@+'.includes(tile)
            ? [tileNames[tile] + ' at ' + coord(cell, width)]
            : [],
        ),
      ].join('. ')
  return (
    <div
      className={styles.grid}
      style={{ '--columns': width } as CSSProperties}
      role={onPick ? 'group' : 'img'}
      aria-label={description}
      tabIndex={onKey ? 0 : undefined}
      onKeyDown={(event) => {
        if (editor && event.target instanceof HTMLButtonElement) {
          const index = Number(event.target.dataset.cell)
          const offset: Record<string, number> = {
            ArrowUp: -width,
            ArrowDown: width,
            ArrowLeft: -1,
            ArrowRight: 1,
          }
          if (event.key in offset) {
            event.preventDefault()
            event.currentTarget
              .querySelector<HTMLButtonElement>(
                '[data-cell="' + (index + offset[event.key]) + '"]',
              )
              ?.focus()
          }
        } else onKey?.(event)
      }}
    >
      {cells.map((tile, cell) => {
        const glyph =
          tile === '$' || tile === '*' ? (
            <Box aria-hidden="true" />
          ) : tile === '@' || tile === '+' ? (
            <Coffee aria-hidden="true" />
          ) : tile === '.' ? (
            <Target aria-hidden="true" />
          ) : null
        const props = {
          'data-tile': tile,
          'data-cell': cell,
          'data-selected': cell === selected || undefined,
          'data-dead': dead?.has(cell) || undefined,
          'data-ghost': cell === ghost || undefined,
        }
        const name = tileNames[tile] + ' at ' + coord(cell, width)
        return onPick ? (
          <button
            key={cell}
            type="button"
            {...props}
            tabIndex={
              editor && cell === Math.min(active, width * rows.length - 1)
                ? 0
                : -1
            }
            onFocus={editor ? () => setActive(cell) : undefined}
            aria-label={name}
            onClick={() => onPick(cell)}
          >
            {glyph}
          </button>
        ) : (
          <span key={cell} {...props} aria-hidden="true">
            {glyph}
          </span>
        )
      })}
    </div>
  )
}
