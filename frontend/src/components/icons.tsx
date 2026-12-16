import type { SVGProps } from 'react'

function Icon(props: SVGProps<SVGSVGElement>) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className="flex-none"
      {...props}
    />
  )
}

export function CheckIcon({ size }: { size: number }) {
  return (
    <Icon width={size} height={size} strokeWidth={2.4}>
      <path d="M5 12l4 4 10-10" />
    </Icon>
  )
}

export function EyeIcon({ size }: { size: number }) {
  return (
    <Icon width={size} height={size} strokeWidth={1.8}>
      <path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z" />
      <circle cx="12" cy="12" r="3" />
    </Icon>
  )
}

export function EyeOffIcon({ size }: { size: number }) {
  return (
    <Icon width={size} height={size} strokeWidth={1.8}>
      <path d="M10.6 5.1A10 10 0 0 1 12 5c6.500 0 10 7 10 7a17 17 0 0 1-3 3.900M6.600 6.600C3.600 8.500 2 12 2 12s3.500 7 10 7a9.700 9.700 0 0 0 5.400-1.600M9.900 9.900a3 3 0 0 0 4.200 4.200M3 3l18 18" />
    </Icon>
  )
}

export function ShieldIcon({ size }: { size: number }) {
  return (
    <Icon width={size} height={size} strokeWidth={1.8}>
      <path d="M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6z" />
    </Icon>
  )
}

export function MailIcon({ size }: { size: number }) {
  return (
    <Icon width={size} height={size} strokeWidth={1.8}>
      <rect x="3" y="5" width="18" height="14" rx="2" />
      <path d="M3 7l9 6 9-6" />
    </Icon>
  )
}

export function CheckCircleIcon({ size }: { size: number }) {
  return (
    <Icon width={size} height={size} strokeWidth={2}>
      <circle cx="12" cy="12" r="9" />
      <path d="M8 12l3 3 5-6" />
    </Icon>
  )
}

export function DashboardIcon({ size }: { size: number }) {
  return (
    <Icon width={size} height={size} strokeWidth={1.8}>
      <rect x="3" y="3" width="7" height="9" rx="1" />
      <rect x="14" y="3" width="7" height="5" rx="1" />
      <rect x="14" y="12" width="7" height="9" rx="1" />
      <rect x="3" y="16" width="7" height="5" rx="1" />
    </Icon>
  )
}

export function BuildingIcon({ size }: { size: number }) {
  return (
    <Icon width={size} height={size} strokeWidth={1.8}>
      <path d="M3 21h18M5 21V7l7-4 7 4v14M9 10h1M14 10h1M9 14h1M14 14h1M10 21v-3h4v3" />
    </Icon>
  )
}

export function ShieldCheckIcon({ size }: { size: number }) {
  return (
    <Icon width={size} height={size} strokeWidth={1.8}>
      <path d="M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6z" />
      <path d="M9 12l2 2 4-4" />
    </Icon>
  )
}

export function UsersIcon({ size }: { size: number }) {
  return (
    <Icon width={size} height={size} strokeWidth={1.8}>
      <circle cx="9" cy="8" r="3.5" />
      <path d="M2.5 20c.8-3.5 3.4-5.5 6.5-5.5s5.7 2 6.5 5.5M16 4.5a3.5 3.5 0 010 7M18 14.5c2 .6 3.2 2.5 3.5 5.5" />
    </Icon>
  )
}

export function PlugIcon({ size }: { size: number }) {
  return (
    <Icon width={size} height={size} strokeWidth={1.8}>
      <path d="M9 2v5M15 2v5M6 7h12v4a6 6 0 01-12 0zM12 17v5" />
    </Icon>
  )
}

export function SlidersIcon({ size }: { size: number }) {
  return (
    <Icon width={size} height={size} strokeWidth={1.8}>
      <path d="M4 6h10M18 6h2M4 12h4M12 12h8M4 18h12" />
      <circle cx="16" cy="6" r="2" />
      <circle cx="10" cy="12" r="2" />
      <circle cx="18" cy="18" r="2" />
    </Icon>
  )
}

export function MenuIcon({ size }: { size: number }) {
  return (
    <Icon width={size} height={size} strokeWidth={2}>
      <path d="M4 7h16M4 12h16M4 17h16" />
    </Icon>
  )
}

export function SearchIcon({ size }: { size: number }) {
  return (
    <Icon width={size} height={size} strokeWidth={1.8}>
      <circle cx="11" cy="11" r="7" />
      <path d="M20 20l-3.5-3.5" />
    </Icon>
  )
}

export function NotFoundIcon({ size }: { size: number }) {
  return (
    <Icon width={size} height={size} strokeWidth={1.7}>
      <circle cx="11" cy="11" r="7" />
      <path d="M20 20l-3.5-3.5M8.5 8.5l5 5M13.5 8.5l-5 5" />
    </Icon>
  )
}

export function BellIcon({ size }: { size: number }) {
  return (
    <Icon width={size} height={size} strokeWidth={1.8}>
      <path d="M6 16v-5a6 6 0 1112 0v5l2 2H4z" />
      <path d="M10 21h4" />
    </Icon>
  )
}

export function PlusIcon({ size }: { size: number }) {
  return (
    <Icon width={size} height={size} strokeWidth={2}>
      <path d="M12 5v14M5 12h14" />
    </Icon>
  )
}

export function WarningIcon({ size }: { size: number }) {
  return (
    <Icon width={size} height={size} strokeWidth={2}>
      <path d="M12 3l9 16H3z" />
      <path d="M12 10v4M12 17v.5" />
    </Icon>
  )
}

export function ClockIcon({ size }: { size: number }) {
  return (
    <Icon width={size} height={size} strokeWidth={2}>
      <circle cx="12" cy="12" r="9" />
      <path d="M12 7v5l3 2" />
    </Icon>
  )
}

export function CloseIcon({ size }: { size: number }) {
  return (
    <Icon width={size} height={size} strokeWidth={2}>
      <path d="M6 6l12 12M18 6L6 18" />
    </Icon>
  )
}

export function InfoIcon({ size }: { size: number }) {
  return (
    <Icon width={size} height={size} strokeWidth={2}>
      <circle cx="12" cy="12" r="9" />
      <path d="M12 11v5M12 8v.5" />
    </Icon>
  )
}

export function KebabIcon({ size }: { size: number }) {
  return (
    <Icon width={size} height={size} fill="currentColor" stroke="none">
      <circle cx="12" cy="5" r="1.6" />
      <circle cx="12" cy="12" r="1.6" />
      <circle cx="12" cy="19" r="1.6" />
    </Icon>
  )
}

export function SendIcon({ size }: { size: number }) {
  return (
    <Icon width={size} height={size} strokeWidth={2.2}>
      <path d="M4 12l16-8-6 16-3-7z" />
    </Icon>
  )
}

export function ChevronDownIcon({ size }: { size: number }) {
  return (
    <Icon width={size} height={size} strokeWidth={2}>
      <path d="M6 9l6 6 6-6" />
    </Icon>
  )
}

export function LockIcon({ size }: { size: number }) {
  return (
    <Icon width={size} height={size} strokeWidth={2.2}>
      <rect x="5" y="11" width="14" height="10" rx="2" />
      <path d="M8 11V8a4 4 0 018 0v3" />
    </Icon>
  )
}

export function DownloadIcon({ size }: { size: number }) {
  return (
    <Icon width={size} height={size} strokeWidth={1.8}>
      <path d="M12 4v11M7 10l5 5 5-5M5 20h14" />
    </Icon>
  )
}

export function CalendarIcon({ size }: { size: number }) {
  return (
    <Icon width={size} height={size} strokeWidth={1.8}>
      <rect x="4" y="5" width="16" height="15" rx="2" />
      <path d="M4 10h16M9 3v4M15 3v4" />
    </Icon>
  )
}

export function GlobeIcon({ size }: { size: number }) {
  return (
    <Icon width={size} height={size} strokeWidth={1.8}>
      <circle cx="12" cy="12" r="9" />
      <path d="M3 12h18M12 3c2.5 2.6 3.8 5.6 3.8 9s-1.3 6.4-3.8 9c-2.5-2.6-3.8-5.6-3.8-9S9.5 5.6 12 3z" />
    </Icon>
  )
}

export function ChevronRightIcon({ size }: { size: number }) {
  return (
    <Icon width={size} height={size} strokeWidth={2}>
      <path d="M9 6l6 6-6 6" />
    </Icon>
  )
}

export function PhoneIcon({ size }: { size: number }) {
  return (
    <Icon width={size} height={size} strokeWidth={1.8}>
      <rect x="7" y="2" width="10" height="20" rx="2" />
      <path d="M11 18h2" />
    </Icon>
  )
}

export function ComputerIcon({ size }: { size: number }) {
  return (
    <Icon width={size} height={size} strokeWidth={1.8}>
      <rect x="3" y="4" width="18" height="12" rx="2" />
      <path d="M8 20h8M12 16v4" />
    </Icon>
  )
}

export function KeyIcon({ size }: { size: number }) {
  return (
    <Icon width={size} height={size} strokeWidth={1.8}>
      <path d="M15 7a3 3 0 11-6 0 3 3 0 016 0zM12 10v11M12 15h4M12 19h3" />
    </Icon>
  )
}

export function BoardsIcon({ size }: { size: number }) {
  return (
    <Icon width={size} height={size} strokeWidth={1.8}>
      <rect x="3" y="4" width="5" height="16" rx="1" />
      <rect x="10" y="4" width="5" height="11" rx="1" />
      <rect x="17" y="4" width="4" height="7" rx="1" />
    </Icon>
  )
}

export function PersonIcon({ size }: { size: number }) {
  return (
    <Icon width={size} height={size} strokeWidth={1.8}>
      <circle cx="12" cy="8" r="3.5" />
      <path d="M5 20c.8-3.5 3.6-5.5 7-5.5s6.2 2 7 5.5" />
    </Icon>
  )
}

export function PaintIcon({ size }: { size: number }) {
  return (
    <Icon width={size} height={size} strokeWidth={1.8}>
      <path d="M5 11l7-7 8 8-7 7a2 2 0 01-2.8 0L5 13.8a2 2 0 010-2.8z" />
      <path d="M8 3l3 3M5 12h15" />
      <path d="M20.5 15.5s1.5 2 1.5 3a1.5 1.5 0 01-3 0c0-1 1.5-3 1.5-3z" />
    </Icon>
  )
}

export function ArchiveIcon({ size }: { size: number }) {
  return (
    <Icon width={size} height={size} strokeWidth={1.8}>
      <rect x="3" y="4" width="18" height="5" rx="1" />
      <path d="M5 9v10h14V9M10 13h4" />
    </Icon>
  )
}

export function TrashIcon({ size }: { size: number }) {
  return (
    <Icon width={size} height={size} strokeWidth={1.8}>
      <path d="M3 6h18M8 6V4h8v2M6 6l1 14h10l1-14M10 11v6M14 11v6" />
    </Icon>
  )
}

export function ListIcon({ size }: { size: number }) {
  return (
    <Icon width={size} height={size} strokeWidth={1.8}>
      <path d="M4 6h16M4 12h16M4 18h10" />
    </Icon>
  )
}

export function ArrowUpIcon({ size }: { size: number }) {
  return (
    <Icon width={size} height={size} strokeWidth={2.2}>
      <path d="M12 19V5M6 11l6-6 6 6" />
    </Icon>
  )
}

export function StarIcon({ size, isFilled }: { size: number; isFilled: boolean }) {
  return (
    <Icon width={size} height={size} strokeWidth={1.8} fill={isFilled ? 'currentColor' : 'none'}>
      <path d="M12 3l2.8 5.7 6.2.9-4.5 4.4 1.1 6.2L12 17.3 6.4 20.2l1.1-6.2L3 9.6l6.2-.9z" />
    </Icon>
  )
}

/** Three dots in a row. */
export function MoreIcon({ size }: { size: number }) {
  return (
    <Icon width={size} height={size} fill="currentColor" stroke="none">
      <circle cx="5" cy="12" r="1.7" />
      <circle cx="12" cy="12" r="1.7" />
      <circle cx="19" cy="12" r="1.7" />
    </Icon>
  )
}

export function ArrowRightIcon({ size }: { size: number }) {
  return (
    <Icon width={size} height={size} strokeWidth={2.2}>
      <path d="M5 12h14M13 6l6 6-6 6" />
    </Icon>
  )
}

export function ArrowLeftIcon({ size }: { size: number }) {
  return (
    <Icon width={size} height={size} strokeWidth={2}>
      <path d="M19 12H5M11 6l-6 6 6 6" />
    </Icon>
  )
}

export function ExpandIcon({ size }: { size: number }) {
  return (
    <Icon width={size} height={size} strokeWidth={2}>
      <path d="M3 12h18M7 8l-4 4 4 4M17 8l4 4-4 4" />
    </Icon>
  )
}

export function CollapseIcon({ size }: { size: number }) {
  return (
    <Icon width={size} height={size} strokeWidth={2}>
      <path d="M2 12h7M6 8l4 4-4 4M22 12h-7M18 8l-4 4 4 4" />
    </Icon>
  )
}

export function CommentIcon({ size }: { size: number }) {
  return (
    <Icon width={size} height={size} strokeWidth={2}>
      <path d="M4 5h16v11H9l-5 4z" />
    </Icon>
  )
}

export function ChartIcon({ size }: { size: number }) {
  return (
    <Icon width={size} height={size} strokeWidth={1.9}>
      <path d="M4 20V10M10 20V4M16 20v-7M22 20H2" />
    </Icon>
  )
}

export function AddPersonIcon({ size }: { size: number }) {
  return (
    <Icon width={size} height={size} strokeWidth={1.9}>
      <circle cx="9" cy="8" r="3.5" />
      <path d="M2.5 20c.8-3.5 3.4-5.5 6.5-5.5s5.7 2 6.5 5.5M19 8v6M16 11h6" />
    </Icon>
  )
}

export function EditIcon({ size }: { size: number }) {
  return (
    <Icon width={size} height={size} strokeWidth={1.8}>
      <path d="M4 20h4L19 9l-4-4L4 16zM13 7l4 4" />
    </Icon>
  )
}

export function RestoreIcon({ size }: { size: number }) {
  return (
    <Icon width={size} height={size} strokeWidth={1.8}>
      <path d="M4 12a8 8 0 108-8 8 8 0 00-6 2.7L4 9M4 4v5h5" />
    </Icon>
  )
}

export function ReplyIcon({ size }: { size: number }) {
  return (
    <Icon width={size} height={size} strokeWidth={1.9}>
      <path d="M9 14L4 9l5-5" />
      <path d="M4 9h10a6 6 0 016 6v3" />
    </Icon>
  )
}

export function ReactIcon({ size }: { size: number }) {
  return (
    <Icon width={size} height={size} strokeWidth={1.9}>
      <circle cx="11" cy="13" r="8" />
      <path d="M8 15s1.2 1.5 3 1.5 3-1.5 3-1.5M8.5 11h.01M13.5 11h.01M19 1v5M16.5 3.5h5" />
    </Icon>
  )
}

export function PencilIcon({ size }: { size: number }) {
  return (
    <Icon width={size} height={size} strokeWidth={1.9}>
      <path d="M12 20h9" />
      <path d="M16.5 3.5a2.1 2.1 0 013 3L7 19l-4 1 1-4z" />
    </Icon>
  )
}

export function LikeIcon({ size }: { size: number }) {
  return (
    <Icon width={size} height={size} strokeWidth={1.9}>
      <path d="M7 10v11H4V10z" />
      <path d="M7 10l4-7a2 2 0 012 2v4h5.5a2 2 0 012 2.3l-1.3 7a2 2 0 01-2 1.7H7" />
    </Icon>
  )
}

export function BoldIcon({ size }: { size: number }) {
  return (
    <Icon width={size} height={size} strokeWidth={2.4}>
      <path d="M7 5h6a3.5 3.5 0 010 7H7zM7 12h7a3.5 3.5 0 010 7H7z" />
    </Icon>
  )
}

export function ItalicIcon({ size }: { size: number }) {
  return (
    <Icon width={size} height={size} strokeWidth={1.9}>
      <path d="M10 5h8M6 19h8M14 5l-4 14" />
    </Icon>
  )
}

export function StrikeIcon({ size }: { size: number }) {
  return (
    <Icon width={size} height={size} strokeWidth={1.9}>
      <path d="M4 12h16M16.5 8c-.5-1.9-2.2-3-4.5-3-2.6 0-4.5 1.2-4.5 3.4 0 1.6 1.2 2.8 3 3.6M7.5 16c.4 2 2.2 3 4.5 3 2.6 0 4.5-1.2 4.5-3.4 0-1.5-.8-2.8-2-3.6" />
    </Icon>
  )
}

export function UnderlineIcon({ size }: { size: number }) {
  return (
    <Icon width={size} height={size} strokeWidth={1.9}>
      <path d="M7 4v7a5 5 0 0010 0V4M5 20h14" />
    </Icon>
  )
}

export function TextSizeIcon({ size }: { size: number }) {
  return (
    <Icon width={size} height={size} strokeWidth={1.9}>
      <path d="M3 8V5h11v3M8.5 5v14M6.5 19h4M14 13v-2h7v2M17.5 11v8M16 19h3" />
    </Icon>
  )
}

export function FillIcon({ size }: { size: number }) {
  return (
    <Icon width={size} height={size} strokeWidth={1.9}>
      <path d="M9 3l9 9-6.6 6.6a2 2 0 01-2.8 0L4 14a2 2 0 010-2.8L10.6 4.6M3.5 12.5H17.5M20.5 15.5s-1.7 2-1.7 3.3a1.7 1.7 0 003.4 0c0-1.3-1.7-3.3-1.7-3.3z" />
    </Icon>
  )
}

export function LinkIcon({ size }: { size: number }) {
  return (
    <Icon width={size} height={size} strokeWidth={1.9}>
      <path d="M10 14a4.5 4.5 0 006.4 0l3-3A4.5 4.5 0 0013 4.6l-1.5 1.5M14 10a4.5 4.5 0 00-6.4 0l-3 3A4.5 4.5 0 0011 19.4l1.5-1.5" />
    </Icon>
  )
}

export function QuoteIcon({ size }: { size: number }) {
  return (
    <Icon width={size} height={size} strokeWidth={1.9}>
      <path d="M10 7H5v6h5zM10 11v2a4 4 0 01-3 4M19 7h-5v6h5zM19 11v2a4 4 0 01-3 4" />
    </Icon>
  )
}

export function CodeIcon({ size }: { size: number }) {
  return (
    <Icon width={size} height={size} strokeWidth={1.9}>
      <path d="M8 7l-5 5 5 5M16 7l5 5-5 5" />
    </Icon>
  )
}

export function BulletListIcon({ size }: { size: number }) {
  return (
    <Icon width={size} height={size} strokeWidth={1.9}>
      <path d="M9 6h11M9 12h11M9 18h11M4.5 6h.01M4.5 12h.01M4.5 18h.01" />
    </Icon>
  )
}

export function NumberedListIcon({ size }: { size: number }) {
  return (
    <Icon width={size} height={size} strokeWidth={1.9}>
      <path d="M10 6h10M10 12h10M10 18h10M4 4.5l1.5-.5v5M4 15.5c.5-1 2.5-.8 2.5.5 0 1-2.5 2.5-2.5 3.5h2.7" />
    </Icon>
  )
}

export function TableIcon({ size }: { size: number }) {
  return (
    <Icon width={size} height={size} strokeWidth={1.9}>
      <path d="M4 4h16v16H4zM4 9.3h16M4 14.7h16M9.3 4v16M14.7 4v16" />
    </Icon>
  )
}

export function DividerIcon({ size }: { size: number }) {
  return (
    <Icon width={size} height={size} strokeWidth={1.9}>
      <path d="M8 6h8M4 12h16M8 18h8" />
    </Icon>
  )
}

export function UndoIcon({ size }: { size: number }) {
  return (
    <Icon width={size} height={size} strokeWidth={1.9}>
      <path d="M8 5L4 9l4 4M4 9h10a5.5 5.5 0 010 11h-3" />
    </Icon>
  )
}

export function RedoIcon({ size }: { size: number }) {
  return (
    <Icon width={size} height={size} strokeWidth={1.9}>
      <path d="M16 5l4 4-4 4M20 9H10a5.5 5.5 0 000 11h3" />
    </Icon>
  )
}

export function ImageIcon({ size }: { size: number }) {
  return (
    <Icon width={size} height={size} strokeWidth={1.9}>
      <rect x="3" y="4" width="18" height="16" rx="2.5" />
      <circle cx="8.5" cy="9" r="1.5" />
      <path d="M3.5 18l5.5-5 3.5 3 4-4.5 4.5 4.5" />
    </Icon>
  )
}

export function AttachIcon({ size }: { size: number }) {
  return (
    <Icon width={size} height={size} strokeWidth={1.9}>
      <path d="M17 7v9.5a5 5 0 01-10 0V6.5a3.5 3.5 0 017 0V16a1.5 1.5 0 01-3 0V8" />
    </Icon>
  )
}

export function KeyboardIcon({ size }: { size: number }) {
  return (
    <Icon width={size} height={size} strokeWidth={1.8}>
      <rect x="2" y="6" width="20" height="12" rx="2" />
      <path d="M6 10h.01M10 10h.01M14 10h.01M18 10h.01M7 14h10" />
    </Icon>
  )
}

export function FullScreenIcon({ size }: { size: number }) {
  return (
    <Icon width={size} height={size} strokeWidth={2}>
      <path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5" />
    </Icon>
  )
}

export function ExitFullScreenIcon({ size }: { size: number }) {
  return (
    <Icon width={size} height={size} strokeWidth={2}>
      <path d="M9 4v5H4M15 4v5h5M9 20v-5H4M15 20v-5h5" />
    </Icon>
  )
}

export function AddSeveralIcon({ size }: { size: number }) {
  return (
    <Icon width={size} height={size} strokeWidth={2}>
      <rect x="3" y="9" width="13" height="11" rx="2" />
      <path d="M7 6h12a2 2 0 012 2v9" />
    </Icon>
  )
}
