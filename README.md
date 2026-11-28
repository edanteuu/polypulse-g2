# PolyPulse G2 — Heads Up starter pack (solo, siap dibangun)

**Hackathon:** Heads Up — Even Realities G2, DoraHacks
**Deadline submit:** Sabtu 29 Nov 2026, 23:59 Dubai = **Minggu 30 Nov 2026, 02:59 WIB**
**Sisa waktu saat paket ini dibuat:** ~26 jam (28 Nov 00:30 WIB)
**Hadiah:** total $10.000 — Grand Prize $2.000, juara 1 tiap track $1.250, Best Telegram $1.000
**Solo:** boleh (tim 1–4). **Kacamata tidak perlu** — pakai Even Hub simulator gratis.

## Ide: PolyPulse — "odds pasar prediksi, sekilas di kacamata"

Satu layar, satu hal: **3 pasar Polymarket paling ramai + perubahan odds-nya**, lalu satu ketukan untuk menyimpan ke watchlist, dan ringkasan dikirim ke Telegram kamu.

Kenapa ide ini kuat untuk juri:
- **Usefulness 25%:** trader / peneliti prediksi (termasuk kerja Delphi kamu) butuh cek odds tanpa buka HP.
- **Read-and-write 20%:** bukan cuma lihat — tap untuk watchlist, suara untuk "tambah pasar ini", Telegram untuk digest. Ini yang dinilai pertama.
- **Technical 20%:** data nyata, bukan mock — Polymarket Gamma API publik, tanpa API key.
- **UX 15%:** 576×288, monokrom hijau, maksimal 3 baris pasar, angka besar, tanpa dashboard.
- **Safety 20%:** read-only, tidak ada dana, tidak ada order, tidak ada API key di app. Demo pakai data publik.

Track yang dimasuki (boleh maks 2):
1. **02 Crypto & DeFi** — Polymarket (utama)
2. **01 Messaging & News** — Telegram digest (sekaligus mengejar hadiah **Best Telegram $1.000**)

## Yang TIDAK dilakukan (supaya selesai dalam sehari)
- Tidak ada login Polymarket, tidak ada trading / order.
- Tidak ada akun Telegram pribadi — pakai Bot Telegram (BotFather) untuk digest, bukan login akun.
- Tidak ada speech-to-text sendiri di v1 — suara direkam mentah oleh SDK, dikirim ke server; kalau Whisper belum sempat, v1 pakai tap + tombol. Tulis jujur di README: "voice = tap-to-confirm dulu, STT via Whisper di server (opsional)".
- Tidak ada grafik — teks + angka saja, sesuai batas SDK (1 font, tanpa bold, ~400–500 karakter per layar).

## Struktur file di folder ini
```
heads-up-polypulse/
  README.md            <- file ini (rencana + checklist submit)
  package.json         <- Vite + TS + SDK
  vite.config.ts
  index.html
  app.json             <- manifest Even Hub (WAJIB untuk packaging)
  src/main.ts          <- UI kacamata 576x288 + tap handler
  server/server.js     <- backend kecil: proxy Gamma API + kirim Telegram
  server/.env.example  <- TELEGRAM_BOT_TOKEN, TELEGRAM_CHAT_ID (isi sendiri, jangan commit)
  DEMO-SCRIPT.md       <- naskah video demo 3 menit
```

## Cara jalan di PC (Langkah 1 — satu per satu)
Perangkat: **PC**. Syarat: Node.js 20+ dan git sudah terinstal (cek di terminal: `node --version` dan `git --version`). Install dulu:
```
npm install -g @evenrealities/evenhub-cli
npm install -g @evenrealities/evenhub-simulator
```
Lalu clone repo dan masuk ke foldernya:
```
git clone https://github.com/edanteuu/polypulse-g2
cd polypulse-g2
```
Lalu di folder ini:
```
npm install
npm run dev        # Vite, di http://localhost:5173
npm run server     # backend di http://localhost:3001 (di terminal kedua)
evenhub-simulator http://localhost:5173
```
Cek di simulator: 3 pasar muncul, tap = pindah pasar / tambah watchlist.

## API yang dipakai (sudah dites 28 Nov 00:30 WIB)
- Gamma (metadata pasar, tanpa key): `GET https://gamma-api.polymarket.com/markets?active=true&closed=false&limit=100`
  - Field: `question`, `outcomes` (string JSON), `outcomePrices` (string JSON), `volume24hr`, `liquidityNum`, `endDate`, `slug`
  - **Label yang tampil di kacamata adalah outcome TERATAS (harga tertinggi), bukan selalu "Yes".** Server memilih `lead = index harga tertinggi`, lalu menampilkan `outcome0 = outcomes[lead]` dan `yesPct = harga outcome teratas dalam %`. Contoh nyata: pasar Fed "Will the Fed decrease interest rates...?" menampilkan `No: 100%`, bukan `Yes`. Nama field `yesPct` dipertahankan demi kompatibilitas dengan `src/main.ts`, tapi isinya adalah persentase outcome teratas.
  - **Filter demo di server:** dari 100 pasar teratas berdasarkan volume, dilewati pasar yang outcome tertingginya <5% atau >95% (hampir pasti, membosankan untuk demo) dan pertanyaan yang hampir duplikat (40 karakter pertama sama, huruf kecil) — ambil pasar berikutnya sampai dapat 3.
  - Contoh nyata yang kembali saat tes: "Dota 2: Aurora vs PARIVISION - Game 1 Winner"
  - Catatan: `search` di endpoint `/markets` diabaikan — pakai `/public-search?q=...` kalau mau cari.
- Server mem-proxy Gamma supaya app.json whitelist-nya cuma 1 host (server sendiri) dan tidak ada CORS di WebView.

## Checklist submit (DoraHacks, halaman Even Realities)
- [ ] Repo publik GitHub + README (jelaskan setup, apa yang baru sejak 23 Nov)
- [ ] Video demo maks 3 menit, di simulator (naskah di DEMO-SCRIPT.md)
- [ ] Deskripsi singkat: masalah, untuk siapa, cara kerja, track (02 + 01)
- [ ] Maks 5 feature request API (contoh: "Gamma: filter volume24hr server-side", "SDK: kirim teks >500 karakter per container")
- [ ] `.ehpk` opsional (pack: `npx evenhub pack app.json dist -o polypulse.ehpk`)
- [ ] Submit di dorahacks.io/hackathon/even-realities/detail sebelum 29 Nov 23:59 Dubai

## Risiko jujur
- Polymarket Gamma bisa lambat / cache 5 menit — server cache 60 detik, tampilkan "updated HH:MM".
- **Jaringan yang memblokir Gamma (ditemukan 28 Nov 2026, ISP Indosat):** koneksi ke `gamma-api.polymarket.com` dialihkan ke server blokir Indosat (sertifikat `*.ioh.co.id`), sehingga TLS Node.js gagal dengan `ERR_TLS_CERT_ALTNAME_INVALID` — Chrome lolos karena memakai Secure DNS, tapi Node tidak. Server `/api/markets` karena itu mencoba 3 jalur: (1) fetch langsung, (2) resolve IP asli via DNS-over-HTTPS lalu sambung ke IP itu dengan SNI benar, (3) snapshot data terakhir (`server/markets-snapshot.json`, diperbarui 28 Nov 17:01 WIB). Respons selalu menyertakan `src` (`live-direct` / `live-doh` / `snapshot`) dan `updatedAt`, dan layar menampilkan jam update — kalau sumbernya snapshot, layar menulis "(snapshot)". Data snapshot tetap data Polymarket asli, hanya tidak live. `NODE_USE_SYSTEM_CA=1` TIDAK memperbaiki masalah ini (bukan soal kepercayaan CA, tapi nama host sertifikat tidak cocok).
- Even Hub SDK versi berubah cepat — pin versi di package.json, jangan `latest` saat submit.
- Kalau Telegram Bot belum dibuat, v1 tetap bisa submit tanpa Telegram (track 02 saja); Telegram adalah bonus, bukan blocker.
