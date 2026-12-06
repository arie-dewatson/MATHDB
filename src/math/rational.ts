/**
 * Exact BigInt Rational, Outward Interval, Q(sqrt(3)) Field, and Polynomial/Sturm Engine.
 * Implements Book 2 Manuscripts 3–7 exact algebraic and interval certification primitives.
 */

export function absBigInt(x: bigint): bigint {
  return x < 0n ? -x : x;
}

export function gcdBigInt(a: bigint, b: bigint): bigint {
  let x = absBigInt(a);
  let y = absBigInt(b);
  while (y !== 0n) {
    const t = x % y;
    x = y;
    y = t;
  }
  return x === 0n ? 1n : x;
}

export function lcmBigInt(a: bigint, b: bigint): bigint {
  if (a === 0n || b === 0n) return 0n;
  return (absBigInt(a) / gcdBigInt(a, b)) * absBigInt(b);
}

/**
 * Exact integer square root: returns floor(sqrt(n)) for n >= 0n.
 * Guarantees r^2 <= n < (r + 1)^2.
 */
export function isqrt(n: bigint): bigint {
  if (n < 0n) {
    throw new Error('isqrt requires non-negative integer');
  }
  if (n < 2n) return n;
  // Initial estimate via bit-length
  const bitLen = BigInt(n.toString(2).length);
  let x = 1n << ((bitLen + 1n) >> 1n);
  while (true) {
    const y = (x + n / x) >> 1n;
    if (y >= x) break;
    x = y;
  }
  while ((x + 1n) * (x + 1n) <= n) x += 1n;
  while (x * x > n) x -= 1n;
  return x;
}

export class Q {
  readonly n: bigint;
  readonly d: bigint;

  constructor(n: bigint, d: bigint = 1n) {
    if (d === 0n) {
      throw new Error('Zero denominator in Q');
    }
    if (n === 0n) {
      this.n = 0n;
      this.d = 1n;
      return;
    }
    const sign = d < 0n ? -1n : 1n;
    const sn = n * sign;
    const sd = d * sign;
    const g = gcdBigInt(sn, sd);
    this.n = sn / g;
    this.d = sd / g;
  }

  static readonly ZERO = new Q(0n, 1n);
  static readonly ONE = new Q(1n, 1n);
  static readonly HALF = new Q(1n, 2n);

  static of(n: number | bigint, d: number | bigint = 1n): Q {
    return new Q(BigInt(n), BigInt(d));
  }

  static fromDecimal(str: string): Q {
    const trimmed = str.trim();
    if (!trimmed) return Q.ZERO;
    if (trimmed.includes('/')) {
      const [num, den] = trimmed.split('/');
      return new Q(BigInt(num.trim()), BigInt(den.trim()));
    }
    const neg = trimmed.startsWith('-');
    const clean = neg || trimmed.startsWith('+') ? trimmed.slice(1) : trimmed;
    const parts = clean.split('.');
    if (parts.length === 1) {
      const val = BigInt(parts[0] || '0');
      return new Q(neg ? -val : val, 1n);
    }
    const intPart = parts[0] || '0';
    const fracPart = parts[1] || '';
    const scale = 10n ** BigInt(fracPart.length);
    const num = BigInt(intPart) * scale + BigInt(fracPart || '0');
    return new Q(neg ? -num : num, scale);
  }

  isZero(): boolean {
    return this.n === 0n;
  }

  sign(): -1 | 0 | 1 {
    if (this.n > 0n) return 1;
    if (this.n < 0n) return -1;
    return 0;
  }

  neg(): Q {
    return new Q(-this.n, this.d);
  }

  abs(): Q {
    return this.n < 0n ? new Q(-this.n, this.d) : this;
  }

  add(o: Q): Q {
    return new Q(this.n * o.d + o.n * this.d, this.d * o.d);
  }

  sub(o: Q): Q {
    return new Q(this.n * o.d - o.n * this.d, this.d * o.d);
  }

  mul(o: Q): Q {
    return new Q(this.n * o.n, this.d * o.d);
  }

  div(o: Q): Q {
    if (o.n === 0n) throw new Error('Division by zero in Q');
    return new Q(this.n * o.d, this.d * o.n);
  }

  inv(): Q {
    if (this.n === 0n) throw new Error('Inverse of zero in Q');
    return new Q(this.d, this.n);
  }

  pow(exp: number): Q {
    if (exp === 0) return Q.ONE;
    if (exp < 0) return this.inv().pow(-exp);
    let base: Q = this;
    let res = Q.ONE;
    let e = exp;
    while (e > 0) {
      if (e & 1) res = res.mul(base);
      e >>= 1;
      if (e > 0) base = base.mul(base);
    }
    return res;
  }

  cmp(o: Q): -1 | 0 | 1 {
    const diff = this.n * o.d - o.n * this.d;
    if (diff > 0n) return 1;
    if (diff < 0n) return -1;
    return 0;
  }

  eq(o: Q): boolean {
    return this.n === o.n && this.d === o.d;
  }

  lt(o: Q): boolean {
    return this.cmp(o) < 0;
  }

  le(o: Q): boolean {
    return this.cmp(o) <= 0;
  }

  gt(o: Q): boolean {
    return this.cmp(o) > 0;
  }

  ge(o: Q): boolean {
    return this.cmp(o) >= 0;
  }

  static min(a: Q, b: Q): Q {
    return a.le(b) ? a : b;
  }

  static max(a: Q, b: Q): Q {
    return a.ge(b) ? a : b;
  }

  toNumber(): number {
    // Convert large BigInt rationals safely using bit-length scaling
    if (this.n === 0n) return 0;
    const neg = this.n < 0n;
    const an = neg ? -this.n : this.n;
    const nBits = an.toString(2).length;
    const dBits = this.d.toString(2).length;
    if (nBits <= 53 && dBits <= 53) {
      return Number(this.n) / Number(this.d);
    }
    const shift = 60;
    const scaled = (an << BigInt(shift)) / this.d;
    const val = Number(scaled) / 2 ** shift;
    return neg ? -val : val;
  }

  toDecimal(digits: number = 10): string {
    if (this.n === 0n) return '0';
    const neg = this.n < 0n;
    const an = neg ? -this.n : this.n;
    const scale = 10n ** BigInt(digits);
    const scaled = (an * scale + this.d / 2n) / this.d;
    const intPart = scaled / scale;
    const fracPart = (scaled % scale).toString().padStart(digits, '0');
    return `${neg ? '-' : ''}${intPart.toString()}.${fracPart}`;
  }

  toString(): string {
    return this.d === 1n ? this.n.toString() : `${this.n.toString()}/${this.d.toString()}`;
  }
}

/**
 * Rigorous outward rational interval [lo, hi].
 * Guarantees true value is strictly contained in [lo, hi] across all operations.
 */
export class Interval {
  readonly lo: Q;
  readonly hi: Q;

  constructor(lo: Q, hi: Q) {
    if (lo.gt(hi)) {
      throw new Error(`Invalid interval: ${lo.toString()} > ${hi.toString()}`);
    }
    this.lo = lo;
    this.hi = hi;
  }

  static point(val: Q): Interval {
    return new Interval(val, val);
  }

  add(o: Interval): Interval {
    return new Interval(this.lo.add(o.lo), this.hi.add(o.hi));
  }

  sub(o: Interval): Interval {
    return new Interval(this.lo.sub(o.hi), this.hi.sub(o.lo));
  }

  neg(): Interval {
    return new Interval(this.hi.neg(), this.lo.neg());
  }

  mul(o: Interval): Interval {
    const p1 = this.lo.mul(o.lo);
    const p2 = this.lo.mul(o.hi);
    const p3 = this.hi.mul(o.lo);
    const p4 = this.hi.mul(o.hi);
    return new Interval(
      Q.min(Q.min(p1, p2), Q.min(p3, p4)),
      Q.max(Q.max(p1, p2), Q.max(p3, p4))
    );
  }

  sqr(): Interval {
    const l2 = this.lo.mul(this.lo);
    const h2 = this.hi.mul(this.hi);
    if (this.lo.ge(Q.ZERO) || this.hi.le(Q.ZERO)) {
      return new Interval(Q.min(l2, h2), Q.max(l2, h2));
    }
    return new Interval(Q.ZERO, Q.max(l2, h2));
  }

  div(o: Interval): Interval {
    if (o.lo.le(Q.ZERO) && o.hi.ge(Q.ZERO)) {
      throw new Error('Interval division by zero-containing interval');
    }
    const invO = new Interval(o.hi.inv(), o.lo.inv());
    return this.mul(invO);
  }

  /**
   * Outward rational square root enclosure using exact BigInt isqrt
   * at binary scale 2^(2*precBits).
   */
  sqrt(precBits: number = 48): Interval {
    if (this.lo.lt(Q.ZERO)) {
      throw new Error('Interval sqrt of negative lower bound');
    }
    const scalePow = BigInt(precBits);
    const scale = 1n << scalePow;
    const scaleSq = scale * scale;

    const loNum = (this.lo.n * scaleSq) / this.lo.d;
    const loRoot = isqrt(loNum);
    const loOut = new Q(loRoot, scale);

    // Ceiling of hi * scaleSq
    const hiNum = (this.hi.n * scaleSq + this.hi.d - 1n) / this.hi.d;
    const hiRootFloor = isqrt(hiNum);
    const hiRootCeil = hiRootFloor * hiRootFloor === hiNum ? hiRootFloor : hiRootFloor + 1n;
    const hiOut = new Q(hiRootCeil, scale);

    return new Interval(loOut, hiOut);
  }

  width(): Q {
    return this.hi.sub(this.lo);
  }

  contains(x: Q): boolean {
    return this.lo.le(x) && x.le(this.hi);
  }

  toNumberBounds(): [number, number] {
    return [this.lo.toNumber(), this.hi.toNumber()];
  }
}

/**
 * Exact quadratic field element a + b*sqrt(3) over Q.
 * Used for tetrahedral vertex distances and M7 exact rational certificates.
 */
export class QSqrt3 {
  readonly a: Q;
  readonly b: Q;

  constructor(a: Q, b: Q = Q.ZERO) {
    this.a = a;
    this.b = b;
  }

  static of(a: Q, b: Q = Q.ZERO): QSqrt3 {
    return new QSqrt3(a, b);
  }

  static readonly ZERO = new QSqrt3(Q.ZERO, Q.ZERO);
  static readonly ONE = new QSqrt3(Q.ONE, Q.ZERO);
  static readonly SQRT3 = new QSqrt3(Q.ZERO, Q.ONE);

  add(o: QSqrt3): QSqrt3 {
    return new QSqrt3(this.a.add(o.a), this.b.add(o.b));
  }

  sub(o: QSqrt3): QSqrt3 {
    return new QSqrt3(this.a.sub(o.a), this.b.sub(o.b));
  }

  neg(): QSqrt3 {
    return new QSqrt3(this.a.neg(), this.b.neg());
  }

  mul(o: QSqrt3): QSqrt3 {
    // (a1 + b1*sqrt(3))(a2 + b2*sqrt(3)) = (a1*a2 + 3*b1*b2) + (a1*b2 + a2*b1)*sqrt(3)
    return new QSqrt3(
      this.a.mul(o.a).add(this.b.mul(o.b).mul(Q.of(3))),
      this.a.mul(o.b).add(o.a.mul(this.b))
    );
  }

  inv(): QSqrt3 {
    const norm = this.a.mul(this.a).sub(this.b.mul(this.b).mul(Q.of(3)));
    if (norm.isZero()) throw new Error('Division by zero in Q(sqrt(3))');
    return new QSqrt3(this.a.div(norm), this.b.neg().div(norm));
  }

  div(o: QSqrt3): QSqrt3 {
    return this.mul(o.inv());
  }

  /**
   * Exact sign determination in Q(sqrt(3)) without floating point.
   */
  sign(): -1 | 0 | 1 {
    if (this.a.isZero() && this.b.isZero()) return 0;
    const sa = this.a.sign();
    const sb = this.b.sign();
    if (sb === 0) return sa;
    if (sa === 0) return sb;
    if (sa === sb) return sa;
    // Compare a^2 vs 3*b^2
    const a2 = this.a.mul(this.a);
    const b2x3 = this.b.mul(this.b).mul(Q.of(3));
    const diff = a2.cmp(b2x3);
    if (diff > 0) return sa;
    return sb;
  }

  cmp(o: QSqrt3): -1 | 0 | 1 {
    return this.sub(o).sign();
  }

  toInterval(precBits: number = 48): Interval {
    const sqrt3Iv = Interval.point(Q.of(3)).sqrt(precBits);
    const aIv = Interval.point(this.a);
    const bIv = Interval.point(this.b);
    return aIv.add(bIv.mul(sqrt3Iv));
  }

  toNumber(): number {
    return this.a.toNumber() + this.b.toNumber() * Math.sqrt(3);
  }

  toString(): string {
    if (this.b.isZero()) return this.a.toString();
    if (this.a.isZero()) return `${this.b.toString()}·√3`;
    const signStr = this.b.sign() > 0 ? ' + ' : ' - ';
    return `${this.a.toString()}${signStr}${this.b.abs().toString()}·√3`;
  }
}

/**
 * Exact polynomial over Q: sum_{i=0}^d coeffs[i] * x^i.
 */
export class PolyQ {
  readonly coeffs: Q[];

  constructor(coeffs: Q[]) {
    let end = coeffs.length - 1;
    while (end >= 0 && coeffs[end].isZero()) {
      end--;
    }
    this.coeffs = coeffs.slice(0, end + 1);
  }

  static zero(): PolyQ {
    return new PolyQ([]);
  }

  static constant(c: Q): PolyQ {
    return c.isZero() ? PolyQ.zero() : new PolyQ([c]);
  }

  static monomial(coeff: Q, degree: number): PolyQ {
    if (coeff.isZero()) return PolyQ.zero();
    const arr = Array.from({length: degree + 1}, () => Q.ZERO);
    arr[degree] = coeff;
    return new PolyQ(arr);
  }

  deg(): number {
    return this.coeffs.length - 1;
  }

  isZero(): boolean {
    return this.coeffs.length === 0;
  }

  leading(): Q {
    return this.coeffs.length === 0 ? Q.ZERO : this.coeffs[this.coeffs.length - 1];
  }

  eval(x: Q): Q {
    let acc = Q.ZERO;
    for (let i = this.coeffs.length - 1; i >= 0; i--) {
      acc = acc.mul(x).add(this.coeffs[i]);
    }
    return acc;
  }

  add(o: PolyQ): PolyQ {
    const len = Math.max(this.coeffs.length, o.coeffs.length);
    const out: Q[] = [];
    for (let i = 0; i < len; i++) {
      const a = i < this.coeffs.length ? this.coeffs[i] : Q.ZERO;
      const b = i < o.coeffs.length ? o.coeffs[i] : Q.ZERO;
      out.push(a.add(b));
    }
    return new PolyQ(out);
  }

  sub(o: PolyQ): PolyQ {
    const len = Math.max(this.coeffs.length, o.coeffs.length);
    const out: Q[] = [];
    for (let i = 0; i < len; i++) {
      const a = i < this.coeffs.length ? this.coeffs[i] : Q.ZERO;
      const b = i < o.coeffs.length ? o.coeffs[i] : Q.ZERO;
      out.push(a.sub(b));
    }
    return new PolyQ(out);
  }

  scale(c: Q): PolyQ {
    if (c.isZero()) return PolyQ.zero();
    return new PolyQ(this.coeffs.map((k) => k.mul(c)));
  }

  mul(o: PolyQ): PolyQ {
    if (this.isZero() || o.isZero()) return PolyQ.zero();
    const out = Array.from({length: this.coeffs.length + o.coeffs.length - 1}, () => Q.ZERO);
    for (let i = 0; i < this.coeffs.length; i++) {
      if (this.coeffs[i].isZero()) continue;
      for (let j = 0; j < o.coeffs.length; j++) {
        if (o.coeffs[j].isZero()) continue;
        out[i + j] = out[i + j].add(this.coeffs[i].mul(o.coeffs[j]));
      }
    }
    return new PolyQ(out);
  }

  pow(exp: number): PolyQ {
    if (exp === 0) return PolyQ.constant(Q.ONE);
    let base: PolyQ = this;
    let res = PolyQ.constant(Q.ONE);
    let e = exp;
    while (e > 0) {
      if (e & 1) res = res.mul(base);
      e >>= 1;
      if (e > 0) base = base.mul(base);
    }
    return res;
  }

  derivative(): PolyQ {
    if (this.coeffs.length <= 1) return PolyQ.zero();
    const out: Q[] = [];
    for (let i = 1; i < this.coeffs.length; i++) {
      out.push(this.coeffs[i].mul(Q.of(i)));
    }
    return new PolyQ(out);
  }

  /**
   * Scales polynomial by a strictly positive rational so all coefficients are
   * coprime integers (primitive part with sign preserved). Prevents BigInt
   * denominator explosion in high-degree Sturm remainder sequences.
   */
  primitiveSignPreserving(): PolyQ {
    if (this.isZero()) return this;
    let denomLcm = 1n;
    for (const c of this.coeffs) {
      if (!c.isZero()) {
        denomLcm = lcmBigInt(denomLcm, c.d);
      }
    }
    const intCoeffs = this.coeffs.map((c) => (c.n * denomLcm) / c.d);
    let numGcd = 0n;
    for (const ic of intCoeffs) {
      if (ic !== 0n) {
        numGcd = numGcd === 0n ? absBigInt(ic) : gcdBigInt(numGcd, ic);
      }
    }
    if (numGcd <= 1n) {
      return new PolyQ(intCoeffs.map((ic) => new Q(ic, 1n)));
    }
    return new PolyQ(intCoeffs.map((ic) => new Q(ic / numGcd, 1n)));
  }

  divRem(divisor: PolyQ): {q: PolyQ; r: PolyQ} {
    if (divisor.isZero()) throw new Error('Polynomial division by zero');
    let r: PolyQ = this;
    const dDeg = divisor.deg();
    const dLead = divisor.leading();
    const qCoeffs = Array.from({length: Math.max(0, this.deg() - dDeg + 1)}, () => Q.ZERO);

    while (!r.isZero() && r.deg() >= dDeg) {
      const shift = r.deg() - dDeg;
      const factor = r.leading().div(dLead);
      qCoeffs[shift] = factor;
      const subTerm = divisor.mul(PolyQ.monomial(factor, shift));
      r = r.sub(subTerm);
    }
    return {q: new PolyQ(qCoeffs), r};
  }

  /**
   * Descartes' rule of signs: upper bound on number of positive real roots.
   */
  descartesVariations(): number {
    let lastSign = 0;
    let variations = 0;
    for (const c of this.coeffs) {
      const s = c.sign();
      if (s === 0) continue;
      if (lastSign !== 0 && s !== lastSign) variations++;
      lastSign = s;
    }
    return variations;
  }

  /**
   * Square-free part p / gcd(p, p') for clean Sturm counting even if roots have multiplicity > 1,
   * while keeping sign structure intact.
   */
  squareFree(): {poly: PolyQ; hadRepeatedRoots: boolean} {
    if (this.deg() <= 1) return {poly: this.primitiveSignPreserving(), hadRepeatedRoots: false};
    let a = this.primitiveSignPreserving();
    let b = a.derivative().primitiveSignPreserving();
    while (!b.isZero()) {
      const {r} = a.divRem(b);
      a = b;
      b = r.isZero() ? PolyQ.zero() : r.primitiveSignPreserving();
    }
    if (a.deg() === 0) {
      return {poly: this.primitiveSignPreserving(), hadRepeatedRoots: false};
    }
    const {q} = this.divRem(a);
    return {poly: q.primitiveSignPreserving(), hadRepeatedRoots: true};
  }

  /**
   * Standard Sturm chain using positive-scalar primitive normalization.
   */
  sturmChain(): PolyQ[] {
    const {poly: p0} = this.squareFree();
    if (p0.isZero()) return [];
    const chain: PolyQ[] = [p0];
    if (p0.deg() === 0) return chain;
    const p1 = p0.derivative().primitiveSignPreserving();
    if (p1.isZero()) return chain;
    chain.push(p1);
    while (true) {
      const prev2 = chain[chain.length - 2];
      const prev1 = chain[chain.length - 1];
      const {r} = prev2.divRem(prev1);
      if (r.isZero()) break;
      chain.push(r.scale(Q.of(-1)).primitiveSignPreserving());
    }
    return chain;
  }

  static countSignChanges(values: Q[]): number {
    let last = 0;
    let changes = 0;
    for (const v of values) {
      const s = v.sign();
      if (s === 0) continue;
      if (last !== 0 && s !== last) changes++;
      last = s;
    }
    return changes;
  }

  static variationsAt(chain: PolyQ[], x: Q): number {
    const vals = chain.map((p) => p.eval(x));
    return PolyQ.countSignChanges(vals);
  }

  static variationsAtPlusInfinity(chain: PolyQ[]): number {
    const vals = chain.map((p) => p.leading());
    return PolyQ.countSignChanges(vals);
  }

  /**
   * Exact count of distinct real roots in half-open interval (lo, hi].
   */
  sturmCount(lo: Q, hi: Q, precomputedChain?: PolyQ[]): number {
    if (hi.le(lo)) return 0;
    const chain = precomputedChain ?? this.sturmChain();
    if (chain.length === 0) return 0;
    const vLo = PolyQ.variationsAt(chain, lo);
    const vHi = PolyQ.variationsAt(chain, hi);
    return vLo - vHi;
  }

  /**
   * Exact count of distinct real roots in (0, +infty).
   */
  sturmPositiveCount(precomputedChain?: PolyQ[]): number {
    const chain = precomputedChain ?? this.sturmChain();
    if (chain.length === 0) return 0;
    const v0 = PolyQ.variationsAt(chain, Q.ZERO);
    const vInf = PolyQ.variationsAtPlusInfinity(chain);
    return v0 - vInf;
  }

  /**
   * Exact rational root isolation via Sturm bisection on (lo, hi].
   */
  isolateRoots(
    lo: Q,
    hi: Q,
    tolerance: Q = Q.of(1n, 1000000n)
  ): Array<{lo: Q; hi: Q; approx: number}> {
    const chain = this.sturmChain();
    const out: Array<{lo: Q; hi: Q; approx: number}> = [];

    const recurse = (a: Q, b: Q) => {
      const count = this.sturmCount(a, b, chain);
      if (count === 0) return;
      if (count === 1 && b.sub(a).le(tolerance)) {
        out.push({lo: a, hi: b, approx: a.add(b).mul(Q.HALF).toNumber()});
        return;
      }
      const mid = a.add(b).mul(Q.HALF);
      recurse(a, mid);
      recurse(mid, b);
    };

    recurse(lo, hi);
    return out;
  }
}
