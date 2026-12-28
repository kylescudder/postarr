import { displayResponse, protectedResponse } from '@/server/auth'
import { createFileRoute } from '@tanstack/react-router'
import { display } from '../../../server/display'
export const Route = createFileRoute('/api/display')({
  server: {
    handlers: {
      GET: ({ request }) =>
        displayResponse(request, (viewOnly) =>
          display(request, undefined, undefined, viewOnly)
        ),
      POST: ({ request }) => protectedResponse(request, () => display(request))
    }
  }
})
