// PolyPulse server — proxy kecil, tanpa API key.
// GET  /api/markets  -> 3 pasar Polymarket paling ramai (dari Gamma API publik)
// POST /api/watchlist { slug } -> kirim digest ke Telegram (kalau BOT_TOKEN diisi)
// Jalankan: npm run server   (port 3001)
import http from 'node:http';

const GAMMA = 'https://gamma-api.polymarket.com/markets?active=true&closed=false&limit=100&order=volume24hr&ascending=false';
let cache = { at: 0, data: null };

async function topMarkets() {
  if (Date.now() - cache.at < 60_000 && cache.data) return cache.data;
  const res = await fetch(GAMMA);
  if (!res.ok) throw new Error('Gamma ' + res.status);
  const rows = await res.json();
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
  const top = picked.map(({ _key, ...rest }) => rest);
  cache = { at: Date.now(), data: top };
  return top;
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
  res.setHeader('Content-Type', 'application/json');
  try {
    if (req.url === '/api/markets' && req.method === 'GET') {
      res.end(JSON.stringify({ updatedAt: new Date().toISOString(), markets: await topMarkets() }));
    } else if (req.url === '/api/watchlist' && req.method === 'POST') {
      let body = '';
      for await (const c of req) body += c;
      const { slug } = JSON.parse(body || '{}');
      const markets = await topMarkets();
      const m = markets.find((x) => x.slug === slug) || markets[0];
      const text = `PolyPulse watchlist\n${m.question}\n${m.outcome0}: ${m.yesPct}% | 24h vol $${m.volume24hr.toLocaleString()}`;
      res.end(JSON.stringify(await sendTelegram(text)));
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
