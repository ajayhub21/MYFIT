import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { Provider } from 'react-redux'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { planned } from '../../state/meals'
import { readData } from '../../state/storage'
import { createStore } from '../../state/store'
import { Welcome } from './Welcome'

afterEach(cleanup)
beforeEach(() => {
  window.scrollTo = vi.fn()
})
const next = () => fireEvent.click(screen.getByRole('button', { name: 'Next' }))
const type = (label: string, value: string) => fireEvent.change(screen.getByRole('spinbutton', { name: label }), { target: { value } })
function open() {
  const store = createStore(readData({}))
  render(
    <Provider store={store}>
      <Welcome />
    </Provider>,
  )
  return store
}

describe('the first time', () => {
  it('asks for a few details and turns them into a daily goal and a fitting meal plan', () => {
    const store = open()
    next()
    expect(screen.getByRole('alert').textContent).toMatch(/sex and age/)

    fireEvent.change(screen.getByLabelText('Name'), { target: { value: 'Alex' } })
    fireEvent.click(screen.getByRole('radio', { name: 'Female' }))
    type('Age', '25')
    next()
    expect(screen.getByRole('heading', { name: 'Your body' })).toBeTruthy()
    next()
    expect(screen.getByRole('alert').textContent).toMatch(/weigh today/)
    type('Height', '165')
    type('Weight today', '50')
    type('Goal weight', '56')
    expect(screen.getByText(/Healthy for your height/)).toBeTruthy()
    next()
    fireEvent.click(screen.getByRole('radio', { name: /On my feet/ }))
    fireEvent.click(screen.getByRole('radio', { name: 'Vegetarian' }))
    next()

    expect(screen.getByRole('heading', { name: 'Your daily goal, Alex' })).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: 'Start' }))
    const { settings, body, meals } = store.getState()
    expect(settings).toMatchObject({ welcomed: true, name: 'Alex', sex: 'female', height: 165, target: 56, activity: 'moving' })
    expect(body.at(-1)?.kg).toBe(50)
    expect(meals.diet).toBe('veg')
    expect(planned(meals).kcal).toBeGreaterThan(2000)
    expect(planned(meals).kcal).toBeLessThan(2700)
  })

  it('can go back, and can be skipped without changing anything', () => {
    const store = open()
    fireEvent.click(screen.getByRole('radio', { name: 'Male' }))
    type('Age', '30')
    next()
    fireEvent.click(screen.getByRole('button', { name: 'Back' }))
    expect(screen.getByRole('spinbutton', { name: 'Age' })).toHaveProperty('value', '30')
    const meals = store.getState().meals
    fireEvent.click(screen.getByRole('button', { name: 'Skip for now' }))
    expect(store.getState().settings.welcomed).toBe(true)
    expect(store.getState().meals).toBe(meals)
    expect(store.getState().body).toEqual([])
  })
})
