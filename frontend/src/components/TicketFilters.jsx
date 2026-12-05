import { useEffect, useState } from 'react'
import { PRIORITIES, SORTS, STATUSES } from '../utils/constants.js'

export default function TicketFilters({ filters, onChange, searchPlaceholder = 'Search by title…' }) {
  const [search, setSearch] = useState(filters.search)

  // Keep the input in sync when filters are cleared from elsewhere.
  useEffect(() => setSearch(filters.search), [filters.search])

  // Debounce typing so we do not hit the API on every keystroke.
  useEffect(() => {
    if (search === filters.search) return
    const t = setTimeout(() => onChange({ search }), 350)
    return () => clearTimeout(t)
  }, [search]) // eslint-disable-line react-hooks/exhaustive-deps

  const hasFilters = filters.search || filters.status || filters.priority

  return (
    <div className="flex flex-col gap-3 md:flex-row md:items-center">
      <div className="relative flex-1">
        <span className="pointer-events-none absolute inset-y-0 left-3 flex items-center text-slate-400" aria-hidden>⌕</span>
        <input
          type="search"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder={searchPlaceholder}
          aria-label="Search tickets by title"
          maxLength={100}
          className="input pl-8"
        />
      </div>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:flex">
        <select aria-label="Filter by status" className="input md:w-36" value={filters.status} onChange={(e) => onChange({ status: e.target.value })}>
          <option value="">All statuses</option>
          {STATUSES.map((s) => <option key={s}>{s}</option>)}
        </select>
        <select aria-label="Filter by priority" className="input md:w-36" value={filters.priority} onChange={(e) => onChange({ priority: e.target.value })}>
          <option value="">All priorities</option>
          {PRIORITIES.map((p) => <option key={p}>{p}</option>)}
        </select>
        <select aria-label="Sort tickets" className="input col-span-2 sm:col-span-1 md:w-40" value={filters.sort} onChange={(e) => onChange({ sort: e.target.value })}>
          {SORTS.map((s) => <option key={s.value} value={s.value}>{s.label}</option>)}
        </select>
      </div>
      {hasFilters && (
        <button className="text-sm font-medium text-indigo-600 hover:text-indigo-800" onClick={() => onChange({ search: '', status: '', priority: '' })}>
          Clear
        </button>
      )}
    </div>
  )
}
