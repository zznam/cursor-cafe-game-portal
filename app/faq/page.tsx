import type { Metadata } from 'next'
import type { ReactNode } from 'react'
import Link from 'next/link'
import { ChevronDown } from 'lucide-react'
import styles from '../support.module.css'

export const metadata: Metadata = {
  title: 'Frequently asked questions — Cursor Café',
  description: 'Help with playing games, tracking scores, and contributing to Cursor Café.',
}

const repository = 'https://github.com/zznam/cursor-cafe-game-portal'

type Topic = {
  id: string
  title: string
  questions: { question: string; answer: ReactNode }[]
}

const topics: Topic[] = [
  {
    id: 'playing', title: 'Playing games',
    questions: [
      { question: 'Are the games free to play?', answer: <>Yes. Choose a game in the <Link className={styles.textLink} href="/games">game library</Link> and start playing in your browser. Every game is free and you can play as a guest.</> },
      { question: 'What devices can I play on?', answer: 'Look at the controls on each game page. Touch-friendly games work on phones and tablets. Other games need a keyboard or mouse.' },
      { question: 'How do leaderboards work?', answer: 'After a scored round, you can submit your result with a display name. The leaderboard on the game page shows how it compares with other submitted scores.' },
      { question: 'Can I save my progress?', answer: <>Rounds are session-based. Your browser remembers your favorites, recently played games, and <Link className={styles.textLink} href="/passport">passport</Link> stamps and personal bests. Use the same browser to revisit them.</> },
      { question: 'How do ratings and reviews work?', answer: 'You can give a game one to five stars and leave a comment on its page. Other players can use that feedback when choosing what to play.' },
    ],
  },
  {
    id: 'contributing', title: 'Contributing',
    questions: [
      { question: 'How can I submit my own game?', answer: <>Follow the <Link href="/contribute" className={styles.textLink}>contribution guide</Link> to fork the repository, add your Phaser game and catalog metadata, test it, and open a pull request.</> },
      { question: 'What game engine should I use?', answer: <>Use the version of Phaser provided in the repository. The <a href="https://phaser.io/" className={styles.textLink}>Phaser website</a> has examples and documentation.</> },
      { question: 'Are there any content guidelines?', answer: 'Make your game family-friendly, credit your assets and use material you have permission to distribute. Optimize for web delivery and test at multiple screen sizes.' },
    ],
  },
  {
    id: 'technical', title: 'Technical',
    questions: [
      { question: 'What technology stack is used?', answer: 'The portal uses Next.js, React, TypeScript and Tailwind CSS. Phaser runs the games, and PostgreSQL stores the catalog and shared scores. The project supports Neon and Vercel.' },
      { question: 'Is the project open source?', answer: <>Yes. The complete project is available under the MIT license in the <a href={repository} className={styles.textLink}>Cursor Café repository</a>.</> },
    ],
  },
  {
    id: 'community', title: 'Community',
    questions: [
      { question: 'How can I report a bug or suggest a feature?', answer: <>Use the <Link href="/contact" className={styles.textLink}>contact page</Link> to draft a GitHub issue. For bugs, include the game, your browser and device, the steps you took, and any error messages. For a suggestion, tell us how it would help players.</> },
      { question: 'Can I get involved beyond contributing games?', answer: 'Yes. You can review pull requests, improve the documentation, fix bugs, work on the design, or share the café with other players.' },
    ],
  },
]

export default function FAQPage() {
  return (
    <div className={styles.page}>
      <header className={styles.heading}>
        <h1>Frequently asked questions</h1>
        <p>Find answers about controls, scores, your saved games, and contributing to the café.</p>
      </header>
      <div className={styles.columns}>
        <nav aria-labelledby="topics-heading" className={styles.rail}>
          <h2 id="topics-heading">Topics</h2>
          <div className={styles.railLinks}>
            {topics.map(topic => <a key={topic.id} href={`#${topic.id}`}>{topic.title}</a>)}
          </div>
        </nav>
        <div>
          {topics.map((topic, topicIndex) => (
            <section id={topic.id} key={topic.id} className={styles.section} aria-labelledby={`${topic.id}-heading`}>
              <h2 id={`${topic.id}-heading`}>{topic.title}</h2>
              <div className={styles.questions}>
                {topic.questions.map(({ question, answer }, index) => (
                  <details className={styles.question} key={question} name="cafe-faq" open={topicIndex === 0 && index === 0}>
                    <summary>{question}<ChevronDown aria-hidden="true" /></summary>
                    <p>{answer}</p>
                  </details>
                ))}
              </div>
            </section>
          ))}
          <section className={`${styles.panel} ${styles.section}`}>
            <h2>Still have a question?</h2>
            <div className={styles.actions}>
              <Link className="action-primary" href="/contact">Get in touch</Link>
              <a className="action-secondary" href={`${repository}/issues`}>Browse GitHub issues</a>
            </div>
          </section>
        </div>
      </div>
    </div>
  )
}
