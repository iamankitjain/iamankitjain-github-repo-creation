import { ButtonHTMLAttributes } from 'react'

type Props = ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: 'primary' | 'danger'
  loading?: boolean
}

export default function Button({
  variant = 'primary',
  loading,
  children,
  className = '',
  ...props
}: Props) {
  const base =
    'px-4 py-2 rounded-lg font-medium text-sm transition-colors disabled:opacity-50 disabled:cursor-not-allowed'
  const variants = {
    primary: 'bg-indigo-600 hover:bg-indigo-500 text-white',
    danger:
      'bg-red-600/20 hover:bg-red-600/30 text-red-400 border border-red-600/30',
  }
  return (
    <button
      className={`${base} ${variants[variant]} ${className}`}
      disabled={loading || props.disabled}
      {...props}
    >
      {loading ? 'Loading...' : children}
    </button>
  )
}
