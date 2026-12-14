export const PLACEMENT_POINTS = {
  first: 50,
  second: 30,
  third: 20,
  otherFinish: 10,
  draw: 25,
  forfeit: 0,
} as const;

export const BONUS_POINTS = {
  personalBest: 25,
  firstWinOfDay: 25,
  consecutiveWin: 5,
  maxWinStreakBonus: 25,
  soloDailyCap: 500,
} as const;

/**
 * Base multiplayer placement points from the PRD.
 * Solo scoring and bonuses are calculated by separate trusted operations.
 */
export function pointsForPlacement(
  placement: number,
  totalPlayers: number,
  isDraw = false,
): number {
  if (totalPlayers < 2 || placement < 1 || placement > totalPlayers) {
    return PLACEMENT_POINTS.forfeit;
  }

  if (isDraw) return PLACEMENT_POINTS.draw;
  if (placement === 1) return PLACEMENT_POINTS.first;
  if (placement === 2) return PLACEMENT_POINTS.second;
  if (placement === 3) return PLACEMENT_POINTS.third;
  return PLACEMENT_POINTS.otherFinish;
}
