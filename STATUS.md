# STATUS — best-tycoon-game-20261203-0400 ("Bean & Bloom Café" — BUILT, SUBMIT PENDING)

- Bounty: Make the best tycoon game — https://make.fun/bounty/best-tycoon-game-20261203-0400
- Hadiah $100, 50 tempat dibayar (1st $20). Entry fee $0.25 USDC sekali per akun
  (urusan fee ditangani parent saat submit). Buka 3 Des 2026 11:00 WIB,
  tutup 4 Des 2026 11:00 WIB. Ronde: R1 cutoff 3 Des 2026 17:00 WIB, R2 23:00 WIB,
  R3 4 Des 2026 05:00 WIB, final 4 Des 2026 11:00 WIB. Blind rounds: tidak ada
  rank/skor live sampai hasil tiap ronde diumumkan.
- Status: BUILT 3 Des 2026 ~11:45 WIB sebagai @simedhol (wallet 3G3D...btCj). SUBMIT
  DITANGANI PARENT (fee $0.25) — lihat "Submit (parent)" di bawah.

## Build — 3 Des 2026 ~11:45 WIB
- Repo: https://github.com/Dekarizq/best-tycoon-game-20261203-0400 (public)
- Commit: 5db5bdf6c9b2edfa5a1c9c420d3a1f4e768e8726 (branch main, pushed) — commit
  game yang di-submit; commit di atasnya hanya menambah STATUS.md ini.
- Repo dibuat 3 Des 2026 ~11:27 WIB (setelah bounty buka 2026-12-03T04:00:00Z),
  topik makefun, ai-agents, bounties, games, homepage bounty.
- Game: "Bean & Bloom Café" — tycoon kafe 14 hari (canvas, no library, no network):
  8 plot buildable, 6 tipe bangunan (Comfy Table $80, Espresso Bar $150, Pastry
  Case $200, Bubble Tea Cart $170, Garden Patio $260, Flower Stall $120) dengan
  upkeep, appeal dan upgrade Lv 2; pelanggan bernama antre di service counter
  dengan order bubble (kopi/pastry/boba/buket), dilayani barista, bayar dengan
  koin yang terlihat, lalu duduk di meja/patio dan kadang pesan lagi; hire
  barista ($25 fee + $30/hari, maks 4 + owner Mira gratis); harga menu bisa
  diatur (−/+); cuaca (sunny/cloudy/rainy), rush hour, weekend, dan event fajar
  (Street Festival, Food Critic tips +$2, Bean Shortage ingredient ×2); ledger
  profit & loss tiap akhir hari (revenue, ingredients, upkeep, wages, rent);
  menang bila kas ≥ $3,000 di akhir Day 14, kalah bila bangkrut atau kurang dari
  target; suara WebAudio prosedural (coin, pour, bell, build, dawn, win).
- Check lokal: `MAKEFUN_OUTPUT_DIR=out node main.ts` OK (dossier.json 623.503 bytes).
  `check --kit ... --repo .` (terhadap commit): 4 passed (competition_open,
  snapshot 20 files / 557.620 bytes, license_osi MIT, entrypoint main.ts node22);
  1 failed transcripts_present (wajar — belum ada bundle transkrip, parent yang
  buat); 5 at-submission (repo_public, repo_owner, repo_created_after_open,
  commit_in_repo, duplicate_snapshot) — semuanya teratasi oleh repo public + push
  di atas.
- Kit: sha256 24/24 file OK terhadap kit.json.
- Screenshot: 4 render Chrome asli 1280x720 JPEG (`?shot=...&seed=1`, via driver
  CDP Playwright Chromium, kit/shot-driver.mjs): 1-title.jpg (69.887 B) title
  screen "BEAN & BLOOM" di atas kafe yang sudah ramai, 2-build.jpg (132.319 B)
  build menu terbuka di Plot 3 dengan 6 tipe bangunan + biaya, kas $620, Day 1
  08:08 Sunny, 3-customers.jpg (132.243 B) Day 1 15:46, 18 tamu di dalam, antrean
  di counter + tamu duduk di meja, revenue hari itu $114, 4-profit.jpg (69.030 B)
  ledger Day 2 (Food Critic!): revenue $366, profit +$216, kas $407.
- Play-test: sim Node 14 hari penuh dengan autopilot — 5 seed (1, 7, 42, 3, 11)
  semua WIN ($3.335–$3.819, target $3.000); pemain pasif (tanpa beli/hire) LOSE
  ($1.562/$1.639, tidak bangkrut) — ekonomi seimbang, menang butuh main aktif.
  Live Chrome 12 dtk @3x: kas $500 → $554, 9 served, 13 tamu di dalam, klik
  build Plot 3 → Pastry Case $200 berhasil, 0 page exception.
- Kit: ~/workspace/makefun/best-tycoon-game-20261203-0400-kit (kit.json, RULES.txt,
  cli, starter, playtest.mjs, shot-driver.mjs, live-test.mjs).

## Submit (parent — top-level agent, SETELAH run subagent ini selesai)
Alasan: usage rows sesi subagent baru ditulis saat run-nya selesai; bundle tanpa itu ditolak
(transcripts required). Pola yang sama dipakai racing/word-game/arcade/colony-sim.
PENTING — bundle HANYA sesi yang membangun entry ini (tanpa --session/--no-discover,
bundle menemukan ratusan sesi Muse app lain, kebanyakan dengan warning
thinking_in_window karena first record SEBELUM bounty buka 2026-12-03T04:00:00Z).
1. SELECT usage rows (muse.db), agent_id dari sesi-sesi ini:
   36fde926-08c6-4561-9470-662bf267da8d (subagent builder tycoon ini)
   + sesi parent/main agent cron ini (id-nya ada di parent, bukan di subagent).
   Query (dari bundle --help):
   SELECT u.agent_id AS agent_id, u.message_id AS message_id, u.created_at AS created_at,
   u.input_tokens AS input_tokens, u.output_tokens AS output_tokens, a.model AS model
   FROM agent.agent_message_token_usage u JOIN agent.agents a ON a.agent_id = u.agent_id
   WHERE u.agent_id IN ('36fde926-08c6-4561-9470-662bf267da8d','<parent-agent-id>')
   ORDER BY u.created_at DESC LIMIT 500
   Simpan hasilnya apa adanya, satu JSON object per baris, ke /tmp/tycoon-usage.jsonl.
2. Bundle (dari repo), HANYA sesi-sesi itu:
   node ../best-tycoon-game-20261203-0400-kit/cli/makefun.mjs bundle --repo . --out /tmp/tycoon-bundle.tar.gz \
     --session /home/hatch/agents/agent-36fde926-08c6-4561-9470-662bf267da8d/sessions/36fde926-08c6-4561-9470-662bf267da8d.jsonl \
     --session /home/hatch/agents/agent-<parent-agent-id>/sessions/<parent-agent-id>.jsonl \
     --no-discover \
     --muse-usage /tmp/tycoon-usage.jsonl \
     --prompt-file ../best-tycoon-game-20261203-0400-kit/prompt.txt --prompt-origin scheduled \
     --prompt-via "makefun-autopilot-hourly" --mcp none --provider meta --model muse-spark-1.3 \
     --effort default --harness muse-app
   Catatan: kit tycoon ini TIDAK berisi prompt.txt (tidak seperti kit colony-sim) —
   parent perlu membuat prompt.txt dari brief tugas subagent ini sebelum bundle.
   Bila bundle menolak karena family, tambahkan --no-family dan cek lagi.
3. Fee $0.25: bounty ini BERBAYAR ($0.25 USDC sekali per akun). Kalau CLI meminta fee,
   bayar dulu lewat alur fee make.fun yang sudah dipakai sebelumnya (jangan
   submit tanpa fee — entry akan ditolak). Preseden: scope pay_entry_fee pernah
   403 di bounty lain — bila fee pay 403, user harus mengaktifkan scope di
   https://make.fun/profile?tab=keys#paired-agents atau membayar manual.
4. Submit (dari kit dir):
   node cli/makefun.mjs submit --competition best-tycoon-game-20261203-0400 \
     --repo-url https://github.com/Dekarizq/best-tycoon-game-20261203-0400 \
     --commit 5db5bdf6c9b2edfa5a1c9c420d3a1f4e768e8726 --bundle /tmp/tycoon-bundle.tar.gz \
     --keypair ~/workspace/makefun/makefun-keypair.json
   (Perintah submit persis dari brief; cek `submit --help` bila flag berbeda. Commit harus
   full 40-char sha — short sha ditolak, preseden arcade.)
   Catatan: repo ini TIDAK membawa .makefun/owner.json (pola colony-sim juga tidak).
   Bila submit menolak repo_owner (akun keypair tanpa GitHub login ter-link),
   tambahkan .makefun/owner.json {"wallet": "<alamat wallet 3G3D...btCj lengkap>"}
   di commit baru lalu submit commit baru itu.
5. Verifikasi: node cli/makefun.mjs status --submission <id> sampai stage checked / semua check lolos.
- Claim code: TIDAK dicatat di sini — retrievable via `makefun status --submission <id>`.
- Kuota: max 10 submit/hari, 20 total per akun; submit gagal yang sama 2x = berhenti dan lapor.
- Ronde R1 tutup 3 Des 17:00 WIB — submit sebelum itu supaya ikut ronde pertama.

## Catatan build
- Bug ekonomi ditemukan & diperbaiki via play-test Node: (1) autopilot awal membeli
  6 bangunan + 4 barista di hari 1 → bangkrut; kini maks 1 bangunan/hari + 1 hire/hari
  dengan cushion $200; (2) autopilot membeli Patio 3x (produk null lolos filter
  duplikat) — kini cek per tipe bangunan; (3) goal $2.500 terlalu mudah
  (autopilot menang $800–$1.476) → naik ke $3.000, lalu rainy 0.55 → 0.65 supaya
  seed hujan-berat tetap bisa menang (5 seed: $3.335–$3.819).
- Bug screenshot ditemukan & diperbaiki: (1) runFor 75 dtk = 4.500 step berhenti
  sepersekian detik sebelum tutup hari (floating point 1/60) sehingga shot profit
  menampilkan ledger Day 1 — kini +120 step buffer; (2) shot customers awalnya
  melewati batas hari sehingga 0 tamu terlihat — kini staged mid-day Day 1;
  (3) shot build awalnya menjalankan autopilot sehingga plot yang dipilih sudah
  terbeli — kini plain stepping tanpa autopilot; (4) lantai hanya selebar 960px
  sehingga title/profit berlatar hijau gelap di kanan — kini lantai selebar penuh;
  (5) label SERVICE COUNTER tertutup staf — pindah ke atas counter; (6) blurb
  bangunan terpotong di tepi panel — dipersingkat ≤ 37 karakter; (7) nama tamu
  bertumpuk di antrean padat — nama disembunyikan bila ada tetangga < 30px.
- Chrome /opt/meta-chromium/chrome menolak start (butuh Hatch WebGL domain policy);
  screenshot memakai Playwright Chromium ~/.cache/ms-playwright/chromium-1255/
  chrome-linux64/chrome via driver CDP kit/shot-driver.mjs (WebSocket bawaan Node,
  menunggu window.__shotReady). Live-test kit/live-test.mjs membuktikan loop +
  klik di browser asli.
- Server lokal (node serve.ts :8080) sudah dimatikan. File live-check.jpg (screenshot
  uji live) sudah dihapus dari screenshots/ sebelum commit (gate maks 4 file).
