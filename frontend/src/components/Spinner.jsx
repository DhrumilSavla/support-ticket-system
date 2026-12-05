export default function Spinner({ fullScreen = false, label = 'Loading…' }) {
  const spinner = (
    <div className="flex items-center justify-center gap-3 py-12 text-sm text-slate-500" role="status">
      <span className="h-5 w-5 animate-spin rounded-full border-2 border-slate-300 border-t-indigo-600" />
      {label}
    </div>
  )
  return fullScreen ? <div className="flex min-h-screen items-center justify-center">{spinner}</div> : spinner
}
