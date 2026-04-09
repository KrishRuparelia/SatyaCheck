import { useNavigate, useLocation } from 'react-router-dom'
import { removeToken } from '../storage'

export default function Navbar() {
  const navigate = useNavigate()
  const { pathname } = useLocation()

  if (pathname === '/login') return null

  const logout = async () => {
    await removeToken()
    navigate('/login')
  }

  const s = {
    nav: {
      background: 'var(--c-primary)',
      padding: '0 16px',
      height: '44px',
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'space-between',
      flexShrink: 0,
      borderBottom: '1px solid rgba(0,0,0,0.08)'
    },
    logo: {
      fontFamily: 'var(--font)',
      fontWeight: 500,
      fontSize: '0.88rem',
      color: 'var(--c-white)',
      letterSpacing: '0.08em',
      textTransform: 'uppercase'
    },
    dot: {
      display: 'inline-block',
      width: '6px',
      height: '6px',
      borderRadius: '50%',
      background: '#7fd6c8',
      marginRight: '8px',
      verticalAlign: 'middle',
      marginBottom: '1px'
    },
    links: { display: 'flex', gap: '4px', alignItems: 'center' },
    link: {
      fontFamily: 'var(--font)',
      fontWeight: 200,
      fontSize: '0.75rem',
      color: 'var(--c-white)',
      cursor: 'pointer',
      opacity: 0.85,
      background: 'none',
      border: 'none',
      padding: '4px 8px',
      borderRadius: '4px',
      transition: 'opacity 0.15s, background 0.15s',
      letterSpacing: '0.02em'
    }
  }

  const navBtn = (label, onClick, active) => (
    <button
      style={{
        ...s.link,
        opacity: active ? 1 : 0.7,
        background: active ? 'rgba(255,255,255,0.12)' : 'none',
        fontWeight: active ? 400 : 200
      }}
      onClick={onClick}
    >
      {label}
    </button>
  )

  return (
    <nav style={s.nav}>
      <span style={s.logo}>
        <span style={s.dot} />
        SatyaCheck
      </span>
      <div style={s.links}>
        {navBtn('Analyze', () => navigate('/'), pathname === '/')}
        {navBtn('History', () => navigate('/history'), pathname === '/history')}
        <button
          style={{ ...s.link, opacity: 0.6, marginLeft: '4px' }}
          onClick={logout}
        >
          Logout
        </button>
      </div>
    </nav>
  )
}
