'use client'

import styles from '@/app/play-pages.module.css'
import { useEffect, useState } from 'react'
import { MessageSquare, Send, User } from 'lucide-react'
import { getComments, submitComment } from '@/lib/api'
import { Comment } from '@/types/game'
import { formatDistanceToNow } from 'date-fns'

interface CommentsSectionProps {
  gameId: string
}

export function CommentsSection({ gameId }: CommentsSectionProps) {
  const [comments, setComments] = useState<Comment[]>([])
  const [loading, setLoading] = useState(true)
  const [username, setUsername] = useState('')
  const [content, setContent] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [errorMessage, setErrorMessage] = useState('')

  useEffect(() => {
    let active = true
    void getComments(gameId)
      .then((data) => { if (active) setComments(data) })
      .catch((error: unknown) => {
        if (active) setErrorMessage(error instanceof Error ? error.message : 'Comments are unavailable')
      })
      .finally(() => { if (active) setLoading(false) })
    return () => { active = false }
  }, [gameId])

  const handleSubmit = async () => {
    if (!username.trim() || !content.trim()) return

    setSubmitting(true)
    setErrorMessage('')
    try {
      await submitComment(gameId, content, username)
      setContent('')
      setComments(await getComments(gameId))
    } catch (error) {
      setErrorMessage(error instanceof Error ? error.message : 'Could not post comment')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <section className={styles.panel}>
      <h2 className={styles.panelTitle}>
        <MessageSquare size={19} aria-hidden="true" />
        Comments
        {comments.length > 0 && (
          <span className="text-sm font-normal text-stone-600">({comments.length})</span>
        )}
      </h2>

      <div className={styles.panelBody}>
        {errorMessage && <p role="alert" className="mb-4 text-red-800">{errorMessage}</p>}
        <form className="space-y-3" onSubmit={(event) => {
          event.preventDefault()
          void handleSubmit()
        }}>
          <label className={styles.fieldLabel} htmlFor="comment-name">Your name</label>
          <input
            id="comment-name"
            autoComplete="nickname"
            type="text"
            maxLength={30}
            placeholder="Your name"
            disabled={submitting}
            value={username}
            onChange={(e) => setUsername(e.target.value)}
            className={styles.field}
          />
          <label className={styles.fieldLabel} htmlFor="comment-text">Comment</label>
          <textarea
            id="comment-text"
            aria-label="Write a comment"
            maxLength={2000}
            placeholder="Write a comment..."
            disabled={submitting}
            value={content}
            onChange={(e) => setContent(e.target.value)}
            rows={3}
            className={styles.field}
          />
          <button
            type="submit"
            disabled={!username.trim() || !content.trim() || submitting}
            className={styles.formAction}
          >
            <Send className="w-4 h-4" />
            {submitting ? 'Posting...' : 'Post Comment'}
          </button>
        </form>

        <div className="border-t border-stone-300 pt-6">
          {loading ? (
            <div role="status" aria-label="Loading comments" className="flex items-center justify-center py-8">
              <div className="w-6 h-6 border-2 border-stone-200 border-t-stone-600 rounded-full animate-spin" />
            </div>
          ) : comments.length === 0 ? (
            <p className={styles.empty}>
              No comments yet. Be the first to comment!
            </p>
          ) : (
            <ul aria-label="Posted comments" className="max-h-96 overflow-y-auto space-y-3">
              {comments.map((comment) => (
                <li
                  key={comment.id}
                  className="p-4 rounded-lg bg-stone-100 border border-stone-300 space-y-2"
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <div className="w-7 h-7 rounded-full bg-stone-200 flex items-center justify-center">
                        <User className="w-3.5 h-3.5 text-stone-700" />
                      </div>
                      <p className="font-medium text-stone-900 text-sm">
                        {comment.username}
                      </p>
                    </div>
                    <p className="text-xs text-stone-600">
                      {formatDistanceToNow(new Date(comment.createdAt), {
                        addSuffix: true,
                      })}
                    </p>
                  </div>
                  <p className="text-sm text-stone-700 leading-relaxed break-words">
                    {comment.content}
                  </p>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </section>
  )
}
