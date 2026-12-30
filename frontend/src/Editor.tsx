import { useState, type FormEvent } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import {
  api,
  msg,
  types,
  useAccount,
  useFetch,
  Loading,
  ErrorText,
  type Home,
  photo,
} from './shared'
export default function Editor() {
  const { id } = useParams(),
    nav = useNavigate(),
    { user } = useAccount()
  const { data: h, error } = useFetch<Home>(id ? '/properties/' + id : '')
  const [failure, set] = useState(''),
    [busy, setBusy] = useState(false)
  if (error) return <ErrorText text={error} />
  if (id && !h) return <Loading />
  if (h && h.owner !== user?._id) return <ErrorText text="Only the owner can edit this listing." />
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    set('')
    const form = new FormData(e.currentTarget)
    const files = (form.getAll('images') as File[]).filter((f) => f.name)
    if (files.length > 4 || files.some((f) => f.size > 5 * 1024 * 1024))
      return set('Choose up to four photos of 5 MB each.')
    if (!files.length) form.delete('images')
    setBusy(true)
    try {
      const { data } = await api({
        url: '/properties' + (id ? '/' + id : ''),
        method: id ? 'put' : 'post',
        data: form,
      })
      nav('/property/' + data._id)
    } catch (e) {
      set(msg(e))
    } finally {
      setBusy(false)
    }
  }
  return (
    <section className="page editor">
      <form className="stack panel" onSubmit={submit}>
        <h1>{id ? 'Edit listing' : 'List a property'}</h1>
        <label>
          Listing title
          <input name="title" required minLength={2} maxLength={80} defaultValue={h?.title} />
        </label>
        <div className="pair">
          <label>
            Listing for
            <select name="purpose" defaultValue={h?.purpose}>
              <option value="buy">Sale</option>
              <option value="rent">Rent</option>
            </select>
          </label>
          <label>
            Property type
            <select name="type" defaultValue={h?.type}>
              {types.map((t) => (
                <option key={t}>{t}</option>
              ))}
            </select>
          </label>
        </div>
        <div className="pair">
          {(['locality', 'city'] as const).map((k) => (
            <label key={k} className="capitalize">
              {k}
              <input name={k} required minLength={2} maxLength={80} defaultValue={h?.[k]} />
            </label>
          ))}
        </div>
        <div className="pair">
          {(['price', 'area', 'beds', 'baths'] as const).map((k, i) => (
            <label key={k}>
              {['Price (₹) or monthly rent', 'Area (sq ft)', 'Bedrooms', 'Bathrooms'][i]}
              <input
                type="number"
                name={k}
                required
                min={1}
                max={[99999999999, 1000000, 50, 50][i]}
                defaultValue={h?.[k]}
              />
            </label>
          ))}
        </div>
        <label>
          Description
          <textarea
            name="description"
            required
            minLength={10}
            maxLength={2000}
            rows={4}
            defaultValue={h?.description}
          />
        </label>
        {h && (
          <div className="row">
            {h.images.map((i) => (
              <img
                key={i.url}
                src={photo(i.url)}
                className="size-14 rounded-md object-cover"
                alt="Current listing"
              />
            ))}
          </div>
        )}
        <label>
          {id ? 'Replace all photos (optional)' : 'Property photos'}
          <input
            type="file"
            name="images"
            required={!id}
            multiple
            accept="image/jpeg,image/webp,image/png"
          />
        </label>
        <small>Up to 4 JPEG, PNG or WebP files, 5 MB each. First photo is the cover.</small>
        <ErrorText text={failure} />
        <div className="between">
          <Link className="link" to="/dashboard">
            Cancel
          </Link>
          <button className="btn primary" disabled={busy}>
            {busy ? 'Saving…' : id ? 'Save changes' : 'Publish listing'}
          </button>
        </div>
      </form>
    </section>
  )
}
