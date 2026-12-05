import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import Alert from '../components/Alert.jsx'
import FormField from '../components/FormField.jsx'
import { useAuth } from '../context/AuthContext.jsx'
import { useToast } from '../context/ToastContext.jsx'
import AuthShell from './AuthShell.jsx'

function validate({ name, email, password, confirm }) {
  const errors = {}
  if (name.trim().length < 2) errors.name = 'Please enter your name (at least 2 characters).'
  if (!/^\S+@\S+\.\S+$/.test(email.trim())) errors.email = 'Please enter a valid email address.'
  if (password.length < 8) errors.password = 'Password must be at least 8 characters.'
  else if (!/[A-Za-z]/.test(password) || !/\d/.test(password)) errors.password = 'Password must contain at least one letter and one number.'
  if (confirm !== password) errors.confirm = 'Passwords do not match.'
  return errors
}

export default function RegisterPage() {
  const { register } = useAuth()
  const toast = useToast()
  const navigate = useNavigate()
  const [values, setValues] = useState({ name: '', email: '', password: '', confirm: '' })
  const [errors, setErrors] = useState({})
  const [formError, setFormError] = useState('')
  const [submitting, setSubmitting] = useState(false)

  const set = (field) => (e) => setValues((v) => ({ ...v, [field]: e.target.value }))

  const handleSubmit = async (e) => {
    e.preventDefault()
    setFormError('')
    const errs = validate(values)
    setErrors(errs)
    if (Object.keys(errs).length) return

    setSubmitting(true)
    try {
      await register(values.name.trim(), values.email.trim(), values.password)
      toast.success('Account created. Welcome to SupportDesk!')
      navigate('/', { replace: true })
    } catch (err) {
      setErrors(err.errors || {})
      setFormError(err.message)
      setSubmitting(false)
    }
  }

  const field = (name, label, type, autoComplete, hint) => (
    <FormField label={label} htmlFor={name} error={errors[name]} hint={hint}>
      <input
        id={name}
        type={type}
        autoComplete={autoComplete}
        className={`input ${errors[name] ? 'input-error' : ''}`}
        value={values[name]}
        onChange={set(name)}
        aria-invalid={Boolean(errors[name])}
      />
    </FormField>
  )

  return (
    <AuthShell
      title="Create an account"
      subtitle="New accounts can raise and track their own tickets."
      footer={
        <>
          Already have an account?{' '}
          <Link to="/login" className="font-medium text-indigo-600 hover:text-indigo-800">Log in</Link>
        </>
      }
    >
      <form onSubmit={handleSubmit} noValidate className="space-y-4">
        <Alert>{formError}</Alert>
        {field('name', 'Full name', 'text', 'name')}
        {field('email', 'Email', 'email', 'email')}
        {field('password', 'Password', 'password', 'new-password', 'At least 8 characters, with a letter and a number.')}
        {field('confirm', 'Confirm password', 'password', 'new-password')}
        <button type="submit" className="btn-primary w-full" disabled={submitting}>
          {submitting ? 'Creating account…' : 'Create account'}
        </button>
      </form>
    </AuthShell>
  )
}
