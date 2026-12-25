import { lazy, type ReactNode, Suspense, useEffect, useRef, useState } from 'react'
import { dietNames, fitPlan, planForDiet } from '../../data/meals'
import { useToday } from '../../hooks/useToday'
import { formatMonth, monthOf } from '../../lib/dates'
import { formatKg, formatLitres, formatNumber, formatRupees } from '../../lib/format'
import { useSettings } from '../../state/actions'
import { dailyGoal, expectedDay } from '../../state/goals'
import { useApp, useAppDispatch, useAppStore } from '../../state/hooks'
import { planned } from '../../state/meals'
import { bodySlice, mealsSlice } from '../../state/slices'
import type { Diet } from '../../state/types'
import { AboutYou, DayActivity, Height, Target } from '../settings/Details'
import { Button } from '../ui/Button'
import { Segmented } from '../ui/Segmented'
import { Stepper } from '../ui/Stepper'
import styles from './Welcome.module.css'

const BackupSheet = lazy(() => import('../settings/BackupSheet').then((module) => ({ default: module.BackupSheet })))
const diets = (Object.keys(dietNames) as Diet[]).map((value) => ({ value, label: dietNames[value] }))
const STEPS = 3

/** The first minute with the app: a few details, and the daily goal they add up to. */
export function Welcome() {
  const today = useToday()
  const store = useAppStore()
  const dispatch = useAppDispatch()
  const { settings, change } = useSettings()
  const meals = useApp((data) => data.meals)
  const last = useApp((data) => data.body.at(-1)?.kg ?? null)
  const [step, setStep] = useState(0)
  const [kg, setKg] = useState(last)
  const [diet, setDiet] = useState(meals.diet)
  const [restoring, setRestoring] = useState(false)
  const [missing, setMissing] = useState('')
  const headingRef = useRef<HTMLHeadingElement>(null)

  useEffect(() => {
    document.title = 'Welcome | MY FIT'
  }, [])
  useEffect(() => {
    if (!step) return
    window.scrollTo(0, 0)
    headingRef.current?.focus({ preventScroll: true })
  }, [step])

  const goal = dailyGoal(settings, kg, today)
  const chosen = diet === meals.diet ? meals : planForDiet(meals, diet)
  const plan = goal ? fitPlan(chosen, goal.kcal) : chosen

  const next = () => {
    const gap = step === 0 && (!settings.sex || !settings.born) ? 'Choose your sex and age first. Both change how much food you need.' : step === 1 && !kg ? 'Enter what you weigh today first. A guess is fine.' : ''
    setMissing(gap)
    if (!gap) setStep(step + 1)
  }
  const start = () => {
    if (kg !== null && kg !== last) dispatch(bodySlice.actions.weighIn({ date: today, kg }))
    dispatch(mealsSlice.actions.restoreMeals(plan))
    change({ welcomed: true })
  }

  const screens: { title: string; intro: ReactNode; body: ReactNode }[] = [
    {
      title: 'Welcome to MY FIT',
      intro: 'A few details, so your food and progress fit you. There is no account: everything stays on this device.',
      body: <AboutYou />,
    },
    {
      title: 'Your body',
      intro: 'You can change all of this later in your profile.',
      body: (
        <>
          <Height />
          <Stepper label="Weight today" unit="kg" step={0.5} min={25} max={250} start={55} value={kg} onChange={setKg} />
          <Target />
        </>
      ),
    },
    {
      title: 'Your day',
      intro: 'This decides how much food you need and which meals are planned.',
      body: (
        <>
          <DayActivity />
          <Segmented label="Food you eat" options={diets} value={diet} onChange={setDiet} />
        </>
      ),
    },
    {
      title: settings.name.trim() ? `Your daily goal, ${settings.name.trim()}` : 'Your daily goal',
      intro: goal && kg && <Pace kg={kg} target={settings.target} extra={goal.extra} day={expectedDay(kg, settings.target, goal, today)} />,
      body: goal && (
        <>
          <dl className={styles.goal}>
            <div>
              <dt>Calories</dt>
              <dd>
                {formatNumber(goal.kcal)} <span>kcal</span>
              </dd>
            </div>
            <div>
              <dt>Protein</dt>
              <dd>
                {formatNumber(goal.protein)} <span>g</span>
              </dd>
            </div>
            <div>
              <dt>Water</dt>
              <dd>{formatLitres(settings.waterGoal)}</dd>
            </div>
          </dl>
          <p>
            Your meal plan is set to {formatNumber(planned(plan).kcal)} kcal and {formatNumber(planned(plan).protein)} g protein a day, for about {formatRupees(planned(plan).cost)}.
          </p>
          <p className={styles.small}>A good estimate to start with, by the ICMR-NIN 2020 method for Indian adults. Weigh in twice a week, and the app tells you whether to eat more or less.</p>
        </>
      ),
    },
  ]
  const { title, intro, body } = screens[step]

  return (
    <div className={`container ${styles.page}`}>
      <p className={styles.brand}>MY FIT</p>
      <form
        className={styles.card}
        noValidate
        onSubmit={(event) => {
          event.preventDefault()
          if (step === STEPS) start()
          else next()
        }}
      >
        {step < STEPS && (
          <p className={styles.steps} aria-label={`Step ${step + 1} of ${STEPS}`} role="img">
            {Array.from({ length: STEPS }, (_, i) => (
              <span key={i} data-on={i <= step} />
            ))}
          </p>
        )}
        <div key={step} className={styles.screen}>
          <header>
            <h1 ref={headingRef} tabIndex={-1}>
              {title}
            </h1>
            {intro && <p>{intro}</p>}
          </header>
          {body}
          {missing && (
            <p role="alert" className={styles.missing}>
              {missing}
            </p>
          )}
        </div>
        <footer className={styles.buttons}>
          {step > 0 && (
            <Button
              variant="secondary"
              size="lg"
              onClick={() => {
                setMissing('')
                setStep(step - 1)
              }}
            >
              Back
            </Button>
          )}
          <Button type="submit" size="lg">
            {step === STEPS ? 'Start' : 'Next'}
          </Button>
        </footer>
      </form>
      {step === 0 && (
        <p className={styles.other}>
          <button type="button" onClick={() => setRestoring(true)}>
            I have a backup
          </button>
          <button type="button" onClick={() => change({ welcomed: true })}>
            Skip for now
          </button>
        </p>
      )}
      <Suspense>
        {restoring && (
          <BackupSheet
            onClose={() => {
              setRestoring(false)
              setKg(store.getState().body.at(-1)?.kg ?? null)
            }}
          />
        )}
      </Suspense>
    </div>
  )
}

function Pace({ kg, target, extra, day }: { kg: number; target: number; extra: number; day: string | null }) {
  if (!extra) return `This holds your weight at about ${formatKg(target)}.`
  return `About ${formatNumber(Math.abs(extra))} kcal ${extra > 0 ? 'more' : 'less'} than your body uses. From ${formatKg(kg)}, that takes you to ${formatKg(target)}${day ? ` around ${formatMonth(monthOf(day))}` : ''}.`
}
