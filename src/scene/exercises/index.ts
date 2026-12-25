import { exercises } from '../../data/exercises'
import type { Demo, Movement } from '../demo'
import { back } from './back'
import { biceps } from './biceps'
import { chest } from './chest'
import { forearms } from './forearms'
import { legs } from './legs'
import { recovery } from './recovery'
import { shoulders } from './shoulders'
import { triceps } from './triceps'

const movements: Movement[] = [...chest, ...triceps, ...back, ...biceps, ...legs, ...shoulders, ...forearms, ...recovery]

function lit(movement: Movement): Demo {
  const guide = exercises.get(movement.id)
  if (!guide) throw new Error(`${movement.id} is missing from the exercise library`)
  const { primary, secondary, side } = guide
  return { ...movement, primary, secondary, side }
}

export const demos: ReadonlyMap<string, Demo> = new Map(movements.map((movement) => [movement.id, lit(movement)]))
