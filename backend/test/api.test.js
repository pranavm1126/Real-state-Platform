import { test, before, after } from 'node:test'
import assert from 'node:assert/strict'
import { mkdtemp, readFile, readdir, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import mongoose from 'mongoose'
import sharp from 'sharp'
import { MongoMemoryServer } from 'mongodb-memory-server-core'
import request from 'supertest'
import { createApp } from '../src/app.js'
import { User, Appointment } from '../src/models.js'
import { randomBytes } from 'node:crypto'
const cwd = process.cwd()
let db, work, api, owner, visitor, third, key, at, image
const headers = (token) => ({ Authorization: 'Bearer ' + token })
const details = {
  title: 'Test Apartment',
  type: 'Apartment',
  purpose: 'buy',
  locality: 'Baner',
  city: 'Pune',
  area: 1040,
  price: 8900000,
  beds: 2,
  baths: 2,
  description: 'A two-bedroom flat.',
}
const password = 'test-only-pass'
const contact = { name: 'Guest User', email: 'guest@example.org', phone: '9876543210' }
before(async () => {
  work = await mkdtemp(join(tmpdir(), 'estate-test-'))
  process.chdir(work)
  Object.assign(process.env, {
    JWT_SECRET: randomBytes(48).toString('hex'),
    CLIENT_URL: 'http://localhost:5173',
    NODE_ENV: 'test',
    IMAGEKIT_PRIVATE_KEY: '',
    SMTP_HOST: '',
  })
  db = await MongoMemoryServer.create({ instance: { args: ['--nounixsocket'] } })
  await mongoose.connect(db.getUri())
  await Promise.all([User.init(), Appointment.init()])
  api = request(createApp())
  image = await sharp({ create: { width: 64, height: 64, channels: 3, background: 'white' } })
    .png()
    .toBuffer()
  const date = new Date(Date.now() + 2 * 86400000)
  date.setUTCHours(5, 30, 0, 0)
  at = date.toISOString()
})
after(async () => {
  await mongoose.disconnect()
  await db?.stop()
  process.chdir(cwd)
  if (work) await rm(work, { recursive: true, force: true })
})
async function register(name) {
  const response = await api
    .post('/api/users/register')
    .send({ name, email: name + '@example.org', password })
    .expect(201)
  assert.equal(response.body.user.password, undefined)
  return response.body.token
}
test('Register, sign in and load only the safe profile', async () => {
  owner = await register('owner')
  visitor = await register('visitor')
  third = await register('other')
  await api.get('/api/users/me').expect(401)
  await api
    .post('/api/users/login')
    .send({ email: 'owner@example.org', password: 'incorrect' })
    .expect(401)
  const { body } = await api
    .post('/api/users/login')
    .send({ email: 'owner@example.org', password })
    .expect(200)
  const me = await api.get('/api/users/me').set(headers(body.token)).expect(200)
  assert.deepEqual(Object.keys(me.body).sort(), ['_id', 'email', 'name'])
})
test('Reject invalid uploads, save four photos and enforce listing ownership', async () => {
  const add = () => api.post('/api/properties').set(headers(owner)).field(details)
  await add().attach('images', Buffer.from('invalid'), 'test.jpg').expect(400)
  await add().expect(400)
  const tooMany = add()
  for (let i = 0; i < 5; i++) tooMany.attach('images', image, 'photo.png')
  await tooMany.expect(400)
  const req = add()
  for (let i = 0; i < 4; i++) req.attach('images', image, 'photo.png')
  const { body } = await req.expect(201)
  key = body._id
  assert.equal(body.images.length, 4)
  await api.get(body.images[0].url).expect(200)
  await api
    .put('/api/properties/' + key)
    .set(headers(visitor))
    .field(details)
    .expect(403)
  await api
    .delete('/api/properties/' + key)
    .set(headers(visitor))
    .expect(403)
  await api
    .put('/api/properties/' + key)
    .set(headers(owner))
    .field({ ...details, price: 8500000 })
    .expect(200)
})
test('Filter by locality, area, price and type, reject malformed criteria', async () => {
  const found = await api
    .get('/api/properties?location=baner&minArea=1000&type=Apartment&maxPrice=8600000')
    .expect(200)
  assert.equal(found.body.total, 1)
  assert.equal((await api.get('/api/properties?minArea=1150')).body.total, 0)
  await api.get('/api/properties?minArea=-5').expect(400)
  assert.match((await api.get('/sitemap.xml')).text, new RegExp(key))
})
test('Guest request, conflicting slot, owner confirmation and authorised cancellation', async () => {
  const body = { property: key, at, ...contact }
  const a = await api.post('/api/appointments/guest').send(body).expect(201)
  const url = '/api/appointments/' + a.body._id
  await api.post('/api/appointments').set(headers(visitor)).send(body).expect(409)
  await api.patch(url).set(headers(visitor)).send({ status: 'cancelled' }).expect(403)
  await api.patch(url).set(headers(owner)).send({ status: 'confirmed' }).expect(200)
  await api.patch(url).set(headers(owner)).send({ status: 'cancelled' }).expect(200)
  await api.patch(url).set(headers(owner)).send({ status: 'confirmed' }).expect(409)
})
test('Signed-in users control their own visits and cannot confirm them', async () => {
  const payload = { property: key, at, phone: contact.phone }
  const booked = await api.post('/api/appointments').set(headers(visitor)).send(payload).expect(201)
  const url = '/api/appointments/' + booked.body._id
  assert.equal((await api.get('/api/appointments').set(headers(visitor))).body.length, 1)
  assert.equal((await api.get('/api/appointments').set(headers(third))).body.length, 0)
  await api.patch(url).set(headers(visitor)).send({ status: 'confirmed' }).expect(403)
  await api.patch(url).set(headers(visitor)).send({ status: 'cancelled' }).expect(200)
  await api.post('/api/appointments').set(headers(visitor)).send(payload).expect(201)
  await api
    .delete('/api/properties/' + key)
    .set(headers(owner))
    .expect(204)
  await api.get('/api/properties/' + key).expect(404)
  assert.equal(await Appointment.countDocuments({ active: true }), 0)
  assert.deepEqual(await readdir('uploads'), [])
})
test('One-use password reset revokes earlier sessions', async () => {
  const email = 'visitor@example.org'
  await api.post('/api/users/forgot-password').send({ email }).expect(200)
  let token
  for (let i = 0; i < 50 && !token; i++) {
    await new Promise((resolve) => setTimeout(resolve, 40))
    const file = (await readdir('outbox'))[0]
    if (file) token = (await readFile(join('outbox', file), 'utf8')).split('#')[1]
  }
  assert.ok(token)
  const body = { token, password: 'replacement-test-pass' }
  await api.post('/api/users/reset-password').send(body).expect(200)
  await api.post('/api/users/reset-password').send(body).expect(400)
  await api.get('/api/users/me').set(headers(visitor)).expect(401)
  await api.post('/api/users/login').send({ email, password: body.password }).expect(200)
})
