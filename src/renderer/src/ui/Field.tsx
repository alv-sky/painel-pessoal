import { createContext, useContext, useId, type ReactNode } from 'react'
import { CircleAlert } from 'lucide-react'
import { cx } from './cx'

interface FieldContextValue {
  id: string
  describedBy: string | undefined
  invalid: boolean
  required: boolean
}

const FieldContext = createContext<FieldContextValue | null>(null)

export interface FieldProps {
  label: string
  /** Muted help text under the control. */
  hint?: ReactNode
  /** Error message. Turns the control red and is announced to screen readers. */
  error?: ReactNode
  /** Adds the asterisk. It does not validate anything. */
  required?: boolean
  className?: string
  /** One control: TextInput, TextArea, MoneyInput, DateInput or Select. It is wired to the label automatically. */
  children: ReactNode
}

/** Label, control, hint and error message, wired together for accessibility. */
export function Field({ label, hint, error, required = false, className, children }: FieldProps) {
  const id = useId()
  const hintId = `${id}-hint`
  const errorId = `${id}-error`
  const describedBy = [error ? errorId : null, hint ? hintId : null].filter(Boolean).join(' ') || undefined
  return (
    <FieldContext value={{ id, describedBy, invalid: Boolean(error), required }}>
      <div className={cx('gd-field', className)}>
        <label className="gd-label" htmlFor={id}>
          {label}
          {required ? <span className="gd-req" aria-hidden="true">*</span> : null}
        </label>
        {children}
        {hint ? <p className="gd-hint" id={hintId}>{hint}</p> : null}
        {error ? <p className="gd-error" id={errorId} role="alert"><CircleAlert aria-hidden="true" />{error}</p> : null}
      </div>
    </FieldContext>
  )
}

/** For controls: the id, aria-describedby, invalid and required values, taken from the surrounding <Field> unless given. */
export function useFieldControl(own: { id?: string; invalid?: boolean; 'aria-describedby'?: string }) {
  const field = useContext(FieldContext)
  const fallbackId = useId()
  const describedBy = [own['aria-describedby'], field?.describedBy].filter(Boolean).join(' ') || undefined
  return {
    id: own.id ?? field?.id ?? fallbackId,
    invalid: own.invalid ?? field?.invalid ?? false,
    describedBy,
    required: field?.required ?? false,
  }
}
