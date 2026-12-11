const fs = require('node:fs')
const sd = require('../../../lib/statushd')

export default function handler(req, res) {
  const code = sd.pickCode(req.query.code)
  if (!code) return res.status(400).json({ error: 'Kode tidak valid' })
  const found = sd.sessionOf(code)
  if (!found) return res.status(404).json({ error: 'Kode tidak ditemukan' })
  const job = sd.jobState(code, found.dir)
  const out = job.state === 'done' ? sd.latestOut(found.dir, job.quality) : null
  return res.json({
    ...job,
    result: out ? `/statushd/api/result?code=${code}&quality=${out.quality}` : null,
    size: out ? fs.statSync(out.file).size : 0,
  })
}
