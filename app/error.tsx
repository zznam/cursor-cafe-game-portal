'use client'

import Link from 'next/link'
import { Coffee } from 'lucide-react'
import styles from './support.module.css'

export default function ErrorPage({ retry }: { retry: () => void }) {
  return (
    <div className={styles.page}>
      <section className={styles.recovery} role="alert">
        <Coffee size={32} aria-hidden="true" />
        <h1>The café is taking a quick break</h1>
        <p>We couldn’t load this page. Give it another try in a moment.</p>
        <div className={styles.actions}>
          <button onClick={retry} className="action-primary">Try again</button>
          <Link href="/contact" className="action-secondary">Report a problem</Link>
        </div>
      </section>
    </div>
  )
}
