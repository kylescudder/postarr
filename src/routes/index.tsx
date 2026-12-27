import { createFileRoute } from '@tanstack/react-router'
import { Postarr } from '../Postarr'
export const Route = createFileRoute('/')({
  component: () => (
    <div className='display-app'>
      <Postarr />
    </div>
  )
})
