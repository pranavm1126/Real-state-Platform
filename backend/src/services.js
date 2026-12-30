import { randomUUID } from 'node:crypto'
import { mkdir, writeFile, unlink } from 'node:fs/promises'
import sharp from 'sharp'
import nodemailer from 'nodemailer'
const env = process.env
export function fail(status, message) {
  throw Object.assign(new Error(message), { status, public: true })
}
export async function sendReset(email, token) {
  const link = env.CLIENT_URL + '/reset#' + token
  const text =
    'Use this link within 30 minutes to reset your Estate password. If you did not request it, ignore this email.\n\n' +
    link
  if (!env.SMTP_HOST && env.NODE_ENV !== 'production') {
    await mkdir('outbox', { recursive: true, mode: 0o700 })
    await writeFile('outbox/' + randomUUID() + '.txt', email + '\n' + text, { mode: 0o600 })
    return
  }
  const port = Number(env.SMTP_PORT || 587)
  const transport = nodemailer.createTransport({
    host: env.SMTP_HOST,
    port,
    secure: port === 465,
    requireTLS: true,
    auth: { user: env.SMTP_USER, pass: env.SMTP_PASS },
  })
  await transport.sendMail({
    from: env.MAIL_FROM,
    to: email,
    subject: 'Reset your Estate password',
    text,
  })
}
const auth = () => ({
  Authorization: 'Basic ' + Buffer.from(env.IMAGEKIT_PRIVATE_KEY + ':').toString('base64'),
})
export async function upload(file) {
  let data
  try {
    const input = sharp(file.buffer, { limitInputPixels: 32000000 })
    if (!['jpeg', 'webp', 'png'].includes((await input.metadata()).format)) throw new Error()
    data = await input
      .rotate()
      .resize({ width: 1800, withoutEnlargement: true })
      .webp({ quality: 85 })
      .toBuffer()
  } catch {
    fail(400, 'Use a valid JPEG, PNG or WebP image under 32 megapixels.')
  }
  const name = randomUUID() + '.webp'
  if (!env.IMAGEKIT_PRIVATE_KEY && env.NODE_ENV !== 'production') {
    await mkdir('uploads', { recursive: true })
    await writeFile('uploads/' + name, data)
    return { url: '/uploads/' + name, fileId: 'local:' + name }
  }
  const form = new FormData()
  form.append('file', new Blob([data], { type: 'image/webp' }), name)
  form.append('fileName', name)
  form.append('folder', '/estate')
  const response = await fetch('https://upload.imagekit.io/api/v1/files/upload', {
    method: 'POST',
    headers: auth(),
    body: form,
    signal: AbortSignal.timeout(30000),
  })
  if (!response.ok) fail(502, 'Image upload failed. Please try again.')
  const { url, fileId } = await response.json()
  return { url, fileId }
}
export async function discard(images) {
  for (const { fileId } of images) {
    if (!fileId) continue
    try {
      if (fileId.startsWith('local:')) await unlink('uploads/' + fileId.slice(6))
      else if (env.IMAGEKIT_PRIVATE_KEY) {
        const response = await fetch(
          'https://api.imagekit.io/v1/files/' + encodeURIComponent(fileId),
          { method: 'DELETE', headers: auth(), signal: AbortSignal.timeout(10000) },
        )
        if (!response.ok) throw new Error()
      }
    } catch {
      console.warn('Image cleanup failed for', fileId)
    }
  }
}
