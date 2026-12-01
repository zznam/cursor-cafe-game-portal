'use client'

import styles from '@/app/play-pages.module.css'
import { useState } from 'react'
import { Star, CheckCircle } from 'lucide-react'
import { submitRating } from '@/lib/api'

interface RatingSystemProps {
  gameId: string
  currentRating?: number
  onRatingSubmit?: () => void
}

export function RatingSystem({ gameId, currentRating = 0, onRatingSubmit }: RatingSystemProps) {
  const [rating, setRating] = useState(currentRating)
  const [hoveredRating, setHoveredRating] = useState(0)
  const [review, setReview] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [submitted, setSubmitted] = useState(false)
  const [errorMessage, setErrorMessage] = useState('')

  const handleSubmit = async () => {
    if (rating === 0) return

    setSubmitting(true)
    setErrorMessage('')
    try {
      await submitRating(gameId, rating, review || undefined)
      setSubmitted(true)
      onRatingSubmit?.()
      setTimeout(() => setSubmitted(false), 3000)
    } catch (error) {
      setErrorMessage(error instanceof Error ? error.message : 'Could not submit rating')
    } finally {
      setSubmitting(false)
    }
  }

  const displayRating = hoveredRating || rating

  return (
    <section className={styles.panel}>
      <h2 className={styles.panelTitle}>Rate this game</h2>

      <div className={styles.panelBody}>
        <div className="flex flex-wrap items-center gap-1">
          {[1, 2, 3, 4, 5].map((value) => (
            <button
              key={value}
              aria-label={`Rate ${value} ${value === 1 ? "star" : "stars"}`}
              aria-pressed={rating === value}
              onClick={() => setRating(value)}
              onMouseEnter={() => setHoveredRating(value)}
              onMouseLeave={() => setHoveredRating(0)}
              className={styles.ratingChoice}
            >
              <Star
                className={`w-8 h-8 transition-all duration-150 ${
                  value <= displayRating
                    ? 'fill-amber-400 text-amber-800'
                    : 'text-stone-500 hover:text-amber-800'
                }`}
              />
            </button>
          ))}
          {displayRating > 0 && (
            <span className="ml-3 text-sm text-stone-700">
              {displayRating === 1
                ? 'Poor'
                : displayRating === 2
                  ? 'Fair'
                  : displayRating === 3
                    ? 'Good'
                    : displayRating === 4
                      ? 'Great'
                      : 'Amazing'}
            </span>
          )}
        </div>

        <label className={styles.fieldLabel} htmlFor="rating-review">Review (optional)</label>
        <textarea
          id="rating-review"
          maxLength={2000}
          placeholder="Write a review (optional)"
          value={review}
          onChange={(e) => setReview(e.target.value)}
          rows={4}
          className={styles.field}
        />

        <button
          onClick={handleSubmit}
          disabled={rating === 0 || submitting}
          className={styles.formAction}
        >
          {submitting ? 'Submitting...' : 'Submit Rating'}
        </button>

        {errorMessage && <p role="alert" className="text-red-800">{errorMessage}</p>}
        {submitted && (
          <div role="status" className="flex items-center gap-2 px-4 py-3 rounded-lg bg-green-500/10 border border-green-500/20 animate-fade-in">
            <CheckCircle className="w-4 h-4 text-green-800 shrink-0" />
            <p className="text-sm text-green-800">
              Thanks! Your rating has been submitted.
            </p>
          </div>
        )}
      </div>
    </section>
  )
}
