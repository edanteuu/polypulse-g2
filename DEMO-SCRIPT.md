# Naskah video demo — maks 3 menit (rekam di simulator)

**0:00–0:20 — Masalah (tampilkan kacamata/simulator kosong, lalu PolyPulse)**
"Trader dan peneliti prediksi cek odds berkali-kali sehari, tapi harus buka HP. PolyPulse menampilkan 3 pasar Polymarket paling ramai, sekilas di kacamata G2."

**0:20–1:20 — Demo inti (rekam simulator, jangan potong)**
1. Layar 1 muncul: pertanyaan pasar + outcome teratas dan % + Vol 24h.
2. Tap sekali → pasar 2. Tap sekali → pasar 3.
3. Double-tap di pasar 3 → "watchlist" — tunjukkan pesan Telegram masuk di HP (bot PolyPulse). Catatan: langkah ini butuh bot Telegram sudah dibuat (lihat server/.env.example); kalau bot belum ada, lewati langkah ini dan sebutkan watchlist sebagai rencana.
4. Sebutkan: "Data nyata dari Polymarket Gamma API, tanpa API key, tanpa dana, read-only."

**1:20–2:20 — Kenapa ini G2, bukan aplikasi HP**
- 576×288, monokrom, 3 baris, angka besar.
- Satu tap = satu aksi. Tidak ada dashboard.
- Backend kecil mem-proxy Gamma supaya app.json cuma whitelist 1 host.

**2:20–3:00 — Penutup + track**
"Track: Crypto & DeFi (Polymarket) + Messaging & News (Telegram digest). Solo, dibangun 28–29 November 2026 dengan Even Hub simulator, tanpa kacamata."
Tampilkan repo GitHub + halaman DoraHacks di akhir (3 detik, diam).
