import { Link } from '@tanstack/react-router'
export function NotFound() {
  return (
    <main className='mx-auto max-w-xl px-6 py-20'>
      <h1 className='mb-5 text-3xl font-bold'>Page not found</h1>
      <Link className='text-primary hover:underline' to='/'>
        Back to the display
      </Link>
    </main>
  )
}
