/** Every muscle the 3D athlete can light up. The ids match the masks painted in scripts/muscles.py. */
export const muscleNames = {
  chestUpper: 'Upper chest',
  chest: 'Chest',
  deltFront: 'Front delts',
  deltSide: 'Side delts',
  deltRear: 'Rear delts',
  biceps: 'Biceps',
  triceps: 'Triceps',
  forearmInner: 'Forearm flexors',
  forearmOuter: 'Forearm extensors',
  trapsUpper: 'Traps',
  upperBack: 'Upper back',
  lats: 'Lats',
  lowerBack: 'Lower back',
  abs: 'Abs',
  obliques: 'Obliques',
  glutes: 'Glutes',
  quads: 'Quads',
  hamstrings: 'Hamstrings',
  adductors: 'Inner thighs',
  calves: 'Calves',
} as const

export type MuscleId = keyof typeof muscleNames
