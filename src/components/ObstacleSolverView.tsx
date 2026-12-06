import React, {useMemo, useState} from 'react';
import {
  OBSTACLE_PRESETS,
  type ObstaclePresetInput,
  computeAtomGramDiagnostics,
  generatePresetSignal1D,
  runPartAObstacleProof,
  verifyTwoAtom1DTheorem,
} from '../math/obstacleSolver';

export const ObstacleSolverView: React.FC = () => {
  const [preset, setPreset] = useState<ObstaclePresetInput['id']>('signed-dipole');
  const [lambda, setLambda] = useState<number>(0.85);
  const [alpha, setAlpha] = useState<number>(1.0);

  // Two-atom 1D verifier controls
  const [atomA, setAtomA] = useState<number>(3.7);
  const [atomB, setAtomB] = useState<number>(1.4);
  const [atomLambda, setAtomLambda] = useState<number>(0.42);
  const [probeX, setProbeX] = useState<number>(0.32);
  const [probeY, setProbeY] = useState<number>(0.18);

  const proofResult = useMemo(() => {
    const {x, f} = generatePresetSignal1D(preset, 256, 16);
    return runPartAObstacleProof(f, x, lambda, alpha, 16);
  }, [preset, lambda, alpha]);

  const twoAtomResult = useMemo(
    () => verifyTwoAtom1DTheorem(atomA, atomB, atomLambda),
    [atomA, atomB, atomLambda]
  );

  // 2-Atom Cancellation Ball Gram diagnostic in R^3
  const twoAtomGram = useMemo(
    () =>
      computeAtomGramDiagnostics(
        [
          {x: [0, 0, 0], mass: atomA},
          {x: [1, 0, 0], mass: atomB},
        ],
        [probeX, probeY, 0]
      ),
    [atomA, atomB, probeX, probeY]
  );

  // SVG 1: f, mu, u, and Omega contact zones
  const w = 640;
  const h = 250;
  const padL = 44;
  const padR = 16;
  const padT = 18;
  const padB = 30;
  const pW = w - padL - padR;
  const pH = h - padT - padB;

  const {x, f, muSigned, uPlus, uMinus, omegaCombined, weakSweepCurve} = proofResult;
  const maxAmp = Math.max(
    lambda * 1.35,
    ...Array.from(f).map((v) => Math.abs(v)),
    1.5
  );
  const xToPx = (idx: number) => padL + (idx / (x.length - 1)) * pW;
  const yToPx = (val: number) => padT + (0.5 - (val / (2 * maxAmp))) * pH;

  const buildPath = (arr: Float64Array, scale = 1) => {
    let d = '';
    for (let i = 0; i < arr.length; i += 2) {
      d += `${i === 0 ? 'M' : 'L'} ${xToPx(i).toFixed(1)} ${yToPx(arr[i] * scale).toFixed(1)} `;
    }
    return d;
  };

  // Contact set intervals
  const omegaRects: Array<{x1: number; x2: number}> = [];
  let inRun = false;
  let runStart = 0;
  for (let i = 0; i < omegaCombined.length; i++) {
    if (omegaCombined[i] === 1 && !inRun) {
      inRun = true;
      runStart = i;
    } else if (omegaCombined[i] === 0 && inRun) {
      inRun = false;
      omegaRects.push({x1: xToPx(runStart), x2: xToPx(i - 1)});
    }
  }
  if (inRun) omegaRects.push({x1: xToPx(runStart), x2: xToPx(omegaCombined.length - 1)});

  // SVG 2: Weak-(1,1) curve vs C=2
  const w2 = 520;
  const h2 = 220;
  const p2W = w2 - 58;
  const p2H = h2 - 48;
  const weakPath = weakSweepCurve
    .map((pt, i) => {
      const px = 42 + (i / (weakSweepCurve.length - 1)) * p2W;
      const py = 18 + (1 - Math.min(pt.ratio, 2.2) / 2.2) * p2H;
      return `${i === 0 ? 'M' : 'L'} ${px.toFixed(1)} ${py.toFixed(1)}`;
    })
    .join(' ');
  const yC2 = 18 + (1 - 2.0 / 2.2) * p2H;
  const yC1 = 18 + (1 - 1.0 / 2.2) * p2H;

  return (
    <div className="space-y-6">
      {/* Controls & Parameters */}
      <div className="bg-white border border-slate-200 rounded-lg p-5">
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 flex-1">
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1.5">
                Input Data Density f(x)
              </label>
              <select
                value={preset}
                onChange={(e) => setPreset(e.target.value as ObstaclePresetInput['id'])}
                className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-600"
              >
                {OBSTACLE_PRESETS.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.label}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <div className="flex justify-between text-xs font-medium text-slate-600 mb-1.5">
                <span>Obstacle Cap Threshold λ</span>
                <span className="font-mono text-slate-900 tabular-nums">{lambda.toFixed(2)}</span>
              </div>
              <input
                type="range"
                min={0.25}
                max={2.2}
                step={0.05}
                value={lambda}
                onChange={(e) => setLambda(parseFloat(e.target.value))}
                className="w-full accent-blue-700 cursor-pointer"
              />
            </div>

            <div>
              <div className="flex justify-between text-xs font-medium text-slate-600 mb-1.5">
                <span>Fractional Order α ∈ (0, 2)</span>
                <span className="font-mono text-slate-900 tabular-nums">
                  {alpha.toFixed(2)} {Math.abs(alpha - 1) < 0.02 ? '(Riesz)' : ''}
                </span>
              </div>
              <input
                type="range"
                min={0.5}
                max={1.8}
                step={0.05}
                value={alpha}
                onChange={(e) => setAlpha(parseFloat(e.target.value))}
                className="w-full accent-blue-700 cursor-pointer"
              />
            </div>
          </div>
        </div>

        {/* Theorem Metrics Verification Strip */}
        <div className="grid grid-cols-2 lg:grid-cols-5 gap-4 mt-5 pt-4 border-t border-slate-200 text-xs">
          <div>
            <div className="text-slate-500">Mass Preservation ||μ₊−μ₋||₁ ≤ ||f||₁</div>
            <div className="mt-1 font-mono font-semibold text-slate-900 tabular-nums">
              {proofResult.l1MuSigned.toFixed(4)} ≤ {proofResult.l1F.toFixed(4)}
            </div>
            <div className="text-emerald-700 font-mono tabular-nums">
              Gap Δ = {proofResult.l1TriangleGap.toFixed(4)}
            </div>
          </div>

          <div>
            <div className="text-slate-500">Contact Measure |Ω| ≤ ||f||₁ / λ</div>
            <div className="mt-1 font-mono font-semibold text-slate-900 tabular-nums">
              {proofResult.contactMeasureTotal.toFixed(3)} ≤ {proofResult.contactBound.toFixed(3)}
            </div>
            <div className="text-slate-500">Active where u₊ &gt; 0 or u₋ &gt; 0</div>
          </div>

          <div>
            <div className="text-slate-500">Plancherel L² Ratio ||μ||₂² / (λ||f||₁)</div>
            <div className="mt-1 font-mono font-semibold text-slate-900 tabular-nums">
              {proofResult.l2EnergyBoundRatio.toFixed(4)} ≤ 1.0000
            </div>
            <div className="text-slate-500">Chebyshev outer ceiling</div>
          </div>

          <div>
            <div className="text-slate-500">Weak-(1,1) Ratio λ|&#123;|Rf|&gt;λ&#125;| / ||f||₁</div>
            <div className="mt-1 font-mono font-semibold text-blue-700 tabular-nums">
              {proofResult.totalWeak11Ratio.toFixed(4)} ≤ 2.0000
            </div>
            <div className="text-slate-500">
              Outside Ω: {proofResult.outsideOmegaRieszRatio.toFixed(4)} ≤ 1
            </div>
          </div>

          <div>
            <div className="text-slate-500">Stampacchia Residual (α = 1)</div>
            <div className="mt-1 font-mono font-semibold text-emerald-700 tabular-nums">
              {Math.abs(alpha - 1) < 0.02
                ? `${proofResult.gradientLocalityMaxErr.toExponential(2)}`
                : 'N/A (α ≠ 1)'}
            </div>
            <div className="text-slate-500">Max |Rf − Rμ − ∇u| outside Ω</div>
          </div>
        </div>
      </div>

      {/* Main Obstacle + Weak-(1,1) Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-7 bg-white border border-slate-200 rounded-lg p-5">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
            <div>
              <h2 className="text-sm font-semibold text-slate-900">
                Variational Obstacle Decomposition: f = μ + (−Δ)^(α/2)u
              </h2>
              <p className="text-xs text-slate-500">
                Shaded regions indicate contact zone Ω where |μ| saturates at ±λ.
              </p>
            </div>
            <div className="flex items-center gap-3 text-xs text-slate-600">
              <span className="inline-flex items-center gap-1">
                <span className="w-3 h-0.5 bg-slate-400 inline-block" /> f(x)
              </span>
              <span className="inline-flex items-center gap-1">
                <span className="w-3 h-0.5 bg-blue-700 inline-block" /> μ(x)
              </span>
              <span className="inline-flex items-center gap-1">
                <span className="w-3 h-0.5 bg-emerald-700 inline-block" /> u(x)
              </span>
            </div>
          </div>

          <svg viewBox={`0 0 ${w} ${h}`} className="w-full h-64 select-none">
            {/* Contact Zones */}
            {omegaRects.map((r, i) => (
              <rect
                key={i}
                x={r.x1}
                y={padT}
                width={Math.max(2, r.x2 - r.x1)}
                height={pH}
                fill="#dbeafe"
                opacity={0.55}
              />
            ))}

            {/* Zero axis and +-lambda caps */}
            <line
              x1={padL}
              y1={yToPx(0)}
              x2={w - padR}
              y2={yToPx(0)}
              stroke="#cbd5e1"
              strokeWidth={1}
            />
            <line
              x1={padL}
              y1={yToPx(lambda)}
              x2={w - padR}
              y2={yToPx(lambda)}
              stroke="#b45309"
              strokeWidth={1}
              strokeDasharray="4 4"
            />
            <line
              x1={padL}
              y1={yToPx(-lambda)}
              x2={w - padR}
              y2={yToPx(-lambda)}
              stroke="#b45309"
              strokeWidth={1}
              strokeDasharray="4 4"
            />
            <text x={padL - 5} y={yToPx(lambda) + 3} textAnchor="end" className="text-[10px] fill-amber-700 font-mono">
              +λ
            </text>
            <text x={padL - 5} y={yToPx(-lambda) + 3} textAnchor="end" className="text-[10px] fill-amber-700 font-mono">
              −λ
            </text>
            <text x={padL - 5} y={yToPx(0) + 3} textAnchor="end" className="text-[10px] fill-slate-500 font-mono">
              0
            </text>

            {/* Input f, residual mu, potential u */}
            <path d={buildPath(f)} fill="none" stroke="#94a3b8" strokeWidth="1.5" />
            <path d={buildPath(uPlus, 1)} fill="none" stroke="#047857" strokeWidth="1.5" strokeDasharray="3 2" />
            <path d={buildPath(uMinus, -1)} fill="none" stroke="#047857" strokeWidth="1.5" strokeDasharray="3 2" />
            <path d={buildPath(muSigned)} fill="none" stroke="#1d4ed8" strokeWidth="2.2" />
          </svg>
        </div>

        {/* Weak-(1,1) Distribution Curve */}
        <div className="lg:col-span-5 bg-white border border-slate-200 rounded-lg p-5">
          <div className="mb-3">
            <h2 className="text-sm font-semibold text-slate-900">
              Empirical Weak-(1,1) Profile Across Thresholds
            </h2>
            <p className="text-xs text-slate-500">
              Verifies λ|&#123;|Rf| &gt; λ&#125;| / ||f||₁ ≤ 2 across the entire threshold spectrum.
            </p>
          </div>
          <svg viewBox={`0 0 ${w2} ${h2}`} className="w-full h-56 select-none">
            <line x1={42} y1={yC2} x2={w2 - 16} y2={yC2} stroke="#047857" strokeWidth={1.5} strokeDasharray="5 3" />
            <line x1={42} y1={yC1} x2={w2 - 16} y2={yC1} stroke="#cbd5e1" strokeWidth={1} />
            <text x={36} y={yC2 + 3} textAnchor="end" className="text-[10px] fill-emerald-700 font-mono">
              2.0
            </text>
            <text x={36} y={yC1 + 3} textAnchor="end" className="text-[10px] fill-slate-500 font-mono">
              1.0
            </text>
            <text x={36} y={h2 - 28} textAnchor="end" className="text-[10px] fill-slate-500 font-mono">
              0.0
            </text>
            <path d={weakPath} fill="none" stroke="#1d4ed8" strokeWidth="2.2" />
            <text x={w2 - 18} y={yC2 - 5} textAnchor="end" className="text-[10px] fill-emerald-700 font-mono">
              Part A Ceiling C = 2
            </text>
          </svg>
        </div>
      </div>

      {/* Book 2 M1-M2: Exact 1D Two-Atom Identity + N-Atom Cancellation Ball */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <div className="bg-white border border-slate-200 rounded-lg p-5">
          <h3 className="text-sm font-semibold text-slate-900">
            Book 2 Exact 1D Two-Atom Theorem: ν = aδ₀ + bδ₁
          </h3>
          <p className="text-xs text-slate-500 mt-0.5">
            Via Vieta&apos;s formulas, λ|&#123;x ∈ ℝ : |V(x)| &gt; λ&#125;| equals (2/π)(a + b) identically for
            all a, b, λ &gt; 0.
          </p>

          <div className="grid grid-cols-3 gap-3 mt-4">
            <div>
              <label className="block text-xs text-slate-600 mb-1">Mass a</label>
              <input
                type="number"
                step={0.1}
                min={0.1}
                value={atomA}
                onChange={(e) => setAtomA(Math.max(0.1, parseFloat(e.target.value) || 1))}
                className="w-full px-2.5 py-1.5 text-sm font-mono border border-slate-300 rounded-md"
              />
            </div>
            <div>
              <label className="block text-xs text-slate-600 mb-1">Mass b</label>
              <input
                type="number"
                step={0.1}
                min={0.1}
                value={atomB}
                onChange={(e) => setAtomB(Math.max(0.1, parseFloat(e.target.value) || 1))}
                className="w-full px-2.5 py-1.5 text-sm font-mono border border-slate-300 rounded-md"
              />
            </div>
            <div>
              <label className="block text-xs text-slate-600 mb-1">Threshold λ</label>
              <input
                type="number"
                step={0.05}
                min={0.05}
                value={atomLambda}
                onChange={(e) => setAtomLambda(Math.max(0.05, parseFloat(e.target.value) || 0.2))}
                className="w-full px-2.5 py-1.5 text-sm font-mono border border-slate-300 rounded-md"
              />
            </div>
          </div>

          <div className="grid grid-cols-3 gap-3 mt-4 p-3 bg-slate-50 border border-slate-200 rounded-md text-xs">
            <div>
              <div className="text-slate-500">Exact (2/π)(a+b)</div>
              <div className="font-mono font-semibold text-slate-900 mt-0.5 tabular-nums">
                {twoAtomResult.exactTheoreticalValue.toFixed(8)}
              </div>
            </div>
            <div>
              <div className="text-slate-500">Solved Quartic Ratio</div>
              <div className="font-mono font-semibold text-blue-700 mt-0.5 tabular-nums">
                {twoAtomResult.numericalWeakValue.toFixed(8)}
              </div>
            </div>
            <div>
              <div className="text-slate-500">Relative Error</div>
              <div className="font-mono font-semibold text-emerald-700 mt-0.5 tabular-nums">
                {twoAtomResult.relativeError.toExponential(1)}
              </div>
            </div>
          </div>
        </div>

        {/* 2-Atom Cancellation Ball & PSD Gram Diagnostics */}
        <div className="bg-white border border-slate-200 rounded-lg p-5">
          <div className="flex items-start justify-between gap-2">
            <div>
              <h3 className="text-sm font-semibold text-slate-900">
                2-Atom Cancellation Ball |x − e₁/2| &lt; 1/2 &amp; PSD Gram Matrix
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                Probes 3D Riesz vector cancellation between atoms at (0,0,0) and (1,0,0).
              </p>
            </div>
            <span
              className={`text-xs font-medium ${
                twoAtomGram.isCancellationRegime ? 'text-blue-700' : 'text-amber-700'
              }`}
            >
              {twoAtomGram.isCancellationRegime ? 'Cancellation Zone' : 'Reinforcement Zone'}
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mt-4 items-center">
            <svg viewBox="0 0 240 130" className="w-full h-32 border border-slate-200 rounded bg-slate-50">
              {/* Map [-0.5, 1.5] x [-0.65, 0.65] -> [0, 240] x [0, 130] */}
              <circle cx={120} cy={65} r={50} fill="#dbeafe" stroke="#1d4ed8" strokeDasharray="3 3" />
              <circle cx={70} cy={65} r={4} fill="#0f172a" />
              <circle cx={170} cy={65} r={4} fill="#0f172a" />
              <text x={70} y={80} textAnchor="middle" className="text-[9px] fill-slate-700 font-mono">
                0
              </text>
              <text x={170} y={80} textAnchor="middle" className="text-[9px] fill-slate-700 font-mono">
                e₁
              </text>
              <circle
                cx={70 + probeX * 100}
                cy={65 - probeY * 100}
                r={4.5}
                fill="#047857"
                stroke="#ffffff"
                strokeWidth={1.5}
              />
            </svg>

            <div className="space-y-2.5 text-xs">
              <div>
                <div className="flex justify-between text-slate-600">
                  <span>Probe x₁</span>
                  <span className="font-mono tabular-nums">{probeX.toFixed(2)}</span>
                </div>
                <input
                  type="range"
                  min={-0.3}
                  max={1.3}
                  step={0.02}
                  value={probeX}
                  onChange={(e) => setProbeX(parseFloat(e.target.value))}
                  className="w-full accent-blue-700"
                />
              </div>
              <div>
                <div className="flex justify-between text-slate-600">
                  <span>Probe x₂</span>
                  <span className="font-mono tabular-nums">{probeY.toFixed(2)}</span>
                </div>
                <input
                  type="range"
                  min={-0.5}
                  max={0.5}
                  step={0.02}
                  value={probeY}
                  onChange={(e) => setProbeY(parseFloat(e.target.value))}
                  className="w-full accent-blue-700"
                />
              </div>
              <div className="grid grid-cols-2 gap-2 pt-1 font-mono tabular-nums">
                <div>
                  <div className="text-slate-500">Cross Term 2G₁₂</div>
                  <div className={twoAtomGram.crossEnergy < 0 ? 'text-blue-700 font-semibold' : 'text-amber-700 font-semibold'}>
                    {twoAtomGram.crossEnergy.toFixed(4)}
                  </div>
                </div>
                <div>
                  <div className="text-slate-500">λ_min(G) ≥ 0</div>
                  <div className="text-emerald-700 font-semibold">
                    {twoAtomGram.minEigenvalue.toExponential(2)}
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
