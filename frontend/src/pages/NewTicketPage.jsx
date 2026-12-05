import { useNavigate } from 'react-router-dom'
import { ticketsApi } from '../api/client.js'
import TicketForm from '../components/TicketForm.jsx'
import { useToast } from '../context/ToastContext.jsx'

export default function NewTicketPage() {
  const navigate = useNavigate()
  const toast = useToast()

  const handleSubmit = async (values) => {
    const ticket = await ticketsApi.create(values)
    toast.success('Ticket created. Our team will take a look soon.')
    navigate(`/tickets/${ticket.id}`)
  }

  return (
    <div className="mx-auto max-w-2xl">
      <h1 className="text-2xl font-semibold text-slate-900">New ticket</h1>
      <p className="mt-1 text-sm text-slate-500">Describe your issue and we&apos;ll get back to you.</p>
      <div className="card mt-6 p-5 sm:p-6">
        <TicketForm submitLabel="Create ticket" onSubmit={handleSubmit} onCancel={() => navigate('/tickets')} />
      </div>
    </div>
  )
}
