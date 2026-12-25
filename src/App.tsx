import { lazy } from 'react'
import { createHashRouter, Navigate, RouterProvider } from 'react-router'
import { Layout } from './components/layout/Layout'
import Dashboard from './pages/Dashboard'

const Workouts = lazy(() => import('./pages/Workouts'))
const Session = lazy(() => import('./pages/Session'))
const Calendar = lazy(() => import('./pages/Calendar'))
const Meals = lazy(() => import('./pages/Meals'))
const Progress = lazy(() => import('./pages/Progress'))

const router = createHashRouter([
  {
    element: <Layout />,
    children: [
      { path: '/', element: <Dashboard /> },
      { path: '/workouts', element: <Workouts /> },
      { path: '/session', element: <Session /> },
      { path: '/calendar', element: <Calendar /> },
      { path: '/meals', element: <Meals /> },
      { path: '/progress', element: <Progress /> },
      { path: '*', element: <Navigate to="/" replace /> },
    ],
  },
])

export default function App() {
  return <RouterProvider router={router} />
}
