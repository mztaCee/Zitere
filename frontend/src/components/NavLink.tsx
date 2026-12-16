import type { AnchorHTMLAttributes } from 'react'
import { hrefOf, type Route } from '../routes'

interface NavLinkProps extends Omit<AnchorHTMLAttributes<HTMLAnchorElement>, 'href' | 'onClick'> {
  to: Route
  active?: boolean
  onNavigate: (route: Route) => void
}

/** In-app link: a plain click switches screens, while ctrl/middle click opens a new tab as usual. */
export default function NavLink({ to, active, onNavigate, ...rest }: NavLinkProps) {
  return (
    <a
      {...rest}
      href={hrefOf(to)}
      aria-current={active ? 'page' : undefined}
      onClick={(e) => {
        if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return
        e.preventDefault()
        onNavigate(to)
      }}
    />
  )
}
