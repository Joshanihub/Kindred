import type { Metadata, Viewport } from 'next'
import { Geist, Geist_Mono } from 'next/font/google'
import { Analytics } from '@vercel/analytics/next'
import { NextIntlClientProvider } from 'next-intl'
import { getMessages, getTimeZone } from 'next-intl/server'
import { notFound } from 'next/navigation'
import { locales } from '@/i18n'
import { ErrorBoundary } from '@/components/error-boundary'
import { SkipToMain } from '@/components/sr-announcer'
import './globals.css'

const _geist = Geist({ subsets: ["latin"] });
const _geistMono = Geist_Mono({ subsets: ["latin"] });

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
  params: Promise<{ locale: string }>
}

export async function generateStaticParams() {
  return locales.map((locale) => ({ locale }))
}

export default async function RootLayout({ 
  children, 
  params 
}: Props) {
  const { locale } = await params
  
  if (!locales.includes(locale as any)) {
    notFound()
  }

  const messages = await getMessages()
  const timeZone = await getTimeZone()

  return (
    <html lang={locale} className="bg-background">
      <head>
        {/* Service Worker registration for offline support */}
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
            <main id="main-content">
              {children}
            </main>
          </NextIntlClientProvider>
        </ErrorBoundary>
        {process.env.NODE_ENV === 'production' && <Analytics />}
      </body>
    </html>
  )
}
