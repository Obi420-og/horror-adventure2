import type { ReactNode } from 'react'

export function RichText({ text }: { text: string }) {
  const parts = text.split(/(\*\*[^*]+\*\*|\*[^*]+\*)/g)
  return (
    <>
      {parts.map((part, i) => {
        if (part.startsWith('**') && part.endsWith('**')) {
          return <strong key={i}>{part.slice(2, -2)}</strong>
        }
        if (part.startsWith('*') && part.endsWith('*') && part.length > 2) {
          return <em key={i}>{part.slice(1, -1)}</em>
        }
        return <span key={i}>{part}</span>
      })}
    </>
  )
}

export function Prose({ paragraphs, className = '' }: { paragraphs: string[]; className?: string }) {
  return (
    <div className={`prose ${className}`}>
      {paragraphs.map((text, i) => (
        <p key={i} style={{ animationDelay: `${Math.min(i * 90, 360)}ms` } as React.CSSProperties}>
          <RichText text={text} />
        </p>
      ))}
    </div>
  )
}

export function Paragraphs({ children }: { children: ReactNode }) {
  return <div className="prose">{children}</div>
}
