import { useState, useRef, useEffect } from 'react'
import { chat } from '../api'

export default function Chatbot({ article, analysis }) {
  const [messages, setMessages] = useState([
    {
      role: 'bot',
      text: `I've analyzed this article. Ask me anything — why it's flagged, what the claims mean, or how to verify it.`
    }
  ])
  const [question, setQuestion] = useState('')
  const [loading,  setLoading]  = useState(false)
  const bottomRef = useRef(null)

  // Auto-scroll to latest message
  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [messages, loading])

  const send = async () => {
    const q = question.trim()
    if (!q || loading) return

    setMessages(m => [...m, { role: 'user', text: q }])
    setQuestion('')
    setLoading(true)

    try {
      const { data } = await chat({ article, question: q, analysis })
      setMessages(m => [...m, { role: 'bot', text: data.answer }])
    } catch (e) {
      const msg =
        e.response?.status === 401
          ? 'Session expired — please log in again.'
          : 'Could not get a response. Check the backend is running.'
      setMessages(m => [...m, { role: 'bot', text: msg, isError: true }])
    } finally {
      setLoading(false)
    }
  }

  const handleKey = (e) => {
    if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); send() }
  }

  const s = {
    header: {
      fontWeight: 400, fontSize: '0.7rem', color: 'var(--c-mid)',
      textTransform: 'uppercase', letterSpacing: '0.08em',
      marginBottom: '10px', display: 'flex', alignItems: 'center', gap: '6px'
    },
    headerDot: {
      width: '6px', height: '6px', borderRadius: '50%', background: '#7fd6c8'
    },

    feed: {
      display: 'flex', flexDirection: 'column', gap: '8px',
      maxHeight: '220px', overflowY: 'auto',
      marginBottom: '10px', paddingRight: '2px',
      scrollbarWidth: 'thin', scrollbarColor: 'var(--c-border) transparent'
    },

    bubble: (role, isError) => ({
      padding: '8px 12px',
      borderRadius: role === 'user' ? '8px 8px 2px 8px' : '8px 8px 8px 2px',
      maxWidth: '88%',
      alignSelf: role === 'user' ? 'flex-end' : 'flex-start',
      fontWeight: 200, fontSize: '0.78rem', lineHeight: 1.6,
      background:
        isError          ? 'rgba(139,58,58,0.06)' :
        role === 'user'  ? 'var(--c-primary)'     :
                           'var(--c-bg)',
      color:
        isError          ? 'var(--c-danger)'  :
        role === 'user'  ? 'var(--c-white)'   :
                           'var(--c-dark)',
      border: isError ? '1px solid rgba(139,58,58,0.15)' : 'none'
    }),

    typingDot: {
      display: 'inline-block', width: '5px', height: '5px',
      borderRadius: '50%', background: 'var(--c-mid)',
      margin: '0 2px', animation: 'bounce 1s infinite'
    },

    inputRow: { display: 'flex', gap: '8px', alignItems: 'flex-end' },
    input: { flex: 1, resize: 'none', fontSize: '0.78rem', padding: '8px 12px' },
    sendBtn: {
      padding: '8px 14px', fontSize: '0.75rem', fontWeight: 400,
      flexShrink: 0, alignSelf: 'flex-end'
    }
  }

  return (
    <>
      <style>{`
        @keyframes bounce {
          0%, 80%, 100% { transform: translateY(0); }
          40% { transform: translateY(-4px); }
        }
        .dot2 { animation-delay: 0.15s; }
        .dot3 { animation-delay: 0.3s; }
      `}</style>

      <div className="card" style={{ padding: '14px 16px' }}>
        <p style={s.header}>
          <span style={s.headerDot} />
          Ask about this article
        </p>

        <div style={s.feed}>
          {messages.map((m, i) => (
            <div key={i} style={s.bubble(m.role, m.isError)}>
              {m.text}
            </div>
          ))}

          {loading && (
            <div style={s.bubble('bot', false)}>
              <span style={s.typingDot} />
              <span style={{ ...s.typingDot }} className="dot2" />
              <span style={{ ...s.typingDot }} className="dot3" />
            </div>
          )}

          <div ref={bottomRef} />
        </div>

        <div style={s.inputRow}>
          <textarea
            rows={2}
            style={s.input}
            placeholder="Why is this flagged? What claims are unverified?…"
            value={question}
            onChange={e => setQuestion(e.target.value)}
            onKeyDown={handleKey}
            disabled={loading}
          />
          <button
            style={s.sendBtn}
            onClick={send}
            disabled={loading || !question.trim()}
          >
            Send
          </button>
        </div>
      </div>
    </>
  )
}