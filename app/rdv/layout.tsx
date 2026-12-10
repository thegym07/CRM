import type { Metadata } from 'next'
import { Barlow, Bebas_Neue } from 'next/font/google'

// Page publique (lien du mail de rappel de la séance d'essai) : mêmes polices que le Bilan Forme.
const bebas = Bebas_Neue({ weight: '400', subsets: ['latin'], variable: '--font-bebas' })
const barlow = Barlow({ weight: ['400', '500', '600', '700'], subsets: ['latin'], variable: '--font-barlow' })

export const metadata: Metadata = {
  title: 'Votre séance d’essai — THE GYM Rosières',
  robots: { index: false, follow: false },
}

export default function RdvLayout({ children }: { children: React.ReactNode }) {
  return <div className={`${bebas.variable} ${barlow.variable}`}>{children}</div>
}
