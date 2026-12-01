'use client'

import { useRef } from 'react'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { Code, Info, Mail, Menu, CircleHelp, X } from 'lucide-react'
import { primaryLinks, isActivePath } from './header-nav'

const communityLinks = [
  { href: '/contribute', label: 'Contribute', icon: Code },
  { href: '/about', label: 'About', icon: Info },
  { href: '/faq', label: 'FAQ', icon: CircleHelp },
  { href: '/contact', label: 'Contact', icon: Mail },
]

export function MobileNav() {
  const dialog = useRef<HTMLDialogElement>(null)
  const pathname = usePathname() ?? '/'
  return (
    <div className="mobile-nav">
      <button type="button" aria-label="Open menu" aria-haspopup="dialog" onClick={() => dialog.current?.showModal()}>
        <Menu aria-hidden="true" />
      </button>
      <dialog ref={dialog} aria-labelledby="mobile-menu-title" onClick={event => {
        if (event.target === dialog.current) dialog.current.close()
      }}>
        <div className="mobile-menu-panel">
          <div className="mobile-menu-title">
            <h2 id="mobile-menu-title">Menu</h2>
            <button type="button" aria-label="Close menu" onClick={() => dialog.current?.close()}><X /></button>
          </div>
          <nav aria-label="Mobile navigation">
            {[...primaryLinks, ...communityLinks].map(({ href, label, icon: Icon }) => (
              <Link key={href} href={href} onClick={() => dialog.current?.close()}
                aria-current={isActivePath(pathname, href) ? 'page' : undefined}>
                <Icon size={19} aria-hidden="true" />{label}
              </Link>
            ))}
          </nav>
        </div>
      </dialog>
    </div>
  )
}
