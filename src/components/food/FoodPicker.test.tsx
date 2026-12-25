import { cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import { Provider } from 'react-redux'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { createStore } from '../../state/store'
import { sampleData } from '../../test/sample'
import { toKey } from '../../lib/dates'
import { FoodPicker } from './FoodPicker'

const today = toKey(new Date())
afterEach(cleanup)
function show(change: (data: ReturnType<typeof sampleData>) => void = () => {}) {
  const data = sampleData(today, 2)
  change(data)
  const onAdd = vi.fn()
  render(
    <Provider store={createStore(data)}>
      <FoodPicker onAdd={onAdd} />
    </Provider>,
  )
  return onAdd
}
const search = (text: string) => fireEvent.change(screen.getByRole('searchbox', { name: 'Search a food' }), { target: { value: text } })

describe('adding a food', () => {
  it('fills in calories and protein for the amount that was typed', () => {
    const onAdd = show()
    search('3 idli')
    fireEvent.click(screen.getByRole('button', { name: 'Add Idli, 3 pieces' }))
    expect(onAdd).toHaveBeenCalledWith({ title: 'Idli', kcal: 163, protein: 4.9, cost: 0, portion: { food: 'idli', unit: 'piece', amount: 3 } })
    expect(screen.getByRole('searchbox')).toHaveProperty('value', '')
  })

  it('counts with the amount and unit that are chosen', () => {
    const onAdd = show()
    search('sambar')
    fireEvent.click(screen.getByRole('button', { name: /^Sambar 1 cup/ }))
    fireEvent.click(screen.getByRole('button', { name: 'More: How much' }))
    expect(screen.getByText('186')).toBeTruthy()
    fireEvent.click(screen.getByRole('radio', { name: 'grams' }))
    expect(screen.getByRole('spinbutton')).toHaveProperty('value', '300')
    fireEvent.click(screen.getByRole('button', { name: 'Add' }))
    expect(onAdd).toHaveBeenCalledWith({ title: 'Sambar', kcal: 186, protein: 7.8, cost: 0, portion: { food: 'sambar', unit: 'g', amount: 300 } })
  })

  it('offers what was eaten before, in the same amount', () => {
    const onAdd = show((data) => {
      data.days[today] = { eaten: {}, water: 0, gym: false, extras: [{ id: 'a', title: 'Banana', kcal: 214, protein: 1.5, cost: 0, portion: { food: 'banana', unit: 'banana', amount: 2 } }, { id: 'b', title: 'Amma’s kurma', kcal: 230, protein: 6, cost: 0 }] }
    })
    const often = screen.getByRole('heading', { name: 'Eaten often' }).nextElementSibling as HTMLElement
    expect(within(often).getByText('Amma’s kurma')).toBeTruthy()
    fireEvent.click(within(often).getByRole('button', { name: 'Add Banana, 2 bananas' }))
    expect(onAdd.mock.lastCall?.[0]).toMatchObject({ title: 'Banana', portion: { amount: 2 } })
    search('kurma')
    fireEvent.click(screen.getByRole('button', { name: 'Add Amma’s kurma' }))
    expect(onAdd.mock.lastCall?.[0]).toEqual({ title: 'Amma’s kurma', kcal: 230, protein: 6, cost: 0 })
  })

  it('accepts a food that is not in the list', () => {
    const onAdd = show()
    search('grandma’s qwrt')
    fireEvent.click(screen.getByRole('button', { name: /Enter it yourself/ }))
    expect(screen.getByLabelText('Name')).toHaveProperty('value', 'grandma’s qwrt')
    fireEvent.change(screen.getByRole('spinbutton', { name: 'Calories' }), { target: { value: '320' } })
    fireEvent.click(screen.getByRole('button', { name: 'Add' }))
    expect(onAdd).toHaveBeenCalledWith({ title: 'grandma’s qwrt', kcal: 320, protein: 0, cost: 0 })
  })

  it('shows foods that fit the diet first', () => {
    show((data) => {
      data.meals.diet = 'veg'
    })
    expect(screen.queryByText('Chicken curry')).toBeNull()
    expect(screen.queryByText('Boiled egg')).toBeNull()
    expect(screen.getByText('Curd')).toBeTruthy()
  })
})
