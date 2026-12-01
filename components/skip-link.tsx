'use client'

export function SkipLink() {
  return (
    <a
      className="skip-link"
      href="#main-content"
      onClick={event => {
        const main = document.getElementById('main-content')
        if (!main) return
        event.preventDefault()
        main.focus({ preventScroll: true })
        main.scrollIntoView({ block: 'start' })
      }}
    >
      Skip to content
    </a>
  )
}
