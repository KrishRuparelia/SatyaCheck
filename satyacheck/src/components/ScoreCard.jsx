// Accepts { credibilityScore, emotionFlags, language, suggestedSources }
// Used by both Home.jsx and History.jsx

const EMOTION_COLORS = {
  fear:    { bg: '#fff1f1', border: '#f5c6c6', text: '#8b3a3a' },
  outrage: { bg: '#fff7ed', border: '#f5dba0', text: '#7c5c1e' },
  urgency: { bg: '#fffbeb', border: '#e8d98a', text: '#6b5a1a' }
}

export default function ScoreCard({ credibilityScore, emotionFlags, language, suggestedSources }) {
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

  // SVG ring stroke dash
  const R = 26
  const CIRC = 2 * Math.PI * R
  const dash = (score / 100) * CIRC

  const s = {
    header: {
      display: 'flex', alignItems: 'center', gap: '16px', marginBottom: '16px',
      padding: '14px', background: scoreBg, borderRadius: '6px'
    },
    ringWrap: { flexShrink: 0, position: 'relative', width: '64px', height: '64px' },
    scoreText: {
      position: 'absolute', inset: 0,
      display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center'
    },
    num: { fontWeight: 500, fontSize: '1.1rem', color: scoreColor, lineHeight: 1 },
    denom: { fontWeight: 100, fontSize: '0.6rem', color: scoreColor, opacity: 0.7 },
    meta: { flex: 1 },
    label: { fontWeight: 400, fontSize: '0.9rem', color: scoreColor, marginBottom: '2px' },
    lang: { fontWeight: 100, fontSize: '0.7rem', color: 'var(--c-mid)' },

    divider: { height: '1px', background: 'var(--c-border)', margin: '12px 0' },

    sectionTitle: {
      fontWeight: 400, fontSize: '0.7rem', color: 'var(--c-mid)',
      textTransform: 'uppercase', letterSpacing: '0.08em', marginBottom: '8px'
    },
    pills: { display: 'flex', gap: '6px', flexWrap: 'wrap' },
    pill: (flag) => ({
      fontFamily: 'var(--font)', fontWeight: 200, fontSize: '0.72rem',
      padding: '3px 10px', borderRadius: '20px',
      background: EMOTION_COLORS[flag]?.bg ?? 'var(--c-bg)',
      border: `1px solid ${EMOTION_COLORS[flag]?.border ?? 'var(--c-border)'}`,
      color: EMOTION_COLORS[flag]?.text ?? 'var(--c-dark)'
    }),
    sourceRow: {
      display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '6px'
    },
    sourceArrow: {
      width: '16px', height: '16px', borderRadius: '4px',
      background: 'var(--c-bg)', display: 'flex', alignItems: 'center', justifyContent: 'center',
      fontSize: '0.6rem', color: 'var(--c-mid)', flexShrink: 0
    },
    sourceLink: {
      fontFamily: 'var(--font)', fontWeight: 200, fontSize: '0.78rem',
      color: 'var(--c-primary)', textDecoration: 'none'
    }
  }

  return (
    <div className="card" style={{ padding: '16px' }}>
      {/* Score header */}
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
          <p style={s.label}>{scoreLabel}</p>
          <small style={s.lang}>
            Language: <strong style={{ fontWeight: 400 }}>{language ?? 'en'}</strong>
          </small>
        </div>
      </div>

      {/* Emotion flags */}
      {emotionFlags?.length > 0 && (
        <>
          <p style={s.sectionTitle}>Emotion signals</p>
          <div style={s.pills}>
            {emotionFlags.map(flag => (
              <span key={flag} style={s.pill(flag)}>{flag}</span>
            ))}
          </div>
          {suggestedSources?.length > 0 && <div style={s.divider} />}
        </>
      )}

      {/* Suggested sources */}
      {suggestedSources?.length > 0 && (
        <>
          <p style={s.sectionTitle}>Cross-check sources</p>
          {suggestedSources.map(src => (
            <div key={src.url} style={s.sourceRow}>
              <div style={s.sourceArrow}>→</div>
              <a href={src.url} target="_blank" rel="noreferrer" style={s.sourceLink}>
                {src.name}
              </a>
            </div>
          ))}
        </>
      )}
    </div>
  )
}
