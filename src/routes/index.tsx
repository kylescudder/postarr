import { createFileRoute } from '@tanstack/react-router'
import { Marquee } from '../Marquee'
export const Route = createFileRoute('/')({ component: Marquee, ssr: false })
