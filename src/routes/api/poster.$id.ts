import { displayResponse } from '@/server/auth'
import { createFileRoute } from '@tanstack/react-router'
import { poster } from '../../../server/display'
export const Route = createFileRoute('/api/poster/$id')({
  server: {
    handlers: {
      GET: ({ request, params }) =>
        displayResponse(request, () => poster(request, params.id))
    }
  }
})
