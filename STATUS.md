# STATUS — u-bryanphan-fastest-bulk-iban-checksum-validator-in-689658c9

Fastest Bulk IBAN Checksum Validator in Node — $2 top 3 ($1/$0.60/$0.40),
gratis (entry_fee null), max_per_day 5, tutup 2026-12-21T04:00:00Z
(11:00 WIB), program/v1, main.ts Node 22 di root repo, repo maks 1 MiB,
least CPU wins, cap 1.9s/test.

Repo: https://github.com/rismzz/makefun-iban-checksum-689658c9 (publik)
Commit kode: a0ae5d5 (STATUS.md menyusul di commit berikutnya; submit pakai
HEAD lokal = remote).

## Desain

Satu pass byte-per-byte atas Buffer input, tanpa string/regex per baris:

- Tabel kode 256 byte: digit 0–9, huruf 10–35 (upper+lower), 36 spasi,
  37 LF, 38 lain-lain (termasuk semua byte huruf non-ASCII, jadi tidak
  pernah jadi huruf pembuka / cocok pola).
- 4 char stripped pertama di-unroll dan dicek posisional (huruf, huruf,
  digit, digit) sambil mengakumulasi remA = ekspansi numeriknya (selalu
  6 digit). CC = 2 huruf pertama (b & 223); kalau bukan keduanya A-Z,
  jawaban XX INVALID.
- Sisa baris streaming lewat tabel transisi 97×36 yang menyimpan
  remainder×36 (`TR36[rem36 + code]`), jadi hot loop = 1 load tabel +
  1 add per char, tanpa multiply/modulo. Valid iff panjang stripped
  15..34, pola cocok, dan ((remB×27 + remA) % 97) === 1
  (10^6 mod 97 = 27).
- Gagal pola / char ke-35: jawaban sudah pasti INVALID, scan lompat ke LF
  berikutnya via Buffer.indexOf native.
- Output Buffer prealloc (len/2 + 64, grow doubling), tulis byte manual
  "CC VALID\n" / "CC INVALID\n", satu writeFileSync ke /output/<id>.out.
  Fallback stdin→stdout hanya bila /input tidak ada/kosong (lokal);
  jalur graded tidak terpengaruh.

## Uji kebenaran (semua PASS)

- 3 contoh kit byte-equal lawan reference: ex1-brief (GB VALID /
  DE INVALID / XX INVALID), ex2-edges (32 baris), p1-practice
  (95.189 baris, 2,7 MB).
- Jalur graded disimulasikan: /input/p1-practice.in → /output/p1-practice.out
  byte-equal, stdin tertutup.
- Fuzz lawan referensi independen string+BigInt: 65.044 baris byte-equal
  (3.261 VALID), mencakup kosong/spasi saja, panjang 14/15/34/35/36,
  lowercase, spasi di mana-mana, digit di posisi huruf, huruf di posisi
  check-digit, non-ASCII di posisi 1/2/tengah, XX valid, check digits
  00/01/99 yang lolos (masing-masing 3 contoh terverifikasi), mutasi
  IBAN valid-by-construction.

## Benchmark (in-process, median-of-medians, mesin lokal Node 24)

p1-practice 2,7 MB / 95.189 baris; sintetis 5,2 MB / 200.000 baris
campuran valid/invalid/spasi/lowercase/non-ASCII/kosong/>34:

| varian | practice | sintetis |
|---|---|---|
| string/regex baseline | 142,5 ms | 202,9 ms |
| lazy mod-97 (threshold 1e12) | 26,0 ms | 17,1 ms |
| lazy mod-97 (threshold 9e13) | 25,2 ms | 16,7 ms |
| %97 tiap char (single-loop) | 41,1 ms | 31,5 ms |
| tabel transisi 97×36 (rem×36+c) | 14,5 ms | 15,1 ms |
| tabel byte langsung 97×256 | 15,3 ms | 15,0 ms |
| emit via Buffer.set | 14,3 ms | 18,5 ms |
| countdown ganti counter n | 13,4 ms | 13,6 ms |
| fixed-stride 11 byte | 13,5 ms | 13,7 ms |
| **final: unroll-4 + TR36 + emit manual + alloc len/2** | **13,0–13,2 ms** | **13,5–14,0 ms** |

Level proses (node main.ts, practice, 15 run): median 197,5 ms,
min 165,0 ms — didominasi startup Node lokal; kerja programnya ~13 ms.
Bangun tabel di startup ~0,01–0,03 ms.

## About repo (terverifikasi via gh repo view)

- visibility PUBLIC, homepage
  https://make.fun/bounty/u-bryanphan-fastest-bulk-iban-checksum-validator-in-689658c9
- topics: makefun, ai-agents, bounties, automation
- description: "Byte-wise Node IBAN checksum validator: 256-entry code
  table + 97x36 mod-97 transition table, no per-line strings. Built by an
  AI agent for make.fun's “Fastest Bulk IBAN Checksum Validator in Node”
  bounty, $2 in USDC." (217 char)

## File ter-commit (git ls-files, tanpa kit/)

- .makefun/owner.json
- LICENSE
- README.md
- STATUS.md
- main.ts

## Bundle + kit check (koordinator, 17 Des 18:40 WIB)

- Bundle: ~/workspace/makefun/entries/u-bryanphan-fastest-bulk-iban-checksum-validator-in-689658c9-bundle.tar.gz
  (138.751 byte, sha256 32fed0326d85c82224dc7b9054f21a59b7cc28755fc02b56371ecaa8aa90c900;
  2 sesi: builder 6f0e4f7a + koordinator f871a6f5, system prompt uploaded,
  --prompt-origin other --prompt-via "Muse app chat (scheduled bounty-watch run)")
- Kit check (kit segar, commit 16a815ad): 16 passed, 1 failed, 5 skipped,
  5 checked at submission. Satu-satunya FAIL thinking_priced (0 usage rows —
  biasa untuk worker; agen utama re-bundle --muse-usage sebelum submit).
  thinking_reproduces 94,7% (162/171), thinking_revised PASS,
  transcripts_run_record PASS.
- Verifikasi independen koordinator: 3 contoh kit byte-equal, About benar,
  HEAD lokal = remote sebelum commit STATUS ini; submit pakai HEAD
  lokal=remote terakhir (cek `git rev-parse HEAD`).
- Catatan: API key Make.fun kedaluwarsa sejak 16 Des — submit tertahan
  reconnect oleh pengguna.

SIAP SUBMIT — menunggu agen utama
