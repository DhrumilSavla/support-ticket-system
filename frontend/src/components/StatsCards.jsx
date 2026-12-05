const CARDS = [
  { key: '', label: 'Total', accent: 'text-slate-900' },
  { key: 'Open', label: 'Open', accent: 'text-sky-700' },
  { key: 'In Progress', label: 'In progress', accent: 'text-amber-700' },
  { key: 'Resolved', label: 'Resolved', accent: 'text-emerald-700' },
]

export default function StatsCards({ stats, activeStatus, onSelect }) {
  return (
    <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
      {CARDS.map(({ key, label, accent }) => {
        const value = stats ? (key ? stats.by_status[key] : stats.total) : '–'
        const active = activeStatus === key
        return (
          <button
            key={label}
            onClick={() => onSelect(key)}
            aria-pressed={active}
            className={`card px-4 py-3 text-left transition hover:border-indigo-300 ${active ? 'border-indigo-500 ring-2 ring-indigo-500/20' : ''}`}
          >
            <p className="text-xs font-medium uppercase tracking-wide text-slate-500">{label}</p>
            <p className={`mt-1 text-2xl font-semibold ${accent}`}>{value}</p>
          </button>
        )
      })}
    </div>
  )
}
