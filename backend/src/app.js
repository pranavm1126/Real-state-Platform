import express from 'express'
import helmet from 'helmet'
import cors from 'cors'
import { rateLimit } from 'express-rate-limit'
import multer from 'multer'
import { z } from 'zod'
import { users, signedIn, name, email } from './auth.js'
import { Property, Appointment } from './models.js'
import { fail, upload, discard } from './services.js'

const whole = z.coerce.number().int().min(1).max(99999999999)
const type = z.enum(['Apartment', 'Villa', 'House', 'Penthouse'])
const purpose = z.enum(['buy', 'rent'])
const label = z.string().trim().min(2).max(80)
const listing = z.object({
  title: label,
  city: label,
  locality: label,
  price: whole,
  area: whole.max(1000000),
  type,
  purpose,
  beds: whole.max(50),
  baths: whole.max(50),
  description: z.string().trim().min(10).max(2000),
})
const filters = z.object({
  purpose: purpose.optional(),
  type: type.optional(),
  location: z.string().trim().max(100).optional(),
  minPrice: whole.optional(),
  maxPrice: whole.optional(),
  minArea: whole.optional(),
  maxArea: whole.optional(),
  beds: whole.optional(),
  sort: z.enum(['new', 'low', 'high', 'area']).default('new'),
  page: whole.max(100000).default(1),
})
const multipart = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024, files: 4, fields: 12 },
}).array('images', 4)
const id = (v) =>
  z
    .string()
    .regex(/^[a-f0-9]{24}$/i, 'Invalid ID')
    .parse(v)
async function getListing(key, owner) {
  const item = await Property.findOne({ _id: id(key), deleted: false })
  if (!item) fail(404, 'This property is no longer available.')
  if (owner && !item.owner.equals(owner)) fail(403, 'Only the owner can manage this property.')
  return item
}
async function owned(req, res, next) {
  req.property = await getListing(req.params.id, req.user._id)
  next()
}
async function save(req, res) {
  const values = listing.parse(req.body)
  const images = []
  try {
    for (const file of req.files || []) images.push(await upload(file))
    if (!req.property && !images.length) fail(400, 'Add at least one photo.')
    if (images.length) values.images = images
    const item = req.property
      ? await Property.findOneAndUpdate(
          { _id: req.property._id, owner: req.user._id, deleted: false, __v: req.property.__v },
          { $set: values, $inc: { __v: 1 } },
          { returnDocument: 'after' },
        )
      : await Property.create({ ...values, owner: req.user._id })
    if (!item) fail(409, 'This property changed. Refresh and try again.')
    res.status(req.property ? 200 : 201).json(item)
  } catch (error) {
    await discard(images)
    throw error
  }
  if (req.property && images.length) await discard(req.property.images)
}
const booking = z.object({
  property: z.string(),
  phone: z.string().regex(/^[6-9]\d{9}$/, 'Enter a 10-digit Indian mobile number.'),
  at: z.string().datetime(),
})
async function book(req, res) {
  const values = (req.user ? booking : booking.extend({ name, email })).parse(req.body)
  const property = await getListing(values.property)
  if (req.user && property.owner.equals(req.user._id)) fail(400, 'You own this listing.')
  const at = new Date(values.at)
  const local = new Date(at.getTime() + 330 * 60000)
  if (
    at <= new Date() ||
    at.getTime() > Date.now() + 90 * 86400000 ||
    local.getUTCHours() < 9 ||
    local.getUTCHours() > 18 ||
    local.getUTCMinutes() ||
    local.getUTCSeconds() ||
    local.getUTCMilliseconds()
  )
    fail(400, 'Choose a future hourly slot between 9 am and 6 pm IST within 90 days.')
  const contact = req.user
    ? { visitor: req.user._id, name: req.user.name, email: req.user.email }
    : { name: values.name, email: values.email }
  const record = await Appointment.create({
    ...contact,
    phone: values.phone,
    property: property._id,
    at,
  })
  if (!(await Property.exists({ _id: property._id, deleted: false }))) {
    await Appointment.updateOne({ _id: record._id }, { status: 'cancelled', active: false })
    fail(409, 'Listing removed. Choose another property.')
  }
  res.status(201).json(record)
}
export function createApp() {
  const app = express()
  if (Number(process.env.TRUST_PROXY_HOPS) > 0)
    app.set('trust proxy', Number(process.env.TRUST_PROXY_HOPS))
  app.use(helmet({ crossOriginResourcePolicy: { policy: 'cross-origin' } }))
  app.use(cors({ origin: process.env.CLIENT_URL }))
  app.use(express.json({ limit: '24kb' }))
  if (process.env.NODE_ENV !== 'production') app.use('/uploads', express.static('uploads'))
  app.get('/api/health', (req, res) => res.json({ ok: true }))
  app.use(
    '/api',
    rateLimit({
      windowMs: 60000,
      limit: 120,
      standardHeaders: true,
      legacyHeaders: false,
      message: { error: 'Too many requests. Please wait a minute.' },
    }),
  )
  app.use('/api/users', users)
  app.get('/api/properties', async (req, res) => {
    const f = filters.parse(req.query)
    const q = { deleted: false }
    for (const field of ['purpose', 'type']) if (f[field]) q[field] = f[field]
    if (f.location) {
      const pattern = new RegExp(f.location.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i')
      q.$or = ['city', 'locality', 'title'].map((key) => ({ [key]: pattern }))
    }
    for (const field of ['Price', 'Area']) {
      const low = f['min' + field],
        high = f['max' + field]
      if (low && high && low > high)
        fail(400, 'Minimum exceeds maximum ' + field.toLowerCase() + '.')
      if (low || high)
        q[field.toLowerCase()] = { ...(low ? { $gte: low } : {}), ...(high ? { $lte: high } : {}) }
    }
    if (f.beds) q.beds = { $gte: f.beds }
    const sort = {
      new: { createdAt: -1 },
      low: { price: 1 },
      high: { price: -1 },
      area: { area: -1 },
    }[f.sort]
    const [items, total] = await Promise.all([
      Property.find(q)
        .sort({ ...sort, _id: -1 })
        .skip((f.page - 1) * 9)
        .limit(9),
      Property.countDocuments(q),
    ])
    res.json({ items, total })
  })
  app.get('/api/properties/mine', signedIn, async (req, res) =>
    res.json(await Property.find({ owner: req.user._id, deleted: false }).sort('-createdAt')),
  )
  app.get('/api/properties/:id', async (req, res) => res.json(await getListing(req.params.id)))
  app.post('/api/properties', signedIn, multipart, save)
  app.put('/api/properties/:id', signedIn, owned, multipart, save)
  app.delete('/api/properties/:id', signedIn, owned, async (req, res) => {
    const removed = await Property.findOneAndUpdate(
      { _id: req.property._id, deleted: false },
      { deleted: true, images: [] },
    )
    if (!removed) fail(404, 'Already removed.')
    await Appointment.updateMany(
      { property: removed._id, active: true },
      { status: 'cancelled', active: false },
    )
    res.sendStatus(204)
    await discard(removed.images)
  })
  app.post(
    '/api/appointments/guest',
    rateLimit({
      limit: 10,
      windowMs: 3600000,
      message: { error: 'Guest booking limit reached. Try again later.' },
    }),
    book,
  )
  app.post('/api/appointments', signedIn, book)
  app.get('/api/appointments', signedIn, async (req, res) => {
    const ownedIds = await Property.distinct('_id', { owner: req.user._id })
    res.json(
      await Appointment.find({ $or: [{ visitor: req.user._id }, { property: { $in: ownedIds } }] })
        .populate('property', 'title owner city deleted')
        .sort('at'),
    )
  })
  app.patch('/api/appointments/:id', signedIn, async (req, res) => {
    const { status } = z.object({ status: z.enum(['cancelled', 'confirmed']) }).parse(req.body)
    const a = await Appointment.findById(id(req.params.id)).populate('property', 'owner')
    if (!a) fail(404, 'Viewing not found.')
    if (
      !a.property.owner.equals(req.user._id) &&
      !(status === 'cancelled' && a.visitor?.equals(req.user._id))
    )
      fail(403, 'You cannot change this viewing.')
    const changed = await Appointment.findOneAndUpdate(
      { _id: a._id, active: true, at: { $gt: new Date() } },
      { status, active: status !== 'cancelled' },
      { returnDocument: 'after' },
    )
    if (!changed) fail(409, 'Viewing cancelled or already past.')
    res.json(changed)
  })
  app.get('/sitemap.xml', async (req, res) => {
    const base = process.env.CLIENT_URL
    const links = [
      '/',
      ...(await Property.distinct('_id', { deleted: false })).map((key) => '/property/' + key),
    ]
    res
      .type('xml')
      .send(
        '<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">' +
          links.map((path) => '<url><loc>' + base + path + '</loc></url>').join('') +
          '</urlset>',
      )
  })
  app.use((req, res) => res.status(404).json({ error: 'Route not found.' }))
  app.use((err, req, res, next) => {
    if (res.headersSent) return next(err)
    if (err instanceof z.ZodError) {
      const issue = err.issues[0]
      return res
        .status(400)
        .json({ error: [issue.path[0], issue.message].filter(Boolean).join(' — ') })
    }
    if (err instanceof multer.MulterError)
      return res.status(400).json({ error: 'Upload up to 4 photos, 5 MB each.' })
    if (err.code === 11000)
      return res
        .status(409)
        .json({
          error: err.keyPattern?.email
            ? 'This email is already registered.'
            : 'Slot unavailable. Choose a different time.',
        })
    if (err.public) return res.status(err.status).json({ error: err.message })
    if (err.status === 400 || err.status === 413)
      return res.status(err.status).json({ error: 'Invalid request body.' })
    console.error(err.name, err.code || '')
    res.status(500).json({ error: 'Something went wrong. Try again.' })
  })
  return app
}
