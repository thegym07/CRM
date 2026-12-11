import { supabase } from './supabaseServer'
import type { Lead } from './supabase'
import { envoyerEmail, emailValide } from './email'
import { getReglages } from './reglages'
import { signerRdv } from './session'
import { addJoursDate, parisParts } from './parisTime'
import { prenom as prenomBrut } from './sms'

// =============================================================================
// Rappel e-mail la veille de la séance d'essai (demandé par Vincent le 10/12/2026,
// en plus des SMS de la commerciale). Envoyé chaque soir (cron Vercel 17h UTC = 18h-19h
// l'hiver, 19h-20h l'été) aux prospects « RDV pris » dont la séance a lieu le lendemain
// et qui ont un e-mail. Le mail contient un lien vers /rdv : « Je confirme » / « Je dois décaler ».
// Mail de service (pas de promotion) : pas besoin de consentement marketing.
//
// Suivi : une ligne par prospect ET par date de RDV dans la table reglages
// (cle « rappel:<id>:<date en ms> »). La ligne est créée AVANT l'envoi : la clé étant unique,
// deux passages simultanés ne peuvent pas envoyer deux fois le même rappel.
// Pas de colonne à créer, et l'historique d'appels de la commerciale (leads.appels) reste intact.
// =============================================================================

export const CRM = 'https://crm-thegym.vercel.app'
const ADRESSE = '565 route des Vernades, Rosières'
const PREFIXE = 'rappel:'
/** Heure de Paris avant laquelle le rappel du soir n'est pas encore parti (cron 17h UTC → 18h ou 19h). */
export const HEURE_ENVOI_PARIS = 18

export type SuiviRappel = {
  reserve?: string                   // ISO : envoi réservé (en cours)
  envoye?: string                    // ISO : mail de rappel parti
  echec?: string                     // erreur d'envoi
  reponse?: 'ok' | 'decaler'
  reponse_le?: string
  note_decaler?: boolean             // la consigne « rappeler » a déjà été ajoutée aux notes
}
export type SuivisRappels = Record<string, SuiviRappel> // clé : « <id>:<date en ms> »

const cleDe = (id: string, dateRdv: string) => `${id}:${new Date(dateRdv).getTime()}`

/** Tous les suivis (et purge de ceux dont le RDV date de plus de 45 jours). */
export async function lireSuivis(): Promise<SuivisRappels> {
  const { data, error } = await supabase.from('reglages').select('cle, valeur').like('cle', `${PREFIXE}%`)
  if (error) { console.error('[RAPPEL RDV] lecture du suivi :', error.message); return {} }
  const out: SuivisRappels = {}
  const vieux: string[] = []
  const limite = Date.now() - 45 * 86400000
  for (const r of data ?? []) {
    const cle = (r.cle as string).slice(PREFIXE.length)
    if (Number(cle.split(':')[1]) < limite) vieux.push(r.cle as string)
    else out[cle] = (r.valeur as SuiviRappel) ?? {}
  }
  if (vieux.length) await supabase.from('reglages').delete().in('cle', vieux)
  return out
}

export const suiviDuRdv = (suivis: SuivisRappels, lead: Pick<Lead, 'id' | 'date_rdv'>): SuiviRappel | null =>
  lead.date_rdv ? suivis[cleDe(lead.id, lead.date_rdv)] ?? null : null

/** Réserve l'envoi du rappel de ce RDV. false si déjà réservé (ou en cas d'erreur). */
async function reserver(lead: Pick<Lead, 'id' | 'date_rdv'>): Promise<boolean> {
  const { error } = await supabase.from('reglages')
    .insert({ cle: PREFIXE + cleDe(lead.id, lead.date_rdv!), valeur: { reserve: new Date().toISOString() } })
  if (error && error.code !== '23505') console.error('[RAPPEL RDV] réservation :', error.message)
  return !error
}

/** Complète le suivi d'un RDV (crée la ligne si besoin). */
export async function majSuivi(lead: Pick<Lead, 'id' | 'date_rdv'>, patch: SuiviRappel): Promise<boolean> {
  const cle = PREFIXE + cleDe(lead.id, lead.date_rdv!)
  const { data } = await supabase.from('reglages').select('valeur').eq('cle', cle).maybeSingle()
  const valeur = { ...((data?.valeur as SuiviRappel) ?? {}), ...patch }
  const { error } = await supabase.from('reglages').upsert({ cle, valeur }, { onConflict: 'cle' })
  if (error) { console.error('[RAPPEL RDV] écriture du suivi :', error.message); return false }
  return true
}

/** Prénom pour « Bonjour X » ; rien pour les fiches sans vrai nom (« Prospect Meta… »). */
export function prenomPolitesse(nom: string): string {
  const p = prenomBrut(nom)
  return !p || /^prospect$/i.test(p) ? '' : p
}

export function lienRdv(lead: Pick<Lead, 'id' | 'date_rdv'>): string {
  return `${CRM}/rdv?r=${encodeURIComponent(signerRdv(lead.id, lead.date_rdv!))}`
}

export function mailRappel(lead: Pick<Lead, 'id' | 'nom' | 'date_rdv' | 'activite'>): { sujet: string; texte: string } {
  const d = new Date(lead.date_rdv!)
  const jour = d.toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'Europe/Paris' })
  const heure = d.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit', timeZone: 'Europe/Paris' }).replace(':', 'h')
  const p = prenomPolitesse(lead.nom)
  const quoi = lead.activite === 'cours collectif' ? ' (cours collectif)'
    : lead.activite === 'plateau muscu' ? ' (musculation avec un coach)'
    : lead.activite === 'coaching' ? ' (coaching)' : ''
  return {
    sujet: `Votre séance d'essai demain à ${heure} – THE GYM`,
    texte: [
      p ? `Bonjour ${p},` : 'Bonjour,',
      ``,
      `Petit rappel : votre séance d'essai offerte à THE GYM${quoi}, c'est demain, ${jour} à ${heure}.`,
      ``,
      `Adresse : ${ADRESSE}.`,
      `Prévoyez une tenue de sport, une bouteille d'eau et une serviette (obligatoire).`,
      `Parking sur place, vestiaires avec douches.`,
      ``,
      `Merci de nous dire en un clic si c'est toujours bon pour vous (je confirme / je dois décaler) :`,
      lienRdv(lead),
      ``,
      `Un empêchement ? Vous pouvez aussi répondre simplement à ce mail.`,
      ``,
      `À demain !`,
      `L'équipe THE GYM`,
      ``,
      `—`,
      `Vous recevez ce message parce que vous avez réservé une séance d'essai à THE GYM.`,
    ].join('\n'),
  }
}

/** Prospects à prévenir ce soir : « RDV pris », séance demain (heure de Paris), e-mail valide, pas encore prévenus. */
export function aPrevenir(leads: Lead[], suivis: SuivisRappels, maintenant = new Date()): Lead[] {
  const demain = addJoursDate(parisParts(maintenant).date, 1)
  return leads.filter(l =>
    l.statut === 'RDV pris' && l.date_rdv && emailValide(l.email)
    && parisParts(l.date_rdv).date === demain
    && !suiviDuRdv(suivis, l),
  )
}

/**
 * Ce que la ligne RDV peut annoncer : 'prevu' si le passage du soir qui enverra le rappel est encore à venir,
 * 'trop_tard' si la séance est demain (passage de ce soir déjà fait) ou aujourd'hui sans rappel parti.
 */
export function rappelPossible(dateRdv: string, maintenant = new Date()): 'prevu' | 'trop_tard' {
  const now = parisParts(maintenant)
  const jourRdv = parisParts(dateRdv).date
  const demain = addJoursDate(now.date, 1)
  if (jourRdv > demain) return 'prevu'
  if (jourRdv === demain && now.hour < HEURE_ENVOI_PARIS) return 'prevu'
  return 'trop_tard'
}

export type BilanEnvoi = { actif: boolean; candidats: number; envoyes: number; echecs: number; deja: number; erreur?: string }

/** Envoie les rappels du lendemain. Ne lève jamais d'erreur. */
export async function envoyerRappelsDuLendemain(): Promise<BilanEnvoi> {
  const { rappelRdvEmail } = await getReglages()
  if (!rappelRdvEmail.actif) return { actif: false, candidats: 0, envoyes: 0, echecs: 0, deja: 0 }
  const { data, error } = await supabase.from('leads').select('*').eq('statut', 'RDV pris').not('date_rdv', 'is', null)
  if (error) return { actif: true, candidats: 0, envoyes: 0, echecs: 0, deja: 0, erreur: error.message }
  const leads = (data ?? []).map(r => ({ ...r, appels: r.appels ?? [], meta_ids: r.meta_ids ?? [] })) as Lead[]
  const liste = aPrevenir(leads, await lireSuivis())
  let envoyes = 0, echecs = 0, deja = 0
  for (const lead of liste) {
    if (!(await reserver(lead))) { deja++; continue } // déjà pris par un autre passage
    const { sujet, texte } = mailRappel(lead)
    const res = await envoyerEmail(lead.email, sujet, texte)
    if (res.ok) {
      envoyes++
      await majSuivi(lead, { envoye: new Date().toISOString() })
    } else {
      echecs++
      console.error('[RAPPEL RDV] échec :', res.erreur)
      await majSuivi(lead, { echec: res.erreur })
    }
  }
  return { actif: true, candidats: liste.length, envoyes, echecs, deja }
}
