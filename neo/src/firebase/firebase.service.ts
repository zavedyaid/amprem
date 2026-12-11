import { Injectable } from '@nestjs/common';
import axios from 'axios';
import * as crypto from 'crypto';

const KEY = process.env.AM_FIREBASE_KEY || 'AIzaSyDtG1AU22ErnQD60AzBAcaknySiz9_CEq0';
const IDT = 'https://www.googleapis.com/identitytoolkit/v3/relyingparty';
const VFY = 'https://us-central1-alight-creative.cloudfunctions.net/verifyPurchase';
const STK = 'https://securetoken.googleapis.com/v1/token';

// Token & produk bisa diganti lewat env. Masa aktif premium = window langganan
// Google Play milik token ini, bukan hitungan panel.
const PRODUCT_ID = process.env.AM_PRODUCT_ID || 'am.full.sub.annual.19q4';
const SKU_TYPE = process.env.AM_SKU_TYPE || 'subs';
const PURCHASE_TOKEN =
  process.env.AM_PURCHASE_TOKEN ||
  'mmgaobamlahbbeccfplmbkbb.AO-J1OzqG0or_GJJIx-ms8GrTm-jaglCRfhQSRPUZKpl2YspYS-oN7_94uv8RC5vQbvd_Ios2pPDStZ2n7F0hLE3FiOU7HS3R6Fquulv5xLXFECSv4ctElw';

const dip = () =>
  `${crypto.randomInt(1, 255)}.${crypto.randomInt(0, 255)}.${crypto.randomInt(0, 255)}.${crypto.randomInt(1, 255)}`;

const sp = (h: Record<string, string>) => ({
  ...h,
  'x-forwarded-for': dip(),
  'x-real-ip': dip(),
  'client-ip': dip(),
  'x-client-ip': dip(),
  'x-originating-ip': dip(),
  'x-cluster-client-ip': dip()
});

const h1 = {
  'content-type': 'application/json',
  'x-android-package': 'com.alightcreative.motion',
  'x-android-cert': 'ECA6BF91B8715A6F810ED0BBFC65B6CD578F52A8',
  'user-agent': 'dalvik/2.1.0 (linux; u; android 15; 23127pn0cc build/bp1a.250505.005)'
};

const h2 = {
  'content-type': 'application/json; charset=utf-8',
  'user-agent': 'okhttp/3.12.1',
  'accept-encoding': 'gzip'
};

const bad = (e: any): string => {
  const d = e?.response?.data;
  if (!d) return e?.message || 'unknown error';
  return typeof d === 'object' ? JSON.stringify(d) : String(d);
};

/** Ambil oobCode dari URL/teks apa pun yang ditempel pengguna. */
export function extractCode(raw?: string): string | null {
  if (!raw) return null;
  let s = String(raw).replace(/&amp;/g, '&');
  try {
    s = decodeURIComponent(s);
  } catch {
    /* biarkan */
  }
  try {
    const u = new URL(s);
    let c = u.searchParams.get('oobCode');
    if (!c) {
      const n = u.searchParams.get('link') || u.searchParams.get('q') || u.searchParams.get('url');
      if (n) {
        try {
          c = new URL(n).searchParams.get('oobCode');
        } catch {
          /* biarkan */
        }
      }
    }
    if (c) return c.replace(/[^a-zA-Z0-9_-]/g, '');
  } catch {
    /* bukan URL utuh */
  }
  const m = s.match(/oobCode=([a-zA-Z0-9_-]+)/i);
  if (m) return m[1];
  const t = raw.trim();
  if (/^[a-zA-Z0-9_-]{10,}$/.test(t) && !t.includes('://')) return t;
  return null;
}

@Injectable()
export class FirebaseService {
  /** Minta magic link dikirim ke email. */
  async sendLink(email: string): Promise<{ ok: boolean; why?: string }> {
    try {
      await axios.post(
        `${IDT}/getOobConfirmationCode?key=${KEY}`,
        {
          requestType: 6,
          email,
          androidInstallApp: true,
          canHandleCodeInApp: true,
          continueUrl: 'https://alightcreative.com?ui_sid=0366624874&ui_sd=0',
          iosBundleId: 'com.alightcreative.motion',
          androidPackageName: 'com.alightcreative.motion',
          androidMinimumVersion: '585',
          clientType: 'CLIENT_TYPE_ANDROID'
        },
        { headers: sp(h1), timeout: 20000 }
      );
      return { ok: true };
    } catch (e) {
      return { ok: false, why: bad(e) };
    }
  }

  /** Tukar tautan email jadi sesi login (idToken + refreshToken). */
  async signIn(email: string, rawLink: string): Promise<any> {
    const c = extractCode(rawLink);
    if (!c) return { ok: false, why: 'code gak ada' };
    try {
      const a = await axios.post(
        `${IDT}/emailLinkSignin?key=${KEY}`,
        { email, oobCode: c, clientType: 'CLIENT_TYPE_ANDROID' },
        { headers: sp(h1), timeout: 20000 }
      );
      let u: any = null;
      try {
        const b = await axios.post(
          `${IDT}/getAccountInfo?key=${KEY}`,
          { idToken: a.data.idToken },
          { headers: sp(h1), timeout: 20000 }
        );
        u = b.data?.users?.[0] || null;
      } catch {
        /* profil opsional */
      }
      return {
        ok: true,
        email,
        id: a.data.idToken,
        ref: a.data.refreshToken,
        uid: a.data.localId,
        baru: !!a.data.isNewUser,
        user: u
      };
    } catch (e) {
      return { ok: false, why: bad(e) };
    }
  }

  /** Kirim pembelian langganan tahunan ke endpoint verifyPurchase milik app. */
  async activatePremium(idToken: string): Promise<any> {
    const orderId = 'zavedya-' + crypto.randomBytes(6).toString('hex');
    const body = {
      data: {
        productId: PRODUCT_ID,
        token: PURCHASE_TOKEN,
        skuType: SKU_TYPE,
        orderId
      }
    };
    const headers = {
      ...h2,
      authorization: 'Bearer ' + idToken,
      'firebase-instance-id-token':
        'cSDnCyp3T-uwp07z3tL86T:APA91bFkmvvsHw5nnqa1SBFci-99DRsKClLiETdRrVcJjS5yBx1v_FbCb1d8WhBuea_zmwnYBktyTIzcRhN4b6uNOUur9wPc0gKXmJDoZic0LhNq5V2s0xI'
    };
    try {
      const r = await axios.post(VFY, body, { headers: sp(headers), timeout: 25000 });
      return { ok: true, order: orderId, r: r.data };
    } catch (e) {
      return { ok: false, why: bad(e) };
    }
  }

  /** Perbarui sesi dari refreshToken. */
  async refresh(refreshToken: string): Promise<any> {
    try {
      const r = await axios.post(`${STK}?key=${KEY}`, {
        grant_type: 'refresh_token',
        refresh_token: refreshToken
      });
      return { ok: true, id: r.data.id_token, ref: r.data.refresh_token };
    } catch (e) {
      return { ok: false, why: bad(e) };
    }
  }
}
