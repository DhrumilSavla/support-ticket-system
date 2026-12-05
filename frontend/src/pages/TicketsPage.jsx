import { useCallback, useEffect, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { ticketsApi } from '../api/client.js'
import Alert from '../components/Alert.jsx'
import EmptyState from '../components/EmptyState.jsx'
import Pagination from '../components/Pagination.jsx'
import Spinner from '../components/Spinner.jsx'
import StatsCards from '../components/StatsCards.jsx'
import TicketFilters from '../components/TicketFilters.jsx'
import TicketList from '../components/TicketList.jsx'
import { useToast } from '../context/ToastContext.jsx'
import { PAGE_SIZE } from '../utils/constants.js'

/** Dashboard for both roles: users see their own tickets, admins see (and manage) every ticket. */
export default function TicketsPage({ admin = false }) {
  const toast = useToast()
  const [params, setParams] = useSearchParams()
  const [data, setData] = useState(null)
  const [stats, setStats] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [reloadKey, setReloadKey] = useState(0)
  const [updatingId, setUpdatingId] = useState(null)

  const filters = {
    search: params.get('search') || '',
    status: params.get('status') || '',
    priority: params.get('priority') || '',
    sort: params.get('sort') || 'newest',
    page: Number(params.get('page')) || 1,
  }
  const queryKey = params.toString()

  useEffect(() => {
    let cancelled = false
    setLoading(true)
    setError('')
    ticketsApi
      .list({ ...filters, page_size: PAGE_SIZE })
      .then((d) => !cancelled && setData(d))
      .catch((err) => !cancelled && setError(err.message))
      .finally(() => !cancelled && setLoading(false))
    return () => { cancelled = true }
  }, [queryKey, reloadKey]) // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    ticketsApi.stats().then(setStats).catch(() => setStats(null))
  }, [reloadKey])

  const updateFilters = useCallback(
    (patch) => {
      setParams(
        (prev) => {
          const next = new URLSearchParams(prev)
          Object.entries(patch).forEach(([k, v]) => (v && !(k === 'sort' && v === 'newest') ? next.set(k, v) : next.delete(k)))
          if (!('page' in patch)) next.delete('page') // new filters start at page 1
          return next
        },
        { replace: true },
      )
    },
    [setParams],
  )

  const handleStatusChange = async (ticket, status) => {
    setUpdatingId(ticket.id)
    try {
      await ticketsApi.updateStatus(ticket.id, status)
      toast.success(`"${ticket.title}" marked as ${status}.`)
      setReloadKey((k) => k + 1)
    } catch (err) {
      toast.error(err.message)
    } finally {
      setUpdatingId(null)
    }
  }

  const hasFilters = filters.search || filters.status || filters.priority
  const tickets = data?.items ?? []

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold text-slate-900">{admin ? 'All tickets' : 'My tickets'}</h1>
          <p className="mt-1 text-sm text-slate-500">
            {admin ? 'Review, filter and update the status of every support ticket.' : 'Track the support requests you have raised.'}
          </p>
        </div>
        {!admin && (
          <Link to="/tickets/new" className="btn-primary self-start sm:self-auto">+ New ticket</Link>
        )}
      </div>

      <StatsCards stats={stats} activeStatus={filters.status} onSelect={(status) => updateFilters({ status })} />

      <div className="card overflow-hidden">
        <div className="border-b border-slate-200 p-4">
          <TicketFilters filters={filters} onChange={updateFilters} />
        </div>

        {error ? (
          <div className="space-y-3 p-4">
            <Alert>{error}</Alert>
            <button className="btn-secondary" onClick={() => setReloadKey((k) => k + 1)}>Try again</button>
          </div>
        ) : loading && !data ? (
          <Spinner label="Loading tickets…" />
        ) : tickets.length === 0 ? (
          hasFilters ? (
            <EmptyState
              title="No tickets match your filters"
              message="Try a different search term or clear the filters."
              action={<button className="btn-secondary" onClick={() => updateFilters({ search: '', status: '', priority: '' })}>Clear filters</button>}
            />
          ) : admin ? (
            <EmptyState title="No tickets yet" message="Tickets raised by users will appear here." />
          ) : (
            <EmptyState
              title="You haven't raised any tickets"
              message="Having trouble with something? Create a ticket and our team will get back to you."
              action={<Link to="/tickets/new" className="btn-primary">Create your first ticket</Link>}
            />
          )
        ) : (
          <div className={loading ? 'opacity-60 transition-opacity' : 'transition-opacity'}>
            <TicketList tickets={tickets} admin={admin} updatingId={updatingId} onStatusChange={handleStatusChange} />
            <Pagination
              page={data.page}
              pages={data.pages}
              total={data.total}
              pageSize={data.page_size}
              onPage={(page) => updateFilters({ page: String(page) })}
            />
          </div>
        )}
      </div>
    </div>
  )
}
