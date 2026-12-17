import type { ReactNode, SVGProps } from 'react'

type IconProps = SVGProps<SVGSVGElement>

/** Duotone: a soft filled shape (`fill`) under a crisp stroke (`line`). */
function Duo({ tone, line, ...props }: Omit<IconProps, 'fill'> & { tone?: ReactNode; line: ReactNode }) {
  return (
    <svg
      viewBox="0 0 24 24"
      width={20}
      height={20}
      fill="none"
      stroke="currentColor"
      strokeWidth={1.8}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      {...props}
    >
      {tone ? (
        <g fill="currentColor" fillOpacity={0.18} stroke="none">
          {tone}
        </g>
      ) : null}
      {line}
    </svg>
  )
}

export const HomeIcon = (p: IconProps) => (
  <Duo
    {...p}
    tone={<path d="M4 10.5 12 4l8 6.5V20H4z" />}
    line={<path d="M3 10.5 12 3l9 7.5V20a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z" />}
  />
)
export const ListIcon = (p: IconProps) => (
  <Duo
    {...p}
    tone={<rect x="4" y="3" width="16" height="18" rx="3" />}
    line={
      <>
        <rect x="4" y="3" width="16" height="18" rx="3" />
        <path d="M8 8h8M8 12h8M8 16h5" />
      </>
    }
  />
)
export const PlusIcon = (p: IconProps) => (
  <Duo {...p} tone={<circle cx="12" cy="12" r="9" />} line={<path d="M12 7.5v9M7.5 12h9" />} />
)
export const SendIcon = (p: IconProps) => (
  <Duo
    {...p}
    tone={<path d="M21 3 3 10.5l7.5 3 3 7.5z" />}
    line={<path d="M21 3 3 10.5l7.5 3 3 7.5zM10.5 13.5 21 3" />}
  />
)
export const ReceiveIcon = (p: IconProps) => (
  <Duo
    {...p}
    tone={<rect x="3" y="14" width="18" height="7" rx="2" />}
    line={<path d="M12 3v11m0 0-4-4m4 4 4-4M3 14v5a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-5" />}
  />
)
export const BankIcon = (p: IconProps) => (
  <Duo
    {...p}
    tone={<path d="M3 9.5 12 4l9 5.5z" />}
    line={<path d="M3 9.5 12 4l9 5.5M5 10v8M9.5 10v8M14.5 10v8M19 10v8M3 20.5h18" />}
  />
)
export const StoreIcon = (p: IconProps) => (
  <Duo
    {...p}
    tone={<path d="M4 10v10h16V10z" />}
    line={<path d="M4 9.5V20h16V9.5M3 4h18l-1.5 5.5a2.5 2.5 0 0 1-5 0 2.5 2.5 0 0 1-5 0 2.5 2.5 0 0 1-5 0zM10 20v-5h4v5" />}
  />
)
export const QrIcon = (p: IconProps) => (
  <Duo
    {...p}
    tone={
      <>
        <rect x="3" y="3" width="7" height="7" rx="1.5" />
        <rect x="14" y="3" width="7" height="7" rx="1.5" />
        <rect x="3" y="14" width="7" height="7" rx="1.5" />
      </>
    }
    line={
      <>
        <rect x="3" y="3" width="7" height="7" rx="1.5" />
        <rect x="14" y="3" width="7" height="7" rx="1.5" />
        <rect x="3" y="14" width="7" height="7" rx="1.5" />
        <path d="M14 14h3v3M21 14v.01M14 21h7v-4" />
      </>
    }
  />
)
export const EyeIcon = (p: IconProps) => (
  <Duo
    {...p}
    tone={<circle cx="12" cy="12" r="3" />}
    line={
      <>
        <path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z" />
        <circle cx="12" cy="12" r="3" />
      </>
    }
  />
)
export const EyeOffIcon = (p: IconProps) => (
  <Duo
    {...p}
    line={
      <path d="M10.6 5.1A10 10 0 0 1 12 5c6.5 0 10 7 10 7a17 17 0 0 1-2.2 3.2M6.6 6.6C3.7 8.4 2 12 2 12s3.5 7 10 7a9.7 9.7 0 0 0 5.4-1.6M3 3l18 18M9.9 9.9a3 3 0 0 0 4.2 4.2" />
    }
  />
)
export const CopyIcon = (p: IconProps) => (
  <Duo
    {...p}
    tone={<rect x="9" y="9" width="11" height="11" rx="2" />}
    line={
      <>
        <rect x="9" y="9" width="11" height="11" rx="2" />
        <path d="M5 15V5a1 1 0 0 1 1-1h10" />
      </>
    }
  />
)
export const LogoutIcon = (p: IconProps) => (
  <Duo
    {...p}
    tone={<path d="M5 3h7v18H5a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1z" />}
    line={<path d="M15 17l5-5-5-5M20 12H9M12 21H5a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1h7" />}
  />
)
export const ChevronRightIcon = (p: IconProps) => <Duo {...p} line={<path d="m9 6 6 6-6 6" />} />
export const SwapIcon = (p: IconProps) => <Duo {...p} line={<path d="M4 8h13l-3-3M20 16H7l3 3" />} />
export const GiftIcon = (p: IconProps) => (
  <Duo
    {...p}
    tone={<rect x="5" y="12" width="14" height="9" rx="1" />}
    line={
      <>
        <rect x="3" y="8" width="18" height="4" rx="1" />
        <path d="M12 8v13M19 12v8a1 1 0 0 1-1 1H6a1 1 0 0 1-1-1v-8M7.5 8a2.5 2.5 0 0 1 0-5C10 3 12 8 12 8s2-5 4.5-5a2.5 2.5 0 0 1 0 5" />
      </>
    }
  />
)
export const BoltIcon = (p: IconProps) => (
  <Duo {...p} tone={<path d="M13 2 4 14h7l-1 8 9-12h-7z" />} line={<path d="M13 2 4 14h7l-1 8 9-12h-7z" />} />
)
export const LinkIcon = (p: IconProps) => (
  <Duo
    {...p}
    line={<path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1" />}
  />
)
export const UserIcon = (p: IconProps) => (
  <Duo
    {...p}
    tone={<circle cx="12" cy="8" r="4" />}
    line={<path d="M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM4 21a8 8 0 0 1 16 0" />}
  />
)
export const SettingsIcon = (p: IconProps) => (
  <Duo
    {...p}
    tone={<circle cx="12" cy="12" r="3" />}
    line={
      <>
        <circle cx="12" cy="12" r="3" />
        <path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z" />
      </>
    }
  />
)
export const ChevronDownIcon = (p: IconProps) => <Duo {...p} line={<path d="m6 9 6 6 6-6" />} />
export const ShieldIcon = (p: IconProps) => (
  <Duo
    {...p}
    tone={<path d="M12 3 4 6v6c0 5 3.5 8 8 9 4.5-1 8-4 8-9V6z" />}
    line={<path d="M12 3 4 6v6c0 5 3.5 8 8 9 4.5-1 8-4 8-9V6zM8.5 12l2.5 2.5 4.5-5" />}
  />
)
export const VaultIcon = (p: IconProps) => (
  <Duo
    {...p}
    tone={<rect x="3" y="4" width="18" height="15" rx="3" />}
    line={
      <>
        <rect x="3" y="4" width="18" height="15" rx="3" />
        <circle cx="12" cy="11.5" r="3.2" />
        <path d="M12 8.3V7M12 16v-1.3M15.2 11.5h1.3M7.5 11.5h1.3M7 19v2M17 19v2" />
      </>
    }
  />
)
export const LockIcon = (p: IconProps) => (
  <Duo
    {...p}
    tone={<rect x="5" y="10.5" width="14" height="10" rx="2.5" />}
    line={
      <>
        <rect x="5" y="10.5" width="14" height="10" rx="2.5" />
        <path d="M8 10.5V7.5a4 4 0 0 1 8 0v3M12 14.5v2" />
      </>
    }
  />
)
export const UsersIcon = (p: IconProps) => (
  <Duo
    {...p}
    tone={<circle cx="9" cy="8" r="3.5" />}
    line={
      <>
        <circle cx="9" cy="8" r="3.5" />
        <path d="M2.5 20a6.5 6.5 0 0 1 13 0M16 4.8a3.5 3.5 0 0 1 0 6.4M18 14.2a6.5 6.5 0 0 1 3.5 5.8" />
      </>
    }
  />
)
export const CloseIcon = (p: IconProps) => <Duo {...p} line={<path d="m6 6 12 12M18 6 6 18" />} />
export const CheckIcon = (p: IconProps) => <Duo {...p} line={<path d="m5 12.5 4.5 4.5L19 7.5" />} />
export const SunIcon = (p: IconProps) => (
  <Duo
    {...p}
    tone={<circle cx="12" cy="12" r="4" />}
    line={
      <>
        <circle cx="12" cy="12" r="4" />
        <path d="M12 2.5v2.2M12 19.3v2.2M4.2 4.2l1.6 1.6M18.2 18.2l1.6 1.6M2.5 12h2.2M19.3 12h2.2M4.2 19.8l1.6-1.6M18.2 5.8l1.6-1.6" />
      </>
    }
  />
)
export const MoonIcon = (p: IconProps) => (
  <Duo
    {...p}
    tone={<path d="M19 13.5A7.5 7.5 0 1 1 10.5 5 6 6 0 0 0 19 13.5z" />}
    line={<path d="M19 13.5A7.5 7.5 0 1 1 10.5 5 6 6 0 0 0 19 13.5z" />}
  />
)
