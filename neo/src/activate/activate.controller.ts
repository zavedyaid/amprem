import { Body, Controller, HttpException, HttpStatus, Post } from '@nestjs/common';
import { cariKedaluwarsa, labelKedaluwarsa } from '../common/expiry';
import { pesanRamah } from '../common/errors';
import { FirebaseService } from '../firebase/firebase.service';
import { StatsService } from '../stats/stats.service';

@Controller('api')
export class ActivateController {
  constructor(private readonly firebase: FirebaseService, private readonly stats: StatsService) {}

  @Post('send-link')
  async sendLink(@Body() body: { email?: string }) {
    const email = (body?.email || '').trim().toLowerCase();
    if (!email || !email.includes('@') || !email.includes('.')) {
      throw new HttpException({ success: false, message: 'Tulis email yang benar dulu ya, contoh nama@gmail.com.' }, HttpStatus.BAD_REQUEST);
    }

    const r = await this.firebase.sendLink(email);
    if (!r.ok) {
      throw new HttpException({ success: false, message: pesanRamah(r.why), code: r.why }, HttpStatus.BAD_REQUEST);
    }
    return { success: true, email, message: `tautan dikirim ke ${email} — cek inbox atau folder spam.` };
  }

  @Post('verify-link')
  async verifyLink(@Body() body: { email?: string; magicLink?: string }) {
    const email = (body?.email || '').trim().toLowerCase();
    const magicLink = (body?.magicLink || '').trim();

    if (!email || !email.includes('@')) {
      throw new HttpException({ success: false, message: 'email wajib diisi di langkah pertama.' }, HttpStatus.BAD_REQUEST);
    }
    if (!magicLink) {
      throw new HttpException({ success: false, message: 'tempel dulu tautan dari email kamu.' }, HttpStatus.BAD_REQUEST);
    }

    const v = await this.firebase.signIn(email, magicLink);
    if (!v.ok) {
      throw new HttpException({ success: false, message: pesanRamah(v.why), code: v.why }, HttpStatus.BAD_REQUEST);
    }

    const uid = v.uid || v.user?.localId || '-';
    const premium = await this.firebase.activatePremium(v.id);
    const serverExpiry = cariKedaluwarsa(premium.r);
    this.stats.logVerify({
      ts: new Date().toISOString(),
      email: v.user?.email || email,
      uid,
      ok: premium.ok,
      why: premium.why || null,
      fieldKedaluwarsa: serverExpiry,
      response: premium.r || null
    });
    const stats = premium.ok
      ? this.stats.record({ email: v.user?.email || email, uid, order: premium.order || null })
      : this.stats.getStats();

    const now = new Date();
    const until = new Date();
    until.setFullYear(until.getFullYear() + 1);

    const bulan = (d: Date) => {
      const n = d.toLocaleDateString('id-ID', { month: 'long' });
      return n.charAt(0).toUpperCase() + n.slice(1);
    };

    // AM_SHOW_PANEL_ESTIMATE=on -> tampilkan hitungan panel (hari ini + 1 tahun), bukan tanggal asli.
    const tampilPerkiraanPanel = /^(1|on|true|yes)$/i.test(String(process.env.AM_SHOW_PANEL_ESTIMATE || ''));
    const serverLabel = labelKedaluwarsa(serverExpiry);
    const validUntilLabel = `${until.getDate()} ${bulan(until)} ${until.getFullYear()}`;
    const displayUntil = tampilPerkiraanPanel ? validUntilLabel : serverLabel || validUntilLabel;
    const displaySource = tampilPerkiraanPanel || !serverLabel ? 'panel' : 'server';
    const altUntil = displaySource === 'server' ? validUntilLabel : serverLabel;

    return {
      success: true,
      message: premium.ok ? 'verifikasi berhasil, premium aktif.' : 'login berhasil, tapi aktivasi premium gagal.',
      data: {
        stats,
        uid,
        email: v.user?.email || email,
        emailVerified: v.user?.emailVerified ?? true,
        isNewUser: v.baru,
        status: premium.ok ? 'ACTIVE' : 'INACTIVE',
        membershipStatus: premium.ok ? 'PREMIUM_ACTIVE' : 'LOGIN_ONLY',
        planName: 'Alight Motion Pro / Member',
        subscriptionType: 'Yearly VIP License',
        orderId: premium.order || null,
        activatedAt: now.toISOString(),
        validUntil: until.toLocaleDateString('id-ID', { year: 'numeric', month: 'long', day: 'numeric' }),
        validUntilLabel,
        billingMonth: bulan(now),
        serverExpiry,
        serverExpiryLabel: serverLabel,
        displayUntil,
        displaySource,
        altUntil,
        panelEstimate: tampilPerkiraanPanel,
        tokenType: 'Bearer',
        idToken: v.id,
        refreshToken: v.ref,
        premiumResponse: premium.ok ? premium.r : null,
        premiumError: premium.ok ? null : premium.why
      }
    };
  }
}
