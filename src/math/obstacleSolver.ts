/**
 * Part A Fractional-Obstacle Variational Solver, Weak-(1,1) C=2 Verifier,
 * Book 2 1-Atom Asymptotics, 2-Atom Cancellation Ball, and N-Atom Gram Diagnostics.
 */

export interface ComplexArray {
  re: Float64Array;
  im: Float64Array;
}

/**
 * In-place radix-2 Cooley-Tukey 1D FFT (length N must be power of 2).
 */
export function fft1d(re: Float64Array, im: Float64Array, inverse: boolean = false): void {
  const n = re.length;
  for (let i = 1, j = 0; i < n; i++) {
    let bit = n >> 1;
    for (; j & bit; bit >>= 1) {
      j ^= bit;
    }
    j ^= bit;
    if (i < j) {
      const tr = re[i];
      re[i] = re[j];
      re[j] = tr;
      const ti = im[i];
      im[i] = im[j];
      im[j] = ti;
    }
  }

  const sign = inverse ? 1 : -1;
  for (let len = 2; len <= n; len <<= 1) {
    const ang = (sign * 2 * Math.PI) / len;
    const wlenRe = Math.cos(ang);
    const wlenIm = Math.sin(ang);
    for (let i = 0; i < n; i += len) {
      let wRe = 1;
      let wIm = 0;
      const half = len >> 1;
      for (let j = 0; j < half; j++) {
        const uRe = re[i + j];
        const uIm = im[i + j];
        const vRe = re[i + j + half] * wRe - im[i + j + half] * wIm;
        const vIm = re[i + j + half] * wIm + im[i + j + half] * wRe;
        re[i + j] = uRe + vRe;
        im[i + j] = uIm + vIm;
        re[i + j + half] = uRe - vRe;
        im[i + j + half] = uIm - vIm;
        const nextWRe = wRe * wlenRe - wIm * wlenIm;
        wIm = wRe * wlenIm + wIm * wlenRe;
        wRe = nextWRe;
      }
    }
  }

  if (inverse) {
    for (let i = 0; i < n; i++) {
      re[i] /= n;
      im[i] /= n;
    }
  }
}

export function applyFractionalLaplacian1D(
  signal: Float64Array,
  alpha: number,
  domainLen: number
): Float64Array {
  const n = signal.length;
  const re = new Float64Array(signal);
  const im = new Float64Array(n);
  fft1d(re, im, false);

  for (let k = 0; k < n; k++) {
    const freq = k <= n / 2 ? k : k - n;
    const xi = freq / domainLen;
    const mult = freq === 0 ? 0 : Math.pow(2 * Math.PI * Math.abs(xi), alpha);
    re[k] *= mult;
    im[k] *= mult;
  }

  fft1d(re, im, true);
  return re;
}

/**
 * 1D Hilbert / Riesz transform matching R_1 f <-> +i * sgn(xi) * f_hat(xi),
 * so R((-\Delta)^{1/2} u) = +du/dx.
 */
export function applyRieszTransform1D(signal: Float64Array): Float64Array {
  const n = signal.length;
  const re = new Float64Array(signal);
  const im = new Float64Array(n);
  fft1d(re, im, false);

  for (let k = 0; k < n; k++) {
    const freq = k <= n / 2 ? k : k - n;
    if (freq === 0 || (k === n / 2 && n % 2 === 0)) {
      re[k] = 0;
      im[k] = 0;
    } else {
      const sgn = freq > 0 ? 1 : -1;
      // Multiply by +i * sgn: (a + ib) * (+i*sgn) = -b*sgn + i*(a*sgn)
      const oldRe = re[k];
      const oldIm = im[k];
      re[k] = -oldIm * sgn;
      im[k] = oldRe * sgn;
    }
  }

  fft1d(re, im, true);
  return re;
}

export function computeDerivative1D(signal: Float64Array, domainLen: number): Float64Array {
  const n = signal.length;
  const re = new Float64Array(signal);
  const im = new Float64Array(n);
  fft1d(re, im, false);

  for (let k = 0; k < n; k++) {
    const freq = k <= n / 2 ? k : k - n;
    if (k === n / 2 && n % 2 === 0) {
      re[k] = 0;
      im[k] = 0;
    } else {
      const factor = (2 * Math.PI * freq) / domainLen;
      // Multiply by i * factor
      const oldRe = re[k];
      const oldIm = im[k];
      re[k] = -oldIm * factor;
      im[k] = oldRe * factor;
    }
  }

  fft1d(re, im, true);
  return re;
}

export interface ObstaclePresetInput {
  id: 'double-spike' | 'step-plateau' | 'signed-dipole' | 'skew-burst';
  label: string;
}

export const OBSTACLE_PRESETS: ObstaclePresetInput[] = [
  {id: 'double-spike', label: 'Twin Asymmetric Peaks'},
  {id: 'step-plateau', label: 'Rectangular Shock Plateau'},
  {id: 'signed-dipole', label: 'Signed Overlap (f+ and f-)'},
  {id: 'skew-burst', label: 'Multi-Modal Skew Distribution'},
];

export function generatePresetSignal1D(
  preset: ObstaclePresetInput['id'],
  n: number = 256,
  domainLen: number = 16
): {x: Float64Array; f: Float64Array} {
  const x = new Float64Array(n);
  const f = new Float64Array(n);
  const dx = domainLen / n;
  for (let i = 0; i < n; i++) {
    const xi = -domainLen / 2 + i * dx;
    x[i] = xi;
    if (preset === 'double-spike') {
      f[i] =
        2.6 * Math.exp(-((xi + 1.3) ** 2) / 0.14) +
        1.7 * Math.exp(-((xi - 1.1) ** 2) / 0.22);
    } else if (preset === 'step-plateau') {
      f[i] = Math.abs(xi) < 1.25 ? 2.1 : 0.35 * Math.exp(-((Math.abs(xi) - 1.25) ** 2) / 0.3);
    } else if (preset === 'signed-dipole') {
      f[i] =
        2.4 * Math.exp(-((xi + 0.55) ** 2) / 0.18) -
        1.9 * Math.exp(-((xi - 0.55) ** 2) / 0.18);
    } else {
      f[i] =
        2.9 * Math.exp(-((xi + 1.8) ** 2) / 0.12) +
        1.2 * Math.exp(-((xi - 0.2) ** 2) / 0.35) +
        2.1 * Math.exp(-((xi - 2.1) ** 2) / 0.1);
    }
  }
  return {x, f};
}

export interface SingleSignObstacleResult {
  u: Float64Array;
  lapU: Float64Array;
  mu: Float64Array;
  eta: Float64Array;
  omegaMask: Uint8Array;
  l1F: number;
  l1Mu: number;
  l2MuSq: number;
  maxMu: number;
  minMu: number;
  lewyUpperViolation: number; // max(eta - max(0, lambda - f))
  lewyLowerViolation: number; // max(-eta)
  contactMeasure: number;
  contactUpperBound: number; // ||f||_1 / lambda
  iterations: number;
}

/**
 * Solves fractional obstacle variational problem for non-negative f_in >= 0:
 *   min_{v in K} (1/2) <(-\Delta)^{\alpha/2} v, v> - <f_in - \lambda, v>
 * where K = { v >= 0 on active inner domain, v = 0 on boundary collar }.
 * Zero boundary collar forces exact R^n decay behavior & exact mass preservation ||\mu||_1 = ||f||_1.
 */
export function solveNonNegativeObstacle1D(
  fIn: Float64Array,
  lambda: number,
  alpha: number = 1,
  domainLen: number = 16,
  maxIter: number = 220
): SingleSignObstacleResult {
  const n = fIn.length;
  const dx = domainLen / n;
  // Collar mask: keep central 75% active so u vanishes smoothly toward boundary
  const collarStart = Math.floor(n * 0.125);
  const collarEnd = Math.ceil(n * 0.875);

  const maxFreq = Math.PI * (n / domainLen);
  const L = Math.pow(maxFreq, alpha) * 1.05;
  const step = 1 / L;

  let u = new Float64Array(n);
  let y = new Float64Array(n);
  let t = 1;

  for (let iter = 0; iter < maxIter; iter++) {
    const lapY = applyFractionalLaplacian1D(y, alpha, domainLen);
    const uNext = new Float64Array(n);
    let diffNorm = 0;

    for (let i = collarStart; i < collarEnd; i++) {
      const grad = lapY[i] - (fIn[i] - lambda);
      const val = Math.max(0, y[i] - step * grad);
      uNext[i] = val;
      const d = val - u[i];
      diffNorm += d * d;
    }

    const tNext = 0.5 * (1 + Math.sqrt(1 + 4 * t * t));
    const beta = (t - 1) / tNext;
    const yNext = new Float64Array(n);
    for (let i = collarStart; i < collarEnd; i++) {
      yNext[i] = Math.max(0, uNext[i] + beta * (uNext[i] - u[i]));
    }

    u = uNext;
    y = yNext;
    t = tNext;

    if (iter > 30 && Math.sqrt(diffNorm * dx) < 1e-7) {
      break;
    }
  }

  const lapU = applyFractionalLaplacian1D(u, alpha, domainLen);
  const mu = new Float64Array(n);
  const eta = new Float64Array(n);
  const omegaMask = new Uint8Array(n);

  let l1F = 0;
  let l1Mu = 0;
  let l2MuSq = 0;
  let maxMu = -Infinity;
  let minMu = Infinity;
  let lewyUpperViolation = 0;
  let lewyLowerViolation = 0;
  let contactCount = 0;

  for (let i = 0; i < n; i++) {
    mu[i] = fIn[i] - lapU[i];
    eta[i] = lambda - mu[i];
    if (u[i] > 1e-5) {
      omegaMask[i] = 1;
      contactCount++;
    }
    l1F += Math.abs(fIn[i]) * dx;
    l1Mu += Math.abs(mu[i]) * dx;
    l2MuSq += mu[i] * mu[i] * dx;
    if (mu[i] > maxMu) maxMu = mu[i];
    if (mu[i] < minMu) minMu = mu[i];

    if (i >= collarStart && i < collarEnd) {
      const targetUpper = Math.max(0, lambda - fIn[i]);
      if (eta[i] - targetUpper > lewyUpperViolation) {
        lewyUpperViolation = eta[i] - targetUpper;
      }
      if (-eta[i] > lewyLowerViolation) {
        lewyLowerViolation = -eta[i];
      }
    }
  }

  return {
    u,
    lapU,
    mu,
    eta,
    omegaMask,
    l1F,
    l1Mu,
    l2MuSq,
    maxMu,
    minMu,
    lewyUpperViolation,
    lewyLowerViolation,
    contactMeasure: contactCount * dx,
    contactUpperBound: lambda > 0 ? l1F / lambda : Infinity,
    iterations: maxIter,
  };
}

export interface FullObstacleProofResult {
  x: Float64Array;
  f: Float64Array;
  muSigned: Float64Array;
  uPlus: Float64Array;
  uMinus: Float64Array;
  rf: Float64Array;
  rMu: Float64Array;
  omegaCombined: Uint8Array;
  alpha: number;
  lambda: number;
  l1F: number;
  l1MuSigned: number;
  l1TriangleGap: number; // ||f||_1 - ||mu_+ - mu_-||_1 >= 0
  contactMeasureTotal: number;
  contactBound: number; // ||f||_1 / lambda
  l2EnergyBoundRatio: number; // ||mu||_2^2 / (lambda * ||f||_1) <= 1
  outsideOmegaRieszRatio: number; // |{|R mu| > lambda}| / (||f||_1 / lambda) <= 1
  totalWeak11Ratio: number; // lambda * |{|Rf| > lambda}| / ||f||_1 <= 2
  gradientLocalityMaxErr: number; // max |Rf - Rmu| outside Omega (for alpha=1)
  weakSweepCurve: Array<{lambda: number; ratio: number; boundC2: number}>;
}

/**
 * Runs complete Part A signed proof pipeline:
 * f = f^+ - f^-, separate obstacles, Audit Correction A triangle inequality,
 * Stampacchia identity Rf = Rmu outside Omega (alpha=1), Plancherel + Chebyshev <= 1,
 * and combined C = 2 weak-(1,1) curve across thresholds.
 */
export function runPartAObstacleProof(
  f: Float64Array,
  x: Float64Array,
  lambda: number,
  alpha: number = 1,
  domainLen: number = 16
): FullObstacleProofResult {
  const n = f.length;
  const dx = domainLen / n;
  const fPlus = new Float64Array(n);
  const fMinus = new Float64Array(n);
  let l1F = 0;

  for (let i = 0; i < n; i++) {
    fPlus[i] = Math.max(0, f[i]);
    fMinus[i] = Math.max(0, -f[i]);
    l1F += Math.abs(f[i]) * dx;
  }

  const resPlus = solveNonNegativeObstacle1D(fPlus, lambda, alpha, domainLen);
  const resMinus = solveNonNegativeObstacle1D(fMinus, lambda, alpha, domainLen);

  const muSigned = new Float64Array(n);
  const omegaCombined = new Uint8Array(n);
  let l1MuSigned = 0;
  let l2MuSignedSq = 0;
  let contactCount = 0;

  for (let i = 0; i < n; i++) {
    muSigned[i] = resPlus.mu[i] - resMinus.mu[i];
    l1MuSigned += Math.abs(muSigned[i]) * dx;
    l2MuSignedSq += muSigned[i] * muSigned[i] * dx;
    if (resPlus.omegaMask[i] || resMinus.omegaMask[i]) {
      omegaCombined[i] = 1;
      contactCount++;
    }
  }

  const rf = applyRieszTransform1D(f);
  const rMu = applyRieszTransform1D(muSigned);
  const duPlus = computeDerivative1D(resPlus.u, domainLen);
  const duMinus = computeDerivative1D(resMinus.u, domainLen);

  let rfAboveCount = 0;
  let rMuAboveCount = 0;
  let gradientLocalityMaxErr = 0;

  for (let i = 0; i < n; i++) {
    if (Math.abs(rf[i]) > lambda) rfAboveCount++;
    if (Math.abs(rMu[i]) > lambda) rMuAboveCount++;
    if (alpha === 1 && !omegaCombined[i]) {
      const gradU = duPlus[i] - duMinus[i];
      const residual = Math.abs(rf[i] - rMu[i] - gradU);
      if (residual > gradientLocalityMaxErr) {
        gradientLocalityMaxErr = residual;
      }
    }
  }

  const rfMeas = rfAboveCount * dx;
  const rMuMeas = rMuAboveCount * dx;

  // Sweep weak-(1,1) ratio lambda * |{|Rf| > lambda}| / ||f||_1 across thresholds
  const weakSweepCurve: Array<{lambda: number; ratio: number; boundC2: number}> = [];
  for (let step = 1; step <= 18; step++) {
    const lam = 0.08 + step * 0.14;
    let cnt = 0;
    for (let i = 0; i < n; i++) {
      if (Math.abs(rf[i]) > lam) cnt++;
    }
    weakSweepCurve.push({
      lambda: lam,
      ratio: l1F > 0 ? (lam * cnt * dx) / l1F : 0,
      boundC2: 2,
    });
  }

  return {
    x,
    f,
    muSigned,
    uPlus: resPlus.u,
    uMinus: resMinus.u,
    rf,
    rMu,
    omegaCombined,
    alpha,
    lambda,
    l1F,
    l1MuSigned,
    l1TriangleGap: l1F - l1MuSigned,
    contactMeasureTotal: contactCount * dx,
    contactBound: lambda > 0 ? l1F / lambda : Infinity,
    l2EnergyBoundRatio: l1F > 0 && lambda > 0 ? l2MuSignedSq / (lambda * l1F) : 0,
    outsideOmegaRieszRatio: l1F > 0 && lambda > 0 ? (lambda * rMuMeas) / l1F : 0,
    totalWeak11Ratio: l1F > 0 ? (lambda * rfMeas) / l1F : 0,
    gradientLocalityMaxErr,
    weakSweepCurve,
  };
}

/**
 * Lanczos approximation for ln(Gamma(z)) to compute exact 1-atom ratio omega_n * c_n.
 */
export function lgamma(z: number): number {
  const g = 7;
  const p = [
    0.99999999999980993, 676.5203681218851, -1259.1392167224028, 771.32342877765313,
    -176.61502916214059, 12.507343278686905, -0.13857109526572012, 9.9843695780195716e-6,
    1.5056327351493116e-7,
  ];
  if (z < 0.5) {
    return Math.log(Math.PI / Math.sin(Math.PI * z)) - lgamma(1 - z);
  }
  const zm1 = z - 1;
  let x = p[0];
  for (let i = 1; i < g + 2; i++) {
    x += p[i] / (zm1 + i);
  }
  const t = zm1 + g + 0.5;
  return 0.5 * Math.log(2 * Math.PI) + (zm1 + 0.5) * Math.log(t) - t + Math.log(x);
}

export function rieszConstantCn(n: number): number {
  return Math.exp(lgamma((n + 1) / 2)) / Math.pow(Math.PI, (n + 1) / 2);
}

export function oneAtomWeakConstant(n: number): number {
  // omega_n * c_n = Gamma((n+1)/2) / (sqrt(pi) * Gamma(n/2 + 1))
  return Math.exp(lgamma((n + 1) / 2) - 0.5 * Math.log(Math.PI) - lgamma(n / 2 + 1));
}

export const CATALAN_BETA2 = 0.915965594177219;
export const COORDINATE_LOWER_BOUND_KD = (Math.PI * Math.PI) / (8 * CATALAN_BETA2); // ~1.34689

export interface OneAtomDimensionPoint {
  n: number;
  exactOmegaCn: number;
  asymptoticApprox: number;
  coordinateLowerBound: number;
  obstacleUpperBound: number;
}

export function computeOneAtomDimensionCurve(): OneAtomDimensionPoint[] {
  const dims = [1, 2, 3, 4, 5, 8, 12, 20, 32, 64, 128];
  return dims.map((n) => ({
    n,
    exactOmegaCn: oneAtomWeakConstant(n),
    asymptoticApprox: Math.sqrt(2 / (Math.PI * n)),
    coordinateLowerBound: COORDINATE_LOWER_BOUND_KD,
    obstacleUpperBound: 2.0,
  }));
}

export interface TwoAtom1DVerification {
  a: number;
  b: number;
  lambda: number;
  exactTheoreticalValue: number; // (2/pi) * (a + b)
  numericalWeakValue: number;
  relativeError: number;
  insideCancellationInterval: number; // measure of (0, 1) where terms oppose
}

/**
 * Verifies exact 1D two-atom identity (Book 2 M1-M2):
 * For nu = a*delta_0 + b*delta_1, lambda * |{x in R : |V(x)| > lambda}| = (2/pi)*(a+b)
 * identically for ALL a, b, lambda > 0!
 */
export function verifyTwoAtom1DTheorem(
  a: number,
  b: number,
  lambda: number
): TwoAtom1DVerification {
  const exactTheoreticalValue = (2 / Math.PI) * (a + b);
  // V(x) = (1/pi) * (a / x + b / (x - 1)).
  // Numerically compute exact measure of { |a/x + b/(x-1)| > pi*lambda } via analytic quadratic roots:
  // Case 1: a/x + b/(x-1) = t => t x^2 - (a+b+t) x + a = 0.
  // Solve for t = +pi*lambda and t = -pi*lambda and sum interval lengths!
  const t = Math.PI * lambda;
  const roots = (T: number): [number, number] => {
    const B = -(a + b + T);
    const disc = B * B - 4 * T * a;
    const sq = Math.sqrt(Math.max(0, disc));
    const r1 = (-B - sq) / (2 * T);
    const r2 = (-B + sq) / (2 * T);
    return r1 < r2 ? [r1, r2] : [r2, r1];
  };
  // Positive region {a/x + b/(x-1) > +t}: (0, rPos1) U (1, rPos2) if rPos1 < 1 < rPos2 (Vieta!).
  const [rP1, rP2] = roots(t);
  // Negative region {a/x + b/(x-1) < -t}: (rNeg1, 0) U (rNeg2, 1)
  const [rN1, rN2] = roots(-t);
  const measurePos = rP1 + (rP2 - 1);
  const measureNeg = -rN1 + (1 - rN2);
  const totalMeas = measurePos + measureNeg;
  const numericalWeakValue = lambda * totalMeas;

  return {
    a,
    b,
    lambda,
    exactTheoreticalValue,
    numericalWeakValue,
    relativeError: Math.abs(numericalWeakValue - exactTheoreticalValue) / exactTheoreticalValue,
    insideCancellationInterval: 1.0,
  };
}

export interface GramDiagnostics {
  atoms: Array<{x: number[]; mass: number}>;
  queryPoint: number[];
  gramMatrix: number[][];
  selfEnergy: number;
  crossEnergy: number;
  totalFieldSq: number;
  minEigenvalue: number;
  isCancellationRegime: boolean;
}

/**
 * Computes exact N-atom Gram matrix G_{kl}(x) = m_k m_l c_n^2 (x-x_k).(x-x_l) / (|x-x_k|^{n+1} |x-x_l|^{n+1})
 * in arbitrary dimension n.
 */
export function computeAtomGramDiagnostics(
  atoms: Array<{x: number[]; mass: number}>,
  queryPoint: number[]
): GramDiagnostics {
  const n = queryPoint.length;
  const cn = rieszConstantCn(n);
  const N = atoms.length;
  const vectors: number[][] = [];
  const normsPow: number[] = [];

  for (let k = 0; k < N; k++) {
    const diff = queryPoint.map((qx, i) => qx - (atoms[k].x[i] ?? 0));
    const dist = Math.hypot(...diff);
    const safeDist = Math.max(dist, 1e-6);
    vectors.push(diff);
    normsPow.push(Math.pow(safeDist, n + 1));
  }

  const gramMatrix: number[][] = Array.from({length: N}, () => Array(N).fill(0));
  let selfEnergy = 0;
  let crossEnergy = 0;

  for (let k = 0; k < N; k++) {
    for (let l = 0; l < N; l++) {
      let dot = 0;
      for (let i = 0; i < n; i++) {
        dot += vectors[k][i] * vectors[l][i];
      }
      const val =
        (cn * cn * atoms[k].mass * atoms[l].mass * dot) / (normsPow[k] * normsPow[l]);
      gramMatrix[k][l] = val;
      if (k === l) selfEnergy += val;
      else crossEnergy += val;
    }
  }

  // Jacobi eigenvalue iteration on symmetric NxN Gram matrix
  const A = gramMatrix.map((row) => [...row]);
  for (let sweep = 0; sweep < 25; sweep++) {
    for (let p = 0; p < N; p++) {
      for (let q = p + 1; q < N; q++) {
        const apq = A[p][q];
        if (Math.abs(apq) < 1e-14) continue;
        const tau = (A[q][q] - A[p][p]) / (2 * apq);
        const t =
          tau >= 0 ? 1 / (tau + Math.sqrt(1 + tau * tau)) : -1 / (-tau + Math.sqrt(1 + tau * tau));
        const c = 1 / Math.sqrt(1 + t * t);
        const s = t * c;
        const app = A[p][p];
        const aqq = A[q][q];
        A[p][p] = app - t * apq;
        A[q][q] = aqq + t * apq;
        A[p][q] = 0;
        A[q][p] = 0;
        for (let r = 0; r < N; r++) {
          if (r === p || r === q) continue;
          const arp = A[r][p];
          const arq = A[r][q];
          A[r][p] = c * arp - s * arq;
          A[p][r] = A[r][p];
          A[r][q] = s * arp + c * arq;
          A[q][r] = A[r][q];
        }
      }
    }
  }
  const minEigenvalue = Math.min(...A.map((row, idx) => row[idx]));

  return {
    atoms,
    queryPoint,
    gramMatrix,
    selfEnergy,
    crossEnergy,
    totalFieldSq: selfEnergy + crossEnergy,
    minEigenvalue,
    isCancellationRegime: crossEnergy < 0,
  };
}
