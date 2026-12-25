import type { Movement } from '../demo'
import { barbell, flatBench } from '../equipment'
import { both, mix, sit, v } from '../poses'
import { barIn } from './shared'

/** Forearms lie on the thighs and only the hands move, over the edge of the knees. */
function wristCurl(id: string, palms: 'up' | 'down'): Movement {
  const up = palms === 'up'
  return {
    id,
    view: { turn: 48, tilt: 16 },
    tempo: { out: 1, squeeze: 0.45, back: 1.3 },
    build() {
      // Palms up, the bar may roll down towards the fingers at the bottom.
      const roll = (k: number) => (up ? mix(0.022, 0, k) : 0)
      const held = barIn(barbell({ radius: 0.085, length: 1.05, collar: 0.33 }), 0.014, roll)
      return {
        ...held,
        props: [...held.props, flatBench({ top: 0.44, from: -0.86, to: 0.16 })],
        pose: (k) => ({
          ...sit(0.44, 40, { foot: 0.4, apart: 0.16 }),
          spine: { bend: 10 },
          shoulders: { forward: 6 },
          hands: both((s) => ({
            upper: v(-s * 0.2, -0.66, -0.72),
            lower: v(-s * 0.05, -0.04, 1),
            thumb: v(up ? s : -s, 0, 0),
            flex: up ? mix(-42, 46, k) : mix(44, -46, k),
            radius: 0.014,
            roll: roll(k),
          })),
        }),
      }
    },
  }
}

export const forearms: Movement[] = [wristCurl('reverse-wrist-curl', 'down'), wristCurl('seated-wrist-curl', 'up')]
