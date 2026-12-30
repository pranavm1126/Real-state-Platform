import 'dotenv/config'
import mongoose from 'mongoose'
import { createApp } from './app.js'
import { User, Appointment } from './models.js'
const env = process.env
const required = ['CLIENT_URL', 'JWT_SECRET', 'MONGODB_URI']
if (env.NODE_ENV === 'production')
  required.push('SMTP_HOST', 'SMTP_USER', 'SMTP_PASS', 'MAIL_FROM', 'IMAGEKIT_PRIVATE_KEY')
for (const key of required)
  if (!env[key])
    throw Error(
      'Missing ' + key + ' in backend/.env. Run npm run setup at the project root for local use.',
    )
if (env.JWT_SECRET.length < 32) throw Error('Use a random JWT_SECRET of at least 32 characters.')
if (new URL(env.CLIENT_URL).origin !== env.CLIENT_URL)
  throw Error('CLIENT_URL must be an origin without a trailing slash.')
await mongoose.connect(env.MONGODB_URI)
await Promise.all([User.init(), Appointment.init()])
createApp().listen(env.PORT || 5000, () =>
  console.log('Estate API listening on port ' + (env.PORT || 5000)),
)
