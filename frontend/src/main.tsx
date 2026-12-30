import { lazy, Suspense, useEffect, useState, type ReactNode } from 'react'
import { createRoot } from 'react-dom/client'
import {
  BrowserRouter,
  Routes,
  Route,
  Link,
  NavLink,
  Navigate,
  useLocation,
  useNavigate,
} from 'react-router-dom'
import { Plus, Menu, X, LogOut } from 'lucide-react'
import '@fontsource-variable/dm-sans'
import './styles.css'
import { api, Account, useAccount, Loading, type User, type Session } from './shared'
import Explore from './Explore'
const Detail = lazy(() => import('./Detail'))
const Auth = lazy(() => import('./Auth'))
const Editor = lazy(() => import('./Editor'))
const Dashboard = lazy(() => import('./Dashboard'))
const Saved = lazy(() => import('./Saved'))
function Guard({ children }: { children: ReactNode }) {
  const { user } = useAccount()
  const loc = useLocation()
  return user ? children : <Navigate replace to="/login" state={{ next: loc.pathname }} />
}
function Header() {
  const { user, logout } = useAccount(),
    nav = useNavigate()
  const [open, set] = useState(false)
  const loc = useLocation()
  useEffect(() => {
    set(false)
    window.scrollTo(0, 0)
    document.title = 'Estate | Homes for sale and rent in India'
  }, [loc.pathname])
  return (
    <header className="wrap between">
      <Link className="brand" to="/">
        <img src="/logo.svg" alt="" />
        Estate
      </Link>
      <nav className={open ? 'open' : ''} onClick={() => set(false)}>
        <NavLink to="/">Explore</NavLink>
        <NavLink to="/saved">Saved</NavLink>
        <NavLink to="/dashboard">Dashboard</NavLink>
        <Link to="/list" className="mobileList">
          List property
        </Link>
      </nav>
      <div className="row">
        <Link className="btn subtle listBtn" to="/list">
          <Plus />
          List property
        </Link>
        {user ? (
          <button
            className="btn dark"
            title="Sign out"
            onClick={() => {
              logout()
              nav('/')
            }}
          >
            <LogOut />
            Sign out
          </button>
        ) : (
          <Link className="btn primary" to="/login">
            Sign in
          </Link>
        )}
        <button
          className="menu"
          aria-label="Toggle navigation"
          aria-expanded={open}
          onClick={() => set(!open)}
        >
          {open ? <X /> : <Menu />}
        </button>
      </div>
    </header>
  )
}
function App() {
  const [user, setUser] = useState<User | null>(null)
  const [loading, setLoading] = useState(!!sessionStorage.getItem('estateToken'))
  const [saved, setSaved] = useState<string[]>(() =>
    JSON.parse(localStorage.getItem('estateSaved') || '[]'),
  )
  function toggle(id: string) {
    const next = saved.includes(id) ? saved.filter((v) => v !== id) : [id, ...saved]
    localStorage.setItem('estateSaved', JSON.stringify(next))
    setSaved(next)
  }
  function login({ token, user }: Session) {
    sessionStorage.setItem('estateToken', token)
    setUser(user)
  }
  function logout() {
    sessionStorage.removeItem('estateToken')
    setUser(null)
  }
  useEffect(() => {
    window.addEventListener('signedOut', logout)
    if (sessionStorage.getItem('estateToken'))
      api
        .get('/users/me')
        .then((r) => setUser(r.data))
        .catch(logout)
        .finally(() => setLoading(false))
    return () => window.removeEventListener('signedOut', logout)
  }, [])
  return (
    <Account.Provider value={{ user, login, logout, saved, toggle }}>
      <Header />
      <main className="wrap">
        <Suspense fallback={<Loading />}>
          {loading ? (
            <Loading />
          ) : (
            <Routes>
              <Route path="/" element={<Explore />} />
              <Route path="/saved" element={<Saved />} />
              <Route path="/property/:id" element={<Detail />} />
              {['login', 'register', 'forgot', 'reset'].map((path) => (
                <Route key={path} path={'/' + path} element={<Auth key={path} />} />
              ))}
              <Route
                path="/dashboard"
                element={
                  <Guard>
                    <Dashboard />
                  </Guard>
                }
              />
              <Route
                path="/list"
                element={
                  <Guard>
                    <Editor />
                  </Guard>
                }
              />
              <Route
                path="/edit/:id"
                element={
                  <Guard>
                    <Editor />
                  </Guard>
                }
              />
              <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
          )}
        </Suspense>
      </main>
      <footer className="wrap between">
        <Link to="/">Estate</Link>
        <span>Homes across India</span>
      </footer>
    </Account.Provider>
  )
}
createRoot(document.getElementById('root')!).render(
  <BrowserRouter>
    <App />
  </BrowserRouter>,
)
