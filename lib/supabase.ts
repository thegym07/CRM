import type { BilanFiche } from './bilan'

export type Lead = {
  id: string
  nom: string
  telephone: string | null
  email: string | null
  source: 'Meta Ads' | 'Bouche-à-oreille' | 'Passage' | 'Formulaire web' | 'Bilan Forme' | 'Autre'
  date_rdv: string | null
  activite: 'cours collectif' | 'plateau muscu' | 'coaching' | null
  rdv_honore: boolean | null
  resultat_rdv: 'Vendu' | 'À relancer' | 'Refus' | null
  statut: 'Nouveau prospect' | 'Contacté sans réponse' | 'À relancer' | 'RDV pris' | 'Vendu' | 'Refus' | 'Perdu'
  offre_souscrite: string | null
  coach_assigne: string | null
  date_relance: string | null  // prochain appel prévu (YYYY-MM-DD)
  motif_relance: string | null // pourquoi relancer ; pour un « Perdu » : « Perdu : <motif> »
  suivi_relance: 'À appeler' | 'Pas de réponse' | 'RDV repris' | 'Perdu' | null
  notes: string | null
  appels: string[]            // historique de contact : ISO ou ISO|nr|rep|sms (voir lib/appels.ts)
  vendu_le: string | null     // date réelle de la vente (figée au passage en Vendu)
  diagnostic: BilanFiche | null // Bilan Forme public (/bilan) : réponses, profil, candidature
  origine: string | null      // pub Meta d'origine : « pub « X » · formulaire « Y » »
  meta_ids: string[]          // identifiants des leads Meta déjà traités (anti-doublon du webhook)
  created_at: string
  updated_at: string
}

// Statuts du parcours prospect (formulaire + liste)
export const STATUTS = ['Nouveau prospect', 'Contacté sans réponse', 'À relancer', 'RDV pris'] as const

// Prospect sorti de l'entonnoir sans vente : archivé (jamais supprimé), avec son motif.
export const MOTIFS_PERTE = ['Pas intéressé', 'Injoignable', 'Trop loin', 'Prix', 'Inscrit ailleurs', 'Autre'] as const
export const PREFIXE_PERTE = 'Perdu : '

export const SOURCES = ['Meta Ads', 'Bouche-à-oreille', 'Passage', 'Formulaire web', 'Bilan Forme', 'Autre'] as const

// Formules vendues (les clés doivent correspondre à OFFRES dans la page Rentabilité)
export const FORMULES = [
  { value: 'Carnet 10 entrées', label: 'Carnet 10 — 55 €' },
  { value: 'Carnet 20 entrées', label: 'Carnet 20 — 105 €' },
  { value: 'Abonnement 1 semaine', label: 'Abo 1 semaine — 25 €' },
  { value: 'Abonnement 2 semaines', label: 'Abo 2 semaines — 45 €' },
  { value: 'Abonnement 1 mois', label: 'Abo 1 mois — 59 €' },
  { value: 'Abonnement 3 mois', label: 'Abo 3 mois — 165 € (3× 55 €)' },
  { value: 'Abonnement 6 mois', label: 'Abo 6 mois — 270 € (6× 45 €)' },
  { value: 'Abonnement 1 an',   label: 'Abo 1 an — 456 € (12× 38 €)' },
] as const
export const ACTIVITES = ['cours collectif', 'plateau muscu', 'coaching'] as const

// Palette harmonisée : gris = en attente, jaune = à traiter, vert = positif, rouge = négatif
export const STATUT_COLORS: Record<string, string> = {
  'Nouveau prospect':        'bg-green-100 text-green-700 border-green-300',
  'Contacté sans réponse':   'bg-gray-100 text-gray-600 border-gray-300',
  'À relancer':              'bg-[#F5C800] text-black border-yellow-500',
  'RDV pris':                'bg-gray-900 text-[#F5C800] border-gray-900',
  'Vendu':                   'bg-green-100 text-green-700 border-green-300',
  'Refus':                   'bg-red-100 text-red-600 border-red-200',
  'Perdu':                   'bg-gray-100 text-gray-500 border-gray-300',
}
