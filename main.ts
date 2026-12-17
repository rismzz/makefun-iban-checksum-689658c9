import { readFileSync, writeFileSync, readdirSync } from 'node:fs';

// Fastest bulk IBAN checksum validator (Node 22, program/v1).
//
// Per line: strip spaces, uppercase, the first two characters must be A-Z
// (else "XX INVALID"); VALID iff the stripped length is 15..34, it matches
// /^[A-Z]{2}\d{2}[A-Z0-9]+$/, and moving the first 4 characters to the end
// and expanding A-Z to 10..35 gives an integer congruent to 1 mod 97.
// No country/length table: XX can be VALID, check digits 00/01/99 can pass.
//
// Design: one pass over the input Buffer, byte by byte, no per-line strings
// or regex. A 256-entry code table maps each byte to its checksum value
// (digits 0..9, letters 10..35 in either case), 36 for space, 37 for LF and
// 38 for anything else (punctuation and every byte of a non-ASCII letter,
// which can therefore never be a leading letter or match the pattern).
// The first four stripped characters are unrolled and checked positionally
// (letter, letter, digit, digit) while accumulating remA, their numeric
// expansion (always 6 digits). The rest streams through a 97x36 transition table
// holding remainder*36, so the hot loop is one table load and one add per
// character with no multiply and no modulo. The line is VALID iff
// ((remB * 27 + remA) % 97) === 1, because the moved block contributes
// remA after the rest shifted by 10^6, and 10^6 mod 97 = 27.
// A pattern failure or a 35th stripped character ends the line early: the
// answer is already INVALID, so the scan jumps to the next LF with the
// native Buffer.indexOf. Output goes into a preallocated Buffer with manual
// byte writes and a single writeFileSync.

const T = new Uint8Array(256).fill(38);
for (let i = 0; i < 10; i++) T[48 + i] = i;
for (let i = 0; i < 26; i++) { T[65 + i] = 10 + i; T[97 + i] = 10 + i; }
T[32] = 36; // space
T[10] = 37; // LF

// TR36[rem * 36 + code] = (next remainder) * 36, for code 0..35.
const TR36 = new Uint16Array(97 * 36);
for (let r = 0; r < 97; r++)
  for (let c = 0; c < 36; c++)
    TR36[r * 36 + c] = (c < 10 ? (r * 10 + c) % 97 : (r * 100 + c) % 97) * 36;

let id;
try { id = readdirSync('/input')[0]; } catch { id = undefined; }
const buf = id ? readFileSync('/input/' + id) : readFileSync(0);
const len = buf.length;

let out = Buffer.allocUnsafe((len >> 1) + 64);
let o = 0;
let i = 0;
while (i < len) {
  // bad: 0 = pattern ok so far, 2 = answer is XX INVALID (the first two
  // stripped characters are not both A-Z), 3 = CC known but INVALID.
  // Each unrolled step skips spaces, then consumes one character; running
  // into the LF or an invalid byte fails that position the same way.
  let n = 4, cc0 = 88, cc1 = 88, bad = 0, remA = 0, rem36 = 0, j = i, b, c;
  do { b = buf[j++]; } while (b === 32);
  c = T[b];
  if (c >= 10 && c < 36) { cc0 = b & 223; remA = c; } else bad = 2;
  if (!bad) {
    do { b = buf[j++]; } while (b === 32);
    c = T[b];
    if (c >= 10 && c < 36) { cc1 = b & 223; remA = remA * 100 + c; } else bad = 2;
  }
  if (!bad) {
    do { b = buf[j++]; } while (b === 32);
    c = T[b];
    if (c < 10) remA = remA * 10 + c; else bad = 3;
  }
  if (!bad) {
    do { b = buf[j++]; } while (b === 32);
    c = T[b];
    if (c < 10) remA = remA * 10 + c; else bad = 3;
  }
  if (!bad) {
    while (true) {
      c = T[buf[j]];
      if (c < 36) { j++; n++; rem36 = TR36[rem36 + c]; if (n === 35) { bad = 3; break; } }
      else if (c === 36) j++;
      else { if (c === 38) bad = 3; break; }
    }
  }
  if (o + 11 > out.length) {
    const nb = Buffer.allocUnsafe(out.length * 2 + 64);
    out.copy(nb);
    out = nb;
  }
  // bad === 0 implies n <= 34 (a 35th character sets bad = 3).
  const ok = bad === 0 && n >= 15 && ((rem36 / 36) * 27 + remA) % 97 === 1;
  out[o] = bad === 2 ? 88 : cc0;
  out[o + 1] = bad === 2 ? 88 : cc1;
  if (ok) {
    out[o + 2] = 32; out[o + 3] = 86; out[o + 4] = 65; out[o + 5] = 76;
    out[o + 6] = 73; out[o + 7] = 68; out[o + 8] = 10; o += 9; // " VALID\n"
  } else {
    out[o + 2] = 32; out[o + 3] = 73; out[o + 4] = 78; out[o + 5] = 86;
    out[o + 6] = 65; out[o + 7] = 76; out[o + 8] = 73; out[o + 9] = 68;
    out[o + 10] = 10; o += 11; // " INVALID\n"
  }
  // Advance past this line: the rest loop stops on the LF, an unrolled step
  // may have consumed it, anything else skips to it natively.
  if (bad === 0) i = j + 1;
  else if (buf[j - 1] === 10) i = j;
  else if (bad === 3 && buf[j] === 10) i = j + 1;
  else { const k = buf.indexOf(10, j); i = k < 0 ? len : k + 1; }
}

if (id) writeFileSync('/output/' + id.slice(0, -3) + '.out', out.subarray(0, o));
else writeFileSync(1, out.subarray(0, o));
