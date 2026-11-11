import { ReactNode } from 'react'
import { NextIntlClientProvider } from 'next-intl'
import { getMessages, getTimeZone, setRequestLocale } from 'next-intl/server'
import { locales } from '@/i18n'
import { notFound } from 'next/navigation'
import { ErrorBoundary } from '@/components/error-boundary'
import { SkipToMain } from '@/components/sr-announcer'
import { Header } from '@/components/header'
import { Footer } from '@/components/footer'
import { ConnectivityProvider } from '@/hooks/use-connectivity'
import { Analytics } from '@vercel/analytics/next'
import Script from 'next/script'
import '../globals.css'

type Props = {
  children: ReactNode
  params: Promise<{ locale: string }>
}

export default async function LocaleLayout({ children, params }: Props) {
  const { locale } = await params

  if (!locales.some((supportedLocale) => supportedLocale === locale)) {
    notFound()
  }

  setRequestLocale(locale)

  const messages = await getMessages()
  const timeZone = await getTimeZone()

  const rtlLocales = ['ar', 'ar-EG', 'ar-SA', 'ar-AE', 'ar-MA', 'he', 'fa', 'ur']
  const dir = rtlLocales.includes(locale) ? 'rtl' : 'ltr'

  return (
    <html lang={locale} dir={dir} className="bg-background" suppressHydrationWarning>
      <head>
        <Script
          id="sw-registration"
          strategy="afterInteractive"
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
