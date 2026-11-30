#!/usr/bin/env node
// Reset kuota aktivasi akun (default 5x per akun).
//   node scripts/reset-quota.js                 -> lihat daftar akun + sisa kuota
//   node scripts/reset-quota.js user@mail.com   -> reset kuota 1 akun
//   node scripts/reset-quota.js --all           -> reset semua akun
// Server TIDAK perlu dimatikan: users.js membaca file setiap kali dipanggil.

const users = require('../lib/users')

const arg = process.argv[2]

function tampil() {
  const list = users.load()
  if (!list.length) return console.log('belum ada akun terdaftar.')
  console.log(`kuota per akun: ${users.ACCOUNT_LIMIT}x\n`)
  for (const u of list) {
    const q = users.quotaInfo(u)
    console.log(`  ${u.email.padEnd(34)} terpakai ${q.used}/${q.quota}  sisa ${q.sisa}  (dibuat ${String(u.createdAt).slice(0, 10)})`)
  }
}

if (!arg) {
  tampil()
  console.log('\nreset: node scripts/reset-quota.js <email>  |  --all')
} else if (arg === '--all') {
  const list = users.load()
  for (const u of list) users.resetQuota(u.email)
  console.log(`kuota ${list.length} akun direset ke 0/${users.ACCOUNT_LIMIT}.`)
  tampil()
} else {
  const u = users.resetQuota(arg)
  if (!u) {
    console.error(`akun ${arg} tidak ditemukan.`)
    process.exit(1)
  }
  console.log(`kuota ${u.email} direset ke 0/${users.ACCOUNT_LIMIT}.`)
}
