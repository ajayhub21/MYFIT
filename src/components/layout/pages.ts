import type { IconName } from '../ui/Icon'

export const pages: { to: string; label: string; icon: IconName }[] = [
  { to: '/', label: 'Dashboard', icon: 'home' },
  { to: '/workouts', label: 'Workouts', icon: 'dumbbell' },
  { to: '/calendar', label: 'Calendar', icon: 'calendar' },
  { to: '/meals', label: 'Meal Plan', icon: 'bowl' },
  { to: '/progress', label: 'Progress', icon: 'chart' },
]
