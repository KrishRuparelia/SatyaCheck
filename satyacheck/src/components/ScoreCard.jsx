import { useState } from 'react'
import { User, Building2, Globe, MapPin, Calendar, Zap, Tag } from 'lucide-react'

const EMOTION_COLORS = {
  fear:                 { bg: '#fff1f1', border: '#f5c6c6', text: '#8b3a3a' },
  outrage:              { bg: '#fff7ed', border: '#f5dba0', text: '#7c5c1e' },
  urgency:              { bg: '#fffbeb', border: '#e8d98a', text: '#6b5a1a' },
  'false certainty':    { bg: '#f5f0ff', border: '#d5c6f5', text: '#4a3a7a' },
  editorial_standards:  { bg: '#e6f5eb', border: '#a8d5b5', text: '#2e7d4f' },
  fact_based_reporting: { bg: '#e6f5eb', border: '#a8d5b5', text: '#2e7d4f' },
  verified_outlet:      { bg: '#e6f5eb', border: '#a8d5b5', text: '#2e7d4f' },
}

const VERDICT_STYLES = {
  credible:          { bg: '#e6f0ef', color: 'var(--c-primary)' },
  suspicious:        { bg: '#f5f0e6', color: 'var(--c-warn)'    },
  misleading:        { bg: '#f5e6e6', color: 'var(--c-danger)'  },
  satire:            { bg: '#e6eaf5', color: '#3a5a8b'          },
  opinion:           { bg: '#f0e6f5', color: '#6b3a8b'          },
  'Verified Source': { bg: '#e6f5eb', color: '#2e7d4f'          },
}

const ENTITY_ICONS = {
  PERSON: <User size={11} strokeWidth={1.5} />,
  ORG:    <Building2 size={11} strokeWidth={1.5} />,
  GPE:    <Globe size={11} strokeWidth={1.5} />,
  LOC:    <MapPin size={11} strokeWidth={1.5} />,
  DATE:   <Calendar size={11} strokeWidth={1.5} />,
  EVENT:  <Zap size={11} strokeWidth={1.5} />,
}


// Strip JSON-LD blobs and HTML entities from backend-extracted text
const cleanSentence = (raw) => {
  if (!raw) return ''
  let clean = raw

  // Cut everything from the first JSON-LD block onwards (handles malformed/nested JSON)
  const jsonLdIndex = clean.search(/\{"@context"/)
  if (jsonLdIndex !== -1) clean = clean.slice(0, jsonLdIndex)

  // Strip any remaining {...} blobs
  clean = clean.replace(/\{[^}]*\}/g, '')

  // Decode common HTML entities
  clean = clean
    .replace(/&#x27;/g, "'")
    .replace(/&#x2F;/g, '/')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&nbsp;/g, ' ')

  // Strip trailing page-title suffixes like "| Gujarat News | Sandesh"
  clean = clean.replace(/(\s*\|[^|]{1,60})+$/, '')

  // Collapse whitespace
  clean = clean.replace(/\s+/g, ' ').trim()
  return clean
}

// Extract a displayable hostname from a URL
const getHostname = (url) => {
  try { return new URL(url).hostname.replace(/^www\./, '') }
  catch { return url }
}

export default function ScoreCard({
  credibilityScore, emotionFlags, language,
  verdict, reasoning, worstSentence,
  topKeywords, namedEntities, factCheckResults,
  suggestedSources, breakdown
}) {
  const [showBreakdown, setShowBreakdown] = useState(false)

  const score = credibilityScore ?? 0
  const scoreColor =
    score >= 70 ? 'var(--c-primary)' :
    score >= 40 ? 'var(--c-warn)'    :
                  'var(--c-danger)'
  const scoreLabel =
    score >= 70 ? 'Likely credible'  :
    score >= 40 ? 'Use caution'      :
                  'Likely misleading'
  const scoreBg =
    score >= 70 ? 'rgba(64,107,100,0.06)' :
    score >= 40 ? 'rgba(138,125,69,0.06)' :
                  'rgba(139,58,58,0.06)'

  const R    = 26
  const CIRC = 2 * Math.PI * R
  const dash = (score / 100) * CIRC

  const verdictStyle = VERDICT_STYLES[verdict] ?? {}

  const s = {
    // Header
    header: {
      display: 'flex', alignItems: 'center', gap: '14px',
      padding: '14px', background: scoreBg, borderRadius: '6px',
      marginBottom: '14px'
    },
    ringWrap: { flexShrink: 0, position: 'relative', width: '64px', height: '64px' },
    scoreText: {
      position: 'absolute', inset: 0,
      display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center'
    },
    num:   { fontWeight: 500, fontSize: '1.1rem', color: scoreColor, lineHeight: 1 },
    denom: { fontWeight: 100, fontSize: '0.6rem', color: scoreColor, opacity: 0.7 },
    meta:  { flex: 1, display: 'flex', flexDirection: 'column', gap: '5px' },
    scoreLabel: { fontWeight: 400, fontSize: '0.88rem', color: scoreColor },
    verdictBadge: {
      display: 'inline-block', fontWeight: 400, fontSize: '0.68rem',
      padding: '2px 9px', borderRadius: '20px',
      background: verdictStyle.bg, color: verdictStyle.color,
      border: `1px solid ${verdictStyle.color}22`,
      alignSelf: 'flex-start', textTransform: 'capitalize'
    },
    lang: { fontWeight: 100, fontSize: '0.68rem', color: 'var(--c-mid)' },

    divider: { height: '1px', background: 'var(--c-border)', margin: '10px 0' },
    secTitle: {
      fontWeight: 400, fontSize: '0.68rem', color: 'var(--c-mid)',
      textTransform: 'uppercase', letterSpacing: '0.08em', marginBottom: '7px'
    },
    sec: { marginBottom: '12px' },

    // Reasoning
    reasoning: {
      fontWeight: 200, fontSize: '0.78rem', color: 'var(--c-dark)',
      lineHeight: 1.6, padding: '8px 10px',
      background: 'var(--c-bg)', borderRadius: '5px'
    },

    // Worst sentence
    worstSentenceBox: {
      padding: '10px 12px',
      background: 'var(--c-bg)', borderRadius: '5px',
      borderLeft: '3px solid var(--c-border)'
    },
    worstSentenceText: {
      fontWeight: 200, fontSize: '0.78rem', color: 'var(--c-dark)',
      lineHeight: 1.6, fontStyle: 'italic'
    },

    // Pills
    pills: { display: 'flex', gap: '6px', flexWrap: 'wrap' },
    pill: {
      fontFamily: 'var(--font)', fontWeight: 200, fontSize: '0.7rem',
      padding: '3px 10px', borderRadius: '20px',
      background: 'var(--c-bg)', border: '1px solid var(--c-border)',
      color: 'var(--c-dark)'
    },

    // Emotion pill override
    emotionPill: (flag) => ({
      fontFamily: 'var(--font)', fontWeight: 200, fontSize: '0.7rem',
      padding: '3px 10px', borderRadius: '20px',
      background: EMOTION_COLORS[flag]?.bg    ?? 'var(--c-bg)',
      border: `1px solid ${EMOTION_COLORS[flag]?.border ?? 'var(--c-border)'}`,
      color: EMOTION_COLORS[flag]?.text ?? 'var(--c-dark)'
    }),

    // Named entities
    entityRow: { display: 'flex', flexWrap: 'wrap', gap: '5px' },
    entityPill: {
      fontFamily: 'var(--font)', fontWeight: 200, fontSize: '0.7rem',
      padding: '3px 9px', borderRadius: '20px',
      background: 'var(--c-bg)', border: '1px solid var(--c-border)',
      color: 'var(--c-dark)', display: 'flex', alignItems: 'center', gap: '4px'
    },
    entityType: { fontSize: '0.6rem', color: 'var(--c-mid)', fontWeight: 100 },

    // Fact checks
    factCard: {
      padding: '10px 12px', background: 'var(--c-bg)',
      border: '1px solid var(--c-border)', borderRadius: '6px', marginBottom: '6px'
    },
    factClaim: { fontWeight: 200, fontSize: '0.75rem', marginBottom: '5px', lineHeight: 1.5 },
    factMeta: { display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' },
    factVerdict: {
      fontFamily: 'var(--font)', fontWeight: 400, fontSize: '0.65rem',
      padding: '2px 8px', borderRadius: '20px',
      background: 'rgba(139,58,58,0.08)', color: 'var(--c-danger)',
      border: '1px solid rgba(139,58,58,0.15)'
    },
    factLink: {
      fontFamily: 'var(--font)', fontWeight: 200, fontSize: '0.72rem',
      color: 'var(--c-primary)', textDecoration: 'none'
    },

    // Suggested sources
    sourceCard: {
      display: 'flex', alignItems: 'center', justifyContent: 'space-between',
      padding: '8px 12px', marginBottom: '6px',
      background: 'var(--c-bg)', border: '1px solid var(--c-border)',
      borderRadius: '6px', textDecoration: 'none',
      transition: 'border-color 0.15s'
    },
    sourceCardLeft: { display: 'flex', flexDirection: 'column', gap: '2px' },
    sourceName: {
      fontFamily: 'var(--font)', fontWeight: 400, fontSize: '0.75rem', color: 'var(--c-dark)'
    },
    sourceHost: {
      fontFamily: 'var(--font)', fontWeight: 100, fontSize: '0.65rem', color: 'var(--c-mid)'
    },
    sourceArrowIcon: {
      fontWeight: 200, fontSize: '0.75rem', color: 'var(--c-primary)', flexShrink: 0
    },

    // Breakdown
    breakdownToggle: {
      background: 'none', color: 'var(--c-mid)', border: '1px solid var(--c-border)',
      padding: '5px 12px', fontSize: '0.68rem', fontWeight: 200,
      width: '100%', textAlign: 'left', borderRadius: '5px',
      display: 'flex', justifyContent: 'space-between', alignItems: 'center'
    },
    breakdownList: { display: 'flex', flexDirection: 'column', gap: '5px', marginTop: '8px' },
    breakdownRow: {
      display: 'flex', alignItems: 'center', gap: '10px',
      padding: '7px 10px', background: 'var(--c-bg)',
      border: '1px solid var(--c-border)', borderRadius: '5px'
    },
    breakdownLabel: {
      fontWeight: 200, fontSize: '0.72rem', color: 'var(--c-dark)',
      width: '148px', flexShrink: 0
    },
    breakdownBarWrap: {
      flex: 1, height: '4px', background: 'var(--c-border)',
      borderRadius: '2px', overflow: 'hidden'
    },
    breakdownVal: {
      fontWeight: 400, fontSize: '0.72rem', color: 'var(--c-mid)',
      width: '24px', textAlign: 'right', flexShrink: 0
    },
  }


  // Human-readable labels and max value for each breakdown key
  // isPenalty = true means lower is better (bar shown in red)
  const BREAKDOWN_META = {
    entityScore:    { label: 'Named entity richness',  max: 40,  isPenalty: false },
    hedgeScore:     { label: 'Hedge language score',   max: 30,  isPenalty: false },
    sentimentScore: { label: 'Sentiment neutrality',   max: 20,  isPenalty: false },
    clickbaitScore: { label: 'Clickbait penalty',      max: 10,  isPenalty: true  },
    nlpScore:       { label: 'NLP total score',        max: 100, isPenalty: false },
    groqAiScore:    { label: 'Groq AI score',          max: 100, isPenalty: false },
    ollamaAiScore:  { label: 'Ollama AI score',        max: 100, isPenalty: false },
    factPenalty:    { label: 'Fact-check deduction',   max: 30,  isPenalty: true  },
  }
  const Section = ({ title, children }) => (
    <div style={s.sec}>
      <p style={s.secTitle}>{title}</p>
      {children}
    </div>
  )

  return (
    <div className="card" style={{ padding: '16px' }}>

      {/* ── Score header ── */}
      <div style={s.header}>
        <div style={s.ringWrap}>
          <svg width="64" height="64" viewBox="0 0 64 64" style={{ transform: 'rotate(-90deg)' }}>
            <circle cx="32" cy="32" r={R} fill="none" stroke="var(--c-border)" strokeWidth="4" />
            <circle
              cx="32" cy="32" r={R} fill="none"
              stroke={scoreColor} strokeWidth="4"
              strokeDasharray={`${dash} ${CIRC}`}
              strokeLinecap="round"
              style={{ transition: 'stroke-dasharray 0.6s ease' }}
            />
          </svg>
          <div style={s.scoreText}>
            <span style={s.num}>{score}</span>
            <span style={s.denom}>/100</span>
          </div>
        </div>

        <div style={s.meta}>
          <p style={s.scoreLabel}>{scoreLabel}</p>
          {verdict && <span style={s.verdictBadge}>{verdict}</span>}
          <small style={s.lang}>
            Language: <strong style={{ fontWeight: 400 }}>{language ?? 'en'}</strong>
          </small>
        </div>
      </div>

      {/* ── Reasoning ── */}
      {reasoning && (
        <Section title="AI Reasoning">
          <p style={s.reasoning}>{reasoning}</p>
        </Section>
      )}

      {/* ── Emotion flags ── */}
      {emotionFlags?.length > 0 && (
        <>
          <div style={s.divider} />
          <Section title="Emotion signals">
            <div style={s.pills}>
              {emotionFlags.map(f => (
                <span key={f} style={s.emotionPill(f)}>{f}</span>
              ))}
            </div>
          </Section>
        </>
      )}

      {/* ── Worst sentence ── */}
      {worstSentence && (() => {
        const cleaned = cleanSentence(worstSentence)
        return cleaned ? (
          <>
            <div style={s.divider} />
            <Section title="Most emotionally charged sentence">
              <div style={s.worstSentenceBox}>
                <p style={s.worstSentenceText}>"{cleaned}"</p>
              </div>
            </Section>
          </>
        ) : null
      })()}

      {/* ── Top keywords ── */}
      {topKeywords?.length > 0 && (
        <>
          <div style={s.divider} />
          <Section title="Key topics">
            <div style={s.pills}>
              {topKeywords.map(k => (
                <span key={k} style={s.pill}>{k}</span>
              ))}
            </div>
          </Section>
        </>
      )}

      {/* ── Named entities ── */}
      {namedEntities?.length > 0 && (
        <>
          <div style={s.divider} />
          <Section title="Named entities">
            <div style={s.entityRow}>
              {namedEntities.map((e, i) => (
                <span key={i} style={s.entityPill}>
                  <span style={{ display: 'flex', alignItems: 'center', color: 'var(--c-mid)' }}>
                    {ENTITY_ICONS[e.type] ?? <Tag size={11} strokeWidth={1.5} />}
                  </span>
                  {e.text}
                  <span style={s.entityType}>{e.type}</span>
                </span>
              ))}
            </div>
          </Section>
        </>
      )}

      {/* ── Fact checks ── */}
      {factCheckResults?.length > 0 && (
        <>
          <div style={s.divider} />
          <Section title="Matching fact checks">
            {factCheckResults.map((fc, i) => (
              <div key={i} style={s.factCard}>
                <p style={s.factClaim}>{fc.claim}</p>
                <div style={s.factMeta}>
                  <span style={s.factVerdict}>{fc.verdict}</span>
                  <a href={fc.url} target="_blank" rel="noreferrer" style={s.factLink}>
                    {fc.source} →
                  </a>
                </div>
              </div>
            ))}
          </Section>
        </>
      )}

      {/* ── Suggested sources ── */}
      {suggestedSources?.length > 0 && (
        <>
          <div style={s.divider} />
          <Section title="Cross-check sources">
            {suggestedSources.map(src => (
              <a
                key={src.url} href={src.url} target="_blank" rel="noreferrer"
                style={s.sourceCard}
              >
                <div style={s.sourceCardLeft}>
                  <span style={s.sourceName}>{src.name}</span>
                  <span style={s.sourceHost}>{getHostname(src.url)}</span>
                </div>
                <span style={s.sourceArrowIcon}>↗</span>
              </a>
            ))}
          </Section>
        </>
      )}

      {/* ── Score breakdown (collapsible) ── */}
      {breakdown && (
        <>
          <div style={s.divider} />
          <button style={s.breakdownToggle} onClick={() => setShowBreakdown(b => !b)}>
            <span>Score breakdown</span>
            <span>{showBreakdown ? '▲' : '▼'}</span>
          </button>

          {showBreakdown && (
            <div style={s.breakdownList}>
              {Object.entries(breakdown).map(([key, val]) => {
                const meta    = BREAKDOWN_META[key]
                const label   = meta?.label ?? key
                const max     = meta?.max ?? 100
                const penalty = meta?.isPenalty ?? false
                const pct     = val != null ? Math.min((val / max) * 100, 100) : 0
                const barColor = penalty
                  ? (val > 0 ? 'var(--c-danger)' : 'var(--c-primary)')
                  : (pct >= 70 ? 'var(--c-primary)' : pct >= 40 ? 'var(--c-warn)' : 'var(--c-danger)')

                return (
                  <div key={key} style={s.breakdownRow}>
                    <span style={s.breakdownLabel}>{label}</span>
                    <div style={s.breakdownBarWrap}>
                      {val != null && (
                        <div style={{
                          height: '100%', width: `${pct}%`,
                          background: barColor, borderRadius: '2px',
                          transition: 'width 0.4s ease'
                        }} />
                      )}
                    </div>
                    <span style={s.breakdownVal}>{val ?? '—'}</span>
                  </div>
                )
              })}
            </div>
          )}
        </>
      )}

    </div>
  )
}