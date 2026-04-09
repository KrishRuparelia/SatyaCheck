import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { login, register } from '../api'
import { setToken } from '../storage'

export default function Login() {
  const [isRegister, setIsRegister] = useState(false)
  const [form, setForm] = useState({ name: '', email: '', password: '' })
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)
  const navigate = useNavigate()

  const set = (k) => (e) => setForm(f => ({ ...f, [k]: e.target.value }))

  const submit = async () => {
    if (!form.email || !form.password) {
      setError('Please fill in all fields')
      return
    }
    setLoading(true)
    setError('')
    try {
      const fn = isRegister ? register : login
      const { data } = await fn(form)
      await setToken(data.token)
      navigate('/')
    } catch (e) {
      setError(e.response?.data?.error ?? 'Something went wrong. Try again.')
    } finally {
      setLoading(false)
    }
  }

  const handleKey = (e) => { if (e.key === 'Enter') submit() }

  const s = {
    wrap: {
      minHeight: 'calc(500px - 44px)',
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      padding: '20px 16px'
    },
    card: {
      width: '100%',
      background: 'var(--c-white)',
      border: '1px solid var(--c-border)',
      borderRadius: '10px',
      padding: '24px 20px'
    },
    logoRow: {
      display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '20px'
    },
    logoDot: {
      width: '8px', height: '8px', borderRadius: '50%',
      background: 'var(--c-primary)'
    },
    logoText: {
      fontWeight: 500, fontSize: '0.88rem',
      color: 'var(--c-primary)', letterSpacing: '0.08em', textTransform: 'uppercase'
    },
    title: { fontWeight: 500, fontSize: '1.1rem', marginBottom: '4px' },
    sub: { fontWeight: 100, fontSize: '0.75rem', color: 'var(--c-mid)', marginBottom: '20px' },
    field: { marginBottom: '10px' },
    label: {
      display: 'block', fontWeight: 400, fontSize: '0.7rem',
      color: 'var(--c-mid)', marginBottom: '4px', letterSpacing: '0.04em'
    },
    error: {
      fontWeight: 200, fontSize: '0.75rem', color: 'var(--c-danger)',
      marginBottom: '10px', padding: '8px 10px',
      background: 'rgba(139,58,58,0.06)', border: '1px solid rgba(139,58,58,0.15)',
      borderRadius: '5px'
    },
    btn: { width: '100%', marginBottom: '14px' },
    toggle: {
      textAlign: 'center', fontWeight: 100, fontSize: '0.75rem', color: 'var(--c-mid)'
    },
    toggleLink: {
      color: 'var(--c-primary)', cursor: 'pointer', fontWeight: 400,
      textDecoration: 'underline', textDecorationStyle: 'dotted',
      textUnderlineOffset: '2px'
    }
  }

  return (
    <div style={s.wrap}>
      <div style={s.card}>
        <div style={s.logoRow}>
          <div style={s.logoDot} />
          <span style={s.logoText}>SatyaCheck</span>
        </div>

        <h1 style={s.title}>{isRegister ? 'Create account' : 'Welcome back'}</h1>
        <p style={s.sub}>Misinformation detector for the web</p>

        {isRegister && (
          <div style={s.field}>
            <label style={s.label}>NAME</label>
            <input
              placeholder="Your name"
              value={form.name}
              onChange={set('name')}
              onKeyDown={handleKey}
              autoFocus
            />
          </div>
        )}

        <div style={s.field}>
          <label style={s.label}>EMAIL</label>
          <input
            placeholder="you@example.com"
            type="email"
            value={form.email}
            onChange={set('email')}
            onKeyDown={handleKey}
            autoFocus={!isRegister}
          />
        </div>

        <div style={{ ...s.field, marginBottom: '16px' }}>
          <label style={s.label}>PASSWORD</label>
          <input
            placeholder="••••••••"
            type="password"
            value={form.password}
            onChange={set('password')}
            onKeyDown={handleKey}
          />
        </div>

        {error && <p style={s.error}>{error}</p>}

        <button onClick={submit} disabled={loading} style={s.btn}>
          {loading ? 'Please wait…' : isRegister ? 'Create account' : 'Sign in'}
        </button>

        <p style={s.toggle}>
          {isRegister ? 'Already have an account? ' : 'No account? '}
          <span onClick={() => { setIsRegister(r => !r); setError('') }} style={s.toggleLink}>
            {isRegister ? 'Sign in' : 'Register'}
          </span>
        </p>
      </div>
    </div>
  )
}
