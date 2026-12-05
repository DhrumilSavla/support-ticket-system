import { useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { ticketsApi } from '../api/client.js'
import Alert from '../components/Alert.jsx'
import Spinner from '../components/Spinner.jsx'
import TicketForm from '../components/TicketForm.jsx'
import { useToast } from '../context/ToastContext.jsx'

export default function EditTicketPage() {
  const { id } = useParams()
  const navigate = useNavigate()
  const toast = useToast()
  const [ticket, setTicket] = useState(null)
  const [error, setError] = useState('')

  useEffect(() => {
    ticketsApi.get(id).then(setTicket).catch((err) => setError(err.message))
  }, [id])

  const handleSubmit = async (values) => {
    const changed = Object.fromEntries(Object.entries(values).filter(([k, v]) => ticket[k] !== v))
    if (Object.keys(changed).length) {
      await ticketsApi.update(id, changed)
      toast.success('Ticket updated.')
    }
    navigate(`/tickets/${id}`)
  }

  if (error) {
    return (
      <div className="mx-auto max-w-2xl space-y-4">
        <Alert>{error}</Alert>
        <Link to="/tickets" className="btn-secondary">Back to my tickets</Link>
      </div>
    )
  }
  if (!ticket) return <Spinner />

  return (
    <div className="mx-auto max-w-2xl">
      <Link to={`/tickets/${id}`} className="text-sm text-slate-500 hover:text-slate-900">← Back to ticket</Link>
      <h1 className="mt-2 text-2xl font-semibold text-slate-900">Edit ticket</h1>
      <div className="card mt-6 p-5 sm:p-6">
        {ticket.status !== 'Open' ? (
          <Alert type="info">
            This ticket is <strong>{ticket.status}</strong> and can no longer be edited. Only open tickets can be changed.
          </Alert>
        ) : (
          <TicketForm initial={ticket} submitLabel="Save changes" onSubmit={handleSubmit} onCancel={() => navigate(`/tickets/${id}`)} />
        )}
      </div>
    </div>
  )
}
