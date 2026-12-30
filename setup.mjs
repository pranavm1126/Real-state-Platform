import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import { randomBytes } from 'node:crypto'
for (const dir of ['backend', 'frontend']) {
  const path = dir + '/.env'
  if (!existsSync(path)) {
    writeFileSync(
      path,
      readFileSync(path + '.example', 'utf8').replace(
        'JWT_SECRET=',
        'JWT_SECRET=' + randomBytes(48).toString('hex'),
      ),
      { mode: 0o600 },
    )
    console.log('Created ' + path)
  }
}
