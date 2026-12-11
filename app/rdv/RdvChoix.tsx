'use client'

import { useState } from 'react'

type Choix = 'ok' | 'decaler'

const btn = 'flex w-full items-center justify-center rounded-2xl py-4 text-[17px] font-bold transition-colors active:translate-y-px disabled:opacity-40'

export default function RdvChoix({ r, deja }: { r: string; deja: Choix | null }) {
  const [choix, setChoix] = useState<Choix | null>(deja)
  const [envoi, setEnvoi] = useState(false)
  const [erreur, setErreur] = useState<string | null>(null)

  async function repondre(c: Choix) {
    setEnvoi(true)
    setErreur(null)
    try {
      const res = await fetch('/api/rdv', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ r, choix: c }),
      })
      const data = await res.json().catch(() => ({}))
      if (!res.ok) throw new Error(data.error || 'Une erreur est survenue, réessayez.')
      setChoix(c)
    } catch (e) {
      setErreur(e instanceof Error ? e.message : 'Une erreur est survenue, réessayez.')
    } finally {
      setEnvoi(false)
    }
  }

  if (choix === 'ok') {
    return (
      <div className="mt-6 rounded-xl bg-green-50 p-4 text-[15px] leading-relaxed text-green-900">
        <p className="font-bold">✅ C’est confirmé, merci !</p>
        <p className="mt-1">Prévoyez une tenue de sport, une bouteille d’eau et une serviette (obligatoire). Parking sur place, vestiaires avec douches. À très vite !</p>
        <button type="button" onClick={() => repondre('decaler')} disabled={envoi} className="mt-3 text-sm text-gray-500 underline">
          Finalement, je dois décaler
        </button>
        {erreur && <p className="mt-2 text-sm font-medium text-red-500">{erreur}</p>}
      </div>
    )
  }
  if (choix === 'decaler') {
    return (
      <div className="mt-6 rounded-xl bg-yellow-50 p-4 text-[15px] leading-relaxed text-gray-900">
        <p className="font-bold">👍 Pas de souci, c’est noté.</p>
        <p className="mt-1">On vous recontacte pour trouver un autre créneau. Vous pouvez aussi répondre au mail de rappel avec le jour qui vous arrange.</p>
        <button type="button" onClick={() => repondre('ok')} disabled={envoi} className="mt-3 text-sm text-gray-500 underline">
          Finalement, je peux venir
        </button>
        {erreur && <p className="mt-2 text-sm font-medium text-red-500">{erreur}</p>}
      </div>
    )
  }
  return (
    <div className="mt-6 space-y-3">
      <button type="button" onClick={() => repondre('ok')} disabled={envoi} className={`${btn} bg-[#F5C800] text-black hover:bg-[#e6ba00]`}>
        Je confirme, je serai là
      </button>
      <button type="button" onClick={() => repondre('decaler')} disabled={envoi} className={`${btn} border-2 border-gray-300 bg-white text-gray-800 hover:bg-gray-50`}>
        Je dois décaler
      </button>
      {erreur && <p className="text-sm font-medium text-red-500">{erreur}</p>}
    </div>
  )
}
