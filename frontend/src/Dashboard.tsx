import { useState } from 'react'
import { Link } from 'react-router-dom'
import { Plus } from 'lucide-react'
import {
  api,
  Card,
  useFetch,
  useAccount,
  Empty,
  Loading,
  ErrorText,
  msg,
  type Home,
  type Visit,
} from './shared'
export default function Dashboard() {
  const { user } = useAccount()
  const [version, refresh] = useState(0),
    [error, set] = useState(''),
    [busy, setBusy] = useState(false)
  const { data: homes, error: hErr } = useFetch<Home[]>('/properties/mine', version)
  const { data: visits, error: vErr } = useFetch<Visit[]>('/appointments', version)
  async function update(id: string, status?: string) {
    if (!status && !confirm('Remove this property and cancel all open appointments?')) return
    if (status === 'cancelled' && !confirm('Cancel this appointment?')) return
    set('')
    setBusy(true)
    try {
      if (status) await api.patch('/appointments/' + id, { status })
      else await api.delete('/properties/' + id)
      refresh((n) => n + 1)
    } catch (e) {
      set(msg(e))
    } finally {
      setBusy(false)
    }
  }
  return (
    <section className="page dashboard">
      <div className="between">
        <h1>Hi, {user?.name.split(' ')[0]}</h1>
        <Link to="/list" className="btn primary">
          <Plus />
          List property
        </Link>
      </div>
      <ErrorText text={error || hErr || vErr} />
      <h2>My appointments</h2>
      {!visits ? (
        !vErr && <Loading />
      ) : visits.length ? (
        visits.map((a) => {
          const own = a.property.owner === user?._id
          const date = new Date(a.at)
          return (
            <div className="visit panel" key={a._id}>
              <div>
                <b>
                  {own ? 'Viewing request' : 'My visit'} · {a.property.title}
                </b>
                <p>
                  {date.toLocaleString('en-IN', {
                    timeZone: 'Asia/Kolkata',
                    dateStyle: 'medium',
                    timeStyle: 'short',
                  })}{' '}
                  IST
                </p>
                {own && (
                  <p>
                    {a.name} · {a.phone} · {a.email}
                  </p>
                )}
              </div>
              <div className="row flex-wrap">
                <span className={'badge ' + a.status}>{a.status}</span>
                {a.status !== 'cancelled' && date > new Date() && (
                  <>
                    {own && a.status === 'pending' && (
                      <button
                        className="btn dark"
                        disabled={busy}
                        onClick={() => update(a._id, 'confirmed')}
                      >
                        Confirm
                      </button>
                    )}
                    <button
                      className="link"
                      disabled={busy}
                      onClick={() => update(a._id, 'cancelled')}
                    >
                      Cancel
                    </button>
                  </>
                )}
              </div>
            </div>
          )
        })
      ) : (
        <Empty>
          No viewings yet.{' '}
          <Link to="/" className="link">
            Explore homes
          </Link>
        </Empty>
      )}
      <h2>My listings</h2>
      {!homes ? (
        !hErr && <Loading />
      ) : homes.length ? (
        <div className="cards">
          {homes.map((h) => (
            <Card key={h._id} item={h}>
              <div className="between mt-5">
                <Link className="btn subtle" to={'/edit/' + h._id}>
                  Edit
                </Link>
                <button className="link" disabled={busy} onClick={() => update(h._id)}>
                  Delete
                </button>
              </div>
            </Card>
          ))}
        </div>
      ) : (
        <Empty>You haven’t listed a property yet.</Empty>
      )}
    </section>
  )
}
