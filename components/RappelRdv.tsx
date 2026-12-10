'use client'

import { useState } from 'react'

// Ligne RDV : état du mail de rappel envoyé la veille (lib/rappelRdv.ts) + e-mail du prospect,
// visible et modifiable. La commerciale ne le demande pas (décision de Vincent, 10/12) : il vient du Bilan ou des pubs.
// L'état est calculé côté serveur (onglet RDV) pour ne jamais annoncer un rappel qui ne partira pas.
export type EtatRappel = 'confirme' | 'decaler' | 'parti' | 'echec' | 'prevu' | 'trop_tard' | null

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/

const BADGES: Record<Exclude<EtatRappel, null>, { texte: string; style: string; titre: string }> = {
  confirme: { texte: '✅ confirmé par mail', style: 'bg-green-100 text-green-700', titre: 'A cliqué « Je confirme » dans le mail de rappel' },
  decaler: { texte: '↻ veut décaler : rappeler', style: 'bg-red-100 text-red-600', titre: 'A cliqué « Je dois décaler » : le rappeler pour un autre créneau' },
  parti: { texte: '📧 rappel parti', style: 'bg-gray-100 text-gray-600', titre: 'Le mail de rappel est parti hier soir' },
  echec: { texte: '⚠ rappel non parti : SMS', style: 'bg-yellow-100 text-yellow-800', titre: 'Le mail de rappel n’a pas pu partir : faire le rappel par SMS' },
  prevu: { texte: '📧 rappel prévu la veille', style: 'bg-gray-50 text-gray-500', titre: 'Un mail de rappel partira la veille au soir' },
  trop_tard: { texte: 'trop tard pour le mail : SMS', style: 'bg-gray-50 text-gray-400', titre: 'Le passage du soir est déjà fait : faire le rappel par SMS' },
}

export default function RappelRdv({ leadId, email, etat }: { leadId: string; email: string | null; etat: EtatRappel }) {
  const [mail, setMail] = useState(email ?? '')
  const [saisie, setSaisie] = useState(false)
  const [valeur, setValeur] = useState('')
  const [erreur, setErreur] = useState<string | null>(null)
  const [envoi, setEnvoi] = useState(false)

  if (etat === null) return null

  async function enregistrer(e: React.FormEvent) {
    e.preventDefault()
    const v = valeur.trim().toLowerCase()
    if (!EMAIL.test(v)) return setErreur('Adresse invalide')
    setEnvoi(true)
    setErreur(null)
    const res = await fetch(`/api/leads/${leadId}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: v }),
    }).catch(() => null)
    setEnvoi(false)
    if (!res?.ok) return setErreur('Enregistrement impossible')
    setMail(v)
    setSaisie(false)
  }

  if (saisie) {
    return (
      <form onSubmit={enregistrer} className="mt-1 flex flex-wrap items-center gap-1">
        <input autoFocus type="email" inputMode="email" value={valeur} onChange={e => setValeur(e.target.value)}
          placeholder="adresse@exemple.fr" className="input-field !w-48 !py-1 text-xs" />
        <button type="submit" disabled={envoi} className="rounded bg-[#F5C800] px-2 py-1 text-xs font-bold text-black disabled:opacity-40">OK</button>
        <button type="button" onClick={() => { setSaisie(false); setErreur(null) }} className="text-xs text-gray-400">✕</button>
        {erreur && <span className="text-[11px] text-red-500">{erreur}</span>}
      </form>
    )
  }

  const modifiable = etat === 'prevu' || etat === 'trop_tard' || etat === 'echec'
  // Sans e-mail : on propose de le noter tant qu'un rappel peut encore partir
  if (!mail) {
    if (etat !== 'prevu') return null
    return (
      <button type="button" onClick={() => { setValeur(''); setSaisie(true) }}
        title="Si le prospect donne son e-mail : il recevra un rappel la veille, avec « je confirme / je décale »"
        className="mt-1 block text-[11px] font-semibold text-[#b38f00] hover:underline">
        ＋ e-mail pour le rappel
      </button>
    )
  }
  const b = BADGES[etat]
  return (
    <span className="mt-1 flex flex-wrap items-center gap-1">
      <span title={b.titre} className={`inline-block rounded px-1.5 py-0.5 text-[10px] font-semibold ${b.style}`}>{b.texte}</span>
      <span className="text-[10px] text-gray-400">{mail}</span>
      {modifiable && (
        <button type="button" onClick={() => { setValeur(mail); setSaisie(true) }} className="text-[10px] text-gray-400 underline hover:text-gray-600">
          modifier
        </button>
      )}
    </span>
  )
}
