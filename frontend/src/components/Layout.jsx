import { Link, NavLink, Outlet, useNavigate } from 'react-router-dom'
import { useAuth } from '../context/AuthContext.jsx'
import { useToast } from '../context/ToastContext.jsx'

export default function Layout() {
  const { user, logout } = useAuth()
  const toast = useToast()
  const navigate = useNavigate()
  const isAdmin = user.role === 'admin'

  const handleLogout = () => {
    logout()
    toast.success('You have been logged out.')
    navigate('/login')
  }

  const navClass = ({ isActive }) =>
    `rounded-md px-3 py-1.5 text-sm font-medium ${isActive ? 'bg-indigo-50 text-indigo-700' : 'text-slate-600 hover:text-slate-900'}`

  return (
    <div className="min-h-screen">
      <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/90 backdrop-blur">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-x-4 gap-y-2 px-4 py-3 sm:px-6">
          <Link to="/" className="flex items-center gap-2 font-semibold text-slate-900">
            <span className="grid h-8 w-8 place-items-center rounded-lg bg-indigo-600 text-sm font-bold text-white">S</span>
            SupportDesk
          </Link>

          <nav className="order-last flex w-full gap-1 sm:order-none sm:w-auto">
            {isAdmin ? (
              <NavLink to="/admin" className={navClass}>All tickets</NavLink>
            ) : (
              <>
                <NavLink to="/tickets" end className={navClass}>My tickets</NavLink>
                <NavLink to="/tickets/new" className={navClass}>New ticket</NavLink>
              </>
            )}
          </nav>

          <div className="ml-auto flex items-center gap-3">
            <div className="hidden text-right sm:block">
              <p className="text-sm font-medium leading-tight text-slate-900">
                {user.name}
                {isAdmin && <span className="ml-2 rounded bg-indigo-50 px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-indigo-700">Admin</span>}
              </p>
              <p className="text-xs leading-tight text-slate-500">{user.email}</p>
            </div>
            <button onClick={handleLogout} className="btn-secondary px-3 py-1.5">
              Log out
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-4 py-6 sm:px-6 sm:py-8">
        <Outlet />
      </main>
    </div>
  )
}
