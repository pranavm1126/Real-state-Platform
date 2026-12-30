import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { api, useAccount, Card, Empty, Loading, type Home } from './shared'
export default function Saved() {
  const { saved } = useAccount()
  const [items, set] = useState<Home[]>()
  useEffect(() => {
    let active = true
    Promise.allSettled(saved.map((id) => api.get<Home>('/properties/' + id))).then((rows) => {
      if (active) set(rows.flatMap((r) => (r.status === 'fulfilled' ? [r.value.data] : [])))
    })
    return () => {
      active = false
    }
  }, [saved])
  return (
    <section className="page">
      <h1>Saved homes</h1>
      <p className="muted mb-6">Saved on this browser.</p>
      {!items ? (
        <Loading />
      ) : items.length ? (
        <div className="cards">
          {items.map((h) => (
            <Card key={h._id} item={h} />
          ))}
        </div>
      ) : (
        <Empty>
          <h3>{saved.length ? 'Saved listings are unavailable' : 'No saved homes yet'}</h3>
          <Link className="link" to="/">
            Explore properties
          </Link>
        </Empty>
      )}
    </section>
  )
}
