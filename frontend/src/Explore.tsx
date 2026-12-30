import { useEffect, useRef, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import {
  Search,
  MapPin,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  SlidersHorizontal,
  ArrowUpDown,
  X,
  House,
  IndianRupee,
} from 'lucide-react'
import { Card, Empty, ErrorText, Loading, money, types, useFetch, type Home } from './shared'
const slides = [3, 15, 9]
const blank = {
  purpose: 'buy',
  location: '',
  type: '',
  minPrice: '',
  maxPrice: '',
  minArea: '',
  maxArea: '',
  beds: '',
  sort: 'new',
  page: '1',
}
type Filters = typeof blank
const serialize = (v: Filters) =>
  new URLSearchParams(Object.entries(v).filter(([, value]) => value))
export default function Explore() {
  const [params, setParams] = useSearchParams()
  const applied = {
    ...blank,
    ...Object.fromEntries([...params].filter(([key]) => Object.hasOwn(blank, key))),
  }
  const [draft, set] = useState(applied)
  const [slide, show] = useState(0)
  const dialog = useRef<HTMLDialogElement>(null)
  const results = useRef<HTMLDivElement>(null)
  const { data, error } = useFetch<{ items: Home[]; total: number }>(
    '/properties?' + serialize(applied),
  )
  useEffect(() => {
    set(applied)
  }, [params])
  const buy = applied.purpose === 'buy'
  const budgets = (
    buy
      ? [5000000, 7500000, 10000000, 15000000, 20000000, 30000000, 50000000]
      : [20000, 30000, 50000, 75000, 100000, 150000]
  ).map(String)
  if (draft.maxPrice && !budgets.includes(draft.maxPrice)) budgets.push(draft.maxPrice)
  const count = [
    applied.location,
    applied.type,
    applied.beds,
    applied.minPrice,
    applied.maxPrice,
    applied.minArea,
    applied.maxArea,
  ].filter(Boolean).length
  function apply(next = draft, scroll = true) {
    setParams(serialize(next))
    set(next)
    dialog.current?.close()
    if (scroll) requestAnimationFrame(() => results.current?.scrollIntoView({ behavior: 'smooth' }))
  }
  const reset = () => apply({ ...blank, purpose: applied.purpose }, false)
  const field = (name: keyof Filters) => ({
    value: draft[name],
    onChange: (e: { target: { value: string } }) => set({ ...draft, [name]: e.target.value }),
  })
  return (
    <>
      <section
        className="hero"
        style={{
          backgroundImage:
            'linear-gradient(90deg,rgba(12,22,31,.74),rgba(19,27,35,.21) 70%,rgba(11,20,24,.1)),url(/photos/' +
            slides[slide] +
            '.jpg)',
        }}
      >
        <div className="heroText">
          <h1>
            Find your next home<span>.</span>
          </h1>
          <p>Explore homes for sale and rent across India.</p>
        </div>
        <div className="between">
          <div className="modes">
            {['buy', 'rent'].map((p) => (
              <button
                key={p}
                aria-pressed={p === applied.purpose}
                onClick={() =>
                  apply({ ...draft, purpose: p, page: '1', minPrice: '', maxPrice: '' }, false)
                }
              >
                {p === 'buy' ? 'Buy' : 'Rent'}
              </button>
            ))}
          </div>
          <div className="slides row">
            {[-1, 1].map((d) => (
              <button
                key={d}
                className="circle"
                aria-label={d === 1 ? 'Next image' : 'Previous image'}
                onClick={() => show((slide + d + slides.length) % slides.length)}
              >
                {d === 1 ? <ChevronRight /> : <ChevronLeft />}
              </button>
            ))}
          </div>
        </div>
        <form
          className="search"
          onSubmit={(e) => {
            e.preventDefault()
            apply({ ...draft, page: '1' })
          }}
        >
          <label>
            <MapPin />
            <span>
              Location
              <input
                type="search"
                maxLength={100}
                placeholder="City or locality"
                {...field('location')}
              />
            </span>
          </label>
          <label>
            <House />
            <span>
              Property type
              <select {...field('type')}>
                <option value="">All types</option>
                {types.map((t) => (
                  <option key={t}>{t}</option>
                ))}
              </select>
            </span>
            <ChevronDown />
          </label>
          <label>
            <IndianRupee />
            <span>
              Budget
              <select {...field('maxPrice')}>
                <option value="">Any budget</option>
                {budgets.map((b) => (
                  <option key={b} value={b}>
                    Up to {money(+b)}
                  </option>
                ))}
              </select>
            </span>
            <ChevronDown />
          </label>
          <button className="btn primary">
            <Search />
            Search
          </button>
        </form>
      </section>
      <section ref={results} className="results">
        <div className="between toolbar">
          <h2>
            {count ? 'Search results' : buy ? 'Properties for sale' : 'Properties for rent'}
            {data && <span className="count">{data.total}</span>}
          </h2>
          <div className="row">
            <button className="btn subtle" onClick={() => dialog.current?.showModal()}>
              <SlidersHorizontal />
              Filters {count > 0 && '(' + count + ')'}
            </button>
            <label className="sort btn subtle">
              <ArrowUpDown />
              <select
                aria-label="Sort properties"
                value={applied.sort}
                onChange={(e) => apply({ ...applied, sort: e.target.value, page: '1' }, false)}
              >
                <option value="new">Newest first</option>
                <option value="low">Price low to high</option>
                <option value="high">Price high to low</option>
                <option value="area">Largest first</option>
              </select>
              <ChevronDown />
            </label>
          </div>
        </div>
        {!!count && (
          <div className="chips">
            {[
              applied.location,
              applied.type,
              applied.minPrice && 'From ' + money(+applied.minPrice),
              applied.maxPrice && 'Up to ' + money(+applied.maxPrice),
              applied.beds && applied.beds + '+ BHK',
              applied.minArea && 'Min ' + applied.minArea + ' sq ft',
              applied.maxArea && 'Max ' + applied.maxArea + ' sq ft',
            ]
              .filter(Boolean)
              .map((s, i) => (
                <span key={i}>{s}</span>
              ))}
            <button onClick={reset}>Clear all</button>
          </div>
        )}
        {error ? (
          <ErrorText text={error} />
        ) : !data ? (
          <Loading />
        ) : data.items.length ? (
          <div className="cards">
            {data.items.map((item) => (
              <Card key={item._id} item={item} />
            ))}
          </div>
        ) : (
          <Empty>
            <h3>No homes match your search</h3>
            <button className="link" onClick={reset}>
              Clear filters
            </button>
          </Empty>
        )}
        {data && data.total > 9 && (
          <div className="row justify-center mt-8">
            {Array.from({ length: Math.ceil(data.total / 9) }, (_, i) => i + 1)
              .filter((n) => Math.abs(n - Number(applied.page)) < 3)
              .map((n) => (
                <button
                  className={'btn ' + (String(n) === applied.page ? 'primary' : 'subtle')}
                  key={n}
                  onClick={() => apply({ ...applied, page: String(n) })}
                >
                  {n}
                </button>
              ))}
          </div>
        )}
      </section>
      <dialog ref={dialog} onCancel={() => set(applied)}>
        <form
          className="stack"
          onSubmit={(e) => {
            e.preventDefault()
            apply({ ...draft, page: '1' })
          }}
        >
          <div className="between">
            <h2>Filters</h2>
            <button
              type="button"
              aria-label="Close"
              onClick={() => {
                set(applied)
                dialog.current?.close()
              }}
            >
              <X />
            </button>
          </div>
          <label>
            City or locality
            <input {...field('location')} />
          </label>
          <div className="pair">
            <label>
              Property type
              <select {...field('type')}>
                <option value="">All types</option>
                {types.map((t) => (
                  <option key={t}>{t}</option>
                ))}
              </select>
            </label>
            <label>
              Bedrooms
              <select {...field('beds')}>
                <option value="">Any</option>
                {[1, 2, 3, 4, 5].map((n) => (
                  <option key={n} value={n}>
                    {n}+ BHK
                  </option>
                ))}
              </select>
            </label>
          </div>
          <div className="pair">
            <label>
              Min price (₹)
              <input type="number" min="1" {...field('minPrice')} />
            </label>
            <label>
              Max price (₹)
              <input type="number" min={draft.minPrice || 1} {...field('maxPrice')} />
            </label>
          </div>
          <div className="pair">
            <label>
              Min area (sq ft)
              <input type="number" min="1" {...field('minArea')} />
            </label>
            <label>
              Max area (sq ft)
              <input type="number" min={draft.minArea || 1} {...field('maxArea')} />
            </label>
          </div>
          <div className="between">
            <button type="button" className="link" onClick={reset}>
              Clear all
            </button>
            <button className="btn primary">Apply filters</button>
          </div>
        </form>
      </dialog>
    </>
  )
}
