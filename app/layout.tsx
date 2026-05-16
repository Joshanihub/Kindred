import type { Metadata, Viewport } from 'next'
import { Analytics } from '@vercel/analytics/next'
import { NextIntlClientProvider } from 'next-intl'
import { getLocale, getMessages, getTimeZone } from 'next-intl/server'
import { notFound } from 'next/navigation'
import { locales } from '@/i18n'
import { ErrorBoundary } from '@/components/error-boundary'
import { SkipToMain } from '@/components/sr-announcer'
import { Header } from '@/components/header'
import { Footer } from '@/components/footer'
import { ConnectivityProvider } from '@/hooks/use-connectivity'
import './globals.css'

export const viewport: Viewport = {
  themeColor: '#0f172a',
  userScalable: true,
}

export const metadata: Metadata = {
  title: 'ACCORD – Informed. Connected. Doing Something Real.',
  description: 'A humanitarian awareness and contribution platform. Get trusted updates on global crises, donate to verified campaigns, volunteer locally, and organize in safe, moderated communities.',
  generator: 'v0.app',
  keywords: 'humanitarian aid, crisis awareness, global issues, volunteer, donate, community organizing',
  icons: {
    icon: [
      {
        url: '/icon-light-32x32.png',
        media: '(prefers-color-scheme: light)',
      },
      {
        url: '/icon-dark-32x32.png',
        media: '(prefers-color-scheme: dark)',
      },
      {
        url: '/icon.svg',
        type: 'image/svg+xml',
      },
    ],
    apple: '/apple-icon.png',
  },
}

type Props = {
  children: React.ReactNode
}

export default async function RootLayout({ 
  children,
}: Props) {
  const locale = await getLocale()
  
  if (!locales.includes(locale as any)) {
    notFound()
  }

  const messages = await getMessages()
  const timeZone = await getTimeZone()

  return (
    <html lang={locale} className="bg-background">
      <head>
        <script
          dangerouslySetInnerHTML={{
            __html: `
              if ('serviceWorker' in navigator) {
                navigator.serviceWorker.register('/sw.js').catch(err => {
                  console.error('[ServiceWorker] Registration failed:', err);
                });
              }
            `,
          }}
        />
      </head>
      <body className="font-sans antialiased">
        <SkipToMain />
        <ErrorBoundary>
          <NextIntlClientProvider 
            messages={messages} 
            locale={locale}
            timeZone={timeZone}
          >
            <ConnectivityProvider>
              <div className="min-h-screen flex flex-col bg-background">
                <Header />
                <main id="main-content" className="flex-1">
                  {children}
                </main>
                <Footer />
              </div>
            </ConnectivityProvider>
          </NextIntlClientProvider>
        </ErrorBoundary>
        {process.env.NODE_ENV === 'production' && <Analytics />}
      </body>
    </html>
  )
}
