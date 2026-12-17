import { useEffect, useRef, type ClipboardEvent, type KeyboardEvent } from 'react'

interface OtpInputProps {
  length: number
  value: string
  onChange: (value: string) => void
  onComplete?: (value: string) => void
  disabled?: boolean
  autoFocus?: boolean
  id?: string
}

/** One box per digit: typing advances, backspace steps back, paste fills every box. */
export default function OtpInput({
  length,
  value,
  onChange,
  onComplete,
  disabled,
  autoFocus,
  id,
}: OtpInputProps) {
  const refs = useRef<(HTMLInputElement | null)[]>([])
  /** Digits entered so far. A ref, because focus moves before React re-renders with the new value. */
  const filled = useRef(value.length)
  const digits = Array.from({ length }, (_, i) => value[i] ?? '')

  const focus = (i: number) => {
    const el = refs.current[Math.max(0, Math.min(length - 1, i))]
    el?.focus()
    el?.select()
  }

  useEffect(() => {
    filled.current = value.length
  }, [value])

  // Boxes lose focus while disabled (verifying); put the cursor back afterwards.
  useEffect(() => {
    if (!disabled) focus(value.length)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [disabled])

  function commit(next: string) {
    const clean = next.replace(/\D/g, '').slice(0, length)
    filled.current = clean.length
    onChange(clean)
    if (clean.length === length) onComplete?.(clean)
  }

  function handleInput(i: number, raw: string) {
    const typed = raw.replace(/\D/g, '')
    if (!typed) return
    // Several digits at once (autofill or a fast typist): spread them from this box on.
    const next = (value.slice(0, i) + typed).slice(0, length)
    commit(next)
    focus(next.length >= length ? length - 1 : next.length)
  }

  function handleKeyDown(i: number, e: KeyboardEvent<HTMLInputElement>) {
    if (e.key === 'Backspace') {
      e.preventDefault()
      if (digits[i]) {
        commit(value.slice(0, i) + value.slice(i + 1))
      } else if (i > 0) {
        commit(value.slice(0, i - 1) + value.slice(i))
        focus(i - 1)
      }
    } else if (e.key === 'ArrowLeft') {
      e.preventDefault()
      focus(i - 1)
    } else if (e.key === 'ArrowRight') {
      e.preventDefault()
      focus(i + 1)
    }
  }

  function handlePaste(e: ClipboardEvent<HTMLInputElement>) {
    e.preventDefault()
    const pasted = e.clipboardData.getData('text').replace(/\D/g, '').slice(0, length)
    if (!pasted) return
    commit(pasted)
    focus(pasted.length >= length ? length - 1 : pasted.length)
  }

  return (
    <div className="flex justify-center gap-3" role="group" aria-label="One-time code">
      {digits.map((d, i) => (
        <input
          key={i}
          ref={(el) => {
            refs.current[i] = el
          }}
          id={i === 0 ? id : undefined}
          type="text"
          inputMode="numeric"
          pattern="[0-9]*"
          autoComplete={i === 0 ? 'one-time-code' : 'off'}
          aria-label={`Digit ${i + 1}`}
          maxLength={length}
          value={d}
          disabled={disabled}
          autoFocus={autoFocus && i === 0}
          onFocus={(e) => {
            // Keep digits contiguous: jump to the first empty box.
            if (i > filled.current) return focus(filled.current)
            e.target.select()
          }}
          onChange={(e) => handleInput(i, e.target.value.replace(d, '') || e.target.value)}
          onKeyDown={(e) => handleKeyDown(i, e)}
          onPaste={handlePaste}
          className={`h-14 w-12 rounded-xl border bg-slate-50 dark:bg-slate-950 text-center text-2xl font-semibold tabular-nums text-slate-900 dark:text-slate-50 outline-none transition focus:border-blue-500 focus:bg-white dark:focus:bg-slate-900 focus:ring-2 focus:ring-blue-100 disabled:opacity-60 ${
            d ? 'border-slate-300 dark:border-slate-600' : 'border-slate-200 dark:border-slate-700'
          }`}
        />
      ))}
    </div>
  )
}
