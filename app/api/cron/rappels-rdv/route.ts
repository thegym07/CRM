import { NextResponse, type NextRequest } from 'next/server'
import { envoyerRappelsDuLendemain } from '@/lib/rappelRdv'
import { parisParts } from '@/lib/parisTime'

export const dynamic = 'force-dynamic'

// Cron Vercel du soir (vercel.json, 17h UTC = 18h-19h à Paris) : e-mail de rappel aux prospects
// dont la séance d'essai a lieu demain (voir lib/rappelRdv.ts).
// Protégé par CRON_SECRET s'il est défini sur Vercel ; sinon, garde-fou horaire : rien ne part
// en dehors de 16h-22h (heure de Paris), et un prospect n'est jamais prévenu deux fois pour le même RDV.
export async function GET(request: NextRequest) {
  const secret = process.env.CRON_SECRET
  if (secret && request.headers.get('authorization') !== `Bearer ${secret}`) {
    return NextResponse.json({ error: 'Non autorisé' }, { status: 401 })
  }
  const heure = parisParts(new Date()).hour
  if (heure < 16 || heure >= 22) {
    return NextResponse.json({ ok: true, ignore: `hors créneau d'envoi (${heure}h à Paris)` })
  }
  const bilan = await envoyerRappelsDuLendemain()
  console.log('[RAPPEL RDV]', JSON.stringify(bilan))
  return NextResponse.json({ ok: !bilan.erreur, ...bilan })
}
