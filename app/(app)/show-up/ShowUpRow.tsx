'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import CopyButton from '@/components/CopyButton'
import InlineSelect from '@/components/InlineSelect'
import InlineNotes from '@/components/InlineNotes'
import InlineDateTime from '@/components/InlineDateTime'
import CreneauInline from '@/components/CreneauPicker'
import PerduButton from '@/components/PerduButton'
import SmsButton from '@/components/SmsButton'
import { smsRdv } from '@/lib/sms'
import { type Lead } from '@/lib/supabase'
import { AGENDA_ACTIF } from '@/lib/fonctionnalites'
import { AideFinEssai, ResultatEssai } from '@/components/FinEssai'
import SourceTag from '@/components/SourceTag'
import RappelRdv, { type EtatRappel } from '@/components/RappelRdv'

// Plateau muscu sans date : la date se choisit parmi les dispos coachs (si l'agenda est actif)
function DateCell({ lead }: { lead: Lead }) {
  if (AGENDA_ACTIF && lead.activite === 'plateau muscu' && !lead.date_rdv) {
    return <CreneauInline leadId={lead.id} />
  }
  return <InlineDateTime leadId={lead.id} value={lead.date_rdv} />
}

// Palette harmonisée : gris = en attente, jaune = à traiter, vert = positif, rouge = négatif
const PRESENCE_STYLE = {
  'null':  { bg: '#e5e7eb', fg: '#6b7280' }, // gris (en attente)
  'true':  { bg: '#22c55e', fg: '#ffffff' }, // vert
  'false': { bg: '#ef4444', fg: '#ffffff' }, // rouge
}

// Confirmation du RDV (ou rappel la veille et le jour même), en 1 clic
function SmsRdv({ lead }: { lead: Lead }) {
  const sms = smsRdv(lead)
  if (!sms) return null
  return <SmsButton leadId={lead.id} telephone={lead.telephone} texte={sms.texte} label={sms.label} />
}

const presenceValue = (v: boolean | null) => v === true ? 'true' : v === false ? 'false' : 'null'

async function putLead(leadId: string, data: Record<string, unknown>) {
  await fetch(`/api/leads/${leadId}`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(data),
  })
}

/**
 * Résultat du RDV. Présent => fin d'essai (Vente + formule, Réfléchit, Pas intéressé) avec l'aide « Que proposer ? ».
 * Absent => part en Relances (géré par la présence).
 */
function ResultCell({ leadId, presence, onDone }: {
  leadId: string
  presence: string
  onDone: () => void
}) {
  if (presence === 'false') {
    return (
      <span className="text-xs font-semibold px-2 py-1 rounded" style={{ background: '#F5C800', color: '#111' }}>
        À relancer →
      </span>
    )
  }
  if (presence !== 'true') return <span className="text-xs text-gray-300">—</span>
  return (
    <span className="inline-flex flex-col items-center gap-1">
      <ResultatEssai leadId={leadId} onDone={onDone} />
      <AideFinEssai flottant />
    </span>
  )
}

export default function ShowUpRow({ lead, faded, rappel = null }: { lead: Lead; faded: boolean; rappel?: EtatRappel }) {
  const router = useRouter()
  const [presence, setPresence] = useState(presenceValue(lead.rdv_honore))

  async function onPresence(v: string) {
    setPresence(v)
    if (v === 'false') {
      // Absent => part en Relances (même onglet, section du bas)
      await putLead(lead.id, { statut: 'À relancer', resultat_rdv: 'À relancer' })
      router.refresh()
    }
    if (v === 'null') {
      await putLead(lead.id, { resultat_rdv: null })
    }
  }

  const present = presence === 'true'

  return (
    <tr className={`hover:bg-gray-50 transition-colors ${faded ? 'opacity-50' : ''}`}>
      <td className="px-4 py-3">
        <Link href={`/leads/${lead.id}`} className={`font-medium transition-colors hover:text-[#F5C800] ${present ? 'text-gray-900' : 'text-red-600'}`}>
          {lead.nom}
        </Link>
        <SourceTag source={lead.source} />
        {lead.activite && <span className="block text-xs text-gray-500 mt-0.5">{lead.activite}</span>}
      </td>
      <td className="px-4 py-3">
        {lead.telephone ? (
          <span className="flex items-center gap-1">
            <a href={`tel:${lead.telephone}`} className="font-mono text-xs text-gray-700 hover:text-[#F5C800]">
              {lead.telephone}
            </a>
            <CopyButton text={lead.telephone} />
            <SmsRdv lead={lead} />
          </span>
        ) : <span className="text-gray-300">—</span>}
        <RappelRdv leadId={lead.id} email={lead.email} etat={rappel} />
      </td>
      <td className="px-4 py-3">
        <DateCell lead={lead} />
      </td>
      <td className="px-4 py-3 text-center">
        <InlineSelect
          leadId={lead.id}
          field="rdv_honore"
          value={presenceValue(lead.rdv_honore)}
          options={[
            { label: 'En attente', value: 'null' },
            { label: 'Oui ✓',      value: 'true' },
            { label: 'Non',        value: 'false' },
          ]}
          styleMap={PRESENCE_STYLE}
          onSaved={onPresence}
        />
      </td>
      <td className="px-4 py-3 text-center">
        <ResultCell leadId={lead.id} presence={presence} onDone={() => router.refresh()} />
      </td>
      <td className="px-4 py-3 align-top min-w-[220px]">
        <InlineNotes leadId={lead.id} value={lead.notes} />
      </td>
      <td className="px-2 py-3 text-center">
        <PerduButton leadId={lead.id} />
      </td>
    </tr>
  )
}

export function ShowUpCard({ lead, faded, rappel = null }: { lead: Lead; faded: boolean; rappel?: EtatRappel }) {
  const router = useRouter()
  const [presence, setPresence] = useState(presenceValue(lead.rdv_honore))

  async function onPresence(v: string) {
    setPresence(v)
    if (v === 'false') {
      await putLead(lead.id, { statut: 'À relancer', resultat_rdv: 'À relancer' })
      router.refresh()
    }
    if (v === 'null') {
      await putLead(lead.id, { resultat_rdv: null })
    }
  }

  const present = presence === 'true'

  return (
    <div className={`rounded-xl border border-gray-200 bg-white p-4 space-y-3 shadow-sm ${faded ? 'opacity-50' : ''}`}>
      <div className="flex items-start justify-between gap-2">
        <div>
          <Link href={`/leads/${lead.id}`} className={`font-semibold hover:text-[#F5C800] ${present ? 'text-gray-900' : 'text-red-600'}`}>
            {lead.nom}
          </Link>
          <SourceTag source={lead.source} />
          {lead.activite && <p className="text-xs text-gray-500 mt-0.5">{lead.activite}</p>}
        </div>
        <div className="flex items-center gap-1">
          <DateCell lead={lead} />
          <PerduButton leadId={lead.id} />
        </div>
      </div>

      {lead.telephone && (
        <div className="flex items-center gap-1">
          <a href={`tel:${lead.telephone}`} className="font-mono text-sm text-gray-700">{lead.telephone}</a>
          <CopyButton text={lead.telephone} />
          <span className="ml-auto"><SmsRdv lead={lead} /></span>
        </div>
      )}
      <RappelRdv leadId={lead.id} email={lead.email} etat={rappel} />

      <div className="flex items-center gap-3 flex-wrap">
        <InlineSelect
          leadId={lead.id}
          field="rdv_honore"
          value={presenceValue(lead.rdv_honore)}
          options={[
            { label: 'En attente', value: 'null' },
            { label: 'Présent ✓',  value: 'true' },
            { label: 'Absent',     value: 'false' },
          ]}
          styleMap={PRESENCE_STYLE}
          onSaved={onPresence}
        />
        <ResultCell leadId={lead.id} presence={presence} onDone={() => router.refresh()} />
      </div>

      <InlineNotes leadId={lead.id} value={lead.notes} />
    </div>
  )
}
