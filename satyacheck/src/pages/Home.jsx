import { useState } from 'react'
import { Link2, FileText } from 'lucide-react'
import { analyze } from '../api'
import ScoreCard from '../components/ScoreCard'
import Chatbot from '../components/Chatbot'

// Checks if we're running inside a real Chrome extension context
const inExtension =
  typeof chrome !== 'undefined' && chrome.tabs && chrome.scripting

// Grabs the active tab's URL
const getCurrentTabUrl = () =>
  new Promise((resolve, reject) => {
    chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
      const url = tabs?.[0]?.url
      if (url) resolve(url)
      else reject(new Error('Could not get current tab URL'))
    })
  })

// Injects a script into the active tab and returns body text
const getCurrentTabText = () =>
  new Promise((resolve, reject) => {
    chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
      const tabId = tabs?.[0]?.id
      if (!tabId) return reject(new Error('Could not get current tab'))

      chrome.scripting.executeScript(
        {
          target: { tabId },
          func: () => {
            // Remove script/style noise, grab readable text
            const clone = document.body.cloneNode(true)
            clone.querySelectorAll('script, style, noscript, nav, footer, aside').forEach(el => el.remove())
            return (clone.innerText || clone.textContent || '').replace(/\s+/g, ' ').trim().slice(0, 10000)
          }
        },
        (results) => {
          const text = results?.[0]?.result
          if (text) resolve(text)
          else reject(new Error('Could not extract page content'))
        }
      )
    })
  })

export default function Home() {
  const [input, setInput]           = useState('')
  const [result, setResult]         = useState(null)
  const [loading, setLoading]       = useState(false)
  const [error, setError]           = useState('')
  const [pageLoading, setPageLoading] = useState(false)

  const isUrl     = input.startsWith('http://') || input.startsWith('https://')
  const canSubmit = input.trim().length > 0 && !loading && !pageLoading

  // --- Analyze current page by URL (one click) ---
  const analyzePageUrl = async () => {
    setPageLoading(true)
    setError('')
    setResult(null)
    try {
      const url = await getCurrentTabUrl()
      setInput(url)
      const { data } = await analyze({ url })
      setResult(data)
    } catch (e) {
      if (e.response?.status === 401) setError('Session expired — please log in again.')
      else setError(e.response?.data?.error ?? "Could not analyze page URL. Make sure you're on a web page.")
    } finally {
      setPageLoading(false)
    }
  }

  // --- Analyze current page by extracted text (one click) ---
  const analyzePageText = async () => {
    setPageLoading(true)
    setError('')
    setResult(null)
    try {
      const text = await getCurrentTabText()
      if (!text) throw new Error('Page text was empty')
      setInput(text)
      const { data } = await analyze({ text })
      setResult(data)
    } catch (e) {
      if (e.response?.status === 401) setError('Session expired — please log in again.')
      else setError(e.response?.data?.error ?? 'Could not extract or analyze page content.')
    } finally {
      setPageLoading(false)
    }
  }

  // --- Run analysis ---
  const submit = async () => {
    if (!canSubmit) return
    setLoading(true)
    setError('')
    setResult(null)
    try {
      const payload = isUrl ? { url: input } : { text: input }
      const { data } = await analyze(payload)
      setResult(data)
    } catch (e) {
      if (e.response?.status === 401) {
        setError('Session expired — please log in again.')
      } else {
        setError(e.response?.data?.error ?? 'Analysis failed. Check the backend is running.')
      }
    } finally {
      setLoading(false)
    }
  }

  const clear = () => { setInput(''); setResult(null); setError('') }

  // ─── styles ──────────────────────────────────────────────────────────────

  const s = {
    pageTitle: { fontWeight: 500, fontSize: '1rem' },
    pageSub: { fontWeight: 100, fontSize: '0.75rem', color: 'var(--c-mid)', marginTop: '2px' },

    currentPageBox: {
      background: 'var(--c-white)',
      border: '1px solid var(--c-border)',
      borderRadius: '8px',
      padding: '14px 16px'
    },
    currentPageLabel: {
      fontWeight: 400, fontSize: '0.7rem',
      color: 'var(--c-mid)', textTransform: 'uppercase',
      letterSpacing: '0.08em', marginBottom: '10px',
      display: 'flex', alignItems: 'center', gap: '6px'
    },
    pageDot: {
      width: '6px', height: '6px', borderRadius: '50%',
      background: '#7fd6c8', flexShrink: 0
    },
    pageButtons: { display: 'flex', gap: '8px' },
    pageBtn: {
      flex: 1,
      background: 'var(--c-bg)',
      color: 'var(--c-primary)',
      border: '1px solid var(--c-border)',
      padding: '9px 12px',
      fontSize: '0.75rem',
      fontWeight: 200,
      display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '6px',
      transition: 'all 0.15s'
    },
    pageBtnIcon: { fontSize: '0.85rem' },
    hint: {
      fontWeight: 100, fontSize: '0.68rem', color: 'var(--c-mid)', marginTop: '8px'
    },

    dividerRow: { display: 'flex', alignItems: 'center', gap: '10px' },
    dividerLine: { flex: 1, height: '1px', background: 'var(--c-border)' },
    dividerText: { fontWeight: 100, fontSize: '0.68rem', color: 'var(--c-border)' },

    textarea: { resize: 'none', fontSize: '0.78rem', lineHeight: 1.6 },
    urlBadge: {
      display: 'inline-flex', alignItems: 'center', gap: '5px',
      marginTop: '6px', padding: '3px 8px',
      background: 'rgba(64,107,100,0.08)', border: '1px solid rgba(64,107,100,0.2)',
      borderRadius: '20px', fontWeight: 200, fontSize: '0.68rem', color: 'var(--c-primary)'
    },
    urlDot: { width: '5px', height: '5px', borderRadius: '50%', background: 'var(--c-primary)' },
    charCount: {
      fontWeight: 100, fontSize: '0.65rem', color: 'var(--c-border)',
      textAlign: 'right', marginTop: '4px'
    },

    actions: { display: 'flex', gap: '8px', marginTop: '10px' },
    clearBtn: {
      background: 'none', color: 'var(--c-mid)', border: '1px solid var(--c-border)',
      padding: '10px 16px', fontSize: '0.78rem', fontWeight: 200
    },

    error: {
      fontWeight: 200, fontSize: '0.75rem', color: 'var(--c-danger)',
      padding: '8px 10px',
      background: 'rgba(139,58,58,0.06)', border: '1px solid rgba(139,58,58,0.15)',
      borderRadius: '5px'
    },

    loadingCard: {
      background: 'var(--c-white)', border: '1px solid var(--c-border)',
      borderRadius: '8px', padding: '20px'
    },
    loadingRow: { display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '12px' },
    spinner: {
      width: '16px', height: '16px', border: '2px solid var(--c-border)',
      borderTopColor: 'var(--c-primary)', borderRadius: '50%',
      animation: 'spin 0.7s linear infinite', flexShrink: 0
    }
  }

  return (
    <>
      <style>{`@keyframes spin { to { transform: rotate(360deg) } }`}</style>

      <div className="page">
        <div>
          <h1 style={s.pageTitle}>Analyze content</h1>
          <p style={s.pageSub}>Check the current page or paste text / a URL</p>
        </div>

        {/* ── Current page quick-use (only shown inside extension) ── */}
        {inExtension && (
          <div style={s.currentPageBox}>
            <p style={s.currentPageLabel}>
              <span style={s.pageDot} />
              Use current page
            </p>

            <div style={s.pageButtons}>
              <button
                style={s.pageBtn}
                disabled={pageLoading || loading}
                onClick={analyzePageUrl}
                title="Send the page URL — backend fetches and analyzes it"
              >
                {pageLoading
                  ? <span style={s.spinner} />
                  : <Link2 size={14} strokeWidth={1.5} />
                }
                Analyze via URL
              </button>

              <button
                style={s.pageBtn}
                disabled={pageLoading || loading}
                onClick={analyzePageText}
                title="Extract article text locally then analyze — more accurate"
              >
                {pageLoading
                  ? <span style={s.spinner} />
                  : <FileText size={14} strokeWidth={1.5} />
                }
                Analyze via text
              </button>
            </div>

            <p style={s.hint}>
              Both buttons analyze immediately.{' '}
              <strong style={{ fontWeight: 400 }}>Via text</strong> strips nav/footer noise locally —
              more accurate.{' '}
              <strong style={{ fontWeight: 400 }}>Via URL</strong> is faster.
            </p>
          </div>
        )}

        {/* ── Divider ── */}
        {inExtension && (
          <div style={s.dividerRow}>
            <div style={s.dividerLine} />
            <span style={s.dividerText}>or type / paste below</span>
            <div style={s.dividerLine} />
          </div>
        )}

        {/* ── Manual input ── */}
        <div className="card">
          <textarea
            rows={5}
            style={s.textarea}
            placeholder="Paste article text or a URL starting with https://…"
            value={input}
            onChange={e => setInput(e.target.value)}
          />

          {isUrl && (
            <div style={s.urlBadge}>
              <div style={s.urlDot} />
              URL detected — backend will fetch and analyze
            </div>
          )}

          {!isUrl && input.length > 100 && (
            <p style={s.charCount}>{input.length.toLocaleString()} chars</p>
          )}

          {error && <p style={{ ...s.error, marginTop: '10px' }}>{error}</p>}

          <div style={s.actions}>
            <button onClick={submit} disabled={!canSubmit} style={{ flex: 1 }}>
              {loading ? 'Analyzing…' : 'Run analysis'}
            </button>
            {(input || result) && (
              <button onClick={clear} style={s.clearBtn}>Clear</button>
            )}
          </div>
        </div>

        {/* ── Loading skeleton ── */}
        {loading && (
          <div style={s.loadingCard}>
            <div style={s.loadingRow}>
              <div style={s.spinner} />
              <p style={{ fontWeight: 200, fontSize: '0.8rem', color: 'var(--c-mid)' }}>
                Analyzing content…
              </p>
            </div>
            <div className="skeleton" style={{ height: '10px', width: '80%', marginBottom: '8px' }} />
            <div className="skeleton" style={{ height: '10px', width: '60%' }} />
          </div>
        )}

        {/* ── Result ── */}
        {result && !loading && <ScoreCard {...result} />}
        {result && !loading && <Chatbot article={input} analysis={result} />}
      </div>
    </>
  )
}