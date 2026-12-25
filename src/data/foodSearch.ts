import { suits } from './meals'
import type { Diet } from '../state/types'
import type { Food } from './foods'

/**
 * Brings the many ways to spell Indian words together: chappathi, chapati and chapathi all become
 * "capati", and kuzhambu and kulambu both become "kulambu".
 */
export const soundOf = (word: string): string =>
  word
    .replace(/(..)(?<!s)s$/, '$1')
    .replace(/ch+/g, '1')
    .replace(/zh/g, 'l')
    .replace(/([bdgjkpst])h/g, '$1')
    .replace(/ck|c|q/g, 'k')
    .replace(/1/g, 'c')
    .replace(/w/g, 'v')
    .replace(/y/g, 'i')
    .replace(/ee/g, 'i')
    .replace(/oo|ou/g, 'u')
    .replace(/(.)\1+/g, '$1')
    .replace(/ai$/, 'a')

const wordsOf = (text: string): string[] =>
  text
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f’']/g, '')
    .split(/[^a-z0-9]+/)
    .filter(Boolean)
const small = new Set(['and', 'with', 'of', 'the', 'a', 'in', 'some', 'my'])

/** How many letters must change to turn `typed` into the start of `word`. */
function mistakes(typed: string, word: string): number {
  let row = Array.from({ length: word.length + 1 }, (_, i) => i)
  for (let i = 1; i <= typed.length; i++) {
    const next = [i]
    for (let j = 1; j <= word.length; j++) next[j] = Math.min(row[j] + 1, next[j - 1] + 1, row[j - 1] + (typed[i - 1] === word[j - 1] ? 0 : 1))
    row = next
  }
  return Math.min(...row.slice(Math.max(0, typed.length - 2)))
}

/** 1 for the same word, less for the start of it, a part of it or a spelling mistake, 0 for another word. */
function likeness(typed: string, word: string): number {
  if (typed === word) return 1
  if (word.startsWith(typed)) return 0.85 - Math.min(word.length - typed.length, 6) * 0.02
  if (typed.length >= 3 && word.includes(typed)) return 0.5
  if (typed.length < 4) return 0
  const wrong = mistakes(typed, word)
  return wrong <= (typed.length < 8 ? 1 : 2) ? 0.5 - wrong * 0.1 : 0
}

interface Entry {
  food: Food
  name: string[]
  also: string[]
  phrases: Set<string>
}
const prepared = new WeakMap<readonly Food[], Entry[]>()
function prepare(foods: readonly Food[]): Entry[] {
  let entries = prepared.get(foods)
  if (!entries) {
    const sounds = (text: string) => wordsOf(text).map(soundOf)
    entries = foods.map((food) => ({
      food,
      name: sounds(food.name),
      also: sounds(food.also),
      phrases: new Set([food.name, ...food.also.split(',')].map((phrase) => sounds(phrase).join(' '))),
    }))
    prepared.set(foods, entries)
  }
  return entries
}

export interface Wish {
  /** What is left of the text after the amount. */
  text: string
  /** "3 idli" → 3, "200 g rice" → 200 grams. */
  amount?: number
  unit?: string
}

/** Reads an amount in front of the food: 3 idli, 1.5 cups sambar, 200 g rice. */
export function readWish(text: string): Wish {
  const match = /^\s*(\d{1,4}(?:[.,]\d{1,2})?|½|¼)\s*(g|gm|gms|gram|grams|ml|cups?|pieces?|pcs|plates?|glass|glasses|slices?|spoons?|tbsp|tsp|bowls?|scoops?|handfuls?)?\s+(?:of\s+)?(\S.*)$/i.exec(text)
  if (!match) return { text }
  const amount = match[1] === '½' ? 0.5 : match[1] === '¼' ? 0.25 : Number(match[1].replace(',', '.'))
  const unit = match[2]?.toLowerCase().replace(/^g(m|ms|ram|rams)$/, 'g').replace(/^pcs$/, 'piece').replace(/^(glass)es$/, '$1').replace(/([^s])s$/, '$1')
  return { text: match[3], ...(amount > 0 && { amount }), ...(amount > 0 && unit && { unit }) }
}

interface Options {
  /** Foods that do not fit the diet come later. */
  diet?: Diet
  /** How often a food was eaten, by id: 0 to 1. Decides between equally good matches. */
  often?: ReadonlyMap<string, number>
  limit?: number
}

/** The foods that fit the words, best first. Forgives other spellings and small mistakes. */
export function searchFoods(foods: readonly Food[], text: string, { diet = 'nonveg', often, limit = 30 }: Options = {}): Food[] {
  const typed = wordsOf(text)
  const words = typed.filter((word) => !small.has(word)).map(soundOf)
  if (!words.length) return []
  const phrase = words.join(' ')

  const matches = prepare(foods).map(({ food, name, also, phrases }) => {
    const scores = words.map((word) => Math.max(0, ...name.map((other) => likeness(word, other)), ...also.map((other) => likeness(word, other) * 0.9)))
    const score = scores.reduce((sum, value) => sum + value, 0) / words.length
    const whole = phrases.has(phrase) ? 0.5 : name.join(' ').startsWith(phrase) ? 0.15 : 0
    // Of two equal matches, the plainer food is meant more often: dosa before masala dosa.
    const plain = (scores.length / Math.max(name.length, scores.length)) * 0.1
    return { food, all: scores.every(Boolean), any: scores.some((value) => value > 0.6), rank: score + whole + plain + (often?.get(food.id) ?? 0) * 0.3 - (suits(food, diet) ? 0 : 0.6) }
  })
  const complete = matches.filter(({ all }) => all)
  return (complete.length ? complete : matches.filter(({ any }) => any))
    .sort((a, b) => b.rank - a.rank)
    .slice(0, limit)
    .map(({ food }) => food)
}
