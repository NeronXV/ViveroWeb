import type { ReactNode } from 'react'

export function CareIcon({ kind }: { kind: 'sun' | 'water' | 'climate' | 'plant' }) {
  return <svg className="plant-care-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    {kind === 'sun' ? <><circle cx="12" cy="12" r="4" /><path d="M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5m11 11L19 19M5 19l1.5-1.5m11-11L19 5" /></>
      : kind === 'water' ? <path d="M12 3s-6 7-6 11a6 6 0 0 0 12 0c0-4-6-11-6-11Zm-3 12a3 3 0 0 0 3 3" />
        : kind === 'climate' ? <><path d="m3 11 9-8 9 8M6 9v12h12V9M10 21v-6h4v6" /></>
          : <path d="M12 21V10m0 6C4 16 4 6 4 6s8 0 8 10Zm0-5C12 3 21 3 21 3s0 8-9 8Z" />}
  </svg>
}

export function PlantWizardProgress({ step, busy = false, onBack }: { step: number; busy?: boolean; onBack: (step: 1 | 2 | 3) => void }) {
  return <nav className="plant-wizard-steps" aria-label="Progreso de la ficha">
    {(['Identificar', 'Cuidados', 'Publicar'] as const).map((label, index) => {
      const number = (index + 1) as 1 | 2 | 3
      return <button key={label} type="button" aria-current={step === number ? 'step' : undefined}
        disabled={busy || number > step} onClick={() => onBack(number)}>
        <span aria-hidden="true">{number < step ? '✓' : number}</span>{label}
      </button>
    })}
  </nav>
}

export function PlantWizardSummary({ name, category, presentation, scientificName, photo, care }: {
  name: string; category: string; presentation: string; scientificName?: string; photo?: ReactNode; care?: string[]
}) {
  return <section className="plant-wizard-preview" aria-label="Resumen de la planta">
    <div className="plant-wizard-preview-photo">{photo || <CareIcon kind="plant" />}</div>
    <div><small>Vista previa de la ficha</small><h4>{name || 'Nombre pendiente'}</h4>
      {scientificName && <p className="plant-scientific">{scientificName}</p>}
      <p>{category} · {presentation || 'Presentación pendiente'}</p>
      {care?.filter(Boolean).length ? <ul>{care.filter(Boolean).map((text, i) => <li key={i}>{text}</li>)}</ul> : null}
    </div>
  </section>
}
