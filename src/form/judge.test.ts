// @vitest-environment node
import type { PerspectiveCamera } from 'three'
import { beforeAll, describe, expect, it } from 'vitest'
import { exercises } from '../data/exercises'
import { demos } from '../scene/exercises'
import { Rig } from '../scene/rig'
import { film, type Performance, perform, phoneFor, reachOf, walkUp } from '../studio/film'
import { mistakes, spoil } from '../studio/mistakes'
import { loadSkeleton } from '../test/skeleton'
import { filmGuides } from './guides'
import { judge } from './judge'

/**
 * Films the 3D demonstrations with a make-believe phone and checks the verdicts: good form passes
 * wherever the phone roughly stands, and every deliberate mistake is noticed.
 */
const FPS = 10
/** How much the tracked points tremble, as a share of the picture height. */
const TREMBLE = 0.004

let rig: Rig
const good = new Map<string, Performance>()
beforeAll(() => {
  rig = new Rig(loadSkeleton())
  for (const id of filmGuides.keys()) good.set(id, perform(demos.get(id)!, rig, { fps: FPS }))
}, 60_000)

const phones = new Map<string, PerspectiveCamera>()
function phone(id: string, off = 0, height = 0.9): PerspectiveCamera {
  const key = `${id} ${off} ${height}`
  if (!phones.has(key)) phones.set(key, phoneFor(reachOf(good.get(id)!), filmGuides.get(id)!.view + off, { height }))
  return phones.get(key)!
}

describe.each([...filmGuides.keys()])('%s', (id) => {
  const guide = filmGuides.get(id)!

  it('counts the reps and approves good form', () => {
    for (const [off, height] of [[0, 0.9], [-15, 0.5], [15, 1.3]]) {
      const verdict = judge(film(good.get(id)!, phone(id, off, height), TREMBLE), guide)
      expect(verdict.problem).toBeNull()
      if (verdict.problem) return
      expect(verdict.reps).toBe(3)
      expect(verdict.findings.filter((finding) => !finding.good).map(({ detail }) => detail)).toEqual([])
      expect(verdict.findings.length).toBeGreaterThan(1)
    }
  })

  it.each(mistakes[id].map((mistake) => [mistake.name, mistake] as const))('notices someone who %s', (_, mistake) => {
    const done = perform(spoil(demos.get(id)!, mistake), rig, { fps: FPS })
    const noticed = [-15, 0, 15].filter((off) => {
      const verdict = judge(film(done, phone(id, off), TREMBLE), guide)
      return verdict.problem === null && verdict.findings.some((finding) => finding.rule === mistake.rule && !finding.good)
    })
    expect(noticed.length).toBeGreaterThanOrEqual(2)
  })

  it('has a deliberate mistake for every rule', () => {
    const tested = new Set(mistakes[id].map(({ rule }) => rule))
    expect([...guide.rules.map((rule) => rule.id), ...(guide.lowering ? ['pace'] : [])].filter((rule) => !tested.has(rule))).toEqual([])
  })
})

describe('the video around the set', () => {
  it('ignores walking to the spot and back', () => {
    for (const id of ['hammer-curl', 'barbell-squat']) {
      const camera = phone(id)
      const verdict = judge(film(walkUp(good.get(id)!, demos.get('walking')!, rig, camera, 3), camera, TREMBLE), filmGuides.get(id)!)
      expect(verdict).toMatchObject({ problem: null, reps: 3 })
      if (verdict.problem === null) expect(verdict.findings.every((finding) => finding.good)).toBe(true)
    }
  })

  it('does not judge from the wrong side, without a person, or without a lift', () => {
    const curl = filmGuides.get('hammer-curl')!
    expect(judge(film(good.get('hammer-curl')!, phone('hammer-curl', -75)), curl)).toMatchObject({ problem: 'view' })
    expect(judge([], curl)).toMatchObject({ problem: 'nobody' })
    const still = perform(spoil(demos.get('hammer-curl')!, { name: 'stands still', rule: '', lift: () => 0 }), rig, { fps: FPS })
    expect(judge(film(still, phone('hammer-curl')), curl)).toMatchObject({ problem: 'still' })
    const covered = film(good.get('hammer-curl')!, phone('hammer-curl')).map((sight) => ({ ...sight, flat: sight.flat.map((spot) => ({ ...spot, seen: 0.2 })) }))
    expect(judge(covered, curl)).toMatchObject({ problem: 'hidden' })
  })

  it('only judges exercises in the library', () => {
    for (const id of filmGuides.keys()) expect(exercises.has(id)).toBe(true)
  })
})
