'use client'

import React, { useState, useEffect, useCallback, useMemo } from 'react'
import { callAIAgent } from '@/lib/aiAgent'
import {
  HiOutlineMail,
  HiOutlineInbox,
  HiOutlineClock,
  HiOutlineCheck,
  HiOutlineExclamation,
  HiOutlineExclamationCircle,
  HiOutlineCog,
  HiOutlineSearch,
  HiOutlineFilter,
  HiOutlineRefresh,
  HiOutlineTrash,
  HiOutlinePencil,
  HiOutlineCalendar,
  HiOutlineBriefcase,
  HiOutlineClipboardList,
  HiOutlineCheckCircle,
  HiOutlineXCircle,
  HiOutlineX,
  HiOutlineDocumentText,
  HiOutlineLightningBolt,
} from 'react-icons/hi'
import {
  FiSend,
  FiEdit3,
  FiActivity,
  FiLoader,
  FiClock,
  FiCheckCircle,
  FiXCircle,
  FiChevronLeft,
  FiChevronRight,
} from 'react-icons/fi'
import { BiMailSend, BiTime } from 'react-icons/bi'

// ─── TYPES ──────────────────────────────────────────────────────────────────

interface ProcessedEmail {
  email_id: string
  sender: string
  subject: string
  snippet: string
  priority: string
  priority_reason: string
  received_at: string
  reply_status: string
  reply_body: string
  suggested_response_time: string
  time_slot_start: string
  time_slot_end: string
}

interface Summary {
  total_processed: number
  emergency_count: number
  new_business_count: number
  followup_count: number
  routine_count: number
  auto_sent_count: number
  pending_review_count: number
}

interface FreeSlot {
  start: string
  end: string
  duration_minutes: number
}

interface Meeting {
  title: string
  start: string
  end: string
}

interface ActivityEntry {
  id: string
  type: 'inbox_processed' | 'auto_sent' | 'draft_created' | 'draft_approved' | 'draft_discarded' | 'send_failed'
  subject: string
  sender: string
  priority: string
  timestamp: string
  details: string
}

interface StatusMessage {
  type: 'success' | 'error' | 'info'
  text: string
}

interface Settings {
  autoSendRoutine: boolean
  responseTone: 'formal' | 'friendly' | 'concise'
  emergencyKeywords: string
  newBusinessKeywords: string
  vipSenders: string
  calendarSync: boolean
}

// ─── CONSTANTS ──────────────────────────────────────────────────────────────

const MANAGER_AGENT_ID = '699ee30ec0628a369079493f'
const SENDER_AGENT_ID = '699ee30efb33c8866e14efda'

const DEFAULT_SETTINGS: Settings = {
  autoSendRoutine: true,
  responseTone: 'friendly',
  emergencyKeywords: 'urgent, ASAP, critical, emergency, deadline',
  newBusinessKeywords: 'proposal, opportunity, partnership, introduction, contract',
  vipSenders: '',
  calendarSync: true,
}

const SAMPLE_EMAILS: ProcessedEmail[] = [
  {
    email_id: 'em_001',
    sender: 'ceo@acmecorp.com',
    subject: 'URGENT: Q4 Strategy Deck Required by EOD',
    snippet: 'We have an investor meeting tomorrow and need the final Q4 strategy deck reviewed and sent over by end of day today. Please prioritize this.',
    priority: 'client_emergency',
    priority_reason: 'Client CEO requesting urgent deliverable with tight deadline',
    received_at: '2025-02-25T08:15:00Z',
    reply_status: 'pending_review',
    reply_body: 'Dear CEO,\n\nThank you for reaching out. I understand the urgency and will prioritize the Q4 strategy deck immediately. I will have the reviewed version ready and sent to you by 4:00 PM today.\n\nPlease let me know if there are any specific areas you would like me to focus on in the review.\n\nBest regards',
    suggested_response_time: 'Within 1 hour',
    time_slot_start: '2025-02-25T09:00:00Z',
    time_slot_end: '2025-02-25T10:00:00Z',
  },
  {
    email_id: 'em_002',
    sender: 'sarah@venturecap.io',
    subject: 'Partnership Opportunity - AI Consulting',
    snippet: 'Hi, I came across your consultancy and would love to explore a potential partnership for our portfolio companies needing AI strategy guidance.',
    priority: 'new_business',
    priority_reason: 'Potential new business partnership from venture capital firm',
    received_at: '2025-02-25T07:45:00Z',
    reply_status: 'pending_review',
    reply_body: 'Hi Sarah,\n\nThank you for reaching out. I am very interested in exploring this partnership opportunity. Our consultancy specializes in AI strategy and implementation, which could be a great fit for your portfolio companies.\n\nWould you be available for a brief call this week to discuss further? I have availability on Wednesday or Thursday afternoon.\n\nLooking forward to hearing from you.',
    suggested_response_time: 'Within 4 hours',
    time_slot_start: '2025-02-25T13:00:00Z',
    time_slot_end: '2025-02-25T13:30:00Z',
  },
  {
    email_id: 'em_003',
    sender: 'john@clientxyz.com',
    subject: 'Re: Monthly Progress Report - February',
    snippet: 'Thanks for the update. Could you also include the ROI projections we discussed last week? The board wants to see those numbers.',
    priority: 'scheduled_followup',
    priority_reason: 'Existing client follow-up on scheduled deliverable',
    received_at: '2025-02-25T06:30:00Z',
    reply_status: 'pending_review',
    reply_body: 'Hi John,\n\nAbsolutely, I will add the ROI projections to the February report. I will have the updated version with those numbers included ready by Thursday.\n\nThank you for the reminder.\n\nBest regards',
    suggested_response_time: 'Within 6 hours',
    time_slot_start: '2025-02-25T14:00:00Z',
    time_slot_end: '2025-02-25T14:30:00Z',
  },
  {
    email_id: 'em_004',
    sender: 'newsletter@techdigest.com',
    subject: 'This Week in AI - Top 10 Trends',
    snippet: 'Here are this week\'s top AI trends and insights from industry leaders across the technology sector.',
    priority: 'routine',
    priority_reason: 'Newsletter subscription - informational only',
    received_at: '2025-02-25T05:00:00Z',
    reply_status: 'auto_send',
    reply_body: '',
    suggested_response_time: 'No reply needed',
    time_slot_start: '',
    time_slot_end: '',
  },
  {
    email_id: 'em_005',
    sender: 'maria@globaltech.co',
    subject: 'Invoice #4521 - Payment Confirmation',
    snippet: 'This is to confirm that payment for Invoice #4521 has been processed. Please find the receipt attached.',
    priority: 'routine',
    priority_reason: 'Automated payment confirmation - routine',
    received_at: '2025-02-25T04:20:00Z',
    reply_status: 'auto_send',
    reply_body: 'Hi Maria,\n\nThank you for the payment confirmation. I have received and noted it in our records.\n\nBest regards',
    suggested_response_time: 'Auto-replied',
    time_slot_start: '',
    time_slot_end: '',
  },
]

const SAMPLE_SUMMARY: Summary = {
  total_processed: 5,
  emergency_count: 1,
  new_business_count: 1,
  followup_count: 1,
  routine_count: 2,
  auto_sent_count: 2,
  pending_review_count: 3,
}

const SAMPLE_FREE_SLOTS: FreeSlot[] = [
  { start: '2025-02-25T09:00:00Z', end: '2025-02-25T10:00:00Z', duration_minutes: 60 },
  { start: '2025-02-25T11:30:00Z', end: '2025-02-25T12:30:00Z', duration_minutes: 60 },
  { start: '2025-02-25T14:00:00Z', end: '2025-02-25T15:30:00Z', duration_minutes: 90 },
  { start: '2025-02-25T16:00:00Z', end: '2025-02-25T17:00:00Z', duration_minutes: 60 },
]

const SAMPLE_MEETINGS: Meeting[] = [
  { title: 'Team Standup', start: '2025-02-25T10:00:00Z', end: '2025-02-25T10:30:00Z' },
  { title: 'Client Review - AcmeCorp', start: '2025-02-25T12:30:00Z', end: '2025-02-25T13:30:00Z' },
  { title: 'Product Strategy Session', start: '2025-02-25T15:30:00Z', end: '2025-02-25T16:00:00Z' },
]

// ─── UTILITY FUNCTIONS ──────────────────────────────────────────────────────

function formatTime(isoString: string): string {
  if (!isoString) return '--'
  try {
    const d = new Date(isoString)
    if (isNaN(d.getTime())) return isoString
    return d.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit', hour12: true })
  } catch {
    return isoString
  }
}

function formatDateTime(isoString: string): string {
  if (!isoString) return '--'
  try {
    const d = new Date(isoString)
    if (isNaN(d.getTime())) return isoString
    return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' }) + ' ' + d.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit', hour12: true })
  } catch {
    return isoString
  }
}

function formatRelativeTime(isoString: string): string {
  if (!isoString) return ''
  try {
    const d = new Date(isoString)
    if (isNaN(d.getTime())) return isoString
    const now = new Date()
    const diffMs = now.getTime() - d.getTime()
    const diffMins = Math.floor(Math.abs(diffMs) / 60000)
    if (diffMins < 1) return 'just now'
    if (diffMins < 60) return `${diffMins}m ago`
    const diffHours = Math.floor(diffMins / 60)
    if (diffHours < 24) return `${diffHours}h ago`
    const diffDays = Math.floor(diffHours / 24)
    return `${diffDays}d ago`
  } catch {
    return isoString
  }
}

function generateId(): string {
  return Math.random().toString(36).substring(2, 11)
}

function getPriorityConfig(priority: string): { label: string; classes: string; icon: React.ReactNode; sortOrder: number } {
  switch (priority?.toLowerCase()) {
    case 'client_emergency':
      return {
        label: 'Emergency',
        classes: 'bg-red-900/30 text-red-400 border border-red-800',
        icon: <HiOutlineExclamation className="w-3.5 h-3.5" />,
        sortOrder: 0,
      }
    case 'new_business':
      return {
        label: 'New Business',
        classes: 'bg-amber-900/30 text-amber-400 border border-amber-800',
        icon: <HiOutlineBriefcase className="w-3.5 h-3.5" />,
        sortOrder: 1,
      }
    case 'scheduled_followup':
      return {
        label: 'Follow-up',
        classes: 'bg-blue-900/30 text-blue-400 border border-blue-800',
        icon: <HiOutlineClock className="w-3.5 h-3.5" />,
        sortOrder: 2,
      }
    case 'routine':
      return {
        label: 'Routine',
        classes: 'bg-emerald-900/30 text-emerald-400 border border-emerald-800',
        icon: <HiOutlineCheck className="w-3.5 h-3.5" />,
        sortOrder: 3,
      }
    default:
      return {
        label: priority || 'Unknown',
        classes: 'bg-gray-900/30 text-gray-400 border border-gray-800',
        icon: <HiOutlineMail className="w-3.5 h-3.5" />,
        sortOrder: 4,
      }
  }
}

function renderMarkdown(text: string) {
  if (!text) return null
  return (
    <div className="space-y-2">
      {text.split('\n').map((line, i) => {
        if (line.startsWith('### '))
          return <h4 key={i} className="font-semibold text-sm mt-3 mb-1">{line.slice(4)}</h4>
        if (line.startsWith('## '))
          return <h3 key={i} className="font-semibold text-base mt-3 mb-1">{line.slice(3)}</h3>
        if (line.startsWith('# '))
          return <h2 key={i} className="font-bold text-lg mt-4 mb-2">{line.slice(2)}</h2>
        if (line.startsWith('- ') || line.startsWith('* '))
          return <li key={i} className="ml-4 list-disc text-sm">{formatInline(line.slice(2))}</li>
        if (/^\d+\.\s/.test(line))
          return <li key={i} className="ml-4 list-decimal text-sm">{formatInline(line.replace(/^\d+\.\s/, ''))}</li>
        if (!line.trim()) return <div key={i} className="h-1" />
        return <p key={i} className="text-sm">{formatInline(line)}</p>
      })}
    </div>
  )
}

function formatInline(text: string) {
  const parts = text.split(/\*\*(.*?)\*\*/g)
  if (parts.length === 1) return text
  return parts.map((part, i) =>
    i % 2 === 1 ? <strong key={i} className="font-semibold">{part}</strong> : part
  )
}

// ─── ERROR BOUNDARY ─────────────────────────────────────────────────────────

class PageErrorBoundary extends React.Component<
  { children: React.ReactNode },
  { hasError: boolean; error: string }
> {
  constructor(props: { children: React.ReactNode }) {
    super(props)
    this.state = { hasError: false, error: '' }
  }
  static getDerivedStateFromError(error: Error) {
    return { hasError: true, error: error.message }
  }
  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen flex items-center justify-center bg-background text-foreground">
          <div className="text-center p-8 max-w-md">
            <h2 className="text-xl font-semibold mb-2">Something went wrong</h2>
            <p className="text-muted-foreground mb-4 text-sm">{this.state.error}</p>
            <button
              onClick={() => this.setState({ hasError: false, error: '' })}
              className="px-4 py-2 bg-primary text-primary-foreground rounded-md text-sm"
            >
              Try again
            </button>
          </div>
        </div>
      )
    }
    return this.props.children
  }
}

// ─── SUB-COMPONENTS ─────────────────────────────────────────────────────────

function PriorityBadge({ priority }: { priority: string }) {
  const config = getPriorityConfig(priority)
  return (
    <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-xs font-medium tracking-wide ${config.classes}`}>
      {config.icon}
      {config.label}
    </span>
  )
}

function StatusBadge({ status }: { status: string }) {
  if (status === 'auto_send' || status === 'sent') {
    return (
      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-xs font-medium bg-emerald-900/30 text-emerald-400 border border-emerald-800">
        <HiOutlineCheckCircle className="w-3.5 h-3.5" />
        {status === 'auto_send' ? 'Auto-sent' : 'Sent'}
      </span>
    )
  }
  if (status === 'pending_review') {
    return (
      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-xs font-medium bg-amber-900/30 text-amber-400 border border-amber-800">
        <FiEdit3 className="w-3.5 h-3.5" />
        Review
      </span>
    )
  }
  if (status === 'failed') {
    return (
      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-xs font-medium bg-red-900/30 text-red-400 border border-red-800">
        <HiOutlineXCircle className="w-3.5 h-3.5" />
        Failed
      </span>
    )
  }
  if (status === 'discarded') {
    return (
      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-xs font-medium bg-gray-900/30 text-gray-400 border border-gray-800">
        <HiOutlineTrash className="w-3.5 h-3.5" />
        Discarded
      </span>
    )
  }
  return (
    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-xs font-medium bg-gray-900/30 text-gray-400 border border-gray-800">
      {status || 'Unknown'}
    </span>
  )
}

function StatCard({ icon, label, value, accent }: { icon: React.ReactNode; label: string; value: number | string; accent?: string }) {
  return (
    <div className="bg-card border border-border rounded-lg p-5 flex items-center gap-4 transition-all duration-200 hover:border-[hsl(36,60%,31%)]/40">
      <div className={`w-10 h-10 rounded-lg flex items-center justify-center flex-shrink-0 ${accent || 'bg-secondary'}`}>
        {icon}
      </div>
      <div>
        <p className="text-2xl font-semibold font-serif tracking-wide">{value}</p>
        <p className="text-xs text-muted-foreground tracking-wide uppercase">{label}</p>
      </div>
    </div>
  )
}

function SkeletonEmailCard() {
  return (
    <div className="bg-card border border-border rounded-lg p-5 animate-pulse">
      <div className="flex items-start justify-between mb-3">
        <div className="flex items-center gap-3">
          <div className="w-8 h-8 bg-muted rounded-full" />
          <div>
            <div className="h-4 bg-muted rounded w-32 mb-1.5" />
            <div className="h-3.5 bg-muted rounded w-48" />
          </div>
        </div>
        <div className="h-5 bg-muted rounded w-20" />
      </div>
      <div className="h-3 bg-muted rounded w-full mb-2" />
      <div className="h-3 bg-muted rounded w-3/4" />
      <div className="flex items-center gap-3 mt-4">
        <div className="h-5 bg-muted rounded w-16" />
        <div className="h-5 bg-muted rounded w-24" />
      </div>
    </div>
  )
}

function SkeletonStatCard() {
  return (
    <div className="bg-card border border-border rounded-lg p-5 flex items-center gap-4 animate-pulse">
      <div className="w-10 h-10 bg-muted rounded-lg" />
      <div>
        <div className="h-6 bg-muted rounded w-10 mb-1.5" />
        <div className="h-3 bg-muted rounded w-20" />
      </div>
    </div>
  )
}

function InlineStatus({ message, onDismiss }: { message: StatusMessage; onDismiss: () => void }) {
  const bgMap: Record<string, string> = {
    success: 'bg-emerald-900/40 border-emerald-700 text-emerald-300',
    error: 'bg-red-900/40 border-red-700 text-red-300',
    info: 'bg-blue-900/40 border-blue-700 text-blue-300',
  }
  const iconMap: Record<string, React.ReactNode> = {
    success: <FiCheckCircle className="w-4 h-4 flex-shrink-0" />,
    error: <FiXCircle className="w-4 h-4 flex-shrink-0" />,
    info: <HiOutlineExclamationCircle className="w-4 h-4 flex-shrink-0" />,
  }

  return (
    <div className={`flex items-center gap-3 px-4 py-2.5 rounded-lg border text-sm ${bgMap[message.type] || bgMap.info}`}>
      {iconMap[message.type] || iconMap.info}
      <span className="flex-1">{message.text}</span>
      <button onClick={onDismiss} className="opacity-60 hover:opacity-100 transition-opacity">
        <HiOutlineX className="w-4 h-4" />
      </button>
    </div>
  )
}

function EmptyState({ icon, title, description }: { icon: React.ReactNode; title: string; description: string }) {
  return (
    <div className="flex flex-col items-center justify-center py-16 text-center">
      <div className="w-14 h-14 rounded-full bg-secondary flex items-center justify-center mb-4 text-muted-foreground">
        {icon}
      </div>
      <h3 className="text-lg font-serif font-semibold mb-1">{title}</h3>
      <p className="text-sm text-muted-foreground max-w-sm leading-relaxed">{description}</p>
    </div>
  )
}

function AgentStatusPanel({ activeAgentId }: { activeAgentId: string | null }) {
  const agents = [
    { id: MANAGER_AGENT_ID, name: 'Workflow Manager', purpose: 'Inbox processing & classification' },
    { id: SENDER_AGENT_ID, name: 'Email Sender', purpose: 'Sends approved replies via Gmail' },
  ]

  return (
    <div className="bg-[hsl(20,25%,7%)] border border-[hsl(20,18%,12%)] rounded-lg p-3">
      <h4 className="text-[10px] font-medium text-muted-foreground tracking-widest uppercase mb-2.5">Agents</h4>
      <div className="space-y-2">
        {agents.map((agent) => (
          <div key={agent.id} className="flex items-center gap-2.5">
            <div className={`w-2 h-2 rounded-full flex-shrink-0 ${activeAgentId === agent.id ? 'bg-amber-400 animate-pulse' : 'bg-emerald-600'}`} />
            <div className="min-w-0">
              <p className="text-[11px] font-medium truncate">{agent.name}</p>
              <p className="text-[10px] text-muted-foreground truncate">{agent.purpose}</p>
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}

// ─── MAIN PAGE ──────────────────────────────────────────────────────────────

export default function Page() {
  // Navigation
  const [activeScreen, setActiveScreen] = useState<'dashboard' | 'review' | 'activity' | 'settings'>('dashboard')

  // Email data
  const [processedEmails, setProcessedEmails] = useState<ProcessedEmail[]>([])
  const [summary, setSummary] = useState<Summary | null>(null)
  const [freeSlots, setFreeSlots] = useState<FreeSlot[]>([])
  const [upcomingMeetings, setUpcomingMeetings] = useState<Meeting[]>([])

  // UI state
  const [isProcessing, setIsProcessing] = useState(false)
  const [isSending, setIsSending] = useState(false)
  const [selectedDraftId, setSelectedDraftId] = useState<string | null>(null)
  const [editedDrafts, setEditedDrafts] = useState<Record<string, string>>({})
  const [statusMessage, setStatusMessage] = useState<StatusMessage | null>(null)
  const [activeAgentId, setActiveAgentId] = useState<string | null>(null)
  const [sendingEmailId, setSendingEmailId] = useState<string | null>(null)
  const [batchSendProgress, setBatchSendProgress] = useState<{ current: number; total: number } | null>(null)

  // Sample data toggle
  const [showSampleData, setShowSampleData] = useState(false)

  // Activity log
  const [activityLog, setActivityLog] = useState<ActivityEntry[]>([])

  // Settings
  const [settings, setSettings] = useState<Settings>(DEFAULT_SETTINGS)

  // Filters
  const [priorityFilter, setPriorityFilter] = useState('all')
  const [statusFilter, setStatusFilter] = useState('all')
  const [searchQuery, setSearchQuery] = useState('')
  const [sortBy, setSortBy] = useState<'priority' | 'date'>('priority')

  // Activity filters
  const [activityTypeFilter, setActivityTypeFilter] = useState('all')
  const [activitySearchQuery, setActivitySearchQuery] = useState('')

  // Sidebar collapsed
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false)

  // Effective data (considers sample data toggle)
  const effectiveEmails = useMemo(() => {
    if (showSampleData && processedEmails.length === 0) return SAMPLE_EMAILS
    return processedEmails
  }, [showSampleData, processedEmails])

  const effectiveSummary = useMemo(() => {
    if (showSampleData && !summary) return SAMPLE_SUMMARY
    return summary
  }, [showSampleData, summary])

  const effectiveFreeSlots = useMemo(() => {
    if (showSampleData && freeSlots.length === 0) return SAMPLE_FREE_SLOTS
    return freeSlots
  }, [showSampleData, freeSlots])

  const effectiveMeetings = useMemo(() => {
    if (showSampleData && upcomingMeetings.length === 0) return SAMPLE_MEETINGS
    return upcomingMeetings
  }, [showSampleData, upcomingMeetings])

  // Filtered and sorted emails
  const filteredEmails = useMemo(() => {
    let emails = [...effectiveEmails]
    if (priorityFilter !== 'all') {
      emails = emails.filter((e) => e.priority === priorityFilter)
    }
    if (statusFilter !== 'all') {
      emails = emails.filter((e) => e.reply_status === statusFilter)
    }
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase()
      emails = emails.filter(
        (e) =>
          (e.subject || '').toLowerCase().includes(q) ||
          (e.sender || '').toLowerCase().includes(q) ||
          (e.snippet || '').toLowerCase().includes(q)
      )
    }
    if (sortBy === 'priority') {
      emails.sort((a, b) => getPriorityConfig(a.priority).sortOrder - getPriorityConfig(b.priority).sortOrder)
    } else {
      emails.sort((a, b) => {
        const da = new Date(a.received_at || 0).getTime()
        const db = new Date(b.received_at || 0).getTime()
        return db - da
      })
    }
    return emails
  }, [effectiveEmails, priorityFilter, statusFilter, searchQuery, sortBy])

  // Pending drafts
  const pendingDrafts = useMemo(() => {
    return effectiveEmails.filter((e) => e.reply_status === 'pending_review')
  }, [effectiveEmails])

  // Filtered activity log
  const filteredActivity = useMemo(() => {
    let log = [...activityLog]
    if (activityTypeFilter !== 'all') {
      log = log.filter((e) => e.type === activityTypeFilter)
    }
    if (activitySearchQuery.trim()) {
      const q = activitySearchQuery.toLowerCase()
      log = log.filter(
        (e) =>
          (e.subject || '').toLowerCase().includes(q) ||
          (e.sender || '').toLowerCase().includes(q) ||
          (e.details || '').toLowerCase().includes(q)
      )
    }
    return log.sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime())
  }, [activityLog, activityTypeFilter, activitySearchQuery])

  // Auto-clear status message
  useEffect(() => {
    if (statusMessage) {
      const timer = setTimeout(() => setStatusMessage(null), 8000)
      return () => clearTimeout(timer)
    }
  }, [statusMessage])

  // Add activity entry
  const addActivity = useCallback((entry: Omit<ActivityEntry, 'id' | 'timestamp'>) => {
    setActivityLog((prev) => [
      {
        ...entry,
        id: generateId(),
        timestamp: new Date().toISOString(),
      },
      ...prev,
    ])
  }, [])

  // ─── PROCESS INBOX ──────────────────────────────────────────────────────

  const handleProcessInbox = useCallback(async () => {
    setIsProcessing(true)
    setActiveAgentId(MANAGER_AGENT_ID)
    setStatusMessage({ type: 'info', text: 'Processing your inbox... This may take a moment.' })

    try {
      const result = await callAIAgent(
        'Process my inbox: fetch recent unread emails, classify them by priority, generate reply drafts (auto-send routine ones), and suggest optimal response times based on my calendar',
        MANAGER_AGENT_ID
      )

      if (result?.success) {
        const data = result?.response?.result
        const emails = Array.isArray(data?.processed_emails) ? data.processed_emails : []
        const summaryData = data?.summary || {
          total_processed: 0,
          emergency_count: 0,
          new_business_count: 0,
          followup_count: 0,
          routine_count: 0,
          auto_sent_count: 0,
          pending_review_count: 0,
        }
        const slots = Array.isArray(data?.todays_free_slots) ? data.todays_free_slots : []
        const meetings = Array.isArray(data?.upcoming_meetings) ? data.upcoming_meetings : []

        setProcessedEmails(emails)
        setSummary(summaryData)
        setFreeSlots(slots)
        setUpcomingMeetings(meetings)

        addActivity({
          type: 'inbox_processed',
          subject: `${summaryData?.total_processed ?? emails.length} emails processed`,
          sender: '',
          priority: '',
          details: `${summaryData?.emergency_count ?? 0} emergencies, ${summaryData?.new_business_count ?? 0} new business, ${summaryData?.auto_sent_count ?? 0} auto-sent`,
        })

        emails
          .filter((e: ProcessedEmail) => e.reply_status === 'auto_send')
          .forEach((e: ProcessedEmail) => {
            addActivity({
              type: 'auto_sent',
              subject: e.subject || 'Untitled',
              sender: e.sender || '',
              priority: e.priority || '',
              details: 'Routine reply auto-sent',
            })
          })

        emails
          .filter((e: ProcessedEmail) => e.reply_status === 'pending_review')
          .forEach((e: ProcessedEmail) => {
            addActivity({
              type: 'draft_created',
              subject: e.subject || 'Untitled',
              sender: e.sender || '',
              priority: e.priority || '',
              details: 'Draft created for review',
            })
          })

        setStatusMessage({
          type: 'success',
          text: `Processed ${summaryData?.total_processed ?? emails.length} emails. ${summaryData?.auto_sent_count ?? 0} auto-sent, ${summaryData?.pending_review_count ?? 0} pending review.`,
        })
      } else {
        const errMsg = result?.response?.message || result?.error || 'Failed to process inbox'
        setStatusMessage({ type: 'error', text: errMsg })
      }
    } catch {
      setStatusMessage({ type: 'error', text: 'An unexpected error occurred while processing your inbox.' })
    } finally {
      setIsProcessing(false)
      setActiveAgentId(null)
    }
  }, [addActivity])

  // ─── SEND INDIVIDUAL DRAFT ─────────────────────────────────────────────

  const handleSendDraft = useCallback(
    async (email: ProcessedEmail) => {
      setSendingEmailId(email.email_id)
      setIsSending(true)
      setActiveAgentId(SENDER_AGENT_ID)

      const replyBody = editedDrafts[email.email_id] ?? email.reply_body ?? ''

      try {
        const result = await callAIAgent(
          `Send the following approved email reply to ${email.sender}. Subject: Re: ${email.subject}. Body: ${replyBody}`,
          SENDER_AGENT_ID
        )

        if (result?.success) {
          const data = result?.response?.result
          const sentEmails = Array.isArray(data?.sent_emails) ? data.sent_emails : []
          const totalFailed = data?.total_failed ?? 0

          if (totalFailed === 0) {
            setProcessedEmails((prev) =>
              prev.map((e) =>
                e.email_id === email.email_id ? { ...e, reply_status: 'sent' } : e
              )
            )
            setSummary((prev) => {
              if (!prev) return prev
              return {
                ...prev,
                pending_review_count: Math.max(0, prev.pending_review_count - 1),
                auto_sent_count: prev.auto_sent_count + 1,
              }
            })
            addActivity({
              type: 'draft_approved',
              subject: email.subject || 'Untitled',
              sender: email.sender || '',
              priority: email.priority || '',
              details: `Reply sent successfully to ${email.sender}`,
            })
            setStatusMessage({ type: 'success', text: `Reply sent to ${email.sender} successfully.` })
            if (selectedDraftId === email.email_id) {
              setSelectedDraftId(null)
            }
          } else {
            const errDetail = sentEmails?.[0]?.error_message || 'Send failed'
            addActivity({
              type: 'send_failed',
              subject: email.subject || 'Untitled',
              sender: email.sender || '',
              priority: email.priority || '',
              details: errDetail,
            })
            setStatusMessage({ type: 'error', text: `Failed to send reply: ${errDetail}` })
          }
        } else {
          const errMsg = result?.response?.message || result?.error || 'Failed to send email'
          setStatusMessage({ type: 'error', text: errMsg })
          addActivity({
            type: 'send_failed',
            subject: email.subject || 'Untitled',
            sender: email.sender || '',
            priority: email.priority || '',
            details: errMsg,
          })
        }
      } catch {
        setStatusMessage({ type: 'error', text: 'An unexpected error occurred while sending the reply.' })
      } finally {
        setSendingEmailId(null)
        setIsSending(false)
        setActiveAgentId(null)
      }
    },
    [editedDrafts, selectedDraftId, addActivity]
  )

  // ─── BATCH APPROVE ─────────────────────────────────────────────────────

  const handleBatchApprove = useCallback(async () => {
    const drafts = effectiveEmails.filter((e) => e.reply_status === 'pending_review')
    if (drafts.length === 0) return

    setIsSending(true)
    setActiveAgentId(SENDER_AGENT_ID)
    setBatchSendProgress({ current: 0, total: drafts.length })

    let successCount = 0
    let failCount = 0

    for (let i = 0; i < drafts.length; i++) {
      const email = drafts[i]
      setBatchSendProgress({ current: i + 1, total: drafts.length })
      const replyBody = editedDrafts[email.email_id] ?? email.reply_body ?? ''

      try {
        const result = await callAIAgent(
          `Send the following approved email reply to ${email.sender}. Subject: Re: ${email.subject}. Body: ${replyBody}`,
          SENDER_AGENT_ID
        )

        if (result?.success && (result?.response?.result?.total_failed ?? 0) === 0) {
          successCount++
          setProcessedEmails((prev) =>
            prev.map((e) =>
              e.email_id === email.email_id ? { ...e, reply_status: 'sent' } : e
            )
          )
          addActivity({
            type: 'draft_approved',
            subject: email.subject || 'Untitled',
            sender: email.sender || '',
            priority: email.priority || '',
            details: `Reply sent successfully to ${email.sender} (batch)`,
          })
        } else {
          failCount++
          addActivity({
            type: 'send_failed',
            subject: email.subject || 'Untitled',
            sender: email.sender || '',
            priority: email.priority || '',
            details: result?.response?.message || 'Batch send failed',
          })
        }
      } catch {
        failCount++
      }
    }

    setSummary((prev) => {
      if (!prev) return prev
      return {
        ...prev,
        pending_review_count: Math.max(0, prev.pending_review_count - successCount),
        auto_sent_count: prev.auto_sent_count + successCount,
      }
    })

    setBatchSendProgress(null)
    setIsSending(false)
    setActiveAgentId(null)
    setSelectedDraftId(null)
    setStatusMessage({
      type: failCount > 0 ? 'error' : 'success',
      text: `Batch complete: ${successCount} sent, ${failCount} failed.`,
    })
  }, [effectiveEmails, editedDrafts, addActivity])

  // ─── DISCARD DRAFT ─────────────────────────────────────────────────────

  const handleDiscardDraft = useCallback(
    (email: ProcessedEmail) => {
      setProcessedEmails((prev) =>
        prev.map((e) =>
          e.email_id === email.email_id ? { ...e, reply_status: 'discarded' } : e
        )
      )
      setSummary((prev) => {
        if (!prev) return prev
        return { ...prev, pending_review_count: Math.max(0, prev.pending_review_count - 1) }
      })
      addActivity({
        type: 'draft_discarded',
        subject: email.subject || 'Untitled',
        sender: email.sender || '',
        priority: email.priority || '',
        details: 'Draft discarded by user',
      })
      if (selectedDraftId === email.email_id) {
        setSelectedDraftId(null)
      }
      setStatusMessage({ type: 'info', text: `Draft for "${email.subject || 'Untitled'}" discarded.` })
    },
    [selectedDraftId, addActivity]
  )

  // ─── NAV ITEMS ────────────────────────────────────────────────────────

  const navItems = [
    { id: 'dashboard' as const, label: 'Dashboard', icon: <HiOutlineInbox className="w-5 h-5" /> },
    { id: 'review' as const, label: 'Review Drafts', icon: <FiEdit3 className="w-5 h-5" /> },
    { id: 'activity' as const, label: 'Activity Log', icon: <FiActivity className="w-5 h-5" /> },
    { id: 'settings' as const, label: 'Settings', icon: <HiOutlineCog className="w-5 h-5" /> },
  ]

  const selectedDraft = useMemo(() => {
    if (!selectedDraftId) return null
    return effectiveEmails.find((e) => e.email_id === selectedDraftId) || null
  }, [selectedDraftId, effectiveEmails])

  // Activity type config
  const activityTypeConfig: Record<string, { icon: React.ReactNode; label: string; accent: string }> = {
    inbox_processed: { icon: <HiOutlineRefresh className="w-4 h-4" />, label: 'Inbox Processed', accent: 'text-blue-400 bg-blue-900/30' },
    auto_sent: { icon: <BiMailSend className="w-4 h-4" />, label: 'Auto-sent', accent: 'text-emerald-400 bg-emerald-900/30' },
    draft_created: { icon: <FiEdit3 className="w-4 h-4" />, label: 'Draft Created', accent: 'text-amber-400 bg-amber-900/30' },
    draft_approved: { icon: <HiOutlineCheckCircle className="w-4 h-4" />, label: 'Approved & Sent', accent: 'text-emerald-400 bg-emerald-900/30' },
    draft_discarded: { icon: <HiOutlineTrash className="w-4 h-4" />, label: 'Discarded', accent: 'text-gray-400 bg-gray-900/30' },
    send_failed: { icon: <HiOutlineXCircle className="w-4 h-4" />, label: 'Send Failed', accent: 'text-red-400 bg-red-900/30' },
  }

  // ─── RENDER ───────────────────────────────────────────────────────────

  return (
    <PageErrorBoundary>
      <div className="min-h-screen bg-background text-foreground flex font-sans">
        {/* ─── SIDEBAR ─────────────────────────────────────────────────── */}
        <aside className={`${sidebarCollapsed ? 'w-16' : 'w-60'} flex-shrink-0 bg-[hsl(20,28%,6%)] border-r border-[hsl(20,18%,12%)] flex flex-col transition-all duration-300`}>
          {/* Logo */}
          <div className="p-4 border-b border-[hsl(20,18%,12%)] flex items-center gap-3">
            <div className="w-8 h-8 rounded-lg bg-[hsl(36,60%,31%)] flex items-center justify-center flex-shrink-0">
              <BiMailSend className="w-5 h-5 text-[hsl(35,20%,95%)]" />
            </div>
            {!sidebarCollapsed && (
              <div className="min-w-0">
                <h1 className="text-sm font-serif font-semibold tracking-wide truncate">ConsultantMail</h1>
                <p className="text-[10px] text-muted-foreground tracking-widest uppercase">AI Assistant</p>
              </div>
            )}
          </div>

          {/* Nav */}
          <nav className="flex-1 py-3 px-2 space-y-1">
            {navItems.map((item) => (
              <button
                key={item.id}
                onClick={() => setActiveScreen(item.id)}
                className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-all duration-200 ${activeScreen === item.id ? 'bg-[hsl(20,18%,12%)] text-foreground' : 'text-muted-foreground hover:bg-[hsl(20,18%,12%)]/50 hover:text-foreground'}`}
                title={sidebarCollapsed ? item.label : undefined}
              >
                {item.icon}
                {!sidebarCollapsed && <span className="tracking-wide">{item.label}</span>}
                {!sidebarCollapsed && item.id === 'review' && pendingDrafts.length > 0 && (
                  <span className="ml-auto bg-amber-900/40 text-amber-400 text-[10px] font-semibold px-1.5 py-0.5 rounded-full min-w-[20px] text-center">
                    {pendingDrafts.length}
                  </span>
                )}
              </button>
            ))}
          </nav>

          {/* Sidebar bottom */}
          <div className="p-3 border-t border-[hsl(20,18%,12%)] space-y-3">
            {!sidebarCollapsed && <AgentStatusPanel activeAgentId={activeAgentId} />}
            <button
              onClick={() => setSidebarCollapsed(!sidebarCollapsed)}
              className="w-full flex items-center justify-center gap-2 text-xs text-muted-foreground hover:text-foreground transition-colors py-1"
            >
              {sidebarCollapsed ? <FiChevronRight className="w-4 h-4" /> : <FiChevronLeft className="w-4 h-4" />}
              {!sidebarCollapsed && <span>Collapse</span>}
            </button>
          </div>
        </aside>

        {/* ─── MAIN CONTENT ────────────────────────────────────────────── */}
        <div className="flex-1 flex flex-col min-w-0 overflow-hidden">
          {/* ─── TOP HEADER ──────────────────────────────────────────── */}
          <header className="bg-card border-b border-border px-6 py-4 flex items-center justify-between flex-shrink-0">
            <div className="flex items-center gap-4">
              <h2 className="text-lg font-serif font-semibold tracking-wide">
                {activeScreen === 'dashboard' && 'Dashboard'}
                {activeScreen === 'review' && 'Review Drafts'}
                {activeScreen === 'activity' && 'Activity Log'}
                {activeScreen === 'settings' && 'Settings'}
              </h2>
              {activeScreen === 'dashboard' && (
                <button
                  onClick={handleProcessInbox}
                  disabled={isProcessing}
                  className="flex items-center gap-2 px-4 py-2 bg-[hsl(36,60%,31%)] text-[hsl(35,20%,95%)] rounded-lg text-sm font-medium hover:bg-[hsl(36,60%,36%)] transition-all duration-200 disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  {isProcessing ? (
                    <>
                      <FiLoader className="w-4 h-4 animate-spin" />
                      <span>Processing...</span>
                    </>
                  ) : (
                    <>
                      <HiOutlineRefresh className="w-4 h-4" />
                      <span>Process Inbox</span>
                    </>
                  )}
                </button>
              )}
            </div>

            <div className="flex items-center gap-4">
              {/* Quick stats in header */}
              {effectiveSummary && activeScreen === 'dashboard' && (
                <div className="hidden lg:flex items-center gap-3 text-xs text-muted-foreground">
                  <span className="flex items-center gap-1">
                    <HiOutlineExclamation className="w-3.5 h-3.5 text-red-400" />
                    {effectiveSummary.emergency_count} urgent
                  </span>
                  <span className="w-px h-3 bg-border" />
                  <span className="flex items-center gap-1">
                    <FiEdit3 className="w-3.5 h-3.5 text-amber-400" />
                    {effectiveSummary.pending_review_count} to review
                  </span>
                  <span className="w-px h-3 bg-border" />
                  <span className="flex items-center gap-1">
                    <HiOutlineCheckCircle className="w-3.5 h-3.5 text-emerald-400" />
                    {effectiveSummary.auto_sent_count} sent
                  </span>
                </div>
              )}

              {/* Sample Data Toggle */}
              <div className="flex items-center gap-2">
                <span className="text-xs text-muted-foreground whitespace-nowrap">Sample Data</span>
                <button
                  onClick={() => setShowSampleData(!showSampleData)}
                  className={`relative inline-flex h-5 w-9 items-center rounded-full transition-colors duration-200 ${showSampleData ? 'bg-[hsl(36,60%,31%)]' : 'bg-secondary'}`}
                  role="switch"
                  aria-checked={showSampleData}
                >
                  <span className={`inline-block h-3.5 w-3.5 rounded-full bg-white transition-transform duration-200 ${showSampleData ? 'translate-x-[18px]' : 'translate-x-[2px]'}`} />
                </button>
              </div>
            </div>
          </header>

          {/* ─── STATUS MESSAGE ──────────────────────────────────────── */}
          {statusMessage && (
            <div className="px-6 pt-3 flex-shrink-0">
              <InlineStatus message={statusMessage} onDismiss={() => setStatusMessage(null)} />
            </div>
          )}

          {/* Batch send progress */}
          {batchSendProgress && (
            <div className="px-6 pt-3 flex-shrink-0">
              <div className="bg-blue-900/30 border border-blue-800 rounded-lg px-4 py-2.5 text-sm text-blue-300 flex items-center gap-3">
                <FiLoader className="w-4 h-4 animate-spin flex-shrink-0" />
                <span>Sending {batchSendProgress.current} of {batchSendProgress.total}...</span>
                <div className="flex-1 bg-blue-900/40 rounded-full h-1.5">
                  <div
                    className="bg-blue-400 rounded-full h-1.5 transition-all duration-300"
                    style={{ width: `${(batchSendProgress.current / batchSendProgress.total) * 100}%` }}
                  />
                </div>
              </div>
            </div>
          )}

          {/* ─── CONTENT AREA ────────────────────────────────────────── */}
          <main className="flex-1 overflow-y-auto p-6">

            {/* ═══════════════════════════════════════════════════════════ */}
            {/* ─── DASHBOARD SCREEN ──────────────────────────────────── */}
            {/* ═══════════════════════════════════════════════════════════ */}
            {activeScreen === 'dashboard' && (
              <div className="space-y-6">
                {/* Stat Cards */}
                {isProcessing ? (
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                    <SkeletonStatCard />
                    <SkeletonStatCard />
                    <SkeletonStatCard />
                    <SkeletonStatCard />
                  </div>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                    <StatCard
                      icon={<HiOutlineMail className="w-5 h-5 text-foreground" />}
                      label="Total Processed"
                      value={effectiveSummary?.total_processed ?? 0}
                      accent="bg-secondary"
                    />
                    <StatCard
                      icon={<HiOutlineExclamation className="w-5 h-5 text-red-400" />}
                      label="Emergencies"
                      value={effectiveSummary?.emergency_count ?? 0}
                      accent="bg-red-900/30"
                    />
                    <StatCard
                      icon={<FiEdit3 className="w-5 h-5 text-amber-400" />}
                      label="Pending Drafts"
                      value={effectiveSummary?.pending_review_count ?? 0}
                      accent="bg-amber-900/30"
                    />
                    <StatCard
                      icon={<HiOutlineCheckCircle className="w-5 h-5 text-emerald-400" />}
                      label="Auto-Sent"
                      value={effectiveSummary?.auto_sent_count ?? 0}
                      accent="bg-emerald-900/30"
                    />
                  </div>
                )}

                {/* Two-column layout */}
                <div className="flex gap-6 flex-col lg:flex-row">
                  {/* Left: Email list */}
                  <div className="flex-1 space-y-4 min-w-0">
                    {/* Filters */}
                    <div className="flex items-center gap-3 flex-wrap">
                      <div className="relative flex-1 min-w-[200px]">
                        <HiOutlineSearch className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                        <input
                          type="text"
                          placeholder="Search emails..."
                          value={searchQuery}
                          onChange={(e) => setSearchQuery(e.target.value)}
                          className="w-full pl-9 pr-3 py-2 bg-card border border-border rounded-lg text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-1 focus:ring-[hsl(36,60%,31%)] focus:border-[hsl(36,60%,31%)]"
                        />
                      </div>
                      <div className="flex items-center gap-2">
                        <HiOutlineFilter className="w-4 h-4 text-muted-foreground flex-shrink-0" />
                        <select
                          value={priorityFilter}
                          onChange={(e) => setPriorityFilter(e.target.value)}
                          className="bg-card border border-border rounded-lg px-3 py-2 text-sm text-foreground focus:outline-none focus:ring-1 focus:ring-[hsl(36,60%,31%)] appearance-none cursor-pointer"
                        >
                          <option value="all">All Priorities</option>
                          <option value="client_emergency">Emergency</option>
                          <option value="new_business">New Business</option>
                          <option value="scheduled_followup">Follow-up</option>
                          <option value="routine">Routine</option>
                        </select>
                        <select
                          value={statusFilter}
                          onChange={(e) => setStatusFilter(e.target.value)}
                          className="bg-card border border-border rounded-lg px-3 py-2 text-sm text-foreground focus:outline-none focus:ring-1 focus:ring-[hsl(36,60%,31%)] appearance-none cursor-pointer"
                        >
                          <option value="all">All Statuses</option>
                          <option value="pending_review">Pending Review</option>
                          <option value="auto_send">Auto-sent</option>
                          <option value="sent">Sent</option>
                        </select>
                        <select
                          value={sortBy}
                          onChange={(e) => setSortBy(e.target.value as 'priority' | 'date')}
                          className="bg-card border border-border rounded-lg px-3 py-2 text-sm text-foreground focus:outline-none focus:ring-1 focus:ring-[hsl(36,60%,31%)] appearance-none cursor-pointer"
                        >
                          <option value="priority">Sort: Priority</option>
                          <option value="date">Sort: Date</option>
                        </select>
                      </div>
                    </div>

                    {/* Email list */}
                    {isProcessing ? (
                      <div className="space-y-3">
                        <SkeletonEmailCard />
                        <SkeletonEmailCard />
                        <SkeletonEmailCard />
                        <SkeletonEmailCard />
                      </div>
                    ) : filteredEmails.length > 0 ? (
                      <div className="space-y-3">
                        {filteredEmails.map((email) => (
                          <div
                            key={email.email_id}
                            className="bg-card border border-border rounded-lg p-5 transition-all duration-200 hover:border-[hsl(36,60%,31%)]/40 cursor-pointer group"
                            onClick={() => {
                              if (email.reply_status === 'pending_review') {
                                setSelectedDraftId(email.email_id)
                                setActiveScreen('review')
                              }
                            }}
                          >
                            <div className="flex items-start justify-between mb-2">
                              <div className="flex items-center gap-3 min-w-0 flex-1">
                                <div className="w-8 h-8 rounded-full bg-secondary flex items-center justify-center flex-shrink-0 text-xs font-semibold text-muted-foreground uppercase">
                                  {(email.sender || '?')[0]}
                                </div>
                                <div className="min-w-0 flex-1">
                                  <p className="text-sm font-medium truncate">{email.sender || 'Unknown'}</p>
                                  <p className="text-sm font-serif truncate">{email.subject || 'No subject'}</p>
                                </div>
                              </div>
                              <div className="flex items-center gap-2 flex-shrink-0 ml-3">
                                <PriorityBadge priority={email.priority} />
                                <StatusBadge status={email.reply_status} />
                              </div>
                            </div>
                            <p className="text-xs text-muted-foreground leading-relaxed mb-3 line-clamp-2">
                              {email.snippet || 'No preview available'}
                            </p>
                            <div className="flex items-center gap-4 text-xs text-muted-foreground">
                              <span className="flex items-center gap-1">
                                <BiTime className="w-3.5 h-3.5" />
                                {formatRelativeTime(email.received_at)}
                              </span>
                              {email.suggested_response_time && (
                                <span className="flex items-center gap-1 px-2 py-0.5 bg-secondary rounded-full">
                                  <FiClock className="w-3 h-3" />
                                  {email.suggested_response_time}
                                </span>
                              )}
                              {email.priority_reason && (
                                <span className="hidden xl:inline truncate max-w-xs opacity-70">
                                  {email.priority_reason}
                                </span>
                              )}
                              {email.reply_status === 'pending_review' && (
                                <span className="ml-auto text-[hsl(36,60%,31%)] opacity-0 group-hover:opacity-100 transition-opacity flex items-center gap-1">
                                  Review draft <HiOutlineLightningBolt className="w-3 h-3" />
                                </span>
                              )}
                            </div>
                          </div>
                        ))}
                      </div>
                    ) : (
                      <EmptyState
                        icon={<HiOutlineInbox className="w-7 h-7" />}
                        title="No emails to display"
                        description='Click "Process Inbox" to fetch and classify your recent emails, or toggle Sample Data to see a demo.'
                      />
                    )}
                  </div>

                  {/* Right: Calendar sidebar */}
                  <div className="lg:w-[280px] xl:w-[320px] space-y-4 flex-shrink-0">
                    {/* Today's Free Slots */}
                    <div className="bg-card border border-border rounded-lg p-5">
                      <h3 className="text-sm font-serif font-semibold tracking-wide mb-4 flex items-center gap-2">
                        <HiOutlineCalendar className="w-4 h-4 text-[hsl(36,60%,31%)]" />
                        Available Slots
                      </h3>
                      {isProcessing ? (
                        <div className="space-y-3 animate-pulse">
                          <div className="h-10 bg-muted rounded-lg" />
                          <div className="h-10 bg-muted rounded-lg" />
                          <div className="h-10 bg-muted rounded-lg" />
                        </div>
                      ) : effectiveFreeSlots.length > 0 ? (
                        <div className="space-y-2">
                          {effectiveFreeSlots.map((slot, i) => (
                            <div
                              key={i}
                              className="flex items-center justify-between px-3 py-2.5 bg-emerald-900/10 border border-emerald-900/20 rounded-lg"
                            >
                              <span className="text-xs font-medium text-emerald-400">
                                {formatTime(slot.start)} - {formatTime(slot.end)}
                              </span>
                              <span className="text-[10px] text-emerald-500/70 font-mono">
                                {slot.duration_minutes ?? 0}min
                              </span>
                            </div>
                          ))}
                        </div>
                      ) : (
                        <p className="text-xs text-muted-foreground text-center py-4">
                          No schedule data yet. Process your inbox to see available slots.
                        </p>
                      )}
                    </div>

                    {/* Upcoming Meetings */}
                    <div className="bg-card border border-border rounded-lg p-5">
                      <h3 className="text-sm font-serif font-semibold tracking-wide mb-4 flex items-center gap-2">
                        <HiOutlineClipboardList className="w-4 h-4 text-[hsl(36,60%,31%)]" />
                        Upcoming Meetings
                      </h3>
                      {isProcessing ? (
                        <div className="space-y-3 animate-pulse">
                          <div className="h-12 bg-muted rounded-lg" />
                          <div className="h-12 bg-muted rounded-lg" />
                        </div>
                      ) : effectiveMeetings.length > 0 ? (
                        <div className="space-y-2">
                          {effectiveMeetings.map((meeting, i) => (
                            <div
                              key={i}
                              className="px-3 py-2.5 bg-secondary/50 border border-border rounded-lg"
                            >
                              <p className="text-xs font-medium truncate mb-1">{meeting.title || 'Untitled Meeting'}</p>
                              <p className="text-[10px] text-muted-foreground font-mono">
                                {formatTime(meeting.start)} - {formatTime(meeting.end)}
                              </p>
                            </div>
                          ))}
                        </div>
                      ) : (
                        <p className="text-xs text-muted-foreground text-center py-4">
                          No meetings found. Process your inbox to sync calendar data.
                        </p>
                      )}
                    </div>

                    {/* Summary breakdown */}
                    {effectiveSummary && (
                      <div className="bg-card border border-border rounded-lg p-5">
                        <h3 className="text-sm font-serif font-semibold tracking-wide mb-4 flex items-center gap-2">
                          <FiActivity className="w-4 h-4 text-[hsl(36,60%,31%)]" />
                          Priority Breakdown
                        </h3>
                        <div className="space-y-3">
                          <div className="flex items-center justify-between">
                            <span className="text-xs text-red-400 flex items-center gap-1.5">
                              <HiOutlineExclamation className="w-3.5 h-3.5" />
                              Emergencies
                            </span>
                            <span className="text-sm font-semibold">{effectiveSummary.emergency_count}</span>
                          </div>
                          <div className="flex items-center justify-between">
                            <span className="text-xs text-amber-400 flex items-center gap-1.5">
                              <HiOutlineBriefcase className="w-3.5 h-3.5" />
                              New Business
                            </span>
                            <span className="text-sm font-semibold">{effectiveSummary.new_business_count}</span>
                          </div>
                          <div className="flex items-center justify-between">
                            <span className="text-xs text-blue-400 flex items-center gap-1.5">
                              <HiOutlineClock className="w-3.5 h-3.5" />
                              Follow-ups
                            </span>
                            <span className="text-sm font-semibold">{effectiveSummary.followup_count}</span>
                          </div>
                          <div className="flex items-center justify-between">
                            <span className="text-xs text-emerald-400 flex items-center gap-1.5">
                              <HiOutlineCheck className="w-3.5 h-3.5" />
                              Routine
                            </span>
                            <span className="text-sm font-semibold">{effectiveSummary.routine_count}</span>
                          </div>
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            )}

            {/* ═══════════════════════════════════════════════════════════ */}
            {/* ─── REVIEW DRAFTS SCREEN ──────────────────────────────── */}
            {/* ═══════════════════════════════════════════════════════════ */}
            {activeScreen === 'review' && (
              <div className="space-y-4">
                {/* Batch actions toolbar */}
                {pendingDrafts.length > 0 && (
                  <div className="flex items-center justify-between bg-card border border-border rounded-lg px-5 py-3">
                    <div className="flex items-center gap-2 text-sm text-muted-foreground">
                      <HiOutlineDocumentText className="w-4 h-4" />
                      <span>{pendingDrafts.length} draft{pendingDrafts.length !== 1 ? 's' : ''} pending review</span>
                    </div>
                    <button
                      onClick={handleBatchApprove}
                      disabled={isSending}
                      className="flex items-center gap-2 px-3 py-1.5 bg-[hsl(36,60%,31%)] text-[hsl(35,20%,95%)] rounded-lg text-xs font-medium hover:bg-[hsl(36,60%,36%)] transition-all disabled:opacity-50 disabled:cursor-not-allowed"
                    >
                      {isSending ? (
                        <FiLoader className="w-3.5 h-3.5 animate-spin" />
                      ) : (
                        <FiSend className="w-3.5 h-3.5" />
                      )}
                      Approve All
                    </button>
                  </div>
                )}

                {pendingDrafts.length > 0 ? (
                  <div className="flex gap-6 flex-col lg:flex-row">
                    {/* Left: Draft list */}
                    <div className="lg:w-[35%] space-y-2 lg:max-h-[calc(100vh-240px)] lg:overflow-y-auto pr-1">
                      {pendingDrafts.map((email) => (
                        <button
                          key={email.email_id}
                          onClick={() => setSelectedDraftId(email.email_id)}
                          className={`w-full text-left p-4 rounded-lg border transition-all duration-200 ${selectedDraftId === email.email_id ? 'bg-card border-[hsl(36,60%,31%)] shadow-lg shadow-[hsl(36,60%,31%)]/5' : 'bg-card border-border hover:border-[hsl(36,60%,31%)]/40'}`}
                        >
                          <div className="flex items-center justify-between mb-2">
                            <PriorityBadge priority={email.priority} />
                            {editedDrafts[email.email_id] !== undefined && (
                              <span className="text-[10px] text-amber-400 font-mono italic">edited</span>
                            )}
                          </div>
                          <p className="text-sm font-medium truncate mb-1">{email.subject || 'No subject'}</p>
                          <p className="text-xs text-muted-foreground truncate">{email.sender || 'Unknown'}</p>
                          <div className="flex items-center gap-2 mt-2">
                            <span className="text-[10px] text-muted-foreground">{formatRelativeTime(email.received_at)}</span>
                            {email.suggested_response_time && (
                              <span className="text-[10px] text-muted-foreground px-1.5 py-0.5 bg-secondary rounded-full flex items-center gap-1">
                                <FiClock className="w-2.5 h-2.5" />
                                {email.suggested_response_time}
                              </span>
                            )}
                          </div>
                        </button>
                      ))}
                    </div>

                    {/* Right: Draft detail / editor */}
                    <div className="lg:w-[65%]">
                      {selectedDraft && selectedDraft.reply_status === 'pending_review' ? (
                        <div className="bg-card border border-border rounded-lg overflow-hidden">
                          {/* Original email section */}
                          <div className="p-5 border-b border-border">
                            <div className="flex items-center justify-between mb-3">
                              <h3 className="text-sm font-serif font-semibold">Original Email</h3>
                              <PriorityBadge priority={selectedDraft.priority} />
                            </div>
                            <div className="space-y-2">
                              <div className="flex items-center gap-2 text-xs">
                                <span className="text-muted-foreground w-14">From:</span>
                                <span className="font-medium">{selectedDraft.sender || 'Unknown'}</span>
                              </div>
                              <div className="flex items-center gap-2 text-xs">
                                <span className="text-muted-foreground w-14">Subject:</span>
                                <span className="font-medium font-serif">{selectedDraft.subject || 'No subject'}</span>
                              </div>
                              <div className="flex items-center gap-2 text-xs">
                                <span className="text-muted-foreground w-14">Received:</span>
                                <span>{formatDateTime(selectedDraft.received_at)}</span>
                              </div>
                              <div className="mt-3 p-3 bg-secondary/50 rounded-lg">
                                <p className="text-sm leading-relaxed text-muted-foreground">
                                  {selectedDraft.snippet || 'No preview available'}
                                </p>
                              </div>
                              {selectedDraft.priority_reason && (
                                <div className="mt-2 flex items-start gap-2 text-xs text-muted-foreground">
                                  <HiOutlineLightningBolt className="w-3.5 h-3.5 mt-0.5 flex-shrink-0 text-[hsl(36,60%,31%)]" />
                                  <span>{selectedDraft.priority_reason}</span>
                                </div>
                              )}
                            </div>
                          </div>

                          {/* Reply editor section */}
                          <div className="p-5">
                            <div className="flex items-center justify-between mb-3">
                              <h3 className="text-sm font-serif font-semibold">Draft Reply</h3>
                              {selectedDraft.suggested_response_time && (
                                <span className="flex items-center gap-1 text-xs px-2.5 py-1 bg-secondary rounded-full text-muted-foreground">
                                  <FiClock className="w-3 h-3" />
                                  Respond: {selectedDraft.suggested_response_time}
                                </span>
                              )}
                            </div>
                            <textarea
                              value={editedDrafts[selectedDraft.email_id] ?? selectedDraft.reply_body ?? ''}
                              onChange={(e) =>
                                setEditedDrafts((prev) => ({
                                  ...prev,
                                  [selectedDraft.email_id]: e.target.value,
                                }))
                              }
                              rows={12}
                              className="w-full bg-secondary/30 border border-border rounded-lg p-4 text-sm leading-relaxed text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-1 focus:ring-[hsl(36,60%,31%)] focus:border-[hsl(36,60%,31%)] resize-y font-sans"
                              placeholder="Type your reply..."
                            />

                            {/* Time slot info */}
                            {(selectedDraft.time_slot_start || selectedDraft.time_slot_end) && selectedDraft.time_slot_start !== '' && (
                              <div className="mt-3 flex items-center gap-2 text-xs text-muted-foreground">
                                <HiOutlineCalendar className="w-3.5 h-3.5 text-[hsl(36,60%,31%)]" />
                                <span>
                                  Suggested slot: {formatTime(selectedDraft.time_slot_start)} - {formatTime(selectedDraft.time_slot_end)}
                                </span>
                              </div>
                            )}

                            {/* Action buttons */}
                            <div className="flex items-center gap-3 mt-5">
                              <button
                                onClick={() => handleSendDraft(selectedDraft)}
                                disabled={isSending || sendingEmailId === selectedDraft.email_id}
                                className="flex items-center gap-2 px-4 py-2.5 bg-[hsl(36,60%,31%)] text-[hsl(35,20%,95%)] rounded-lg text-sm font-medium hover:bg-[hsl(36,60%,36%)] transition-all disabled:opacity-50 disabled:cursor-not-allowed"
                              >
                                {sendingEmailId === selectedDraft.email_id ? (
                                  <FiLoader className="w-4 h-4 animate-spin" />
                                ) : (
                                  <FiSend className="w-4 h-4" />
                                )}
                                Approve & Send
                              </button>
                              <button
                                onClick={() => {
                                  if (editedDrafts[selectedDraft.email_id] !== undefined) {
                                    setStatusMessage({ type: 'success', text: 'Draft edits saved locally.' })
                                  } else {
                                    setStatusMessage({ type: 'info', text: 'No changes to save.' })
                                  }
                                }}
                                className="flex items-center gap-2 px-4 py-2.5 bg-secondary text-foreground rounded-lg text-sm font-medium hover:bg-secondary/80 transition-all border border-border"
                              >
                                <HiOutlinePencil className="w-4 h-4" />
                                Save Edits
                              </button>
                              <button
                                onClick={() => handleDiscardDraft(selectedDraft)}
                                className="flex items-center gap-2 px-4 py-2.5 text-muted-foreground hover:text-red-400 hover:bg-red-900/10 rounded-lg text-sm transition-all"
                              >
                                <HiOutlineTrash className="w-4 h-4" />
                                Discard
                              </button>
                            </div>
                          </div>
                        </div>
                      ) : (
                        <div className="bg-card border border-border rounded-lg flex items-center justify-center min-h-[400px]">
                          <EmptyState
                            icon={<FiEdit3 className="w-7 h-7" />}
                            title="Select a draft to review"
                            description="Click on a draft from the list to view the original email and edit the AI-generated reply before sending."
                          />
                        </div>
                      )}
                    </div>
                  </div>
                ) : (
                  <EmptyState
                    icon={<HiOutlineCheckCircle className="w-7 h-7" />}
                    title="No drafts pending review"
                    description='All drafts have been reviewed. Process your inbox to generate new drafts, or toggle Sample Data to preview the review flow.'
                  />
                )}
              </div>
            )}

            {/* ═══════════════════════════════════════════════════════════ */}
            {/* ─── ACTIVITY LOG SCREEN ───────────────────────────────── */}
            {/* ═══════════════════════════════════════════════════════════ */}
            {activeScreen === 'activity' && (
              <div className="space-y-4">
                {/* Filters */}
                <div className="flex items-center gap-3 flex-wrap">
                  <div className="relative flex-1 min-w-[200px]">
                    <HiOutlineSearch className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                    <input
                      type="text"
                      placeholder="Search activity..."
                      value={activitySearchQuery}
                      onChange={(e) => setActivitySearchQuery(e.target.value)}
                      className="w-full pl-9 pr-3 py-2 bg-card border border-border rounded-lg text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-1 focus:ring-[hsl(36,60%,31%)]"
                    />
                  </div>
                  <select
                    value={activityTypeFilter}
                    onChange={(e) => setActivityTypeFilter(e.target.value)}
                    className="bg-card border border-border rounded-lg px-3 py-2 text-sm text-foreground focus:outline-none focus:ring-1 focus:ring-[hsl(36,60%,31%)] appearance-none cursor-pointer"
                  >
                    <option value="all">All Actions</option>
                    <option value="inbox_processed">Inbox Processed</option>
                    <option value="auto_sent">Auto-sent</option>
                    <option value="draft_created">Draft Created</option>
                    <option value="draft_approved">Draft Approved</option>
                    <option value="draft_discarded">Draft Discarded</option>
                    <option value="send_failed">Send Failed</option>
                  </select>
                </div>

                {/* Activity feed */}
                {filteredActivity.length > 0 ? (
                  <div className="space-y-2">
                    {filteredActivity.map((entry) => {
                      const config = activityTypeConfig[entry.type] || activityTypeConfig.inbox_processed
                      return (
                        <div
                          key={entry.id}
                          className="bg-card border border-border rounded-lg p-4 flex items-start gap-4 transition-all duration-200 hover:border-[hsl(36,60%,31%)]/30"
                        >
                          <div className={`w-8 h-8 rounded-lg flex items-center justify-center flex-shrink-0 ${config.accent}`}>
                            {config.icon}
                          </div>
                          <div className="flex-1 min-w-0">
                            <div className="flex items-center gap-2 mb-1 flex-wrap">
                              <span className="text-xs font-medium tracking-wide">{config.label}</span>
                              {entry.priority && <PriorityBadge priority={entry.priority} />}
                            </div>
                            <p className="text-sm font-medium truncate">{entry.subject || 'No subject'}</p>
                            {entry.sender && (
                              <p className="text-xs text-muted-foreground">{entry.sender}</p>
                            )}
                            {entry.details && (
                              <p className="text-xs text-muted-foreground mt-1 leading-relaxed">{entry.details}</p>
                            )}
                          </div>
                          <span className="text-[10px] text-muted-foreground flex-shrink-0 font-mono whitespace-nowrap">
                            {formatDateTime(entry.timestamp)}
                          </span>
                        </div>
                      )
                    })}
                  </div>
                ) : (
                  <EmptyState
                    icon={<FiActivity className="w-7 h-7" />}
                    title="No activity yet"
                    description="Activity will appear here as you process your inbox, review drafts, and send replies. Try processing your inbox first."
                  />
                )}
              </div>
            )}

            {/* ═══════════════════════════════════════════════════════════ */}
            {/* ─── SETTINGS SCREEN ───────────────────────────────────── */}
            {/* ═══════════════════════════════════════════════════════════ */}
            {activeScreen === 'settings' && (
              <div className="max-w-2xl space-y-6">
                {/* Auto-Send Toggle */}
                <div className="bg-card border border-border rounded-lg p-6">
                  <div className="flex items-center justify-between mb-2">
                    <h3 className="text-sm font-serif font-semibold tracking-wide">Auto-Send Routine Replies</h3>
                    <button
                      onClick={() => setSettings((prev) => ({ ...prev, autoSendRoutine: !prev.autoSendRoutine }))}
                      className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors duration-200 ${settings.autoSendRoutine ? 'bg-[hsl(36,60%,31%)]' : 'bg-secondary'}`}
                      role="switch"
                      aria-checked={settings.autoSendRoutine}
                    >
                      <span className={`inline-block h-4 w-4 rounded-full bg-white transition-transform duration-200 ${settings.autoSendRoutine ? 'translate-x-6' : 'translate-x-1'}`} />
                    </button>
                  </div>
                  <p className="text-xs text-muted-foreground leading-relaxed">
                    When enabled, low-priority routine emails (newsletters, confirmations) will be automatically replied to without requiring your review.
                  </p>
                </div>

                {/* Response Tone */}
                <div className="bg-card border border-border rounded-lg p-6">
                  <h3 className="text-sm font-serif font-semibold tracking-wide mb-3">Response Tone</h3>
                  <p className="text-xs text-muted-foreground mb-4 leading-relaxed">
                    Adjust the formality level of AI-generated reply drafts.
                  </p>
                  <div className="flex gap-2">
                    {(['formal', 'friendly', 'concise'] as const).map((tone) => (
                      <button
                        key={tone}
                        onClick={() => setSettings((prev) => ({ ...prev, responseTone: tone }))}
                        className={`px-4 py-2 rounded-lg text-sm font-medium capitalize transition-all duration-200 ${settings.responseTone === tone ? 'bg-[hsl(36,60%,31%)] text-[hsl(35,20%,95%)]' : 'bg-secondary text-muted-foreground hover:text-foreground hover:bg-secondary/80'}`}
                      >
                        {tone}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Priority Rules */}
                <div className="bg-card border border-border rounded-lg p-6 space-y-4">
                  <h3 className="text-sm font-serif font-semibold tracking-wide">Priority Rules</h3>
                  <p className="text-xs text-muted-foreground leading-relaxed">
                    Configure keywords and senders that trigger specific priority classifications.
                  </p>

                  <div>
                    <label className="text-xs font-medium text-muted-foreground tracking-wide uppercase block mb-1.5">
                      Emergency Keywords
                    </label>
                    <input
                      type="text"
                      value={settings.emergencyKeywords}
                      onChange={(e) => setSettings((prev) => ({ ...prev, emergencyKeywords: e.target.value }))}
                      className="w-full bg-secondary/30 border border-border rounded-lg px-3 py-2.5 text-sm text-foreground focus:outline-none focus:ring-1 focus:ring-[hsl(36,60%,31%)] focus:border-[hsl(36,60%,31%)]"
                      placeholder="urgent, ASAP, critical..."
                    />
                  </div>

                  <div>
                    <label className="text-xs font-medium text-muted-foreground tracking-wide uppercase block mb-1.5">
                      New Business Keywords
                    </label>
                    <input
                      type="text"
                      value={settings.newBusinessKeywords}
                      onChange={(e) => setSettings((prev) => ({ ...prev, newBusinessKeywords: e.target.value }))}
                      className="w-full bg-secondary/30 border border-border rounded-lg px-3 py-2.5 text-sm text-foreground focus:outline-none focus:ring-1 focus:ring-[hsl(36,60%,31%)] focus:border-[hsl(36,60%,31%)]"
                      placeholder="proposal, opportunity, partnership..."
                    />
                  </div>

                  <div>
                    <label className="text-xs font-medium text-muted-foreground tracking-wide uppercase block mb-1.5">
                      VIP Senders (always high-priority)
                    </label>
                    <input
                      type="text"
                      value={settings.vipSenders}
                      onChange={(e) => setSettings((prev) => ({ ...prev, vipSenders: e.target.value }))}
                      className="w-full bg-secondary/30 border border-border rounded-lg px-3 py-2.5 text-sm text-foreground focus:outline-none focus:ring-1 focus:ring-[hsl(36,60%,31%)] focus:border-[hsl(36,60%,31%)]"
                      placeholder="ceo@company.com, vp@partner.com..."
                    />
                  </div>
                </div>

                {/* Calendar Sync */}
                <div className="bg-card border border-border rounded-lg p-6">
                  <div className="flex items-center justify-between mb-2">
                    <h3 className="text-sm font-serif font-semibold tracking-wide">Calendar Sync</h3>
                    <button
                      onClick={() => setSettings((prev) => ({ ...prev, calendarSync: !prev.calendarSync }))}
                      className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors duration-200 ${settings.calendarSync ? 'bg-[hsl(36,60%,31%)]' : 'bg-secondary'}`}
                      role="switch"
                      aria-checked={settings.calendarSync}
                    >
                      <span className={`inline-block h-4 w-4 rounded-full bg-white transition-transform duration-200 ${settings.calendarSync ? 'translate-x-6' : 'translate-x-1'}`} />
                    </button>
                  </div>
                  <p className="text-xs text-muted-foreground leading-relaxed">
                    When enabled, the Schedule Advisor agent checks your Google Calendar for free/busy slots and suggests optimal response times for each email.
                  </p>
                </div>

                {/* Agent Information */}
                <div className="bg-card border border-border rounded-lg p-6">
                  <h3 className="text-sm font-serif font-semibold tracking-wide mb-4">Agents Powering This App</h3>
                  <div className="space-y-3">
                    <div className="p-4 bg-secondary/30 rounded-lg border border-border">
                      <div className="flex items-center gap-2 mb-1">
                        <div className="w-2 h-2 rounded-full bg-emerald-500" />
                        <p className="text-sm font-medium">Email Workflow Manager</p>
                      </div>
                      <p className="text-xs text-muted-foreground leading-relaxed mb-2">
                        Orchestrates the full inbox processing pipeline: fetching emails, classifying priorities, generating reply drafts, and suggesting response times based on calendar availability.
                      </p>
                      <p className="text-[10px] font-mono text-muted-foreground">ID: {MANAGER_AGENT_ID}</p>
                    </div>
                    <div className="p-4 bg-secondary/30 rounded-lg border border-border">
                      <div className="flex items-center gap-2 mb-1">
                        <div className="w-2 h-2 rounded-full bg-emerald-500" />
                        <p className="text-sm font-medium">Email Sender Agent</p>
                      </div>
                      <p className="text-xs text-muted-foreground leading-relaxed mb-2">
                        Dispatches finalized reply drafts via Gmail after consultant review and approval. Handles both individual and batch sends with error reporting.
                      </p>
                      <p className="text-[10px] font-mono text-muted-foreground">ID: {SENDER_AGENT_ID}</p>
                    </div>
                  </div>
                </div>
              </div>
            )}
          </main>
        </div>
      </div>
    </PageErrorBoundary>
  )
}
