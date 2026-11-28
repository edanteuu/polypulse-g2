// PolyPulse — layar kacamata 576x288, satu hal per layar.
// Tap = pasar berikutnya. Double-tap = simpan pasar ini ke watchlist (kirim Telegram).
// Data nyata dari server lokal (/api/markets), yang mem-proxy Gamma API Polymarket.
//
// Catatan SDK (penting): createStartUpPageContainer HANYA untuk pertama kali
// (saat app mulai). Untuk memperbarui layar sesudahnya WAJIB pakai
// rebuildPageContainer — memanggil create lagi di dalam sesi yang sama
// tidak mengubah tampilan (inilah kenapa tap dulu tidak bereaksi).
import {
  waitForEvenAppBridge,
  TextContainerProperty,
  CreateStartUpPageContainer,
  RebuildPageContainer,
} from '@evenrealities/even_hub_sdk';

const API = 'http://localhost:3001/api/markets';

type Market = { question: string; slug: string; yesPct: number; volume24hr: number; endDate: string; outcome0: string };

let meta = { updatedAt: '', src: '' };

async function load(): Promise<Market[]> {
  const res = await fetch(API);
  const json = await res.json();
  meta.updatedAt = json.updatedAt || '';
  meta.src = json.src || '';
  if (!Array.isArray(json.markets) || !json.markets.length) throw new Error('no markets');
  return json.markets as Market[];
}

function fmtTime(iso: string): string {
  if (!iso) return '';
  try {
    return new Date(iso).toLocaleTimeString('id-ID', { timeZone: 'Asia/Jakarta', hour: '2-digit', minute: '2-digit', hour12: false });
  } catch {
    return '';
  }
}

function render(m: Market, i: number, total: number): string {
  const q = m.question.length > 90 ? m.question.slice(0, 87) + '...' : m.question;
  const lines = [
    `PolyPulse  ${i + 1}/${total}`,
    ``,
    q,
    `${m.outcome0}: ${m.yesPct}%`,
    `Vol 24h: $${m.volume24hr.toLocaleString()}`,
  ];
  const t = fmtTime(meta.updatedAt);
  if (t) lines.push(`Updated: ${t} WIB${meta.src === 'snapshot' ? ' (snapshot)' : ''}`);
  lines.push(``, `Tap: next  |  2x tap: watchlist`);
  return lines.join('\n');
}

const bridge = await waitForEvenAppBridge();
let markets: Market[] = [];
let idx = 0;
let pageCreated = false;

async function show() {
  let content: string;
  try {
    if (!markets.length) markets = await load();
    // Jaga-jaga: idx bisa NaN kalau tap terjadi saat markets masih kosong
    if (idx >= markets.length || Number.isNaN(idx)) idx = 0;
    content = render(markets[idx], idx, markets.length);
  } catch (e) {
    // Jangan layar hitam: tampilkan pesan yang jelas kalau data gagal dimuat.
    content = 'PolyPulse\n\nData tidak tersedia\nCek server :3001';
  }
  const text = new TextContainerProperty({
    xPosition: 0, yPosition: 0, width: 576, height: 288,
    borderWidth: 0, borderColor: 5, paddingLength: 4,
    containerID: 1, containerName: 'main',
    content,
    isEventCapture: 1,
  });
  if (!pageCreated) {
    await bridge.createStartUpPageContainer(
      new CreateStartUpPageContainer({ containerTotalNum: 1, textObject: [text] }),
    );
    pageCreated = true;
  } else {
    // Perbarui layar: rebuild, bukan create lagi.
    await bridge.rebuildPageContainer(
      new RebuildPageContainer({ containerTotalNum: 1, textObject: [text] }),
    );
  }
}

await show();

bridge.onEvenHubEvent(async (event) => {
  const t = event.textEvent;
  if (!t || !markets.length) return;
  // OsEventTypeList (SDK 0.0.7): 0 = CLICK_EVENT, 1 = SCROLL_TOP,
  // 2 = SCROLL_BOTTOM, 3 = DOUBLE_CLICK. (Dulu kode ini salah memakai 2
  // untuk double-tap — padahal 2 adalah scroll-bottom.)
  if (t.eventType === 3) {
    // double-tap = simpan pasar ini ke watchlist (kirim Telegram)
    await fetch('http://localhost:3001/api/watchlist', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ slug: markets[idx].slug }),
    });
  } else if (t.eventType === 0) {
    // single tap = pasar berikutnya (hanya kalau ada pasar yang dimuat;
    // kalau markets kosong, % 0 menghasilkan NaN dan render akan crash)
    if (markets.length) idx = (idx + 1) % markets.length;
    await show();
  }
  // event lain (scroll, foreground, dsb.) diabaikan
});
