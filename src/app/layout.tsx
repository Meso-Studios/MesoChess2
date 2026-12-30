import type { Metadata } from "next"
import "./globals.css"
import CoiServiceWorker from "@/components/coiServiceWorker"

import localFont from 'next/font/local'

const roboto = localFont({
  src: [
    { path: './fonts/roboto-400.woff2', weight: '400', style: 'normal' },
    { path: './fonts/roboto-700.woff2', weight: '700', style: 'normal' },
    { path: './fonts/roboto-900.woff2', weight: '900', style: 'normal' },
  ],
  display: 'swap',
})

export const metadata: Metadata = {
  title: "MESO Chess - Free Chess Analyzer",
  description: "Analyze your chess games and improve your skills completely free.",
  keywords: ["chess", "chess analysis", "free chess analyzer", "free chess.com analyzer", "analyze chess for free", "analyze chess games", "brilliant move chess", "meso chess", "meso-chess"],
  authors: [{ name: 'Delo', url: "https://github.com/wdeloo" }],
  applicationName: "MESO Chess",

  icons: {
    icon: "favicon.ico"
  },
}

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html>
      <body className={`flex navTop:flex-row flex-col items-center justify-start h-screen w-screen overflow-x-hidden ${roboto.className}`}>
        <CoiServiceWorker />
        {children}
      </body>
    </html>
  )
}
