import type { Metadata } from 'next'
import Link from 'next/link'
import { ExternalLink, HelpCircle } from 'lucide-react'
import { Github } from '@/components/brand-icons'
import styles from '../support.module.css'

const ISSUES_URL = 'https://github.com/zznam/cursor-cafe-game-portal/issues'

export const metadata: Metadata = {
  title: 'Contact — Cursor Café',
  description: 'Report a game problem, suggest an improvement, or find help at Cursor Café.',
}

export default function ContactPage() {
  return (
    <div className={styles.page}>
      <header className={styles.heading}>
        <h1>Contact us</h1>
        <p>Found a bug or have an idea for the café? Prepare a draft here and review it on GitHub before posting.</p>
      </header>
      <div className={`${styles.columns} ${styles.contactColumns}`}>
        <section className={styles.panel} aria-labelledby="report-heading">
          <h2 id="report-heading">Prepare a report</h2>
          <p id="contact-help">Issues are public and require a GitHub account. Keep passwords and private details out of your report.</p>
          <form className={styles.form} action={`${ISSUES_URL}/new`} method="get" target="_blank" rel="noopener noreferrer" aria-describedby="contact-help">
            <div>
              <label htmlFor="contact-title">Title</label>
              <input id="contact-title" name="title" required maxLength={120} placeholder="A short summary of your idea or issue" />
            </div>
            <div>
              <label htmlFor="contact-message">Details</label>
              <textarea id="contact-message" name="body" required maxLength={4000} rows={6} aria-describedby="details-help" />
              <p id="details-help" className={styles.formHelp}>For a bug, include the game, your device and browser, and what happened.</p>
            </div>
            <div className={styles.actions}>
              <button type="submit" className="action-primary">Review on GitHub <ExternalLink size={16} aria-hidden="true" /></button>
            </div>
            <p className={styles.formHelp}>Opens your draft in a new tab.</p>
          </form>
        </section>
        <aside className={styles.rail}>
          <h2>Find help</h2>
          <div className={styles.railLinks}>
            <Link href="/faq"><HelpCircle aria-hidden="true" /> Frequently asked questions</Link>
            <a href={ISSUES_URL}><Github aria-hidden="true" /> Browse project issues</a>
          </div>
        </aside>
      </div>
    </div>
  )
}
