import { createFileRoute } from '@tanstack/react-router'
import { Postarr } from '../Postarr'
export const Route = createFileRoute('/')({ component: Home })

function Home() {
  const { viewOnly } = Route.useRouteContext()
  return (
    <div className='display-app'>
      <Postarr viewOnly={viewOnly} />
    </div>
  )
}
