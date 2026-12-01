import type { GameMetadata } from '@/types/game'

// Older catalog rows reference the original bundled thumbnails or the shared fallback.
const illustratedGames = new Set([
  '2048', 'asteroid-sweeper', 'breakout', 'coffee-connections', 'cup-stack',
  'drift-king-2d', 'dungeon-crawler-miner', 'endless-highway-rider', 'flappy-bird',
  'flappy-dragon', 'gravity-flip-grappler', 'hexagon-match-3', 'infinite-runner',
  'maze-runner-3d', 'memory-match', 'minesweeper-quantum', 'mini-golf-course',
  'neon-hoverboard-rider', 'neon-pong-pvp', 'neon-snake', 'pastry-blocks',
  'penalty-shootout-pro', 'pixel-ninja-dash', 'platform-jumper', 'retro-hoops',
  'snake', 'space-shooter', 'sudoku-zen', 'sugar-orbit', 'tower-defense-lite',
  'word-scramble-rush',
])

export function gameCoverUrl({ slug, thumbnailUrl }: Pick<GameMetadata, 'slug' | 'thumbnailUrl'>) {
  const originalThumbnail = `/games/${slug}/thumbnail`
  const bundled = thumbnailUrl === '/games/placeholder.svg' ||
    thumbnailUrl === `${originalThumbnail}.png` || thumbnailUrl === `${originalThumbnail}.svg`
  return bundled && illustratedGames.has(slug) ? `/art/covers/${slug}.webp` : thumbnailUrl
}
