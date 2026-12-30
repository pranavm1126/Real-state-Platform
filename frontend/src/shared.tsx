import axios from 'axios'
import { createContext, useContext, useEffect, useState, type ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { Bath, BedDouble, Heart, MapPin, Maximize } from 'lucide-react'
export type User = { _id: string; name: string; email: string }
export type Home = {
  _id: string
  title: string
  locality: string
  city: string
  purpose: 'buy' | 'rent'
  type: string
  area: number
  beds: number
  baths: number
  price: number
  images: { url: string }[]
  description: string
  owner: string
}
export type Visit = {
  _id: string
  property: Pick<Home, '_id' | 'owner' | 'title' | 'city'> & { deleted: boolean }
  name: string
  email: string
  phone: string
  at: string
  status: 'pending' | 'confirmed' | 'cancelled'
}
export type Session = { user: User; token: string }
export const types = ['Apartment', 'House', 'Villa', 'Penthouse']
const origin = import.meta.env.VITE_API_URL?.replace(/\/$/, '') || ''
export const photo = (url: string) => (url.startsWith('/uploads/') ? origin + url : url)
export const api = axios.create({ baseURL: origin + '/api', timeout: 45000 })
api.interceptors.request.use((config) => {
  const token = sessionStorage.getItem('estateToken')
  if (token) config.headers.Authorization = 'Bearer ' + token
  return config
})
api.interceptors.response.use(
  (r) => r,
  (e) => {
    if (e.response?.status === 401 && e.config?.url !== '/users/login')
      window.dispatchEvent(new Event('signedOut'))
    return Promise.reject(e)
  },
)
export const msg = (e: unknown) =>
  axios.isAxiosError(e)
    ? e.response?.data?.error || 'Cannot reach the server. Please try again.'
    : 'Something went wrong. Please try again.'
export const Account = createContext<{
  user: User | null
  login: (s: Session) => void
  logout: () => void
  saved: string[]
  toggle: (id: string) => void
}>(null!)
export const useAccount = () => useContext(Account)
export function useFetch<T>(url: string, version = 0) {
  const [result, set] = useState<{ data?: T; error?: string }>({})
  useEffect(() => {
    let current = true
    set({})
    if (url)
      api
        .get<T>(url)
        .then((r) => {
          if (current) set({ data: r.data })
        })
        .catch((e) => {
          if (current) set({ error: msg(e) })
        })
    return () => {
      current = false
    }
  }, [url, version])
  return result
}
export function money(n: number) {
  if (n >= 10000000) return '₹' + Number((n / 10000000).toFixed(2)) + ' Cr'
  if (n >= 100000) return '₹' + Number((n / 100000).toFixed(2)) + ' Lakh'
  return '₹' + n.toLocaleString('en-IN')
}
export function Price({ item }: { item: Home }) {
  return (
    <strong className="price">
      {money(item.price)}
      {item.purpose === 'rent' && <small> / month</small>}
    </strong>
  )
}
export function Stats({ item: h }: { item: Home }) {
  return (
    <div className="stats">
      <span>
        <BedDouble />
        {h.beds} BHK
      </span>
      <span>
        <Bath />
        {h.baths} Bath{h.baths > 1 ? 's' : ''}
      </span>
      <span>
        <Maximize />
        {h.area.toLocaleString('en-IN')} sq ft
      </span>
    </div>
  )
}
export function Save({ id }: { id: string }) {
  const { saved, toggle } = useAccount()
  const active = saved.includes(id)
  return (
    <button
      className={'save circle ' + (active ? 'active' : '')}
      aria-label={active ? 'Unsave property' : 'Save property'}
      aria-pressed={active}
      onClick={() => toggle(id)}
    >
      <Heart fill={active ? 'currentColor' : 'none'} />
    </button>
  )
}
export function Card({ item: h, children }: { item: Home; children?: ReactNode }) {
  return (
    <article className="card">
      <div className="cover">
        <Link to={'/property/' + h._id}>
          <img loading="lazy" alt={h.title} src={photo(h.images[0].url)} />
        </Link>
        <span className="tag">{h.type}</span>
        <Save id={h._id} />
      </div>
      <div className="copy">
        <div className="between">
          <h3>
            <Link to={'/property/' + h._id}>{h.title}</Link>
          </h3>
          <Price item={h} />
        </div>
        <p className="location">
          <MapPin />
          {h.locality}, {h.city}
        </p>
        <Stats item={h} />
        {children}
      </div>
    </article>
  )
}
export function ErrorText({ text }: { text?: string }) {
  return text ? (
    <p role="alert" className="error">
      {text}
    </p>
  ) : null
}
export function Loading() {
  return (
    <p className="py-16 text-center" role="status">
      Loading…
    </p>
  )
}
export function Empty({ children }: { children: ReactNode }) {
  return <div className="empty">{children}</div>
}
