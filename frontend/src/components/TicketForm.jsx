import { useState } from 'react'
import { LIMITS, PRIORITIES } from '../utils/constants.js'
import Alert from './Alert.jsx'
import FormField from './FormField.jsx'

function validate({ title, description }) {
  const errors = {}
  const t = title.trim()
  const d = description.trim()
  if (!t) errors.title = 'Title is required.'
  else if (t.length < LIMITS.titleMin) errors.title = `Title must be at least ${LIMITS.titleMin} characters.`
  if (!d) errors.description = 'Description is required.'
  else if (d.length < LIMITS.descMin) errors.description = `Please describe the issue in at least ${LIMITS.descMin} characters.`
  return errors
}

export default function TicketForm({ initial, submitLabel, onSubmit, onCancel }) {
  const [values, setValues] = useState({
    title: initial?.title ?? '',
    description: initial?.description ?? '',
    priority: initial?.priority ?? 'Medium',
  })
  const [errors, setErrors] = useState({})
  const [formError, setFormError] = useState('')
  const [submitting, setSubmitting] = useState(false)

  const set = (field) => (e) => {
    setValues((v) => ({ ...v, [field]: e.target.value }))
    if (errors[field]) setErrors((errs) => ({ ...errs, [field]: undefined }))
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    setFormError('')
    const clientErrors = validate(values)
    setErrors(clientErrors)
    if (Object.keys(clientErrors).length) return

    setSubmitting(true)
    try {
      await onSubmit({ title: values.title.trim(), description: values.description.trim(), priority: values.priority })
    } catch (err) {
      setErrors(err.errors || {})
      setFormError(err.message)
      setSubmitting(false)
    }
  }

  return (
    <form onSubmit={handleSubmit} noValidate className="space-y-5">
      <Alert>{formError}</Alert>

      <FormField label="Title" htmlFor="title" error={errors.title}>
        <input
          id="title"
          className={`input ${errors.title ? 'input-error' : ''}`}
          value={values.title}
          onChange={set('title')}
          maxLength={LIMITS.titleMax}
          placeholder="Short summary of the problem"
          aria-invalid={Boolean(errors.title)}
          aria-describedby={errors.title ? 'title-error' : undefined}
          autoFocus
        />
      </FormField>

      <FormField
        label="Description"
        htmlFor="description"
        error={errors.description}
        hint={`${values.description.trim().length}/${LIMITS.descMax} characters`}
      >
        <textarea
          id="description"
          rows={6}
          className={`input resize-y ${errors.description ? 'input-error' : ''}`}
          value={values.description}
          onChange={set('description')}
          maxLength={LIMITS.descMax}
          placeholder="What happened? What did you expect? Any steps to reproduce?"
          aria-invalid={Boolean(errors.description)}
          aria-describedby={errors.description ? 'description-error' : undefined}
        />
      </FormField>

      <fieldset>
        <legend className="mb-1.5 block text-sm font-medium text-slate-700">Priority</legend>
        <div className="grid grid-cols-3 gap-2 sm:max-w-sm">
          {PRIORITIES.map((p) => (
            <label
              key={p}
              className={`cursor-pointer rounded-lg border px-3 py-2 text-center text-sm font-medium transition has-focus-visible:ring-2 has-focus-visible:ring-indigo-500 ${
                values.priority === p
                  ? 'border-indigo-600 bg-indigo-50 text-indigo-700'
                  : 'border-slate-300 bg-white text-slate-600 hover:bg-slate-50'
              }`}
            >
              <input type="radio" name="priority" value={p} checked={values.priority === p} onChange={set('priority')} className="sr-only" />
              {p}
            </label>
          ))}
        </div>
        {errors.priority && <p className="mt-1.5 text-sm text-rose-600">{errors.priority}</p>}
      </fieldset>

      <div className="flex flex-col-reverse gap-2 border-t border-slate-200 pt-5 sm:flex-row sm:justify-end">
        <button type="button" className="btn-secondary" onClick={onCancel} disabled={submitting}>
          Cancel
        </button>
        <button type="submit" className="btn-primary" disabled={submitting}>
          {submitting ? 'Saving…' : submitLabel}
        </button>
      </div>
    </form>
  )
}
