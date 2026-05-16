import { ReactNode } from 'react'

type Props = {
  children: ReactNode
  params: Promise<{ locale: string }>
}

// This layout wraps all locale-prefixed routes (e.g., /en/crisis, /es/news)
// The root layout in app/layout.tsx already provides Header, Footer, and main-content wrapper
// so we only render children directly to avoid any duplicate elements
export default async function LocaleLayout({ children }: Props) {
  return children
}
