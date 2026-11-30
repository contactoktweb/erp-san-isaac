'use client'

import { useState } from 'react'
import { Pencil, X } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'

export interface EditField {
  name: string
  label: string
  type?: 'text' | 'number' | 'select' | 'date' | 'textarea'
  options?: readonly string[]
  required?: boolean
  min?: number
  step?: number
  /** Campo no editable (se muestra de referencia, ej. SKU) */
  readOnly?: boolean
  hint?: string
}

export interface RecordEditModalProps {
  title: string
  fields: EditField[]
  initialValues: Record<string, string>
  onClose: () => void
  /** Recibe los valores del formulario como texto; el consumidor los convierte */
  onSave: (values: Record<string, string>) => void
}

const CONTROL_CLASS =
  'h-9 rounded-md border border-input bg-transparent px-3 py-1 text-xs shadow-xs text-foreground focus-visible:ring-1 focus-visible:ring-ring'

/** Modal genérico de edición reutilizable por todos los módulos (Directriz 2 — Modificar). */
export function RecordEditModal({ title, fields, initialValues, onClose, onSave }: RecordEditModalProps) {
  const [values, setValues] = useState<Record<string, string>>(initialValues)
  const [error, setError] = useState<string | null>(null)

  function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()
    for (const field of fields) {
      if (field.readOnly) continue
      const raw = (values[field.name] ?? '').trim()
      if (field.required && !raw) return setError(`El campo "${field.label}" es obligatorio.`)
      if (field.type === 'number' && raw) {
        const numeric = Number(raw)
        if (!Number.isFinite(numeric)) return setError(`"${field.label}" debe ser numérico.`)
        if (field.min !== undefined && numeric < field.min) return setError(`"${field.label}" no puede ser menor a ${field.min}.`)
      }
    }
    onSave(values)
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="record-edit-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-xs animate-in fade-in duration-200"
    >
      <div className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-xl border bg-card p-6 shadow-xl">
        <div className="mb-4 flex items-center justify-between border-b pb-3">
          <div className="flex items-center gap-2">
            <Pencil className="size-4 text-primary" aria-hidden="true" />
            <h3 id="record-edit-title" className="text-base font-bold text-foreground">{title}</h3>
          </div>
          <button type="button" onClick={onClose} aria-label="Cerrar edición" className="text-muted-foreground hover:text-foreground">
            <X className="size-4" />
          </button>
        </div>
        <form onSubmit={handleSubmit} className="flex flex-col gap-3 text-xs">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            {fields.map((field) => {
              const id = `edit-${field.name}`
              const wide = field.type === 'textarea'
              return (
                <div key={field.name} className={`flex flex-col gap-1.5 ${wide ? 'sm:col-span-2' : ''}`}>
                  <label htmlFor={id} className="font-semibold text-foreground">
                    {field.label}
                    {field.required && !field.readOnly ? ' *' : ''}
                  </label>
                  {field.type === 'select' ? (
                    <select
                      id={id}
                      value={values[field.name] ?? ''}
                      disabled={field.readOnly}
                      onChange={(e) => setValues((prev) => ({ ...prev, [field.name]: e.target.value }))}
                      className={CONTROL_CLASS}
                    >
                      {field.options?.map((option) => (
                        <option key={option} value={option}>{option}</option>
                      ))}
                    </select>
                  ) : field.type === 'textarea' ? (
                    <textarea
                      id={id}
                      rows={3}
                      value={values[field.name] ?? ''}
                      readOnly={field.readOnly}
                      onChange={(e) => setValues((prev) => ({ ...prev, [field.name]: e.target.value }))}
                      className="rounded-md border border-input bg-transparent px-3 py-2 text-xs shadow-xs text-foreground focus-visible:ring-1 focus-visible:ring-ring"
                    />
                  ) : (
                    <Input
                      id={id}
                      type={field.type ?? 'text'}
                      min={field.min}
                      step={field.step}
                      value={values[field.name] ?? ''}
                      readOnly={field.readOnly}
                      disabled={field.readOnly}
                      onChange={(e) => setValues((prev) => ({ ...prev, [field.name]: e.target.value }))}
                      className="text-xs"
                    />
                  )}
                  {field.hint && <span className="text-[0.6875rem] text-muted-foreground">{field.hint}</span>}
                </div>
              )
            })}
          </div>
          {error && (
            <p role="alert" className="rounded-md border border-rose-500/30 bg-rose-500/10 p-2 text-rose-700 dark:text-rose-300">
              {error}
            </p>
          )}
          <div className="mt-1 flex justify-end gap-2 border-t pt-4">
            <Button type="button" variant="outline" size="sm" onClick={onClose}>Cancelar</Button>
            <Button type="submit" size="sm" className="font-semibold">Guardar cambios</Button>
          </div>
        </form>
      </div>
    </div>
  )
}

