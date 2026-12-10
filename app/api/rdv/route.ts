import { NextResponse } from 'next/server'
import { getLead, updateLead } from '@/lib/db'
import { rdvSigneValide } from '@/lib/session'
import { lireSuivis, majSuivi, suiviDuRdv, type SuiviRappel } from '@/lib/rappelRdv'

// =============================================================================
// Réponse au mail de rappel (page publique /rdv?r=id.signature) — API PUBLIQUE.
//  POST { r, choix: 'ok' | 'decaler' } : « je confirme » ou « je dois décaler ».
// Le lien est lié à la date du RDV : un RDV déplacé, terminé ou annulé ne peut plus être modifié.
// Rien n'est renvoyé d'autre que le prénom, le jour et l'heure (déjà dans le mail).
// =============================================================================

export const dynamic = 'force-dynamic'

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

export async function POST(request: Request) {
  const body = await request.json().catch(() => null)
  const r = typeof body?.r === 'string' ? body.r.slice(0, 120) : ''
  const choix = body?.choix === 'ok' || body?.choix === 'decaler' ? body.choix : null
  const id = r.split('.')[0]
  if (!choix || !UUID.test(id)) return NextResponse.json({ error: 'Lien invalide' }, { status: 400 })

  const lead = await getLead(id).catch(() => null)
  if (!lead || !lead.date_rdv || !rdvSigneValide(r, lead.id, lead.date_rdv)) {
    return NextResponse.json({ error: 'Ce lien n’est plus valable : votre rendez-vous a peut-être changé. Répondez simplement au mail, on s’occupe de tout.' }, { status: 410 })
  }
  if (lead.statut !== 'RDV pris' || new Date(lead.date_rdv).getTime() < Date.now()) {
    return NextResponse.json({ error: 'Ce rendez-vous est déjà passé ou n’est plus prévu. Répondez simplement au mail si besoin.' }, { status: 410 })
  }

  const deja = suiviDuRdv(await lireSuivis(), lead)
  if (deja?.reponse !== choix) {
    const patch: SuiviRappel = { reponse: choix, reponse_le: new Date().toISOString() }
    // Une seule ligne dans les notes par RDV, et seulement quand ça change vraiment
    const quand = new Date().toLocaleString('fr-FR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit', timeZone: 'Europe/Paris' })
    let ligne: string | null = null
    if (choix === 'decaler' && !deja?.note_decaler) {
      ligne = `↻ ${quand} : demande à décaler sa séance (réponse au mail de rappel) → la rappeler pour un autre créneau.`
      patch.note_decaler = true
    } else if (choix === 'ok' && deja?.reponse === 'decaler') {
      ligne = `✅ ${quand} : finalement, confirme sa venue (mail de rappel).`
    }
    if (!(await majSuivi(lead, patch))) {
      return NextResponse.json({ error: 'Enregistrement impossible, réessayez dans un instant.' }, { status: 500 })
    }
    if (ligne) await updateLead(lead.id, { notes: lead.notes ? `${lead.notes}\n${ligne}` : ligne })
  }
  return NextResponse.json({ ok: true, choix })
}
