import type { ShelfGame, ShelfRules } from '@/lib/collections'
import styles from './collections.module.css'

export function CollectionRules({
  rules,
  games,
  onChange,
}: {
  rules: ShelfRules
  games: ShelfGame[]
  onChange: (rules: ShelfRules) => void
}) {
  const categories = [...new Set(games.map((game) => game.category))].sort()
  return (
    <div className={styles.rules}>
      <label>
        Category
        <select
          aria-label="Category"
          value={rules.category ?? ''}
          onChange={(e) =>
            onChange({ ...rules, category: e.target.value || undefined })
          }
        >
          <option value="">Any category</option>
          {categories.map((category) => (
            <option key={category}>{category}</option>
          ))}
        </select>
      </label>
      <label>
        Mood
        <select
          aria-label="Mood"
          value={rules.mood ?? ''}
          onChange={(e) =>
            onChange({
              ...rules,
              mood: (e.target.value as ShelfRules['mood']) || undefined,
            })
          }
        >
          <option value="">Any mood</option>
          {['Relaxed', 'Focused', 'Energetic'].map((mood) => (
            <option key={mood}>{mood}</option>
          ))}
        </select>
      </label>
      <label>
        Round length
        <select
          aria-label="Round length"
          value={rules.maxMinutes ?? ''}
          onChange={(e) =>
            onChange({
              ...rules,
              maxMinutes: Number(e.target.value) || undefined,
            })
          }
        >
          <option value="">Any length</option>
          {[3, 5, 10, 15].map((n) => (
            <option key={n} value={n}>
              Up to {n} min
            </option>
          ))}
        </select>
      </label>
      <label className={styles.check}>
        <input
          type="checkbox"
          checked={!!rules.touch}
          onChange={(e) =>
            onChange({ ...rules, touch: e.target.checked || undefined })
          }
        />
        Touch friendly
      </label>
      <label className={styles.check}>
        <input
          type="checkbox"
          checked={!!rules.unplayed}
          onChange={(e) =>
            onChange({ ...rules, unplayed: e.target.checked || undefined })
          }
        />
        Unplayed only
      </label>
    </div>
  )
}
