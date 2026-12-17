import { supabase } from './supabaseServer'
import type { Lead } from './supabase'

// Commission figée : créée quand la présence passe à « Oui », elle survit à la
// suppression du prospect. Seule la croix ✕ de l'onglet Commission la retire.
export type Commission = {
  id: string
  lead_id: string | null
  nom: string
  date_rdv: string   // date de rattachement (mois)
  montant: number
  created_at: string
}

const TABLE = 'commissions'

export async function getCommissions(): Promise<Commission[]> {
  const { data, error } = await supabase.from(TABLE).select('*').order('date_rdv', { ascending: false })
  if (error) {
    // Table pas encore créée : on affiche vide plutôt que de planter la page
    console.error('getCommissions:', error.message)
    return []
  }
  return (data ?? []) as Commission[]
}

/**
 * Crée la commission du prospect s'il n'en a encore aucune.
 * Une seule commission par prospect, pour toujours : un RDV repris, une séance
 * redemandée par la pub ou une présence recochée ne compte jamais une 2e fois.
 */
export async function ensureCommission(lead: Lead): Promise<void> {
  const dateRdv = lead.date_rdv ?? new Date().toISOString()
  const { data, error } = await supabase.from(TABLE).select('id').eq('lead_id', lead.id).limit(1)
  if (error) { console.error('ensureCommission (lecture):', error.message); return }
  if ((data ?? []).length > 0) return
  const { error: insErr } = await supabase.from(TABLE).insert({
    lead_id: lead.id,
    nom: lead.nom,
    date_rdv: dateRdv,
    montant: 10,
  })
  if (insErr) { console.error('ensureCommission (insert):', insErr.message); return }
  // Deux clics « présent » quasi simultanés : on ne garde que la plus ancienne
  const { data: toutes } = await supabase.from(TABLE).select('id').eq('lead_id', lead.id).order('created_at', { ascending: true })
  const enTrop = (toutes ?? []).slice(1).map(c => c.id)
  if (enTrop.length) await supabase.from(TABLE).delete().in('id', enTrop)
}

/** Suppression manuelle (croix ✕ de l'onglet Commission). */
export async function deleteCommission(id: string): Promise<boolean> {
  const { error, count } = await supabase.from(TABLE).delete({ count: 'exact' }).eq('id', id)
  if (error) { console.error('deleteCommission:', error.message); return false }
  return (count ?? 0) > 0
}
