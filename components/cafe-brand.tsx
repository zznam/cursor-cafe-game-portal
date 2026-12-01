import Image from 'next/image'
import Link from 'next/link'

export function CafeBrand() {
  return (
    <Link href="/" className="cafe-brand">
      <Image src="/art/cafe-mark.png" width={38} height={38} alt="" unoptimized />
      <span>Cursor Café</span>
    </Link>
  )
}
