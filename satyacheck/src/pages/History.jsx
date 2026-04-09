import { useEffect, useState } from 'react'
import { history } from '../api'
import ScoreCard from '../components/ScoreCard'

const SCORE_COLOR = (score) =>
  score >= 70 ? 'var(--c-primary)' :
  score >= 40 ? 'var(--c-warn)'    :
                'var(--c-danger)'

export default function History() {
  const [records, setRecords] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError]   = useState('')

  useEffect(() => {
    history()
      .then(({ data }) => setRecords(data))
      .catch(() => setError('Could not load history.'))
      .finally(() => setLoading(false))
  }, [])

  const s = {
    pageTitle: { fontWeight: 500, fontSize: '1rem' },
    pageSub: { fontWeight: 100, fontSize: '0.75rem', color: 'var(--c-mid)', marginTop: '2px' },

    empty: {
      textAlign: 'center', padding: '32px 20px',
      background: 'var(--c-white)', border: '1px solid var(--c-border)',
      borderRadius: '8px'
    },
    emptyIcon: { fontSize: '1.4rem', marginBottom: '8px' },
    emptyText: { fontWeight: 200, fontSize: '0.8rem', color: 'var(--c-mid)' },

    recordWrap: { display: 'flex', flexDirection: 'column', gap: '4px' },
    meta: { display: 'flex', alignItems: 'center', gap: '8px', padding: '0 2px' },
    metaDot: (score) => ({
      width: '6px', height: '6px', borderRadius: '50%',
      background: SCORE_COLOR(score), flexShrink: 0
    }),
    metaTime: { fontWeight: 100, fontSize: '0.68rem', color: 'var(--c-mid)' },
    metaUrl: {
      fontWeight: 100, fontSize: '0.68rem', color: 'var(--c-primary)',
      overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap',
      maxWidth: '220px'
    },

    errorBox: {
      fontWeight: 200, fontSize: '0.75rem', color: 'var(--c-danger)',
      padding: '10px', background: 'rgba(139,58,58,0.06)',
      border: '1px solid rgba(139,58,58,0.15)', borderRadius: '6px'
    },

    skeletonCard: {
      background: 'var(--c-white)', border: '1px solid var(--c-border)',
      borderRadius: '8px', padding: '20px'
    }
  }

  if (loading) {
    return (
      <div className="page">
        <div>
          <h1 style={s.pageTitle}>Past analyses</h1>
          <p style={s.pageSub}>Loading…</p>
        </div>
        {[1, 2, 3].map(i => (
          <div key={i} style={s.skeletonCard}>
            <div className="skeleton" style={{ height: '10px', width: '40%', marginBottom: '10px' }} />
            <div className="skeleton" style={{ height: '10px', width: '70%', marginBottom: '8px' }} />
            <div className="skeleton" style={{ height: '10px', width: '55%' }} />
          </div>
        ))}
      </div>
    )
  }

  return (
    <div className="page">
      <div>
        <h1 style={s.pageTitle}>Past analyses</h1>
        <p style={s.pageSub}>
          {records.length === 0 ? 'No analyses yet' : `Last ${records.length} result${records.length !== 1 ? 's' : ''}`}
        </p>
      </div>

      {error && <p style={s.errorBox}>{error}</p>}

      {records.length === 0 && !error && (
        <div style={s.empty}>
          <p style={s.emptyIcon}>📋</p>
          <p style={s.emptyText}>No analyses yet.</p>
          <p style={{ ...s.emptyText, marginTop: '4px' }}>
            Go to <strong style={{ fontWeight: 400 }}>Analyze</strong> to get started.
          </p>
        </div>
      )}

      {records.map(r => (
        <div key={r._id} style={s.recordWrap}>
          <div style={s.meta}>
            <div style={s.metaDot(r.credibilityScore)} />
            <span style={s.metaTime}>
              {new Date(r.createdAt).toLocaleString(undefined, {
                month: 'short', day: 'numeric',
                hour: '2-digit', minute: '2-digit'
              })}
            </span>
            {r.inputUrl && (
              <span style={s.metaUrl} title={r.inputUrl}>
                — {r.inputUrl}
              </span>
            )}
          </div>
          <ScoreCard {...r} />
        </div>
      ))}
    </div>
  )
}
