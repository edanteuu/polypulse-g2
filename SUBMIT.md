# PolyPulse — draf submit DoraHacks (Heads Up)

Siapkan ini saat submit di https://dorahacks.io/hackathon/even-realities/detail
sebelum Sabtu 29 Nov 2026 23:59 Dubai = Minggu 30 Nov 02:59 WIB.

## Deskripsi singkat (untuk form submit)

**Problem:** Trader dan peneliti prediction market mengecek odds berkali-kali
sehari, tapi harus membuka HP setiap kali.

**Who:** Trader dan peneliti prediction market (termasuk peneliti Delphi /
prediction-market evidence) yang butuh cek odds sekilas tanpa HP.

**How it works:** PolyPulse menampilkan 3 pasar Polymarket paling ramai
(volume 24 jam) di kacamata G2, satu layar satu hal: pertanyaan, outcome
teratas + persentasenya, volume 24 jam. Tap = pasar berikutnya. Double-tap =
simpan pasar itu ke watchlist, dan ringkasan dikirim ke Telegram pengguna
via bot. Data nyata dari Polymarket Gamma API (publik, tanpa API key),
di-proxy lewat server kecil supaya app hanya whitelist 1 host. Read-only:
tidak ada dana, tidak ada order, tidak ada API key di dalam app.

**Track:** 02 Crypto & DeFi (utama, Polymarket) + 01 Messaging & News
(Telegram digest — sekaligus mengejar Best Telegram $1.000).

**Built:** Solo, 28–29 November 2026, dengan Even Hub simulator, tanpa
kacamata fisik. Yang sudah ada sebelum 23 Nov: tidak ada bagian dari app ini;
yang dipakai dari luar: Even Hub SDK, Vite, TypeScript (open-source).

**Jujur soal suara:** v1 belum ada speech-to-text. Aksi dilakukan dengan tap
+ digest Telegram. STT via Whisper di server dicantumkan sebagai rencana,
bukan sebagai fitur yang sudah jalan.

## 5 feature request API (maksimal 5)

1. Even Hub SDK: dokumentasikan dengan jelas beda event tap — CLICK (0),
   SCROLL_TOP (1), SCROLL_BOTTOM (2), DOUBLE_CLICK (3). Saat ini hanya bisa
   ditemukan di file .d.ts, bukan di docs.
2. SDK: izinkan text container lebih panjang dari ~500 karakter, atau
   scroll multi-halaman dalam satu container, supaya satu pasar yang
   pertanyaannya panjang tetap terbaca tanpa potong manual.
3. Simulator: mode headless/CI + tap event yang bisa di-script (tanpa klik
   GUI) supaya interaksi bisa dites otomatis.
4. Polymarket Gamma API: filter server-side untuk volume24hr dan rentang
   harga outcome — saat ini harus ambil 100 baris lalu filter di sisi server
   kami.
5. Even Hub: cara resmi untuk .ehpk dev build yang memanggil backend lokal
   (misalnya tunnel yang diizinkan), karena saat ini .ehpk masih menunjuk
   http://localhost:3001 yang hanya jalan di PC yang sama dengan simulator.

## Checklist submit

- [ ] Repo publik GitHub (nama: polypulse-g2) + README + LICENSE MIT +
      .gitignore — JANGAN commit node_modules/, dist/, server/.env
- [ ] Video demo maks 3 menit di simulator (naskah: DEMO-SCRIPT.md)
- [ ] Deskripsi singkat di atas (problem, siapa, cara kerja, track)
- [ ] 5 feature request di atas
- [ ] (Opsional) .ehpk — catatan: paket final butuh backend yang di-deploy,
      bukan localhost; demo di simulator PC yang sama tidak masalah
- [ ] Submit sebelum 29 Nov 23:59 Dubai
