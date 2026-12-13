import {
  Music, Shirt, Palette, GraduationCap, Frame, Presentation, Trophy, Medal, Handshake, HeartHandshake,
  FilePen, Send, Hourglass, MessageSquareWarning, CircleX, CircleCheck, Globe, Ban, Clock, ThumbsUp, Minus, WifiOff, Inbox, Tag,
  type LucideProps,
} from 'lucide-react'

const MAP = {
  Music, Shirt, Palette, GraduationCap, Frame, Presentation, Trophy, Medal, Handshake, HeartHandshake,
  FilePen, Send, Hourglass, MessageSquareWarning, CircleX, CircleCheck, Globe, Ban, Clock, ThumbsUp, Minus, WifiOff, Inbox, Tag,
} as const

export function Icon({ name, ...p }: { name: string } & LucideProps) {
  const C = (MAP as Record<string, typeof Music>)[name] ?? Tag
  return <C aria-hidden {...p} />
}
