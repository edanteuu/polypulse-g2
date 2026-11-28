// PolyPulse server — proxy kecil, tanpa API key.
// GET  /api/markets  -> 3 pasar Polymarket paling ramai (dari Gamma API publik)
// POST /api/watchlist { slug } -> kirim digest ke Telegram (kalau BOT_TOKEN diisi)
// Jalankan: npm run server   (port 3001)
//
// Catatan jaringan (ditemukan 28 Nov 2026, ISP Indosat): gamma-api.polymarket.com
// dialihkan ke server blokir Indosat (sertifikat *.ioh.co.id) sehingga TLS gagal
// dengan ERR_TLS_CERT_ALTNAME_INVALID — Chrome lolos karena memakai Secure DNS,
// tapi fetch Node.js tidak. Karena itu /api/markets mencoba 3 jalur:
//   (1) fetch langsung ke Gamma,
//   (2) resolve IP asli via DNS-over-HTTPS lalu sambung ke IP itu dengan SNI benar,
//   (3) snapshot data terakhir (server/markets-snapshot.json).
// Respons selalu menyertakan `src` (live-direct | live-doh | snapshot) dan
// `updatedAt`, supaya layar kacamata jujur menampilkan umur data.
import http from 'node:http';
import https from 'node:https';
import dns from 'node:dns';
import fs from 'node:fs';

// Muat server/.env (kalau ada) ke process.env — tanpa dependensi dotenv.
// Variabel lingkungan yang sudah ada menang atas isi .env, supaya .env
// tidak menimpa konfigurasi deployment. Tanpa ini, TELEGRAM_BOT_TOKEN dan
// TELEGRAM_CHAT_ID di .env tidak pernah terbaca (server hanya membaca
// process.env), sehingga POST /api/watchlist selalu "skipped" dan tidak
// ada pesan Telegram yang terkirim (ditemukan 28 Nov 2026).
try {
  const envText = fs.readFileSync(new URL('./.env', import.meta.url), 'utf8');
  for (const line of envText.split(/\r?\n/)) {
    const t = line.trim();
    if (!t || t.startsWith('#')) continue;
    const eq = t.indexOf('=');
    if (eq < 1) continue;
    const key = t.slice(0, eq).trim();
    let val = t.slice(eq + 1).trim();
    if ((val.startsWith('"') && val.endsWith('"')) || (val.startsWith("'") && val.endsWith("'"))) {
      val = val.slice(1, -1);
    }
    if (key && !(key in process.env)) process.env[key] = val;
  }
  console.log('[env] .env dimuat');
} catch (e) {
  if (e.code !== 'ENOENT') console.log('[env] gagal baca .env:', e.message);
}

// Lewati DNS ISP (yang mengalihkan domain yang diblokir) — pakai Cloudflare/Google.
try {
  dns.setServers(['1.1.1.1', '8.8.8.8']);
} catch (e) {
  console.log('[dns] setServers gagal:', e.message);
}

const GAMMA = 'https://gamma-api.polymarket.com/markets?active=true&closed=false&limit=100&order=volume24hr&ascending=false';
const SNAPSHOT_PATH = new URL('./markets-snapshot.json', import.meta.url);
let cache = { at: 0, data: null };

function pickTop3(rows) {
  // Pilih 3 pasar teratas berdasarkan volume, dengan filter demo:
  // - lewati pasar yang hampir pasti (outcome teratas <5% atau >95%) — membosankan
  // - dedupe pertanyaan yang hampir sama (40 karakter pertama, huruf kecil)
  const picked = [];
  for (const m of rows) {
    if (picked.length >= 3) break;
    const outcomes = typeof m.outcomes === 'string' ? JSON.parse(m.outcomes || '[]') : (m.outcomes || []);
    const prices = (typeof m.outcomePrices === 'string' ? JSON.parse(m.outcomePrices || '[]') : (m.outcomePrices || [])).map(Number);
    if (!prices.length) continue;
    const lead = prices.indexOf(Math.max(...prices));
    const leadPct = Math.round((prices[lead] ?? 0) * 100);
    if (leadPct < 5 || leadPct > 95) continue;
    const key = (m.question || '').toLowerCase().slice(0, 40);
    if (picked.some((p) => p._key === key)) continue;
    picked.push({
      question: m.question,
      slug: m.slug,
      yesPct: leadPct,
      volume24hr: Math.round(Number(m.volume24hr || 0)),
      endDate: m.endDate,
      outcome0: outcomes[lead] || outcomes[0] || 'Yes',
      _key: key,
    });
  }
  return picked.map(({ _key, ...rest }) => rest);
}

// GET via https.request ke IP tertentu, dengan SNI + Host header yang benar.
// Dipakai setelah resolve IP asli lewat DNS-over-HTTPS (melewati DNS ISP).
function fetchViaIP(ip, urlString) {
  return new Promise((resolve, reject) => {
    const u = new URL(urlString);
    const req = https.request({
      host: ip,
      port: 443,
      path: u.pathname + u.search,
      servername: u.hostname,
      headers: { Host: u.hostname, 'User-Agent': 'PolyPulse/1.0' },
    }, (res) => {
      if (res.statusCode < 200 || res.statusCode >= 300) {
        reject(new Error('HTTP ' + res.statusCode));
        return;
      }
      let body = '';
      res.on('data', (c) => { body += c; });
      res.on('end', () => resolve(body));
    });
    req.on('error', reject);
    req.setTimeout(15000, () => req.destroy(new Error('timeout 15s')));
    req.end();
  });
}

async function getMarkets() {
  if (Date.now() - cache.at < 60_000 && cache.data) return cache.data;

  // 1) fetch langsung
  try {
    const res = await fetch(GAMMA, { signal: AbortSignal.timeout(15000) });
    if (!res.ok) throw new Error('Gamma ' + res.status);
    const rows = await res.json();
    const data = { updatedAt: new Date().toISOString(), markets: pickTop3(rows), src: 'live-direct' };
    cache = { at: Date.now(), data };
    console.log('[markets] live-direct OK');
    return data;
  } catch (e) {
    console.log('[markets] direct gagal:', e.cause?.code || e.message);
  }

  // 2) resolve IP asli via DNS-over-HTTPS, sambung langsung ke IP itu
  // (coba semua IP jawaban satu per satu — satu edge bisa gagal sesaat)
  try {
    const doh = await fetch('https://cloudflare-dns.com/dns-query?name=gamma-api.polymarket.com&type=A', {
      headers: { Accept: 'application/dns-json' },
      signal: AbortSignal.timeout(10000),
    });
    const j = await doh.json();
    const ips = (j.Answer || []).filter((a) => a.type === 1).map((a) => a.data);
    if (!ips.length) throw new Error('DoH tanpa jawaban A');
    let lastErr = null;
    for (const ip of ips) {
      try {
        const text = await fetchViaIP(ip, GAMMA);
        const rows = JSON.parse(text);
        const data = { updatedAt: new Date().toISOString(), markets: pickTop3(rows), src: 'live-doh' };
        cache = { at: Date.now(), data };
        console.log('[markets] live-doh OK via', ip);
        return data;
      } catch (e) {
        lastErr = e;
        console.log('[markets] DoH via', ip, 'gagal:', e.message.split('\n')[0]);
      }
    }
    throw lastErr || new Error('semua IP DoH gagal');
  } catch (e) {
    console.log('[markets] DoH gagal:', e.message.split('\n')[0]);
  }

  // 3) snapshot data terakhir (tetap data Polymarket asli, hanya tidak live)
  const snap = JSON.parse(fs.readFileSync(SNAPSHOT_PATH, 'utf8'));
  const data = { updatedAt: snap.updatedAt, markets: snap.markets, src: 'snapshot' };
  cache = { at: Date.now(), data };
  console.log('[markets] snapshot', snap.updatedAt);
  return data;
}

async function sendTelegram(text) {
  const token = process.env.TELEGRAM_BOT_TOKEN;
  const chatId = process.env.TELEGRAM_CHAT_ID;
  if (!token || !chatId) return { skipped: true, reason: 'TELEGRAM_BOT_TOKEN / TELEGRAM_CHAT_ID belum diisi' };
  const res = await fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ chat_id: chatId, text }),
  });
  return { ok: res.ok, status: res.status };
}

const server = http.createServer(async (req, res) => {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
  res.setHeader('Content-Type', 'application/json');
  // CORS preflight: POST /api/watchlist memakai Content-Type: application/json,
  // jadi browser mengirim OPTIONS dulu sebelum POST. Tanpa jawaban OPTIONS yang
  // benar, browser MEMBLOKIR POST-nya dan server tidak pernah melihat request
  // itu (tidak ada baris [watchlist] di log) — padahal GET /api/markets lolos
  // karena GET tanpa header khusus tidak butuh preflight. Ditemukan 28 Nov 2026.
  if (req.method === 'OPTIONS') {
    res.statusCode = 204;
    res.end();
    return;
  }
  try {
    if (req.url === '/api/markets' && req.method === 'GET') {
      res.end(JSON.stringify(await getMarkets()));
    } else if (req.url === '/api/watchlist' && req.method === 'POST') {
      let body = '';
      for await (const c of req) body += c;
      const posted = JSON.parse(body || '{}');
      // Utamakan data lengkap dari aplikasi (pasar yang tampil di layar).
      // Dulu: cari slug di top-3 TERBARU — begitu top-3 berubah sejak
      // aplikasi fetch, slug tidak ketemu dan fallback markets[0]
      // mengirim pasar yang salah (terbukti di video demo 28 Nov 2026:
      // layar Pedro Sanchez, Telegram FlyQuest vs PVISION). Pencarian
      // slug hanya dipakai untuk klien lama yang mengirim slug saja.
      let m;
      if (posted.question && posted.slug) {
        m = { question: posted.question, outcome0: posted.outcome0 || 'Yes', yesPct: posted.yesPct, volume24hr: posted.volume24hr };
      } else {
        const { markets } = await getMarkets();
        m = markets.find((x) => x.slug === posted.slug) || markets[0];
      }
      const text = `PolyPulse watchlist\n${m.question}\n${m.outcome0}: ${m.yesPct}% | 24h vol $${m.volume24hr.toLocaleString()}`;
      console.log('[watchlist] kirim:', text.replace(/\n/g, ' | '));
      const result = await sendTelegram(text);
      console.log('[watchlist]', posted.slug, '->', JSON.stringify(result));
      res.end(JSON.stringify(result));
    } else {
      res.statusCode = 404;
      res.end(JSON.stringify({ error: 'not found' }));
    }
  } catch (e) {
    res.statusCode = 500;
    res.end(JSON.stringify({ error: String(e.message || e) }));
  }
});

server.listen(3001, () => console.log('PolyPulse server di http://localhost:3001'));
