// PolyPulse — layar kacamata 576x288, satu hal per layar.
// Tap = pasar berikutnya. Double-tap = simpan pasar ini ke watchlist (kirim Telegram).
// Data nyata dari server lokal (/api/markets), yang mem-proxy Gamma API Polymarket.
//
// Catatan SDK (penting): createStartUpPageContainer HANYA untuk pertama kali
// (saat app mulai). Untuk memperbarui layar sesudahnya WAJIB pakai
// rebuildPageContainer — memanggil create lagi di dalam sesi yang sama
// tidak mengubah tampilan.
//
// Catatan event: simulator/host bisa mengirim event lewat berbagai bentuk
// (textEvent / listEvent / sysEvent / jsonData mentah). Handler di bawah
// memeriksa SEMUA sumber itu, dan menampilkan event terakhir di layar
// (baris "Evt:") supaya terlihat apakah tap benar-benar sampai ke app.
import {
  waitForEvenAppBridge,
  TextContainerProperty,
  CreateStartUpPageContainer,
  RebuildPageContainer,
} from '@evenrealities/even_hub_sdk';

const API = 'http://localhost:3001/api/markets';

type Market = { question: string; slug: string; yesPct: number; volume24hr: number; endDate: string; outcome0: string };

let meta = { updatedAt: '', src: '' };
// Riwayat eventSource terakhir (maks 3), untuk memetakan tombol simulator.
let evtHistory: string[] = [];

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
  lines.push(`Evt: ${evtHistory.length ? evtHistory.join(',') : 'none'}`);
  return lines.join('\n');
}

// Ambil eventSource dari event mentah (format simulator: {"eventSource": N}).
// Fakta dari tes 18:12 WIB: tombol Click di simulator mengirim {"eventSource":1}
// tanpa field eventType — SDK tidak mengenal format ini, jadi jsonData mentah
// yang dipakai. eventSource 1 = CLICK (terbukti). Nilai untuk Double Click /
// Up / Down / Long Press belum dipetakan — tampil di baris Evt.
function getEventSource(event: any): number | undefined {
  const v = event.jsonData?.eventSource ?? event.eventSource ?? event.jsonData?.data?.eventSource;
  return typeof v === 'number' ? v : undefined;
}

// Ambil eventType dari semua bentuk event yang mungkin dikirim host.
// OsEventTypeList: 0 = CLICK, 1 = SCROLL_TOP, 2 = SCROLL_BOTTOM, 3 = DOUBLE_CLICK.
function getEventType(event: any): { type: number; from: string } | undefined {
  const sources: Array<[string, any]> = [
    ['textEvent', event.textEvent?.eventType],
    ['listEvent', event.listEvent?.eventType],
    ['sysEvent', event.sysEvent?.eventType],
    ['jsonData', event.jsonData?.eventType],
    ['jsonData.data', event.jsonData?.data?.eventType],
    ['jsonData.jsonData', event.jsonData?.jsonData?.eventType],
    ['event', event.eventType],
  ];
  const names: Record<string, number> = {
    CLICK_EVENT: 0, CLICK: 0,
    SCROLL_TOP_EVENT: 1, SCROLL_TOP: 1,
    SCROLL_BOTTOM_EVENT: 2, SCROLL_BOTTOM: 2,
    DOUBLE_CLICK_EVENT: 3, DOUBLE_CLICK: 3,
  };
  for (const [from, v] of sources) {
    if (typeof v === 'number') return { type: v, from };
    if (typeof v === 'string') {
      if (v in names) return { type: names[v], from };
      const n = Number(v);
      if (!Number.isNaN(n)) return { type: n, from };
    }
  }
  // Bentuk lain: type string di level atas, mis. { type: 'textEvent', ... }
  if (typeof event.type === 'string') {
    const t = event.type.toUpperCase();
    if (t.includes('DOUBLE')) return { type: 3, from: 'type:' + event.type };
    if (t.includes('CLICK')) return { type: 0, from: 'type:' + event.type };
  }
  return undefined;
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

let lastWatchlistAt = 0;

bridge.onEvenHubEvent(async (event) => {
  // 1) Format standar SDK: eventType di textEvent/listEvent/sysEvent/jsonData.
  const found = getEventType(event);
  // 2) Format simulator: eventSource mentah (Click = 1, terbukti 18:12 WIB).
  const src = getEventSource(event);
  // Catat semua event yang masuk (riwayat 3 terakhir) untuk diagnosis.
  const label = found ? `t${found.type}` : src !== undefined ? `s${src}` : '?';
  evtHistory.push(label);
  if (evtHistory.length > 3) evtHistory.shift();

  if (!markets.length) {
    await show();
    return;
  }
  // Double-tap (standar): eventType 3.
  // Catatan: satu tekan Double Click di simulator mengirim DUA event t3
  // (terbukti 18:23 WIB). Abaikan yang kedua kalau masih dalam 1 detik
  // supaya watchlist tidak tersimpan dua kali.
  // Kirim SELURUH data pasar yang tampil di layar, bukan cuma slug.
  // Alasan (ditemukan 28 Nov 2026 dari video demo): server dulu mencari
  // slug di daftar top-3 TERBARU, sedangkan layar masih memakai data
  // fetch lama — begitu top-3 berubah, slug tidak ketemu dan fallback
  // markets[0] mengirim pasar yang salah (layar: Pedro Sanchez 3/3,
  // Telegram: FlyQuest vs PVISION). Dengan data lengkap, pesan Telegram
  // selalu sama persis dengan yang tampil di layar.
  if (found && found.type === 3) {
    const now = Date.now();
    if (now - lastWatchlistAt > 1000) {
      lastWatchlistAt = now;
      await fetch('http://localhost:3001/api/watchlist', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(markets[idx]),
      });
    }
    await show();
    return;
  }
  // Tap: eventType 0 (standar) ATAU eventSource 1 (simulator).
  if ((found && found.type === 0) || src === 1) {
    idx = (idx + 1) % markets.length;
    await show();
    return;
  }
  // Event lain (scroll, foreground, dsb.): tampilkan saja.
  await show();
});
