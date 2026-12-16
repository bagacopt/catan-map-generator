// Packing numbers into short codes. Every value is written with its own range
// (a mixed-radix number held in a BigInt), and the order of pieces on the board
// is written as one rank among all orders of the same pieces. The result is
// shown in base 62 (0-9, a-z, A-Z), so codes are case-sensitive.

const B62 = '0123456789abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ';

const factCache = [1n];
function fact(n) {
  for (let i = factCache.length; i <= n; i++) factCache[i] = factCache[i - 1] * BigInt(i);
  return factCache[n];
}
function multinomial(counts) {
  let r = fact(counts.reduce((a, b) => a + b, 0));
  for (const c of counts) r /= fact(c);
  return r;
}

export class Writer {
  constructor() {
    this.parts = [];
  }
  // A whole number v with 0 <= v < radix.
  push(v, radix) {
    const r = BigInt(radix);
    const x = BigInt(v);
    if (x < 0n || x >= r) throw new RangeError(`value ${v} out of range ${radix}`);
    if (r > 1n) this.parts.push([x, r]);
  }
  // A sequence of symbols 0..k-1 whose counts the reader already knows.
  pushOrder(seq, counts) {
    const c = counts.slice();
    let total = multinomial(c);
    const all = total;
    let rank = 0n;
    for (let pos = 0; pos < seq.length; pos++) {
      const n = BigInt(seq.length - pos);
      const s = seq[pos];
      for (let t = 0; t < s; t++) if (c[t] > 0) rank += (total * BigInt(c[t])) / n;
      total = (total * BigInt(c[s])) / n;
      c[s]--;
    }
    this.push(rank, all);
  }
  toString() {
    let n = 0n;
    for (let i = this.parts.length - 1; i >= 0; i--) n = n * this.parts[i][1] + this.parts[i][0];
    let s = '';
    do {
      s = B62[Number(n % 62n)] + s;
      n /= 62n;
    } while (n > 0n);
    return s;
  }
}

export class Reader {
  constructor(str) {
    let n = 0n;
    for (const ch of str) {
      const d = B62.indexOf(ch);
      if (d < 0) throw new Error('bad character');
      n = n * 62n + BigInt(d);
    }
    this.n = n;
  }
  pull(radix) {
    const r = BigInt(radix);
    if (r <= 1n) return 0;
    const v = this.n % r;
    this.n /= r;
    return Number(v);
  }
  pullBig(r) {
    if (r <= 1n) return 0n;
    const v = this.n % r;
    this.n /= r;
    return v;
  }
  pullOrder(counts) {
    const c = counts.slice();
    const len = c.reduce((a, b) => a + b, 0);
    let total = multinomial(c);
    let rank = this.pullBig(total);
    const seq = [];
    for (let pos = 0; pos < len; pos++) {
      const n = BigInt(len - pos);
      for (let t = 0; t < c.length; t++) {
        if (!c[t]) continue;
        const block = (total * BigInt(c[t])) / n;
        if (rank < block) {
          seq.push(t);
          total = block;
          c[t]--;
          break;
        }
        rank -= block;
      }
    }
    return seq;
  }
  // Nothing may be left over: a typo would otherwise decode to a wrong map.
  done() {
    return this.n === 0n;
  }
}

export const isPacked = (s) => /^[0-9a-zA-Z]+$/.test(s);
