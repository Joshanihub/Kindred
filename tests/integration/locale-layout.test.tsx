import { createElement, type ReactNode } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { beforeEach, describe, expect, it, vi } from 'vitest'

vi.mock('next-intl/server', () => ({
  getMessages: vi.fn(),
  getTimeZone: vi.fn(),
  setRequestLocale: vi.fn(),
}))

vi.mock('@/i18n', () => ({
  locales: ['en'],
}))

vi.mock('next/script', () => ({
  default: () => null,
}))

vi.mock('@vercel/analytics/next', () => ({
  Analytics: () => null,
}))

vi.mock('@/components/header', () => ({
  Header: () => null,
}))

vi.mock('@/components/footer', () => ({
  Footer: () => null,
}))

vi.mock('@/hooks/use-connectivity', () => ({
  ConnectivityProvider: ({ children }: { children: ReactNode }) => children,
}))

import LocaleLayout from '@/app/[locale]/layout'
import { getMessages, getTimeZone } from 'next-intl/server'

describe('localized application layout', () => {
  beforeEach(() => {
    vi.mocked(getMessages).mockResolvedValue({
      ui_text: {
        text_be504f616fd1: 'Skip to main content',
      },
    } as Awaited<ReturnType<typeof getMessages>>)
    vi.mocked(getTimeZone).mockResolvedValue('UTC')
  })

  it('renders translated shell components inside the locale provider', async () => {
    const layout = await LocaleLayout({
      children: createElement('main', null, 'Page content'),
      params: Promise.resolve({ locale: 'en' }),
    })

    const html = renderToStaticMarkup(layout)

    expect(html).toContain('Skip to main content')
    expect(html).toContain('Page content')
  })
})
