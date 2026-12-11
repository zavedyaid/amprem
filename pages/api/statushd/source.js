const fs = require('node:fs')
const path = require('node:path')
const sd = require('../../../lib/statushd')

export default function handler(req, res) {
  const code = sd.pickCode(req.query.code)
  if (!code) return res.status(400).end()
  const found = sd.sessionOf(code)
  if (!found) return res.status(404).end()
  const file = path.join(found.dir, 'source.mp4')
  if (!fs.existsSync(file)) return res.status(404).end()
  return sd.streamFile(req, res, file)
}
