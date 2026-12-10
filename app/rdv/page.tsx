import { getLead } from '@/lib/db'
import { rdvSigneValide } from '@/lib/session'
import { lireSuivis, prenomPolitesse, suiviDuRdv } from '@/lib/rappelRdv'
import RdvChoix from './RdvChoix'

export const dynamic = 'force-dynamic'

// Page publique ouverte depuis le mail de rappel : « Je confirme » / « Je dois décaler ».
// Rien ne s'enregistre à l'ouverture (certaines messageries ouvrent les liens toutes seules) :
// seulement au clic sur un bouton.

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
const title = { fontFamily: 'var(--font-bebas), Impact, sans-serif', letterSpacing: '0.02em' } as const

function Cadre({ children }: { children: React.ReactNode }) {
  return (
    <main className="min-h-screen bg-[#111111] px-5 py-10 text-white" style={{ fontFamily: 'var(--font-barlow), Arial, sans-serif' }}>
      <div className="mx-auto max-w-md">
        <p className="text-[34px] leading-none text-[#F5C800]" style={title}>THE GYM</p>
        <p className="text-sm text-gray-400">Rosières</p>
        <div className="mt-8 rounded-2xl bg-white p-6 text-black shadow-lg">{children}</div>
      </div>
    </main>
  )
}

export default async function RdvPage({ searchParams }: { searchParams: Promise<{ r?: string }> }) {
  const { r = '' } = await searchParams
  const id = r.split('.')[0]
  const lead = UUID.test(id) ? await getLead(id).catch(() => null) : null
  const valide = !!lead?.date_rdv && rdvSigneValide(r, lead.id, lead.date_rdv)
  const aVenir = valide && lead!.statut === 'RDV pris' && new Date(lead!.date_rdv!).getTime() >= Date.now()

  if (!lead || !valide || !aVenir) {
    return (
      <Cadre>
        <p className="text-[26px] leading-none" style={title}>Lien plus valable</p>
        <p className="mt-3 text-[15px] leading-relaxed text-gray-700">
          Votre rendez-vous a peut-être changé ou est déjà passé. Répondez simplement au mail de rappel :
          on s’occupe de tout.
        </p>
      </Cadre>
    )
  }

  const d = new Date(lead.date_rdv!)
  const jour = d.toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'Europe/Paris' })
  const heure = d.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit', timeZone: 'Europe/Paris' }).replace(':', 'h')
  const deja = suiviDuRdv(await lireSuivis(), lead)?.reponse ?? null
  const p = prenomPolitesse(lead.nom)

  return (
    <Cadre>
      <p className="text-[28px] leading-none" style={title}>Bonjour{p ? ` ${p}` : ''} !</p>
      <p className="mt-3 text-[16px] leading-relaxed text-gray-700">
        Votre séance d’essai offerte est prévue <strong className="text-black">{jour} à {heure}</strong>,
        au 565 route des Vernades à Rosières.
      </p>
      <RdvChoix r={r} deja={deja} />
    </Cadre>
  )
}
