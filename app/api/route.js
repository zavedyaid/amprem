const express = require('express');
const statusRoute = require('./status/route');
const sendLinkRoute = require('./send-link/route');
const verifyLinkRoute = require('./verify-link/route');
const relinkRoute = require('./relink/route');
const statsRoute = require('./stats/route');
const verifyLogRoute = require('./verify-log/route');
const activityRoute = require('./activity/route');
const authRoute = require('./auth/route');
const v1Route = require('./v1/route');
const securityRoute = require('./security/route');
const emailQuotaRoute = require('./email-quota/route');
const playerRoute = require('./player/route');
const emailquota = require('../../lib/emailquota');
const { makeRateLimit } = require('../../lib/ratelimit');
const users = require('../../lib/users');

const router = express.Router();

// Limit pengunjung web: 5x per 10 menit per IP (bisa diubah lewat env).
const limitOpts = {
  limit: Number(process.env.AM_RATE_LIMIT || 5),
  windowMs: Number(process.env.AM_RATE_WINDOW_MS || 600000)
};
const rlSend = makeRateLimit({ ...limitOpts, name: 'send' });
const rlVerify = makeRateLimit({ ...limitOpts, name: 'verify' });

// Brute force login/daftar jauh lebih ketat: satu IP tidak boleh nebak password
// atau bikin akun massal buat panen api key.
const rlLogin = makeRateLimit({ limit: Number(process.env.AM_LOGIN_LIMIT || 8), windowMs: 10 * 60 * 1000, name: 'login' });
const rlRegister = makeRateLimit({ limit: Number(process.env.AM_REGISTER_LIMIT || 3), windowMs: 60 * 60 * 1000, name: 'register' });

router.use('/status', statusRoute);
router.use('/stats', statsRoute);
router.use('/activity', activityRoute);
router.use('/verify-log', verifyLogRoute);
router.use('/security', securityRoute);
router.use('/email-quota', emailQuotaRoute);
// endpoint untuk player in-browser (project-xml resolver, sample media, preset contoh)
router.use('/', playerRoute);

// login/daftar dibatasi dulu, baru masuk ke route akun
router.use('/auth/login', rlLogin);
router.use('/auth/register', rlRegister);
router.use('/auth', authRoute);

// panel publik — WAJIB login (Bearer token akun) + rate limit per IP
// kirim link kena kuota akun (1x/hari); verify & relink gratis
router.use('/send-link', users.requireToken, users.requireQuota, rlSend, sendLinkRoute);
router.use('/verify-link', users.requireToken, rlVerify, verifyLinkRoute);
// aktivasi ulang pakai sesi tersimpan (tanpa email) — jalur penyelamat saat kuota email habis
router.use('/relink', users.requireToken, rlVerify, relinkRoute);

// integrasi bot / app (wajib API key, limit per key + kuota harian)
router.use('/v1', v1Route);

module.exports = router;
