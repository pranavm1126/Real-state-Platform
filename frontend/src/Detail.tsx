import { useEffect, useState, type FormEvent } from 'react'
import { Link, useParams } from 'react-router-dom'
import { ArrowLeft, MapPin, CalendarDays, CheckCircle } from 'lucide-react'
import {
  api,
  photo,
  Price,
  Stats,
  Save,
  useAccount,
  useFetch,
  msg,
  Loading,
  ErrorText,
  type Home,
} from './shared'
function date(days: number) {
  return new Date(Date.now() + days * 86400000 + 330 * 60000).toISOString().slice(0, 10)
}
const hours = Array.from({ length: 10 }, (_, i) => i + 9)
function Book({ item }: { item: Home }) {
  const { user } = useAccount()
  const [error, setError] = useState(''),
    [busy, setBusy] = useState(false),
    [done, setDone] = useState('')
  const [day, setDay] = useState(date(1))
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    setError('')
    setBusy(true)
    const { time, ...fields } = Object.fromEntries(new FormData(e.currentTarget))
    try {
      const at = new Date(day + 'T' + String(time).padStart(2, '0') + ':00:00+05:30').toISOString()
      await api.post('/appointments' + (user ? '' : '/guest'), {
        ...fields,
        property: item._id,
        at,
      })
      setDone(
        new Date(at).toLocaleString('en-IN', {
          dateStyle: 'medium',
          timeStyle: 'short',
          timeZone: 'Asia/Kolkata',
        }),
      )
    } catch (e) {
      setError(msg(e))
    } finally {
      setBusy(false)
    }
  }
  if (user?._id === item.owner)
    return (
      <Link className="btn primary" to={'/edit/' + item._id}>
        Edit property
      </Link>
    )
  return (
    <form className="panel stack" onSubmit={submit}>
      {done ? (
        <>
          <CheckCircle className="accent" />
          <h2>Viewing requested</h2>
          <p>{done} IST</p>
          <p>Awaiting owner confirmation.</p>
          {user && (
            <Link className="link" to="/dashboard">
              My appointments
            </Link>
          )}
        </>
      ) : (
        <>
          <h2>Book a viewing</h2>
          {!user ? (
            <>
              <label>
                Full name
                <input required name="name" autoComplete="name" minLength={2} />
              </label>
              <label>
                Email
                <input name="email" type="email" autoComplete="email" required />
              </label>
            </>
          ) : (
            <p>
              {user.name} · {user.email}
            </p>
          )}
          <label>
            Mobile number
            <input
              type="tel"
              name="phone"
              placeholder="10-digit mobile number"
              pattern="[6-9][0-9]{9}"
              autoComplete="tel-national"
              required
            />
          </label>
          <div className="pair">
            <label>
              Date
              <input
                type="date"
                value={day}
                onChange={(e) => setDay(e.target.value)}
                min={date(0)}
                max={date(89)}
                required
              />
            </label>
            <label>
              Time (IST)
              <select name="time" required key={day} defaultValue="">
                <option value="" disabled>
                  Select
                </option>
                {hours.map((h) => (
                  <option
                    key={h}
                    value={h}
                    disabled={
                      day === date(0) && h <= new Date(Date.now() + 330 * 60000).getUTCHours()
                    }
                  >
                    {h % 12 || 12}:00 {h < 12 ? 'AM' : 'PM'}
                  </option>
                ))}
              </select>
            </label>
          </div>
          <ErrorText text={error} />
          <button className="btn primary" disabled={busy}>
            <CalendarDays />
            {busy ? 'Requesting…' : 'Request viewing'}
          </button>
          {!user && (
            <small>
              Booking as a guest.{' '}
              <Link className="link" to="/login" state={{ next: '/property/' + item._id }}>
                Sign in
              </Link>{' '}
              to manage your visits.
            </small>
          )}
        </>
      )}
    </form>
  )
}
export default function Detail() {
  const { id } = useParams()
  const { data: h, error } = useFetch<Home>('/properties/' + id)
  const [selected, set] = useState(0)
  useEffect(() => {
    if (h) document.title = h.title + ' in ' + h.city + ' | Estate'
  }, [h])
  if (error) return <ErrorText text={error} />
  if (!h) return <Loading />
  return (
    <section className="page">
      <Link to="/" className="row mb-6">
        <ArrowLeft />
        Explore homes
      </Link>
      <div className="detail">
        <div className="min-w-0">
          <div className="gallery">
            <img alt={h.title} src={photo(h.images[selected].url)} />
            <Save id={h._id} />
          </div>
          <div className="thumbs row">
            {h.images.map((im, i) => (
              <button key={im.url} onClick={() => set(i)} aria-pressed={selected === i}>
                <img src={photo(im.url)} alt={'View photo ' + (i + 1)} />
              </button>
            ))}
          </div>
          <div className="between">
            <h1>{h.title}</h1>
            <Price item={h} />
          </div>
          <p className="location">
            <MapPin />
            {h.locality}, {h.city} · {h.type} for {h.purpose === 'buy' ? 'sale' : 'rent'}
          </p>
          <Stats item={h} />
          <h3 className="mt-7 mb-2">About this property</h3>
          <p className="whitespace-pre-line">{h.description}</p>
        </div>
        <Book item={h} />
      </div>
    </section>
  )
}
