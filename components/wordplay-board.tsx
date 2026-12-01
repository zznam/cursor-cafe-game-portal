'use client'

import { useId, useState, type PointerEvent } from 'react'
import { CornerDownLeft, Lightbulb, Undo2 } from 'lucide-react'
import {
  cipherText,
  ladderPair,
  marks,
  mix,
  MODES,
  type Board,
  type Puzzle,
} from '@/lib/wordplay'
import {
  DOMINOES,
  GRIDS,
  GROUPS,
  SQUARES,
  TARGETS,
  WHEELS,
} from '@/lib/wordplay-data'
import s from './wordplay-board.module.css'

type BoardProps = {
  puzzle: Puzzle
  board: Board
  onMove: (input: string) => void
  readOnly?: boolean
}
type ModeProps = BoardProps & { locked: boolean }

function useDraft(turn: number) {
  const [entry, setEntry] = useState({ turn, value: '' })
  const value = entry.turn === turn ? entry.value : ''
  return [value, (next: string) => setEntry({ turn, value: next })] as const
}
function WordField({
  value,
  setValue,
  label,
  action,
  onSubmit,
  maxLength = 32,
}: {
  value: string
  setValue: (s: string) => void
  label: string
  action: string
  onSubmit: (s: string) => void
  maxLength?: number
}) {
  return (
    <form
      className={s.wordForm}
      onSubmit={(event) => {
        event.preventDefault()
        if (value.trim()) onSubmit(value.trim())
      }}
    >
      <label>
        {label}
        <input
          type="text"
          autoComplete="off"
          autoCapitalize="characters"
          spellCheck={false}
          maxLength={maxLength}
          value={value}
          onChange={(event) => setValue(event.target.value)}
        />
      </label>
      <button type="submit" className={s.primary} disabled={!value.trim()}>
        {action}
        <CornerDownLeft size={15} aria-hidden="true" />
      </button>
    </form>
  )
}
function WordList({
  words,
  label,
}: {
  words: readonly string[]
  label: string
}) {
  return words.length > 0 ? (
    <div className={s.wordList}>
      <h3>{label}</h3>
      <ol>
        {words.map((word, i) => (
          <li key={i}>{word}</li>
        ))}
      </ol>
    </div>
  ) : null
}
function Ladder({ puzzle, board, onMove, locked }: ModeProps) {
  const [start, goal] = ladderPair(puzzle),
    current = board.entries.at(-1) ?? start
  const [draft, setDraft] = useDraft(board.entries.length)
  return (
    <>
      <div className={s.endpoints}>
        <div>
          <span>Current word</span>
          <strong>{current}</strong>
        </div>
        <b aria-hidden="true">→</b>
        <div>
          <span>Goal word</span>
          <strong>{goal}</strong>
        </div>
      </div>
      <p className={s.instruction}>
        Change one letter at a time. Every step must be a new four-letter word.
      </p>
      <WordList words={[start, ...board.entries]} label="Your path" />
      {!locked && (
        <>
          <WordField
            value={draft}
            setValue={setDraft}
            maxLength={4}
            label="Next word"
            action="Play word"
            onSubmit={onMove}
          />
          <div className={s.actions}>
            <button onClick={() => onMove(':HINT')}>
              <Lightbulb size={15} />
              Route hint
            </button>
            <button
              disabled={!board.entries.length}
              onClick={() => onMove(':UNDO')}
            >
              <Undo2 size={15} />
              Undo last word
            </button>
          </div>
        </>
      )}
    </>
  )
}
const markNames = {
  correct: 'correct position',
  present: 'elsewhere in the word',
  absent: 'no unused match',
} as const
const markSymbols = { correct: '✓', present: '↔', absent: '−' } as const
function Deduction({ puzzle, board, onMove, locked }: ModeProps) {
  const target = TARGETS[puzzle.seed % TARGETS.length]
  const [draft, setDraft] = useDraft(board.entries.length)
  return (
    <>
      <p className={s.instruction}>
        Find the five-letter word in six guesses.
        {puzzle.hard
          ? ' Hard mode keeps all earlier letter evidence in play.'
          : ''}
      </p>
      <ol className={s.guesses} aria-label="Guess history">
        {Array.from({ length: 6 }, (_, n) => {
          const guess = board.entries[n]
          if (!guess)
            return (
              <li className={s.emptyGuess} aria-hidden="true" key={n}>
                {Array.from({ length: 5 }, (_, i) => (
                  <span key={i} />
                ))}
              </li>
            )
          const feedback = marks(guess, target)
          return (
            <li key={n} aria-label={'Guess ' + (n + 1) + ', ' + guess}>
              {[...guess].map((letter, i) => (
                <span key={i} className={s[feedback[i]]}>
                  <span aria-hidden="true">
                    {letter}
                    <small>{markSymbols[feedback[i]]}</small>
                  </span>
                  <span className={s.sr}>
                    {letter}, {markNames[feedback[i]]}
                  </span>
                </span>
              ))}
            </li>
          )
        })}
      </ol>
      <p className={s.legend}>✓ Correct position · ↔ Elsewhere · − No match</p>
      {board.lost && (
        <p>
          The word was <strong>{target}</strong>.
        </p>
      )}
      {!locked && (
        <WordField
          value={draft}
          setValue={setDraft}
          maxLength={5}
          label="Five-letter guess"
          action="Check guess"
          onSubmit={onMove}
        />
      )}
    </>
  )
}
function Wheel({ puzzle, board, onMove, locked }: ModeProps) {
  const wheel = WHEELS[puzzle.seed % WHEELS.length],
    outside = mix(
      [...wheel.pangram].filter((c) => c !== wheel.center),
      puzzle.seed,
    )
  const letters = [...outside.slice(0, 3), wheel.center, ...outside.slice(3)]
  const [draft, setDraft] = useDraft(board.entries.length)
  return (
    <>
      <p className={s.instruction}>
        Find three words, including one that uses all seven letters. Use at
        least four letters and include <strong>{wheel.center}</strong> each
        time. Letters may repeat.
      </p>
      <div className={s.wheel} role="group" aria-label="Letter wheel">
        {letters.map((c, i) =>
          locked ? (
            <span className={i === 3 ? s.center : ''} key={c}>
              {c}
            </span>
          ) : (
            <button
              type="button"
              key={c}
              className={i === 3 ? s.center : ''}
              aria-label={'Add ' + c + (i === 3 ? ', center letter' : '')}
              onClick={() => setDraft((draft + c).slice(0, 32))}
            >
              {c}
            </button>
          ),
        )}
      </div>
      {!locked && (
        <WordField
          value={draft}
          setValue={setDraft}
          label="Wheel word"
          action="Play word"
          onSubmit={onMove}
        />
      )}
      <WordList label="Found words" words={board.entries} />
    </>
  )
}
function Square({ puzzle, board, onMove, locked }: ModeProps) {
  const square = SQUARES[puzzle.seed % SQUARES.length]
  const clues = [
    ...square.across.map((text, i) => ({
      id: 'A' + (i + 1),
      label: 'Across ' + (i + 1),
      text,
      indices: [0, 1, 2].map((n) => i * 3 + n),
    })),
    ...square.down.map((text, i) => ({
      id: 'D' + (i + 1),
      label: 'Down ' + (i + 1),
      text,
      indices: [0, 1, 2].map((n) => n * 3 + i),
    })),
  ]
  const [choice, setChoice] = useState('A1')
  const open = clues.filter((c) => c.indices.some((n) => !board.cells[n]))
  const selected = open.find((c) => c.id === choice) ?? open[0]
  const [draft, setDraft] = useDraft(board.actions)
  return (
    <>
      <p className={s.instruction}>
        Solve the three across and three down clues. Each correct answer fills
        crossing letters.
      </p>
      <div className={s.squareLayout}>
        <div className={s.crossword} role="group" aria-label="Crossword grid">
          {board.cells.map((c, i) => (
            <span
              className={selected?.indices.includes(i) ? s.selectedCell : ''}
              key={i}
            >
              <span className={s.sr}>
                Row {Math.floor(i / 3) + 1}, column {(i % 3) + 1}:{' '}
                {c || 'blank'}
              </span>
              <small aria-hidden="true">
                {Math.floor(i / 3) + 1},{(i % 3) + 1}
              </small>
              <b aria-hidden="true">{c || '·'}</b>
            </span>
          ))}
        </div>
        <div className={s.clues}>
          {['Across', 'Down'].map((direction) => (
            <div key={direction}>
              <h3>{direction}</h3>
              <ol>
                {clues
                  .filter((c) => c.label.startsWith(direction))
                  .map((c) => (
                    <li key={c.id}>
                      {c.text}
                      {c.indices.every((n) => board.cells[n]) && (
                        <strong>
                          {' '}
                          · {c.indices.map((n) => board.cells[n]).join('')}
                        </strong>
                      )}
                    </li>
                  ))}
              </ol>
            </div>
          ))}
        </div>
      </div>
      {!locked && selected && (
        <>
          <label className={s.selectLabel}>
            Crossword clue
            <select
              value={selected.id}
              onChange={(event) => {
                setChoice(event.target.value)
                setDraft('')
              }}
            >
              {open.map((clue) => (
                <option key={clue.id} value={clue.id}>
                  {clue.label} · {clue.text}
                </option>
              ))}
            </select>
          </label>
          <WordField
            value={draft}
            setValue={setDraft}
            maxLength={3}
            label="Clue answer"
            action="Fill clue"
            onSubmit={(v) => onMove(selected.id + '=' + v)}
          />
        </>
      )}
    </>
  )
}
function Families({ puzzle, board, onMove, locked }: ModeProps) {
  const groups = GROUPS[puzzle.seed % GROUPS.length]
  const open = mix(
    groups.flatMap(([, ...items]) => items),
    puzzle.seed,
  ).filter(
    (w) =>
      !groups.some(
        (g) => board.entries.includes(g[0]) && g.slice(1).includes(w),
      ),
  )
  const [picked, setPicked] = useState<string[]>([])
  const selected = picked.filter((word) => open.includes(word))
  function toggle(word: string) {
    if (selected.includes(word)) setPicked(selected.filter((w) => w !== word))
    else if (selected.length < 4) setPicked([...selected, word])
  }
  return (
    <>
      <p className={s.instruction}>
        Choose four words with a common theme. Find all four families before the
        fourth mistake.
      </p>
      <div className={s.families}>
        {board.entries.map((name) => (
          <div key={name}>
            <strong>{name}</strong>
            <span>
              {groups
                .find((g) => g[0] === name)
                ?.slice(1)
                .join(' · ')}
            </span>
          </div>
        ))}
      </div>
      {open.length > 0 && (
        <div role="group" aria-label="Unsolved words" className={s.groupTiles}>
          {open.map((word) =>
            locked ? (
              <span key={word}>{word}</span>
            ) : (
              <button
                type="button"
                key={word}
                aria-pressed={selected.includes(word)}
                disabled={selected.length === 4 && !selected.includes(word)}
                onClick={() => toggle(word)}
              >
                {word}
              </button>
            ),
          )}
        </div>
      )}
      <p className={s.legend}>
        {board.entries.length} of 4 families solved · {board.mistakes} of 4
        mistakes
      </p>
      {!locked && (
        <div className={s.actions}>
          <button
            className={s.primary}
            disabled={selected.length !== 4}
            onClick={() => onMove(selected.join(','))}
          >
            Check family
          </button>
          <button disabled={!selected.length} onClick={() => setPicked([])}>
            Clear selection
          </button>
          <span>{selected.length} selected</span>
        </div>
      )}
    </>
  )
}
function Cipher({ puzzle, board, onMove, locked }: ModeProps) {
  const { code } = cipherText(puzzle),
    letters = [...new Set(code.replaceAll(' ', ''))].sort()
  const [selected, setSelected] = useState(letters[0])
  const [draft, setDraft] = useDraft(board.actions)
  return (
    <>
      <p className={s.instruction}>
        Decode the phrase. Assign one replacement to each encoded letter. Its
        repeated appearances change together.
      </p>
      <div className={s.phrase} role="group" aria-label="Encoded phrase">
        {code.split(' ').map((word, i) => (
          <div key={i}>
            {[...word].map((c, j) => (
              <span key={j}>
                <small>{c}</small>
                <b>{board.mapping[c] || '_'}</b>
              </span>
            ))}
          </div>
        ))}
      </div>
      <p className={s.legend}>Encoded letters above · Your letters below</p>
      {!locked && (
        <>
          <label className={s.selectLabel}>
            Encoded letter
            <select
              value={selected}
              onChange={(event) => {
                setSelected(event.target.value)
                setDraft('')
              }}
            >
              {letters.map((c) => (
                <option key={c} value={c}>
                  {c}
                  {board.mapping[c] ? ' → ' + board.mapping[c] : ''}
                </option>
              ))}
            </select>
          </label>
          <WordField
            value={draft}
            setValue={setDraft}
            maxLength={1}
            label="Replacement letter"
            action="Set letter"
            onSubmit={(v) => onMove(selected + '=' + v)}
          />
          <div className={s.actions}>
            <button
              disabled={!board.mapping[selected]}
              onClick={() => onMove(selected + '=')}
            >
              Clear assignment
            </button>
          </div>
        </>
      )}
      <WordList
        label="Current assignments"
        words={letters
          .filter((c) => board.mapping[c])
          .map((c) => c + ' → ' + board.mapping[c])}
      />
    </>
  )
}
function neighbors(a: number, b: number) {
  return (
    Math.abs(Math.floor(a / 3) - Math.floor(b / 3)) <= 1 &&
    Math.abs((a % 3) - (b % 3)) <= 1
  )
}
function Trail({ puzzle, board, onMove, locked }: ModeProps) {
  const letters = GRIDS[puzzle.seed % GRIDS.length]
  const [trail, setTrail] = useState<{ turn: number; path: number[] }>({
    turn: board.actions,
    path: [],
  })
  const [draft, setDraft] = useDraft(board.entries.length)
  const [notice, setNotice] = useState('')
  const path = trail.turn === board.actions ? trail.path : []
  const word = path.map((i) => letters[i]).join('')
  function append(index: number, report: boolean) {
    if (locked) return
    if (path.includes(index)) {
      if (report) setNotice('Each tile can be used once per word.')
      return
    }
    if (path.length && !neighbors(path[path.length - 1], index)) {
      if (report) setNotice('Choose a neighboring tile, including diagonals.')
      return
    }
    setNotice('')
    setTrail((current) => {
      const prior = current.turn === board.actions ? current.path : []
      if (
        prior.includes(index) ||
        (prior.length && !neighbors(prior[prior.length - 1], index))
      )
        return current
      return { turn: board.actions, path: [...prior, index] }
    })
  }
  function tileAt(event: PointerEvent<HTMLDivElement>) {
    const node = document
      .elementFromPoint(event.clientX, event.clientY)
      ?.closest<HTMLElement>('[data-trail-tile]')
    return node && event.currentTarget.contains(node)
      ? Number(node.dataset.trailTile)
      : -1
  }
  return (
    <>
      <p className={s.instruction}>
        Find four different words of three or more letters. Tap or drag through
        neighboring tiles in any direction, using each tile once per word. You
        can also type a word.
      </p>
      <div
        className={s.trailPad}
        role="group"
        aria-label="Letter trail grid"
        onPointerDown={(event) => {
          if (locked || !event.isPrimary || event.button !== 0) return
          const index = tileAt(event)
          if (index < 0) return
          event.currentTarget.setPointerCapture(event.pointerId)
          append(index, true)
        }}
        onPointerMove={(event) => {
          if (
            !locked &&
            event.isPrimary &&
            event.currentTarget.hasPointerCapture(event.pointerId)
          ) {
            const index = tileAt(event)
            if (index >= 0) append(index, false)
          }
        }}
      >
        {letters.map((letter, i) =>
          locked ? (
            <span key={i}>{letter}</span>
          ) : (
            <button
              type="button"
              key={i}
              data-trail-tile={i}
              aria-pressed={path.includes(i)}
              aria-label={
                letter +
                ', row ' +
                (Math.floor(i / 3) + 1) +
                ', column ' +
                ((i % 3) + 1)
              }
              onClick={(event) => {
                if (event.detail === 0) append(i, true)
              }}
            >
              {letter}
              {path.includes(i) && (
                <small aria-hidden="true">{path.indexOf(i) + 1}</small>
              )}
            </button>
          ),
        )}
      </div>
      {!locked && (
        <>
          <p className={s.trailWord} aria-live="polite">
            Your trail <strong>{word || '—'}</strong>
          </p>
          <div className={s.actions}>
            <button
              className={s.primary}
              disabled={path.length < 3}
              onClick={() => {
                setNotice('')
                onMove(word)
              }}
            >
              Play trail
            </button>
            <button
              disabled={!path.length}
              onClick={() => {
                setNotice('')
                setTrail({ turn: board.actions, path: path.slice(0, -1) })
              }}
            >
              Undo tile
            </button>
            <button
              disabled={!path.length}
              onClick={() => {
                setNotice('')
                setTrail({ turn: board.actions, path: [] })
              }}
            >
              Clear trail
            </button>
          </div>
          {notice && (
            <p className={s.legend} role="status">
              {notice}
            </p>
          )}
          <WordField
            value={draft}
            setValue={setDraft}
            maxLength={9}
            label="Trace word"
            action="Play word"
            onSubmit={onMove}
          />
        </>
      )}
      <WordList label="Found words" words={board.entries} />
    </>
  )
}
function Domino({ puzzle, board, onMove, locked }: ModeProps) {
  const tiles = mix(DOMINOES[puzzle.seed % DOMINOES.length], puzzle.seed)
  const next = board.entries.at(-1)?.at(-1)
  return (
    <>
      <p className={s.instruction}>
        Use every word once. The last letter of one tile must match the first
        letter of the next.
      </p>
      <WordList label="Domino chain" words={board.entries} />
      <p className={s.status}>
        {next ? 'Next tile starts with ' + next : 'Choose a starting tile.'}
      </p>
      <div
        className={s.dominoes}
        role="group"
        aria-label="Remaining word tiles"
      >
        {tiles
          .filter((word) => !board.entries.includes(word))
          .map((word) =>
            locked ? (
              <span key={word}>{word}</span>
            ) : (
              <button
                key={word}
                type="button"
                disabled={!!next && next !== word[0]}
                onClick={() => onMove(word)}
              >
                {word}
              </button>
            ),
          )}
      </div>
      {!locked && (
        <div className={s.actions}>
          <button
            disabled={!board.entries.length}
            onClick={() => onMove('UNDO')}
          >
            <Undo2 size={15} />
            Undo last tile
          </button>
        </div>
      )}
    </>
  )
}
function Review({ puzzle, board, onMove, locked }: ModeProps) {
  const cards = puzzle.cards ?? [],
    card = cards[board.step]
  const [draft, setDraft] = useDraft(board.actions)
  return (
    <>
      {card && (
        <>
          <p className={s.legend}>
            Card {board.step + 1} of {cards.length}
          </p>
          <p className={s.reviewClue}>{card.clue}</p>
          {!locked && (
            <WordField
              value={draft}
              setValue={setDraft}
              label="Card answer"
              action="Check answer"
              onSubmit={onMove}
            />
          )}
        </>
      )}
      {board.step > 0 && (
        <div className={s.wordList}>
          <h3>Answered cards</h3>
          <dl className={s.answers}>
            {cards.slice(0, board.step).map((c) => (
              <div key={c.clue}>
                <dt>{c.clue}</dt>
                <dd>{c.answer}</dd>
              </div>
            ))}
          </dl>
        </div>
      )}
    </>
  )
}
const modes = {
  ladder: Ladder,
  deduction: Deduction,
  wheel: Wheel,
  square: Square,
  groups: Families,
  cipher: Cipher,
  grid: Trail,
  domino: Domino,
  review: Review,
}
export function WordplayBoard({
  puzzle,
  board,
  onMove,
  readOnly = false,
}: BoardProps) {
  const id = useId()
  const locked = readOnly || board.won || board.lost
  const BoardView = modes[puzzle.mode]
  const name =
    puzzle.mode === 'review' ? 'Correction cards' : MODES[puzzle.mode][0]
  return (
    <section className={s.board} aria-labelledby={id}>
      <header className={s.boardHead}>
        <h2 id={id}>{name}</h2>
        {(board.won || board.lost || readOnly) && (
          <span>
            {board.won ? 'Solved' : board.lost ? 'Finished' : 'Replay'}
          </span>
        )}
      </header>
      <div className={s.boardBody}>
        <BoardView
          key={JSON.stringify(puzzle)}
          puzzle={puzzle}
          board={board}
          onMove={onMove}
          locked={locked}
        />
        <div role="status" aria-atomic="true">
          {board.note && <p className={s.feedback}>{board.note}</p>}
        </div>
      </div>
    </section>
  )
}
