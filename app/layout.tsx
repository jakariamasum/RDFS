import { Analytics } from '@vercel/analytics/next'
import type { Metadata, Viewport } from 'next'
import { Geist_Mono, Public_Sans } from 'next/font/google'

import { Providers } from '@/components/providers'
import { APP_NAME, APP_ORGANIZATION, APP_SHORT_NAME, APP_SUBTITLE } from '@/lib/constants/app'
import './globals.css'

const publicSans = Public_Sans({
  subsets: ['latin'],
  variable: '--font-public-sans',
  display: 'swap',
})

const geistMono = Geist_Mono({
  subsets: ['latin'],
  variable: '--font-geist-mono',
  display: 'swap',
})

export const metadata: Metadata = {
  title: {
    default: `${APP_NAME} — ${APP_SUBTITLE}`,
    template: `%s · ${APP_SHORT_NAME}`,
  },
  description: `${APP_SUBTITLE}. ${APP_ORGANIZATION} platform for relief campaigns, beneficiary verification, distribution tracking, transparency and fraud oversight.`,
  applicationName: APP_SHORT_NAME,
  generator: 'v0.app',
}

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  colorScheme: 'light dark',
  themeColor: [
    { media: '(prefers-color-scheme: light)', color: '#0f7a5c' },
    { media: '(prefers-color-scheme: dark)', color: '#0d1a2b' },
  ],
}

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode
}>) {
  return (
    <html
      lang="en"
      suppressHydrationWarning
      className={`${publicSans.variable} ${geistMono.variable} bg-background`}
    >
      <body className="min-h-svh antialiased">
        <Providers>{children}</Providers>
        {process.env.NODE_ENV === 'production' && <Analytics />}
      </body>
    </html>
  )
}
