import { type JointName } from './body'
import { armSwing, chestHeight, elbow, forearm, handGap, handHeight, handOverElbow, handToBody, hip, hipOverKnee, knee, kneeGap, type Measure, sway, trunk, unevenArms, unevenHands, upperArm } from './measure'

/**
 * What the camera check looks at, exercise by exercise. The limits come from the 3D demonstrations,
 * which are themselves measured against published technique (src/scene/exercises/form.test.ts), with
 * room for the tracker's own error. judge.test.ts films every demonstration from around the right
 * spot: good form has to pass, and each deliberate mistake has to be noticed.
 */
export interface FormRule {
  id: string
  /** Measured at the start position, at the end position, or over the whole repetition. */
  when: 'start' | 'end' | 'least' | 'most' | 'spread'
  measure: Measure
  atLeast?: number
  atMost?: number
  /** Shown when it went well. Rules without it only speak up about a problem. */
  good?: string
  problem: string
  advice: string
}

export interface FilmGuide {
  /** Where the phone stands, in degrees around the body: 0 in front, 90 to the side, 180 behind. */
  view: number
  /** Rises from the start position to the end position of the lift. */
  signal: Measure
  /** The smallest movement of the signal that can be a repetition. */
  least: number
  /** Joints that must be in the picture. */
  needs: readonly JointName[]
  /** The half of the repetition in which the weight comes down. Left out where the pace says little. */
  lowering?: 'out' | 'back'
  rules: readonly FormRule[]
}

const minus = (measure: Measure): Measure => (frame) => -measure(frame)
const bent = (measure: Measure): Measure => (frame) => 180 - measure(frame)
const eitherLeg = (measure: Measure): Measure => (frame) => Math.min(measure({ ...frame, side: 'L' }), measure({ ...frame, side: 'R' }))

const ARM = ['shoulder', 'elbow', 'wrist'] as const
const LEG = ['hip', 'knee', 'ankle'] as const

const steady = (atMost: number, good: string, problem: string, advice: string): FormRule => ({ id: 'body', when: 'spread', measure: sway, atMost, good, problem, advice })

/* ------------------------------------------------------------------ chest */

const benchPress: FilmGuide = {
  view: 50,
  signal: minus(handHeight),
  least: 0.25,
  needs: ARM,
  lowering: 'out',
  rules: [
    { id: 'depth', when: 'end', measure: handHeight, atMost: 0.45, good: 'The bar comes down to your chest.', problem: 'The bar stops well above your chest', advice: 'Lower it until it touches lightly, with a weight you can control.' },
    { id: 'top', when: 'start', measure: elbow, atLeast: 150, good: 'You press until your arms are straight.', problem: 'Your arms stay bent at the top', advice: 'Press all the way up before the next one.' },
    { id: 'hips', when: 'spread', measure: chestHeight, atMost: 0.28, problem: 'Your hips lift off the bench', advice: 'Keep them down, and use less weight if that is hard.' },
  ],
}

const inclinePress: FilmGuide = {
  view: 40,
  signal: minus(handHeight),
  least: 0.25,
  needs: ARM,
  lowering: 'out',
  rules: [
    { id: 'depth', when: 'end', measure: handHeight, atMost: 0.45, good: 'The dumbbells come down beside your chest.', problem: 'The dumbbells stop too high', advice: 'Lower them until you feel a light stretch in your chest.' },
    { id: 'top', when: 'start', measure: elbow, atLeast: 148, good: 'You press until your arms are straight.', problem: 'Your arms stay bent at the top', advice: 'Press all the way up.' },
    { id: 'forearms', when: 'end', measure: forearm, atMost: 22, good: 'Your elbows stay under your wrists.', problem: 'Your forearms tip over at the bottom', advice: 'Keep your wrists above your elbows.' },
  ],
}

const inclineFly: FilmGuide = {
  view: 15,
  signal: handGap,
  least: 1.2,
  needs: ARM,
  lowering: 'out',
  rules: [
    { id: 'depth', when: 'end', measure: handHeight, atMost: 0.35, good: 'You open until the dumbbells are about level with your shoulders.', problem: 'The dumbbells stop too high', advice: 'Open your arms until they are level with your shoulders.' },
    { id: 'deep', when: 'end', measure: handHeight, atLeast: -0.2, problem: 'The dumbbells drop below your shoulders', advice: 'Stop at shoulder level to protect your shoulders.' },
    { id: 'elbows', when: 'end', measure: elbow, atLeast: 132, good: 'Your elbows keep a soft bend.', problem: 'Your elbows bend as you open, which turns it into a press', advice: 'Keep one slight bend all the way.' },
  ],
}

const pullover: FilmGuide = {
  view: 90,
  signal: bent(upperArm),
  least: 20,
  needs: ARM,
  lowering: 'out',
  rules: [
    { id: 'depth', when: 'end', measure: upperArm, atMost: 122, good: 'Your arms go back until they are nearly in line with your body.', problem: 'Your arms stop too early on the way back', advice: 'Lower the dumbbell until your upper arms are in line with your body.' },
    { id: 'elbows', when: 'spread', measure: elbow, atMost: 32, good: 'Your elbows keep the same soft bend.', problem: 'Your elbows bend more as you go back', advice: 'Keep one slight bend all the way.' },
  ],
}

const machineFly: FilmGuide = {
  view: 0,
  signal: minus(handGap),
  least: 0.45,
  needs: ARM,
  lowering: 'back',
  rules: [
    { id: 'squeeze', when: 'end', measure: handGap, atMost: 1.3, good: 'Your hands meet in front of your chest.', problem: 'Your hands stop before they meet', advice: 'Bring the handles together and squeeze.' },
    { id: 'elbows', when: 'start', measure: elbow, atLeast: 156, good: 'Your elbows keep a soft bend.', problem: 'Your elbows bend a lot when you open', advice: 'Keep one slight bend all the way.' },
  ],
}

/* ---------------------------------------------------------------- triceps */

const straightArm = (good: string, problem: string, advice: string, atLeast = 152): FormRule => ({ id: 'straight', when: 'end', measure: elbow, atLeast, good, problem, advice })

const overheadExtension: FilmGuide = {
  view: 90,
  signal: elbow,
  least: 35,
  needs: ARM,
  lowering: 'back',
  rules: [
    straightArm('You straighten your arms fully.', 'Your arms stay bent at the top', 'Push the rope up until they are straight.'),
    { id: 'fold', when: 'start', measure: elbow, atMost: 88, good: 'Your forearms fold all the way back.', problem: 'You come down only part of the way', advice: 'Lower until your forearms are close to your upper arms.' },
    { id: 'still', when: 'spread', measure: upperArm, atMost: 24, good: 'Your upper arms stay still.', problem: 'Your upper arms move with the weight', advice: 'Keep your elbows high and let only your forearms move.' },
  ],
}

const kickback: FilmGuide = {
  view: 90,
  signal: elbow,
  least: 30,
  needs: ARM,
  lowering: 'back',
  rules: [
    straightArm('You straighten your arm fully.', 'Your arm stays bent at the back', 'Push the dumbbell back until your arm is straight.', 155),
    { id: 'level', when: 'least', measure: upperArm, atLeast: 60, good: 'Your upper arm stays level with the floor.', problem: 'Your elbow drops', advice: 'Lift it until your upper arm is level with your back, and keep it there.' },
  ],
}

const pushdown: FilmGuide = {
  view: 75,
  signal: elbow,
  least: 35,
  needs: ARM,
  lowering: 'back',
  rules: [
    straightArm('You push down until your arms are straight.', 'Your arms stay bent at the bottom', 'Push all the way down.'),
    { id: 'high', when: 'start', measure: elbow, atMost: 100, good: 'Your forearms come up high before each push.', problem: 'You start each push too low', advice: 'Let your forearms rise until they are close to your upper arms.' },
    { id: 'still', when: 'spread', measure: armSwing, atMost: 22, good: 'Your elbows stay by your sides.', problem: 'Your elbows move forward and back', advice: 'Pin them to your sides.' },
    steady(9, 'Your body stays still.', 'You lean into the push', 'Stand still and use a lighter weight.'),
  ],
}

/* ------------------------------------------------------------------- back */

const stretch = (advice: string, atLeast = 146): FormRule => ({ id: 'stretch', when: 'start', measure: elbow, atLeast, good: 'You start each rep with a full stretch.', problem: 'Your arms stay bent at the start', advice })

const pulldown: Omit<FilmGuide, 'view' | 'rules'> = { signal: minus(handHeight), least: 0.35, needs: ARM, lowering: 'back' }
const toChest: FormRule = { id: 'depth', when: 'end', measure: handHeight, atMost: 0.2, good: 'You pull down to your upper chest.', problem: 'You stop too high', advice: 'Pull down until the bar reaches your upper chest.' }

const widePulldown: FilmGuide = {
  ...pulldown,
  view: 180,
  rules: [
    toChest,
    stretch('Let the bar rise until they are straight.'),
    { id: 'even', when: 'end', measure: unevenHands, atMost: 0.24, good: 'Both arms pull evenly.', problem: 'One side pulls lower than the other', advice: 'Pull with both arms equally.' },
  ],
}

const closePulldown: FilmGuide = {
  ...pulldown,
  view: 75,
  rules: [
    toChest,
    stretch('Let the handle rise until they are straight.'),
    { id: 'lean', when: 'most', measure: trunk, atMost: 38, good: 'You lean back only a little.', problem: 'You lean far back', advice: 'Sit tall, chest up, and use a lighter weight.' },
  ],
}

const row = (view: number, pull: Pick<FormRule, 'measure' | 'atMost'>, ...others: readonly FormRule[]): FilmGuide => ({
  view,
  signal: bent(elbow),
  least: 28,
  needs: ARM,
  lowering: 'back',
  rules: [
    { id: 'pull', when: 'end', ...pull, good: 'You pull all the way in.', problem: 'You stop before the weight reaches your body', advice: 'Pull until your elbow passes your back.' },
    stretch('Let the weight pull your arms straight before the next rep.', 150),
    ...others,
  ],
})
/** From the side, the hand can be seen reaching the body. */
const handsIn = { measure: handToBody, atMost: 0.42 }

const straightArmPulldown: FilmGuide = {
  view: 75,
  signal: bent(upperArm),
  least: 30,
  needs: ARM,
  lowering: 'back',
  rules: [
    { id: 'depth', when: 'end', measure: upperArm, atMost: 24, good: 'You sweep the bar down to your thighs.', problem: 'The bar stops before your thighs', advice: 'Sweep it down until your arms are by your sides.' },
    { id: 'elbows', when: 'least', measure: elbow, atLeast: 128, good: 'Your arms stay long.', problem: 'Your elbows bend as you pull', advice: 'Keep one slight bend and move from your shoulders.' },
    { id: 'high', when: 'start', measure: upperArm, atLeast: 90, good: 'You let the bar rise high for a full stretch.', problem: 'You start each rep too low', advice: 'Let the bar rise until your arms are in line with your ears.' },
    steady(11, 'Your body stays still.', 'You stand up as you pull', 'Keep the same forward lean for the whole set.'),
  ],
}

/* ----------------------------------------------------------------- biceps */

const curlRules = (still: FormRule): FormRule[] => [
  { id: 'top', when: 'end', measure: forearm, atMost: 38, good: 'You curl until your forearm is upright.', problem: 'You stop too early at the top', advice: 'Curl until your forearm points up.' },
  { id: 'straight', when: 'start', measure: elbow, atLeast: 145, good: 'Your arm straightens at the bottom.', problem: 'You turn round before your arm is straight', advice: 'Lower all the way down.' },
  still,
]

const curl: FilmGuide = {
  view: 75,
  signal: bent(elbow),
  least: 35,
  needs: ARM,
  lowering: 'back',
  rules: [
    ...curlRules({ id: 'still', when: 'most', measure: upperArm, atMost: 42, good: 'Your elbow stays by your side.', problem: 'Your elbow swings forward', advice: 'Keep it close to your ribs.' }),
    steady(9, 'Your back stays still.', 'You swing your back to lift the weight', 'Stand still and use a lighter weight.'),
  ],
}

const preacher: FilmGuide = {
  ...curl,
  view: 85,
  rules: curlRules({ id: 'still', when: 'spread', measure: armSwing, atMost: 16, good: 'Your arms stay on the pad.', problem: 'Your elbows lift off the pad', advice: 'Keep the backs of your arms down for the whole set.' }),
}

/* ------------------------------------------------------------------- legs */

const squat: FilmGuide = {
  view: 45,
  signal: minus(hipOverKnee),
  least: 0.25,
  needs: LEG,
  lowering: 'out',
  rules: [
    { id: 'depth', when: 'end', measure: hipOverKnee, atMost: 0.25, good: 'Your hips go down to about knee height.', problem: 'You stop before your hips reach knee height', advice: 'Go a little lower, with a weight you can control.' },
    { id: 'knees', when: 'end', measure: kneeGap, atLeast: 0.8, good: 'Your knees stay in line with your feet.', problem: 'Your knees fall inwards', advice: 'Push them out over your toes.' },
    { id: 'chest', when: 'most', measure: trunk, atMost: 45, good: 'Your chest stays up.', problem: 'You lean far forward', advice: 'Keep your chest up and bend your knees and hips together.' },
  ],
}

const legPress: FilmGuide = {
  view: 75,
  signal: bent(knee),
  least: 25,
  needs: LEG,
  lowering: 'out',
  rules: [
    { id: 'depth', when: 'end', measure: knee, atMost: 88, good: 'You go down until your knees are well bent.', problem: 'You go down only part of the way', advice: 'Lower the plate further while your hips stay on the seat.' },
    { id: 'top', when: 'start', measure: knee, atLeast: 138, good: 'You push back up nearly all the way.', problem: 'You turn round before your legs are nearly straight', advice: 'Push further up, without locking your knees hard.' },
  ],
}

const legExtension: FilmGuide = {
  view: 75,
  signal: knee,
  least: 30,
  needs: LEG,
  lowering: 'back',
  rules: [
    { id: 'straight', when: 'end', measure: knee, atLeast: 152, good: 'Your legs straighten fully.', problem: 'Your legs stay bent at the top', advice: 'Lift until they are straight and hold for a moment.' },
    { id: 'low', when: 'start', measure: knee, atMost: 112, good: 'You lower all the way.', problem: 'You lower only part of the way', advice: 'Let your feet come back under your knees.' },
    steady(9, 'You sit still.', 'Your body rocks', 'Hold the handles and use a lighter weight.'),
  ],
}

const legCurl: FilmGuide = {
  view: 85,
  signal: bent(knee),
  least: 30,
  needs: LEG,
  lowering: 'back',
  rules: [
    { id: 'curl', when: 'end', measure: knee, atMost: 108, good: 'You curl your heels close to your body.', problem: 'Your heels stop too early', advice: 'Curl them further towards your hips.' },
    { id: 'straight', when: 'start', measure: knee, atLeast: 146, good: 'You lower until your legs are nearly straight.', problem: 'You lower only part of the way', advice: 'Lower until your legs are almost straight.' },
    { id: 'hips', when: 'spread', measure: hip, atMost: 18, good: 'Your hips stay on the bench.', problem: 'Your hips lift off the bench', advice: 'Press them down and use a lighter weight.' },
  ],
}

const lunge: FilmGuide = {
  view: 60,
  signal: minus(eitherLeg(hipOverKnee)),
  least: 0.3,
  needs: LEG,
  rules: [
    { id: 'depth', when: 'end', measure: eitherLeg(hipOverKnee), atMost: 0.35, good: 'You sink until your front thigh is about level.', problem: 'You stop too high', advice: 'Sink until your back knee almost touches the floor.' },
    { id: 'upright', when: 'end', measure: trunk, atMost: 20, good: 'Your upper body stays upright.', problem: 'Your upper body leans forward', advice: 'Keep your chest up.' },
  ],
}

/* -------------------------------------------------------------- shoulders */

const shoulderPress: FilmGuide = {
  view: 30,
  signal: handHeight,
  least: 0.25,
  needs: ARM,
  lowering: 'back',
  rules: [
    { id: 'straight', when: 'end', measure: elbow, atLeast: 146, good: 'You press until your arms are straight.', problem: 'Your arms stay bent at the top', advice: 'Press all the way up.' },
    { id: 'depth', when: 'start', measure: handHeight, atMost: 0.45, good: 'You lower all the way to your shoulders.', problem: 'You turn round before the dumbbells reach your shoulders', advice: 'Lower them until they are beside your shoulders.' },
    { id: 'forearms', when: 'start', measure: forearm, atMost: 20, good: 'Your elbows stay under your wrists.', problem: 'Your forearms tip over at the bottom', advice: 'Keep your wrists above your elbows.' },
  ],
}

const raiseRules: FormRule[] = [
  { id: 'height', when: 'end', measure: upperArm, atLeast: 70, good: 'You raise your arms to shoulder height.', problem: 'You stop below shoulder height', advice: 'Raise until your elbows are level with your shoulders.' },
  { id: 'high', when: 'end', measure: upperArm, atMost: 110, problem: 'You raise your arms above your shoulders', advice: 'Stop when your elbows are level with your shoulders.' },
  { id: 'elbows', when: 'least', measure: elbow, atLeast: 142, good: 'Your elbows keep a soft bend.', problem: 'Your elbows bend a lot', advice: 'Keep your arms long, with only a slight bend.' },
]
const handsLow: FormRule = { id: 'hands', when: 'end', measure: handOverElbow, atMost: 0.26, good: 'Your hands stay no higher than your elbows.', problem: 'Your hands go higher than your elbows', advice: 'Lead the movement with your elbows.' }
const even: FormRule = { id: 'even', when: 'end', measure: unevenArms, atMost: 22, good: 'Both arms reach the same height.', problem: 'One arm goes higher than the other', advice: 'Raise both arms together.' }

const raise = (...rules: FormRule[]): FilmGuide => ({ view: 0, signal: upperArm, least: 28, needs: ARM, lowering: 'back', rules: [...raiseRules, ...rules] })

const facePull: FilmGuide = {
  view: 45,
  signal: bent(elbow),
  least: 28,
  needs: ARM,
  rules: [
    { id: 'pull', when: 'end', measure: elbow, atMost: 64, good: 'You pull until your hands are beside your head.', problem: 'You stop before your hands reach your face', advice: 'Pull until they are beside your ears.' },
    { id: 'level', when: 'end', measure: upperArm, atLeast: 66, good: 'Your elbows stay high.', problem: 'Your elbows drop', advice: 'Keep them level with your shoulders.' },
    stretch('Let the rope pull your arms straight before the next rep.', 150),
    steady(12, 'Your body stays still.', 'You lean back to pull', 'Stand still and use a lighter weight.'),
  ],
}

/**
 * The camera often misses these from where the phone stands: elbows that bend straight towards it,
 * and a small lean seen at an angle. So they are only mentioned when it does see them.
 */
const withoutPraise = (id: string, guide: FilmGuide): FilmGuide => ({ ...guide, rules: guide.rules.map((rule) => (rule.id === id ? { ...rule, good: undefined } : rule)) })

/** Where the phone stands, in words that fit after "Stand your phone". */
export function placeOf(view: number): string {
  if (view < 23) return 'straight in front of you'
  if (view < 66) return 'in front of you and off to one side'
  if (view < 135) return 'at your side'
  return 'behind you'
}

export const filmGuides: ReadonlyMap<string, FilmGuide> = new Map([
  ['machine-chest-fly', machineFly],
  ['flat-barbell-bench-press', benchPress],
  ['decline-barbell-press', benchPress],
  ['incline-dumbbell-press', inclinePress],
  ['incline-dumbbell-fly', inclineFly],
  ['dumbbell-pullover', pullover],
  ['rope-overhead-triceps-extension', overheadExtension],
  ['dumbbell-triceps-kickback', kickback],
  ['rope-triceps-pushdown', pushdown],
  ['close-grip-bar-pushdown', pushdown],
  ['single-arm-cable-pushdown', pushdown],
  ['front-lat-pulldown', widePulldown],
  ['close-grip-lat-pulldown', closePulldown],
  ['seated-cable-row', row(75, handsIn, steady(28, 'Your back stays steady.', 'You swing your back to move the weight', 'Lean only a little and let your arms do the work.'))],
  ['straight-arm-cable-pulldown', straightArmPulldown],
  [
    'bent-over-barbell-row',
    row(
      60,
      { measure: elbow, atMost: 80 },
      steady(11, 'Your back keeps one angle.', 'You jerk up with your back', 'Keep the same lean and use a lighter weight.'),
      { id: 'bent', when: 'least', measure: trunk, atLeast: 22, good: 'You stay bent forward.', problem: 'You stand too upright', advice: 'Lean forward from your hips with a flat back.' },
    ),
  ],
  ['single-arm-cable-row', row(75, handsIn, steady(10, 'Your body stays still.', 'You turn your body to pull', 'Stand still and use a lighter weight.'))],
  ['single-arm-dumbbell-curl', curl],
  ['hammer-curl', curl],
  ['rope-cable-curl', curl],
  ['single-arm-cable-curl', curl],
  ['preacher-curl', preacher],
  ['barbell-squat', squat],
  ['leg-press', legPress],
  ['leg-extension', legExtension],
  ['lying-leg-curl', legCurl],
  ['lunges', lunge],
  ['overhead-shoulder-press', shoulderPress],
  ['dumbbell-lateral-raise', withoutPraise('elbows', raise(handsLow, even))],
  [
    'rear-delt-raise',
    raise(even, { id: 'bent', when: 'most', measure: chestHeight, atMost: 0.6, good: 'You stay bent forward.', problem: 'You stand too upright', advice: 'Lean forward until your back is almost level.' }),
  ],
  ['single-arm-cable-lateral-raise', raise(handsLow, steady(9, 'Your body stays still.', 'You lean away from the machine', 'Stand tall and use a lighter weight.'))],
  ['rope-face-pull', withoutPraise('body', facePull)],
])
