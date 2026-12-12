import type { ButtonProps, InputProps } from '../types'

const buttonStyles = {
  primary: 'bg-blue-600 text-white hover:bg-blue-700',
  secondary: 'bg-slate-100 text-slate-800 hover:bg-slate-200',
}

export function Button({ variant = 'primary', className = '', ...props }: ButtonProps) {
  return (
    <button
      className={`mt-2 w-full rounded-xl px-4 py-3.5 text-base font-medium transition-colors disabled:cursor-not-allowed disabled:opacity-60 ${buttonStyles[variant]} ${className}`}
      {...props}
    />
  )
}

export function Input({ className = '', ...props }: InputProps) {
  return (
    <input
      className={`my-2.5 w-full rounded-xl border border-slate-200 bg-white px-3.5 py-3.5 text-base text-slate-900 outline-none placeholder:text-slate-400 focus:border-blue-500 focus:ring-2 focus:ring-blue-100 ${className}`}
      {...props}
    />
  )
}
