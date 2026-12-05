import { useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { ticketsApi } from '../api/client.js'
import Alert from '../components/Alert.jsx'
import { PriorityBadge, StatusBadge } from '../components/Badges.jsx'
import ConfirmDialog from '../components/ConfirmDialog.jsx'
import EmptyState from '../components/EmptyState.jsx'
import Spinner from '../components/Spinner.jsx'
import { useAuth } from '../context/AuthContext.jsx'
import { useToast } from '../context/ToastContext.jsx'
import { STATUSES } from '../utils/constants.js'
import { formatDateTime, timeAgo } from '../utils/format.js'

function activityText(a) {
  switch (a.action) {
    case 'TICKET_CREATED':
      return 'created this ticket'
    case 'STATUS_UPDATED':
      return (
        <>changed status from <strong>{a.old_value}</strong> to <strong>{a.new_value}</strong></>
      )
    case 'TICKET_UPDATED':
      return a.old_value ? (
        <>edited the ticket and changed priority from <strong>{a.old_value}</strong> to <strong>{a.new_value}</strong></>
      ) : (
        'edited the ticket'
      )
    default:
      return a.action
  }
}

function StatusPanel({ ticket, onUpdated }) {
  const toast = useToast()
  const [status, setStatus] = useState(ticket.status)
  const [note, setNote] = useState('')
  const [saving, setSaving] = useState(false)

  useEffect(() => setStatus(ticket.status), [ticket.status])

  const submit = async (e) => {
    e.preventDefault()
    setSaving(true)
    try {
      const updated = await ticketsApi.updateStatus(ticket.id, status, note.trim())
      toast.success(`Status updated to ${status}.`)
      setNote('')
      onUpdated(updated)
    } catch (err) {
      toast.error(err.message)
    } finally {
      setSaving(false)
    }
  }

  return (
    <form onSubmit={submit} className="card space-y-3 p-5">
      <h2 className="text-sm font-semibold text-slate-900">Update status</h2>
      <select aria-label="New status" className="input" value={status} onChange={(e) => setStatus(e.target.value)}>
        {STATUSES.map((s) => <option key={s}>{s}</option>)}
      </select>
      <textarea
        aria-label="Note (optional)"
        className="input"
        rows={3}
        maxLength={500}
        placeholder="Optional note for the activity log"
        value={note}
        onChange={(e) => setNote(e.target.value)}
      />
      <button type="submit" className="btn-primary w-full" disabled={saving || status === ticket.status}>
        {saving ? 'Updating…' : 'Update status'}
      </button>
    </form>
  )
}

export default function TicketDetailPage() {
  const { id } = useParams()
  const { user } = useAuth()
  const toast = useToast()
  const navigate = useNavigate()
  const [ticket, setTicket] = useState(null)
  const [error, setError] = useState(null)
  const [confirmOpen, setConfirmOpen] = useState(false)
  const [deleting, setDeleting] = useState(false)

  useEffect(() => {
    setTicket(null)
    setError(null)
    ticketsApi.get(id).then(setTicket).catch(setError)
  }, [id])

  const isAdmin = user.role === 'admin'
  const backTo = isAdmin ? '/admin' : '/tickets'

  if (error) {
    return error.status === 404 ? (
      <div className="card">
        <EmptyState
          title="Ticket not found"
          message="This ticket doesn't exist or you don't have access to it."
          action={<Link to={backTo} className="btn-secondary">Back to tickets</Link>}
        />
      </div>
    ) : (
      <Alert>{error.message}</Alert>
    )
  }
  if (!ticket) return <Spinner label="Loading ticket…" />

  const canModify = ticket.created_by === user.user_id && ticket.status === 'Open'

  const handleDelete = async () => {
    setDeleting(true)
    try {
      await ticketsApi.remove(ticket.id)
      toast.success('Ticket deleted.')
      navigate(backTo)
    } catch (err) {
      toast.error(err.message)
      setDeleting(false)
      setConfirmOpen(false)
    }
  }

  return (
    <div className="space-y-6">
      <Link to={backTo} className="text-sm text-slate-500 hover:text-slate-900">← Back to tickets</Link>

      <div className="grid gap-6 lg:grid-cols-3">
        <div className="space-y-6 lg:col-span-2">
          <article className="card p-5 sm:p-6">
            <div className="flex flex-wrap items-center gap-3">
              <StatusBadge status={ticket.status} />
              <PriorityBadge priority={ticket.priority} />
            </div>
            <h1 className="mt-3 break-words text-xl font-semibold text-slate-900 sm:text-2xl">{ticket.title}</h1>
            <p className="mt-4 whitespace-pre-wrap break-words text-sm leading-relaxed text-slate-700">{ticket.description}</p>

            {canModify && (
              <div className="mt-6 flex flex-wrap gap-2 border-t border-slate-200 pt-5">
                <Link to={`/tickets/${ticket.id}/edit`} className="btn-secondary">Edit</Link>
                <button className="btn-secondary text-rose-600 hover:bg-rose-50" onClick={() => setConfirmOpen(true)}>
                  Delete
                </button>
              </div>
            )}
            {!isAdmin && ticket.status !== 'Open' && (
              <p className="mt-6 border-t border-slate-200 pt-5 text-xs text-slate-500">
                This ticket is {ticket.status.toLowerCase()}, so it can no longer be edited or deleted.
              </p>
            )}
          </article>

          <section className="card p-5 sm:p-6">
            <h2 className="text-sm font-semibold text-slate-900">Activity</h2>
            <ol className="mt-4 space-y-5">
              {[...ticket.activities].reverse().map((a, i) => (
                <li key={i} className="relative flex gap-3">
                  <span className="mt-1.5 h-2.5 w-2.5 shrink-0 rounded-full bg-indigo-500 ring-4 ring-indigo-50" />
                  <div className="min-w-0 text-sm">
                    <p className="text-slate-700">
                      <span className="font-medium text-slate-900">{a.performed_by_name ?? 'Unknown user'}</span>{' '}
                      {activityText(a)}
                    </p>
                    {a.action === 'STATUS_UPDATED' && a.description !== `Status changed from ${a.old_value} to ${a.new_value}.` && (
                      <p className="mt-1 rounded-md bg-slate-50 px-3 py-2 text-slate-600">{a.description}</p>
                    )}
                    <time className="mt-0.5 block text-xs text-slate-500" dateTime={a.timestamp} title={formatDateTime(a.timestamp)}>
                      {timeAgo(a.timestamp)}
                    </time>
                  </div>
                </li>
              ))}
            </ol>
          </section>
        </div>

        <aside className="space-y-6">
          {isAdmin && <StatusPanel ticket={ticket} onUpdated={setTicket} />}
          <dl className="card divide-y divide-slate-100 text-sm">
            {[
              ['Raised by', ticket.creator ? <>{ticket.creator.name}<br /><span className="text-slate-500">{ticket.creator.email}</span></> : 'Unknown user'],
              ['Created', formatDateTime(ticket.created_at)],
              ['Last updated', formatDateTime(ticket.updated_at)],
              ['Ticket ID', <span className="font-mono text-xs">{ticket.id}</span>],
            ].map(([label, value]) => (
              <div key={label} className="flex justify-between gap-4 px-5 py-3">
                <dt className="text-slate-500">{label}</dt>
                <dd className="text-right text-slate-900">{value}</dd>
              </div>
            ))}
          </dl>
        </aside>
      </div>

      <ConfirmDialog
        open={confirmOpen}
        title="Delete this ticket?"
        message="This permanently removes the ticket and its history. This cannot be undone."
        confirmLabel="Delete ticket"
        busy={deleting}
        onConfirm={handleDelete}
        onCancel={() => setConfirmOpen(false)}
      />
    </div>
  )
}
