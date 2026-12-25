import { describe, expect, it } from 'vitest'
import { formatPortion } from '../lib/format'
import { asMeal } from './foods'
import { readWish, searchFoods, soundOf } from './foodSearch'
import { foodTable } from './foodTable'
import { planFoods } from './meals'

const find = (text: string, options = {}) => searchFoods(foodTable, text, options).map(({ id }) => id)
const food = (id: string) => foodTable.find((entry) => entry.id === id)!

describe('the food table', () => {
  it('has believable numbers and at least one usual amount for every food', () => {
    expect(foodTable.length).toBeGreaterThan(300)
    expect(new Set(foodTable.map(({ id }) => id)).size).toBe(foodTable.length)
    for (const { id, kcal, protein, units } of foodTable) {
      expect(kcal, id).toBeLessThanOrEqual(900)
      expect(protein * 4, id).toBeLessThanOrEqual(kcal * 1.1 + 2)
      expect(units.length, id).toBeGreaterThan(0)
    }
  })

  it('gives the meal plan the same numbers as the search', () => {
    const amounts: Record<keyof typeof planFoods, [food: string, grams: number]> = {
      banana: ['banana', 110], dates: ['dates', 8], peanuts: ['peanuts', 30], peanutButter: ['peanut-butter', 16], milk: ['milk', 250], curd: ['curd', 150], egg: ['boiled-egg', 50],
      idli: ['idli', 40], dosa: ['dosa', 75], pongal: ['ven-pongal', 265], sambar: ['sambar', 200], chutney: ['coconut-chutney', 18], oats: ['oats', 50], bread: ['bread', 28],
      chapati: ['chapati', 42], rice: ['rice', 160], dal: ['dal', 200], poriyal: ['poriyal', 100], chicken: ['chicken-curry', 200], fish: ['fish-curry', 200], eggCurry: ['egg-curry', 215],
      soya: ['soya-curry', 165], paneer: ['paneer-curry', 180], chana: ['chana-sundal', 140], greenGram: ['green-gram-sundal', 140], sweetPotato: ['sweet-potato', 150], roastedGram: ['roasted-gram', 40],
    }
    for (const [name, [id, grams]] of Object.entries(amounts)) {
      const [, , kcal, protein] = planFoods[name as keyof typeof planFoods]
      expect(Math.abs(kcal - (food(id).kcal * grams) / 100), name).toBeLessThanOrEqual(2)
      expect(Math.abs(protein - (food(id).protein * grams) / 100), name).toBeLessThanOrEqual(0.2)
    }
  })

  it('works out an amount', () => {
    expect(asMeal(food('idli'), { unit: 'piece', amount: 3 })).toEqual({ title: 'Idli', kcal: 163, protein: 4.9, cost: 0, portion: { food: 'idli', unit: 'piece', amount: 3 } })
    expect(asMeal(food('rice'), { unit: 'g', amount: 250 }).kcal).toBe(325)
    expect(asMeal(food('milk'), { unit: 'ml', amount: 200 }).protein).toBe(6.4)
  })

  it('writes amounts the way people say them', () => {
    expect([formatPortion(1, 'cup'), formatPortion(0.5, 'cup'), formatPortion(1.5, 'cup'), formatPortion(2, 'glass'), formatPortion(150, 'g')]).toEqual(['1 cup', '½ cup', '1½ cups', '2 glasses', '150 g'])
    expect([formatPortion(3, 'half'), formatPortion(2, 'mango'), formatPortion(2, 'cup with 2 eggs'), formatPortion(2, 'tbsp'), formatPortion(2.3, 'piece')]).toEqual(['3 halves', '2 mangoes', '2 cups with 2 eggs', '2 tbsp', '2.3 pieces'])
  })
})

describe('searching for a food', () => {
  it.each([
    ['idli', 'idli'], ['idly', 'idli'], ['idlis', 'idli'], ['dosai', 'dosa'], ['masal dosa', 'masala-dosa'], ['vadai', 'medu-vada'], ['ulundu vadai', 'medu-vada'], ['chappathi', 'chapati'], ['chapathi', 'chapati'],
    ['puri', 'poori'], ['sambhar', 'sambar'], ['kulambu chicken', 'chicken-curry'], ['kozhi kulambu', 'chicken-curry'], ['meen kuzhambu', 'fish-curry'], ['thayir sadam', 'curd-rice'], ['thair sadam', 'curd-rice'],
    ['chicken biriyani', 'chicken-biryani'], ['chiken briyani', 'chicken-biryani'], ['muttai', 'boiled-egg'], ['eggs', 'boiled-egg'], ['omlet', 'omelette'], ['porotta', 'parotta'], ['kothu parota', 'kothu-parotta'],
    ['tea', 'tea'], ['coffee', 'coffee'], ['kaapi', 'coffee'], ['milk', 'milk'], ['paal', 'milk'], ['rice', 'rice'], ['bread', 'bread'], ['chicken', 'chicken-curry'], ['fish', 'fish-curry'], ['biryani', 'chicken-biryani'],
    ['banana', 'banana'], ['panner butter masala', 'paneer-butter-masala'], ['maggi', 'instant-noodles'], ['parle g', 'glucose-biscuit'], ['pottukadalai', 'roasted-gram'], ['protein powder', 'whey'], ['peanut butter', 'peanut-butter'],
    ['sundal', 'chana-sundal'], ['sakkarai pongal', 'sweet-pongal'], ['pongal', 'ven-pongal'], ['oats', 'oats-milk'], ['pizza', 'pizza'], ['groundnut', 'peanuts'], ['curd', 'curd'], ['thayir', 'curd'],
  ])('finds %s', (text, id) => {
    expect(find(text)[0]).toBe(id)
  })

  it('finds something while a word is still being typed', () => {
    expect(find('samb')[0]).toBe('sambar')
    expect(find('chap')[0]).toBe('chapati')
    expect(find('panee')).toContain('paneer')
  })

  it('puts foods that fit the diet, and foods eaten often, first', () => {
    expect(find('biryani', { diet: 'veg' })[0]).toBe('veg-biryani')
    expect(find('fried rice', { often: new Map([['egg-fried-rice', 1]]) })[0]).toBe('egg-fried-rice')
  })

  it('still offers something when not every word is known', () => {
    expect(find('grandma special sambar')[0]).toBe('sambar')
    expect(find('qwrtplk')).toEqual([])
    expect(find('')).toEqual([])
  })

  it('reads an amount in front of the food', () => {
    expect(readWish('3 idli')).toEqual({ text: 'idli', amount: 3 })
    expect(readWish('200 g rice')).toEqual({ text: 'rice', amount: 200, unit: 'g' })
    expect(readWish('250gm chicken curry')).toEqual({ text: 'chicken curry', amount: 250, unit: 'g' })
    expect(readWish('1.5 cups of sambar')).toEqual({ text: 'sambar', amount: 1.5, unit: 'cup' })
    expect(readWish('2 glasses milk')).toEqual({ text: 'milk', amount: 2, unit: 'glass' })
    expect(readWish('idli')).toEqual({ text: 'idli' })
    expect(readWish('7up')).toEqual({ text: '7up' })
  })

  it('hears the same word in different spellings', () => {
    expect(new Set(['chapati', 'chappathi', 'chapathi', 'chappati'].map(soundOf)).size).toBe(1)
    expect(soundOf('kuzhambu')).toBe(soundOf('kulambu'))
  })
})
