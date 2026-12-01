import { useState, useRef, useEffect, type ChangeEvent } from 'react'
import { Sparkles, X, Send, Paperclip, FileText, Check, Lock } from 'lucide-react'
import { useLocation, useNavigate } from 'react-router-dom'
import { useSession } from '../app/session'
import { api, apiUpload, ApiError } from '../lib/api'
import { clientService } from '../lib/client-service'
import { formatCitation, type ApiCitation } from '../lib/citations'

type Message = {
  role: 'user' | 'assistant' | 'system'
  content: string
  citations?: ApiCitation[]
  error?: boolean
  quickActions?: Array<{ label: string; action: 'business' | 'policy' | 'upload' }>
}

type PolicyType = 'SERVICE' | 'WARRANTY' | 'CANCELLATION' | 'PAYMENT' | 'TERMS_AND_CONDITIONS'

const GREETINGS = [
  'hi', 'hello', 'hey', 'helo', 'hiya', 'yo', 'sup',
  'good morning', 'good afternoon', 'good evening',
  'ayubowan', 'hello there', 'hi there', 'hey there',
]

const THANKS = ['thanks', 'thank you', 'thx', 'thnks', 'thank u']

const COMMON_QUESTIONS = [
  'What is the cancellation policy?',
  'What is the arrival window for appointments?',
  'What is the warranty on completed work?',
  'What payment methods are accepted?',
  'How do I request a refund?',
]

const POLICY_TYPES: { value: PolicyType; label: string }[] = [
  { value: 'SERVICE', label: 'Service' },
  { value: 'WARRANTY', label: 'Warranty' },
  { value: 'CANCELLATION', label: 'Cancellation' },
  { value: 'PAYMENT', label: 'Payment' },
  { value: 'TERMS_AND_CONDITIONS', label: 'Terms & Conditions' },
]

function normalize(text: string): string {
  return text.trim().toLowerCase().replace(/[!?.,]/g, '')
}

function isGreeting(text: string): boolean {
  const t = normalize(text)
  return GREETINGS.some(g => t === g || t.startsWith(g + ' '))
}

function isThanks(text: string): boolean {
  const t = normalize(text)
  return THANKS.some(g => t === g || t.startsWith(g + ' '))
}

export function FlowAIBubble() {
  const { user } = useSession()
  const navigate = useNavigate()
  const location = useLocation()
  const isProvider = user?.role === 'manager'
  const isClient = user?.role === 'client'
  const companyId = location.pathname.match(/^\/companies\/(\d+)/)?.[1]
  const [companyName, setCompanyName] = useState('')

  const [open, setOpen] = useState(false)
  const [mode, setMode] = useState<'data' | 'policy'>('data')
  const [messages, setMessages] = useState<Message[]>([])
  const [input, setInput] = useState('')
  const [loading, setLoading] = useState(false)
  const [uploading, setUploading] = useState(false)
  const [policyUploaded, setPolicyUploaded] = useState(false)
  const [showSuggestions, setShowSuggestions] = useState(false)
  const [showUploadDialog, setShowUploadDialog] = useState(false)
  const [pendingFile, setPendingFile] = useState<File | null>(null)
  const [policyTitle, setPolicyTitle] = useState('')
  const [policyType, setPolicyType] = useState<PolicyType>('SERVICE')
  const [visibility, setVisibility] = useState<'PUBLIC' | 'PRIVATE'>('PRIVATE')
  const scrollRef = useRef<HTMLDivElement>(null)
  const fileRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior: 'smooth' })
  }, [messages, loading])

  useEffect(() => {
    if (open && user && isProvider && messages.length === 0) {
      setMessages([{
        role: 'assistant',
        content: `Hi ${user.name.split(' ')[0] || 'there'}! I'm Flow AI. I can help you with:\n\n• Business questions — requests, jobs, invoices, revenue\n• Policy questions — answers from your uploaded policy documents\n\nWhat would you like to do?`,
        quickActions: [
          { label: 'Ask about my business', action: 'business' },
          { label: 'Ask about my policy', action: 'policy' },
          { label: 'Upload a policy PDF', action: 'upload' },
        ],
      }])
    }
  }, [open, user, isProvider, messages.length])

  useEffect(() => {
    if (!companyId) { setCompanyName(''); return }
    let cancelled = false
    clientService.company(companyId).then(c => { if (!cancelled) setCompanyName(c?.name || '') }).catch(() => {})
    return () => { cancelled = true }
  }, [companyId])

  useEffect(() => {
    if (isClient && companyId) setMode('policy')
  }, [isClient, companyId])

  useEffect(() => {
    if (open && user && isClient && messages.length === 0) {
      setMessages([{
        role: 'assistant',
        content: companyId
          ? `Hi ${user.name.split(' ')[0] || 'there'}! I'm Flow AI. You're viewing ${companyName || 'this company'} — ask me anything about their public policy and I'll answer with page citations.`
          : `Hi ${user.name.split(' ')[0] || 'there'}! I'm Flow AI. Open a company's profile from Find a service, and you can ask me about their public policy right here.`,
      }])
    }
  }, [open, user, isClient, messages.length, companyId, companyName])

  if (user?.role === 'admin') return null

  function handleBubbleClick() {
    if (!user) {
      navigate('/login', { state: { from: window.location.pathname } })
      return
    }
    setOpen(!open)
  }

  function handleSignIn() {
    navigate('/login', { state: { from: window.location.pathname } })
  }

  function handleQuickAction(action: 'business' | 'policy' | 'upload') {
    if (action === 'business') {
      setMode('data')
      setMessages(m => [...m, {
        role: 'assistant',
        content: 'Great! Ask me anything about your business — like "How many service requests have I received?" or "What is my unpaid invoice total?"',
      }])
    } else if (action === 'policy') {
      setMode('policy')
      if (policyUploaded) {
        setShowSuggestions(true)
        setMessages(m => [...m, {
          role: 'assistant',
          content: 'Sure! Here are some common policy questions you can try:',
        }])
      } else {
        setMessages(m => [...m, {
          role: 'assistant',
          content: 'You haven\'t uploaded a policy yet. Use the attachment button to upload a policy PDF first, then I can answer questions from it.',
          quickActions: [{ label: 'Upload policy PDF', action: 'upload' }],
        }])
      }
    } else if (action === 'upload') {
      fileRef.current?.click()
    }
  }

  async function send(text?: string) {
    if (!user) {
      handleSignIn()
      return
    }
    const question = (text ?? input).trim()
    if (!question || loading) return
    if (!isProvider && !isClient) {
      setMessages(m => [...m, {
        role: 'assistant',
        content: 'Flow AI chat is available to provider and client accounts.',
        error: true,
      }])
      return
    }
    setInput('')
    setShowSuggestions(false)
    setMessages(m => [...m, { role: 'user', content: question }])

    if (isGreeting(question)) {
      setMessages(m => [...m, {
        role: 'assistant',
        content: isProvider
          ? `Hello! How can I help you today?\n\nI can answer questions about your business data or policy documents.`
          : companyId
            ? `Hello! Ask me anything about ${companyName || 'this company'}'s public policy.`
            : `Hello! Open a company's profile from Find a service, and you can ask me about their public policy right here.`,
        ...(isProvider ? {
          quickActions: [
            { label: 'Ask about my business', action: 'business' },
            { label: 'Ask about my policy', action: 'policy' },
            { label: 'Upload a policy PDF', action: 'upload' },
          ] as Message['quickActions'],
        } : {}),
      }])
      return
    }

    if (isThanks(question)) {
      setMessages(m => [...m, {
        role: 'assistant',
        content: 'You\'re welcome! Anything else I can help with?',
      }])
      return
    }

    if (isClient) {
      if (mode === 'data') {
        setMessages(m => [...m, {
          role: 'assistant',
          content: 'Business questions are for provider accounts only. Switch to the Policy tab to ask about a company\'s public policy.',
          error: true,
        }])
        return
      }
      if (!companyId) {
        setMessages(m => [...m, {
          role: 'assistant',
          content: 'Open a company profile first — Find a service, pick a company — then ask me about its public policy here.',
        }])
        return
      }
      setLoading(true)
      try {
        const answer = await clientService.ask(companyId, question)
        setMessages(m => [...m, {
          role: 'assistant',
          content: answer.answer,
          citations: answer.citations.map(c => ({ document_name: c.title, page_number: c.page })),
        }])
      } catch (e) {
        let msg = 'Something went wrong.'
        if (e instanceof ApiError) {
          if (e.status === 502 || e.status === 503) msg = 'Flow AI is unavailable right now. Please try again.'
          else if (e.status === 401) { msg = 'Your session expired. Please sign in again.'; handleSignIn() }
          else if (e.status === 0) msg = 'Cannot reach the server. Check your connection and try again.'
          else msg = e.message
        }
        setMessages(m => [...m, { role: 'assistant', content: msg, error: true }])
      } finally {
        setLoading(false)
      }
      return
    }

    setLoading(true)
    try {
      const endpoint = mode === 'policy' ? '/ai/ask-docs' : '/ai/ask-data'
      const response = await api<{
        status?: string
        answer?: string
        citations?: ApiCitation[]
      }>(endpoint, 'POST', { question }, { timeout: 120000 })

      const answer = response.status === 'insufficient_evidence'
        ? (response.answer || 'Not enough evidence to answer.')
        : (response.answer || 'No answer available.')

      setMessages(m => [...m, {
        role: 'assistant',
        content: answer,
        citations: response.citations,
      }])
    } catch (e) {
      let msg = 'Something went wrong.'
      if (e instanceof ApiError) {
        if (e.status === 502 || e.status === 503) msg = 'Flow AI is unavailable right now. Please try again.'
        else if (e.status === 403) msg = 'Flow AI is only available to provider accounts.'
        else if (e.status === 401) { msg = 'Your session expired. Please sign in again.'; handleSignIn() }
        else if (e.status === 0) msg = 'Cannot reach the server. Check backend is running.'
        else msg = e.message
      }
      setMessages(m => [...m, { role: 'assistant', content: msg, error: true }])
    } finally {
      setLoading(false)
    }
  }

  function pickFile(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file) return
    if (!user) { handleSignIn(); return }
    if (!isProvider) {
      setMessages(m => [...m, { role: 'assistant', content: 'Only provider accounts can upload policies.', error: true }])
      return
    }
    if (file.type !== 'application/pdf') {
      setMessages(m => [...m, { role: 'assistant', content: 'Only PDF files can be uploaded.', error: true }])
      return
    }
    if (file.size > 5 * 1024 * 1024) {
      setMessages(m => [...m, { role: 'assistant', content: 'PDF must be 5 MB or smaller.', error: true }])
      return
    }
    setPendingFile(file)
    setPolicyTitle(file.name.replace(/\.pdf$/i, ''))
    setPolicyType('SERVICE')
    setVisibility('PRIVATE')
    setShowUploadDialog(true)
  }

  async function confirmUpload() {
    if (!pendingFile || !policyTitle.trim()) return
    setUploading(true)
    setShowUploadDialog(false)
    setMessages(m => [...m, { role: 'system', content: `Uploading ${pendingFile.name}…` }])
    try {
      const form = new FormData()
      form.append('file', pendingFile)
      form.append('title', policyTitle.trim())
      form.append('policy_type', policyType)
      form.append('visibility', visibility)
      await apiUpload('/policies/upload', form)
      setPolicyUploaded(true)
      if (visibility === 'PUBLIC') {
        setMode('policy')
        setShowSuggestions(true)
      }
      setMessages(m => [
        ...m.filter(x => !(x.role === 'system' && x.content.startsWith('Uploading'))),
        {
          role: 'assistant',
          content: visibility === 'PUBLIC'
            ? `Policy "${policyTitle}" uploaded. I can now answer questions from it — try one of the suggestions below or ask your own.`
            : `Policy "${policyTitle}" uploaded and stored privately. Flow AI only answers questions from public policies, so I can't answer questions from this one.`,
        },
      ])
    } catch (e) {
      let msg = 'Upload failed.'
      if (e instanceof ApiError) {
        if (e.status === 404) msg = 'Policy upload endpoint not found.'
        else if (e.status === 409) msg = 'An active policy of this type already exists. Deactivate it first or choose a different type.'
        else if (e.status === 403) msg = 'Only providers can upload policies.'
        else if (e.status === 422) msg = 'Please check the file and try again.'
        else msg = e.message
      }
      setMessages(m => [
        ...m.filter(x => !(x.role === 'system' && x.content.startsWith('Uploading'))),
        { role: 'assistant', content: msg, error: true },
      ])
    } finally {
      setUploading(false)
      setPendingFile(null)
      setPolicyTitle('')
    }
  }

  function cancelUpload() {
    setShowUploadDialog(false)
    setPendingFile(null)
    setPolicyTitle('')
  }

  return (
    <>
      <button
        type="button"
        onClick={handleBubbleClick}
        style={{ bottom: 'calc(5rem + var(--sf-compare-offset, 0px))' }}
        className="fixed right-4 z-40 flex h-12 w-12 items-center justify-center rounded-full border border-signal-hover bg-signal text-ink shadow-lg transition-transform hover:scale-105 md:!bottom-6 md:right-6"
        aria-label={open ? 'Close Flow AI' : 'Open Flow AI'}
        title={user ? (isProvider || isClient ? 'Flow AI' : 'Flow AI (provider only)') : 'Sign in to use Flow AI'}
      >
        {open ? <X size={20} /> : user && (isProvider || isClient) ? <Sparkles size={20} /> : <Lock size={20} />}
      </button>

      {open && (
        <div
          role="dialog"
          aria-label="Flow AI assistant"
          className="fixed bottom-36 left-4 right-4 z-40 flex h-[32rem] max-h-[calc(100vh-10rem)] flex-col overflow-hidden rounded-docket border border-border bg-surface-popover text-foreground shadow-xl md:bottom-22 md:left-auto md:right-6 md:w-96"
        >
          <div className="border-b border-line bg-surface px-4 py-3">
            <div className="mb-1 flex items-center gap-2">
              <Sparkles className="text-signal-text" size={17} aria-hidden="true" />
              <h3 className="sf-display text-sm font-bold text-foreground">Flow AI</h3>
              {policyUploaded && (
                <span className="ml-auto inline-flex items-center gap-1 rounded-docket bg-[var(--sf-success-bg)] px-2 py-0.5 text-xs font-semibold text-[var(--sf-success)]">
                  <Check size={12} aria-hidden="true" /> Policy loaded
                </span>
              )}
              <button
                type="button"
                onClick={() => setOpen(false)}
                aria-label="Close Flow AI panel"
                className="ml-auto rounded-docket p-1 text-text-secondary hover:bg-wash hover:text-foreground"
              >
                <X size={16} />
              </button>
            </div>
            {user && (
              <p className="mb-2.5 text-xs text-text-secondary">
                Signed in as <strong className="text-foreground">{user.name}</strong> ({user.role})
              </p>
            )}
            <div className="flex gap-1.5">
              <button
                type="button"
                onClick={() => setMode('data')}
                className={`rounded-docket px-3 py-1.5 text-xs font-semibold whitespace-nowrap transition-colors ${
                  mode === 'data'
                    ? 'bg-signal text-ink'
                    : 'border border-border bg-paper text-text-secondary hover:text-foreground'
                }`}
              >
                Business
              </button>
              <button
                type="button"
                onClick={() => setMode('policy')}
                className={`rounded-docket px-3 py-1.5 text-xs font-semibold whitespace-nowrap transition-colors ${
                  mode === 'policy'
                    ? 'bg-signal text-ink'
                    : 'border border-border bg-paper text-text-secondary hover:text-foreground'
                }`}
              >
                Policy
              </button>
            </div>
          </div>

          <div ref={scrollRef} className="flex-1 space-y-3 overflow-y-auto bg-paper p-3.5">
            {!user && (
              <div className="px-4 py-12 text-center">
                <Lock className="mx-auto mb-3 text-signal-text" size={28} aria-hidden="true" />
                <h4 className="mb-1.5 font-semibold text-foreground">Sign in required</h4>
                <p className="mb-4 text-xs text-text-secondary">
                  Flow AI is available only to signed-in users. Please sign in to continue.
                </p>
                <button
                  type="button"
                  onClick={handleSignIn}
                  className="inline-block rounded-docket bg-signal px-5 py-2 text-sm font-semibold text-ink"
                >
                  Sign in
                </button>
              </div>
            )}

            {user && isClient && messages.length === 0 && (
              <div className="px-4 py-10 text-center">
                <FileText className="mx-auto mb-3 text-signal-text" size={28} aria-hidden="true" />
                <h4 className="mb-1.5 font-semibold text-foreground">
                  {companyId ? `Ask about ${companyName || 'this company'}'s policy` : 'Company policy questions'}
                </h4>
                <p className="text-xs text-text-secondary">
                  {companyId
                    ? 'Answers come from the company\'s public policy PDF and include page citations.'
                    : 'Open a company profile from Find a service, then ask about its policy here.'}
                </p>
              </div>
            )}

            {user && !isProvider && !isClient && messages.length === 0 && (
              <div className="px-4 py-10 text-center">
                <Lock className="mx-auto mb-3 text-signal-text" size={28} aria-hidden="true" />
                <h4 className="mb-1.5 font-semibold text-foreground">Provider-only feature</h4>
                <p className="mb-2 text-xs text-text-secondary">
                  Flow AI business analytics are available to provider accounts.
                </p>
                <p className="text-xs text-text-secondary">
                  Clients can ask about a company's public policy while viewing their profile.
                </p>
              </div>
            )}

            {messages.map((m, i) => {
              if (m.role === 'system') {
                return (
                  <div key={i} className="py-1 text-center text-xs italic text-text-secondary">
                    {m.content}
                  </div>
                )
              }
              const isUser = m.role === 'user'
              const displayCitations = (m.citations ?? [])
                .map(c => ({ text: formatCitation(c), isData: Boolean(c.tool) }))
                .filter((c): c is { text: string; isData: boolean } => c.text !== null)
              return (
                <div key={i} className={`flex ${isUser ? 'justify-end' : 'justify-start'}`}>
                  <div
                    className={`max-w-[86%] rounded-docket p-3 text-sm ${
                      isUser
                        ? 'bg-graphite text-white'
                        : m.error
                          ? 'border border-[var(--sf-error)] bg-[var(--sf-error-bg)] text-[var(--sf-error)]'
                          : 'border border-border bg-surface text-foreground'
                    }`}
                  >
                    <p className="whitespace-pre-wrap">{m.content}</p>
                    {displayCitations.length > 0 && (
                      <div className={`mt-2 space-y-1 pt-2 ${isUser ? 'border-t border-white/20' : 'border-t border-line'}`}>
                        {displayCitations.map((c, j) => (
                          <p key={j} className="sf-mono text-xs text-text-secondary">
                            {c.isData ? 'Data:' : 'Source:'} {c.text}
                          </p>
                        ))}
                      </div>
                    )}
                    {m.quickActions && m.quickActions.length > 0 && (
                      <div className="mt-3 flex flex-col gap-1.5">
                        {m.quickActions.map((qa, j) => (
                          <button
                            key={j}
                            type="button"
                            onClick={() => handleQuickAction(qa.action)}
                            className="rounded-docket border border-border bg-paper px-3 py-2 text-left text-xs font-semibold text-foreground transition hover:border-signal-hover hover:bg-signal hover:text-ink"
                          >
                            → {qa.label}
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              )
            })}

            {loading && (
              <div className="flex justify-start">
                <div className="rounded-docket border border-border bg-surface p-2.5 text-sm text-text-secondary">
                  Thinking…
                </div>
              </div>
            )}

            {showSuggestions && isProvider && (
              <div className="pt-2">
                <p className="mb-2 text-xs font-semibold text-text-secondary">Try asking:</p>
                <div className="flex flex-col gap-1.5">
                  {COMMON_QUESTIONS.map(q => (
                    <button
                      key={q}
                      type="button"
                      onClick={() => send(q)}
                      className="rounded-docket border border-border bg-surface px-3 py-2 text-left text-xs text-foreground transition hover:border-signal-hover hover:bg-signal hover:text-ink"
                      disabled={loading}
                    >
                      {q}
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>

          {showUploadDialog && pendingFile && (
            <div className="space-y-2.5 border-t border-line bg-surface p-3.5">
              <p className="text-xs font-semibold text-foreground">Upload policy: {pendingFile.name}</p>
              <div>
                <label className="mb-1 block text-xs text-text-secondary">Title</label>
                <input
                  value={policyTitle}
                  onChange={e => setPolicyTitle(e.target.value)}
                  className="sf-input min-h-9 px-2.5 py-1.5 text-sm"
                  maxLength={255}
                  required
                />
              </div>
              <div>
                <label className="mb-1 block text-xs text-text-secondary">Policy type</label>
                <select
                  value={policyType}
                  onChange={e => setPolicyType(e.target.value as PolicyType)}
                  className="sf-input min-h-9 px-2.5 py-1.5 text-sm"
                >
                  {POLICY_TYPES.map(t => (
                    <option key={t.value} value={t.value}>{t.label}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="mb-1 block text-xs text-text-secondary">Visibility</label>
                <select
                  value={visibility}
                  onChange={e => setVisibility(e.target.value as 'PUBLIC' | 'PRIVATE')}
                  className="sf-input min-h-9 px-2.5 py-1.5 text-sm"
                >
                  <option value="PRIVATE">Private (only you)</option>
                  <option value="PUBLIC">Public (visible to clients)</option>
                </select>
              </div>
              <div className="flex gap-2 pt-1">
                <button
                  type="button"
                  onClick={cancelUpload}
                  className="flex-1 rounded-docket border border-border bg-paper px-3 py-1.5 text-sm text-foreground"
                  disabled={uploading}
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={confirmUpload}
                  className="flex-1 rounded-docket bg-signal px-3 py-1.5 text-sm font-semibold text-ink disabled:opacity-40"
                  disabled={uploading || !policyTitle.trim()}
                >
                  {uploading ? 'Uploading…' : 'Upload'}
                </button>
              </div>
            </div>
          )}

          {!user ? (
            <div className="border-t border-line bg-surface p-3 text-center">
              <button
                type="button"
                onClick={handleSignIn}
                className="w-full rounded-docket bg-signal px-4 py-2 text-sm font-semibold text-ink"
              >
                Sign in to chat
              </button>
            </div>
          ) : !isProvider && !isClient ? (
            <div className="border-t border-line bg-surface p-3 text-center text-xs text-text-secondary">
              Flow AI is available to provider and client accounts
            </div>
          ) : (
            <div className="flex items-center gap-2 border-t border-line bg-surface p-2.5">
              {isProvider && (
                <>
                  <input
                    ref={fileRef}
                    type="file"
                    accept="application/pdf"
                    className="hidden"
                    onChange={pickFile}
                  />
                  <button
                    type="button"
                    onClick={() => fileRef.current?.click()}
                    disabled={uploading || loading}
                    className="rounded-docket p-2 text-text-secondary hover:bg-wash hover:text-foreground disabled:opacity-40"
                    aria-label="Upload PDF"
                    title="Upload policy PDF"
                  >
                    <Paperclip size={16} />
                  </button>
                </>
              )}
              <input
                value={input}
                onChange={e => setInput(e.target.value)}
                onKeyDown={e => {
                  if (e.key === 'Enter' && !e.shiftKey) {
                    e.preventDefault()
                    send()
                  }
                }}
                placeholder={mode === 'policy' ? 'Ask about policy…' : 'Ask about business…'}
                className="sf-input min-h-10 flex-1 px-3 py-2 text-sm"
                disabled={loading || uploading}
              />
              <button
                type="button"
                onClick={() => send()}
                disabled={loading || uploading || !input.trim()}
                className="flex h-10 w-10 shrink-0 items-center justify-center rounded-docket bg-signal text-ink disabled:opacity-40"
                aria-label="Send"
              >
                <Send size={16} />
              </button>
            </div>
          )}
        </div>
      )}
    </>
  )
}