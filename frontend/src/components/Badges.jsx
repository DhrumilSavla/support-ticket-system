const STATUS_STYLES = {
  Open: 'bg-sky-50 text-sky-700 ring-sky-600/20',
  'In Progress': 'bg-amber-50 text-amber-700 ring-amber-600/20',
  Resolved: 'bg-emerald-50 text-emerald-700 ring-emerald-600/20',
}

const PRIORITY_STYLES = {
  Low: 'text-slate-600 before:bg-slate-400',
  Medium: 'text-orange-700 before:bg-orange-400',
  High: 'text-rose-700 before:bg-rose-500',
}

export function StatusBadge({ status }) {
  return (
    <span className={`inline-flex items-center whitespace-nowrap rounded-full px-2.5 py-0.5 text-xs font-medium ring-1 ring-inset ${STATUS_STYLES[status]}`}>
      {status}
    </span>
  )
}

export function PriorityBadge({ priority }) {
  return (
    <span
      className={`inline-flex items-center gap-1.5 whitespace-nowrap text-xs font-medium before:h-2 before:w-2 before:rounded-full ${PRIORITY_STYLES[priority]}`}
    >
      {priority}
    </span>
  )
}
