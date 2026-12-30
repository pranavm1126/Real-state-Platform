import { Router } from 'express'
import { z } from 'zod'
import { rateLimit } from 'express-rate-limit'
import bcrypt from 'bcryptjs'
import jwt from 'jsonwebtoken'
import { randomBytes, createHash } from 'node:crypto'
import { User } from './models.js'
import { fail, sendReset } from './services.js'
export const email = z.string().trim().toLowerCase().max(254).email()
export const name = z.string().trim().min(2).max(80)
const password = z
  .string()
  .min(8)
  .refine((v) => Buffer.byteLength(v) <= 72, 'Maximum password size is 72 bytes.')
const credentials = z.object({ email, password })
const digest = (v) => createHash('sha256').update(v).digest('hex')
const profile = ({ _id, name, email }) => ({ _id, name, email })
function session(user) {
  return {
    user: profile(user),
    token: jwt.sign({ sub: String(user._id), v: user.version }, process.env.JWT_SECRET, {
      expiresIn: '8h',
      algorithm: 'HS256',
    }),
  }
}
export async function signedIn(req, res, next) {
  let payload
  try {
    payload = jwt.verify(
      req.get('Authorization')?.match(/^Bearer (.+)$/)?.[1],
      process.env.JWT_SECRET,
      { algorithms: ['HS256'] },
    )
  } catch {
    fail(401, 'Please sign in to continue.')
  }
  req.user = await User.findOne({ _id: payload.sub, version: payload.v })
  if (!req.user) fail(401, 'Please sign in again.')
  next()
}
export const users = Router()
users.get('/me', signedIn, (req, res) => res.json(profile(req.user)))
users.use(
  rateLimit({
    windowMs: 15 * 60000,
    limit: 25,
    standardHeaders: true,
    legacyHeaders: false,
    message: { error: 'Too many attempts. Try again in 15 minutes.' },
  }),
)
users.post('/register', async (req, res) => {
  const data = credentials.extend({ name }).parse(req.body)
  const user = await User.create({ ...data, password: await bcrypt.hash(data.password, 12) })
  res.status(201).json(session(user))
})
users.post('/login', async (req, res) => {
  const data = credentials.parse(req.body)
  const user = await User.findOne({ email: data.email }).select('+password')
  if (!user || !(await bcrypt.compare(data.password, user.password)))
    fail(401, 'Incorrect email or password.')
  res.json(session(user))
})
users.post('/forgot-password', async (req, res) => {
  const address = email.parse(req.body?.email)
  const token = randomBytes(32).toString('hex')
  const user = await User.findOneAndUpdate(
    { email: address },
    { resetHash: digest(token), resetUntil: new Date(Date.now() + 1800000) },
  )
  if (user)
    sendReset(address, token).catch(() =>
      console.error('Password email delivery failed. Check SMTP settings.'),
    )
  res.json({ message: 'If your account exists, a reset link will be sent.' })
})
users.post('/reset-password', async (req, res) => {
  const data = z.object({ token: z.string().length(64), password }).parse(req.body)
  const query = { resetHash: digest(data.token), resetUntil: { $gt: new Date() } }
  const invalid = () => fail(400, 'Invalid or expired link. Request another reset.')
  if (!(await User.exists(query))) invalid()
  const updated = await User.findOneAndUpdate(query, {
    $set: { password: await bcrypt.hash(data.password, 12) },
    $inc: { version: 1 },
    $unset: { resetHash: 1, resetUntil: 1 },
  })
  if (!updated) invalid()
  res.json({ message: 'Password updated. Sign in with your new password.' })
})
