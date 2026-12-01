-- Weekly records and their previous-week comparisons narrow scores by UTC time.
CREATE INDEX IF NOT EXISTS idx_leaderboards_created_game
  ON public.leaderboards (created_at, game_id);
