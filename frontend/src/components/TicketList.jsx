import { Link } from 'react-router-dom'
import { STATUSES } from '../utils/constants.js'
import { timeAgo } from '../utils/format.js'
import { PriorityBadge, StatusBadge } from './Badges.jsx'

function StatusControl({ ticket, busy, onChange }) {
  return (
    <select
      aria-label={`Change status of ${ticket.title}`}
      className="input w-auto py-1 text-xs"
      value={ticket.status}
      disabled={busy}
      onChange={(e) => onChange(ticket, e.target.value)}
      onClick={(e) => e.stopPropagation()}
    >
      {STATUSES.map((s) => <option key={s}>{s}</option>)}
    </select>
  )
}

/** Table on medium+ screens, stacked cards on mobile. */
export default function TicketList({ tickets, admin, updatingId, onStatusChange }) {
  return (
    <>
      {/* Mobile cards */}
      <ul className="divide-y divide-slate-200 md:hidden">
        {tickets.map((t) => (
          <li key={t.id} className="relative px-4 py-4">
            <div className="flex items-start justify-between gap-3">
              <Link to={`/tickets/${t.id}`} className="font-medium text-slate-900 after:absolute after:inset-0">
                {t.title}
              </Link>
              {!admin && <StatusBadge status={t.status} />}
            </div>
            <p className="mt-1 line-clamp-2 text-sm text-slate-500">{t.description}</p>
            <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-2 text-xs text-slate-500">
              <PriorityBadge priority={t.priority} />
              {admin && <span>{t.creator?.name ?? 'Unknown user'}</span>}
              <span>{timeAgo(t.created_at)}</span>
              {admin && (
                <span className="relative z-10 ml-auto">
                  <StatusControl ticket={t} busy={updatingId === t.id} onChange={onStatusChange} />
                </span>
              )}
            </div>
          </li>
        ))}
      </ul>

      {/* Desktop table */}
      <table className="hidden w-full text-left text-sm md:table">
        <thead className="border-b border-slate-200 bg-slate-50 text-xs uppercase tracking-wide text-slate-500">
          <tr>
            <th className="px-4 py-3 font-medium">Ticket</th>
            {admin && <th className="px-4 py-3 font-medium">Raised by</th>}
            <th className="px-4 py-3 font-medium">Priority</th>
            <th className="px-4 py-3 font-medium">Status</th>
            <th className="px-4 py-3 font-medium">Created</th>
            <th className="px-4 py-3 font-medium">Updated</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-100">
          {tickets.map((t) => (
            <tr key={t.id} className="hover:bg-slate-50">
              <td className="max-w-xs px-4 py-3">
                <Link to={`/tickets/${t.id}`} className="font-medium text-slate-900 hover:text-indigo-600">
                  {t.title}
                </Link>
                <p className="truncate text-xs text-slate-500">{t.description}</p>
              </td>
              {admin && (
                <td className="px-4 py-3">
                  <p className="text-slate-900">{t.creator?.name ?? 'Unknown user'}</p>
                  <p className="text-xs text-slate-500">{t.creator?.email}</p>
                </td>
              )}
              <td className="px-4 py-3"><PriorityBadge priority={t.priority} /></td>
              <td className="px-4 py-3">
                {admin ? (
                  <StatusControl ticket={t} busy={updatingId === t.id} onChange={onStatusChange} />
                ) : (
                  <StatusBadge status={t.status} />
                )}
              </td>
              <td className="whitespace-nowrap px-4 py-3 text-slate-500">{timeAgo(t.created_at)}</td>
              <td className="whitespace-nowrap px-4 py-3 text-slate-500">{timeAgo(t.updated_at)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </>
  )
}
