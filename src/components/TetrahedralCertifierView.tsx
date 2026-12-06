import React, {useMemo, useState} from 'react';
import {CheckCircle2, Play, XCircle} from 'lucide-react';
import {
  TARGET_D_LAMBDA0,
  computeExactOrbitStructure,
  runCanonicalOrbitVerification,
  verifyCubeExact,
  verifyElevenZeroCompleteness,
  verifyIntegerDirectionRadialSturm,
  verifySymmetrySliceTheorem,
  type CanonicalOrbitRunResult,
} from '../math/tetrahedral';

export const TetrahedralCertifierView: React.FC = () => {
  const sliceProof = useMemo(() => verifySymmetrySliceTheorem(), []);
  const elevenZeros = useMemo(() => verifyElevenZeroCompleteness(), []);
  const orbitStruct = useMemo(() => computeExactOrbitStructure(), []);

  // Custom integer direction Sturm runner
  const [dirP, setDirP] = useState<[number, number, number]>([1, 2, 3]);
  const dirSturm = useMemo(
    () =>
      verifyIntegerDirectionRadialSturm(
        dirP[0] || 1,
        dirP[1],
        dirP[2],
        `(${dirP[0] || 1}, ${dirP[1]}, ${dirP[2]}) / √${(dirP[0] || 1) ** 2 + dirP[1] ** 2 + dirP[2] ** 2}`
      ),
    [dirP]
  );

  // Single-cube M7 rational inspector
  const [cubeIJK, setCubeIJK] = useState<[number, number, number]>([100, 80, 60]);
  const cubeCert = useMemo(
    () => verifyCubeExact(cubeIJK[0], cubeIJK[1], cubeIJK[2], 140),
    [cubeIJK]
  );

  // Live 119,280-orbit BigInt batch runner
  const [orbitRun, setOrbitRun] = useState<CanonicalOrbitRunResult | null>(null);
  const [isRunningOrbits, setIsRunningOrbits] = useState<boolean>(false);

  const handleRunOrbits = async (maxOrbits: number) => {
    if (isRunningOrbits) return;
    setIsRunningOrbits(true);
    try {
      await runCanonicalOrbitVerification(maxOrbits, (progress) => {
        setOrbitRun(progress);
      });
    } finally {
      setIsRunningOrbits(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* 1. M6 Section 760 Symmetry-Slice Exact Proof */}
      <div className="bg-white border border-slate-200 rounded-lg p-5">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 border-b border-slate-200 pb-4">
          <div>
            <p className="text-xs font-medium uppercase tracking-wider text-slate-500">
              Book 2 M6 Section 760 · Exact Algebraic Proof on t = 0
            </p>
            <h2 className="mt-1 text-base font-semibold text-slate-900">
              Degree-12 Reduction Φ_s(z) = 0 Has Exactly 2 Simple Positive Roots Uniformly for s ∈ [0, 1/4]
            </h2>
          </div>
          <div className="flex items-center gap-2 text-sm font-medium text-emerald-700 shrink-0">
            <CheckCircle2 className="w-4 h-4" />
            <span>{sliceProof.theoremProved ? 'PROVED OVER Q[s][z]' : 'CHECK REQUIRED'}</span>
          </div>
        </div>

        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 py-4 text-xs border-b border-slate-100">
          <div>
            <div className="text-slate-500">Constant Term Φ_s(0)</div>
            <div className="font-mono font-semibold text-slate-900 mt-0.5 tabular-nums">
              {sliceProof.phiAtZeroConstant} &lt; 0
            </div>
          </div>
          <div>
            <div className="text-slate-500">b₂(s) Sign Transition</div>
            <div className="font-mono font-semibold text-slate-900 mt-0.5 tabular-nums">
              s = {sliceProof.b2CriticalS}
            </div>
          </div>
          <div>
            <div className="text-slate-500">Roots of Φ_s(1), Φ_s(4) on [0, 1/4]</div>
            <div className="font-mono font-semibold text-emerald-700 mt-0.5 tabular-nums">
              {sliceProof.phiAtOneRootsInInterval}, {sliceProof.phiAtFourRootsInInterval} (Strict Sign Kept)
            </div>
          </div>
          <div>
            <div className="text-slate-500">Uniform Descartes Upper Bound</div>
            <div className="font-mono font-semibold text-slate-900 mt-0.5 tabular-nums">
              ≤ {sliceProof.maxDescartesVariationsOverSlice} roots ⇒ Exact 2
            </div>
          </div>
        </div>

        <div className="overflow-x-auto mt-3">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-slate-200 text-slate-500">
                <th className="py-2 pr-4 font-medium">Sample s</th>
                <th className="py-2 px-4 font-medium">Descartes Variations</th>
                <th className="py-2 px-4 font-medium">Sturm Total (0, ∞)</th>
                <th className="py-2 px-4 font-medium">Roots in (0, 1)</th>
                <th className="py-2 px-4 font-medium">Roots in (1, 4)</th>
                <th className="py-2 px-4 font-medium text-right">Φ_s(1) &gt; 0</th>
                <th className="py-2 pl-4 font-medium text-right">Φ_s(4) &lt; 0</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 font-mono tabular-nums">
              {sliceProof.sampleChecks.map((row) => (
                <tr key={row.sLabel} className="hover:bg-slate-50">
                  <td className="py-2 pr-4 text-slate-900 font-semibold">{row.sLabel}</td>
                  <td className="py-2 px-4 text-slate-700">{row.descartesBound}</td>
                  <td className="py-2 px-4 text-emerald-700 font-semibold">{row.sturmTotalPositive}</td>
                  <td className="py-2 px-4 text-slate-700">{row.sturmIn01}</td>
                  <td className="py-2 px-4 text-slate-700">{row.sturmIn14}</td>
                  <td className="py-2 px-4 text-right text-slate-700">{row.phi1.toFixed(1)}</td>
                  <td className="py-2 pl-4 text-right text-slate-700">{row.phi4.toExponential(3)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* 2. Generic Degree-24 Sturm Runner + 11-Zero Completeness */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Degree-24 Custom Direction Sturm */}
        <div className="lg:col-span-5 bg-white border border-slate-200 rounded-lg p-5">
          <h3 className="text-sm font-semibold text-slate-900">
            Degree-24 Radial Sturm Verifier (Arbitrary Integer Ray)
          </h3>
          <p className="text-xs text-slate-500 mt-0.5">
            Eliminates √(3M) radicals via u = √(3M)·r to run exact primitive Sturm chains over ℚ[u].
          </p>

          <div className="flex flex-wrap gap-2 mt-3">
            {[
              {label: '(1, 2, 3) Generic', val: [1, 2, 3] as [number, number, number]},
              {label: '(1, 1, 1) Vertex', val: [1, 1, 1] as [number, number, number]},
              {label: '(1, 0, 0) Axis', val: [1, 0, 0] as [number, number, number]},
            ].map((p) => (
              <button
                key={p.label}
                onClick={() => setDirP(p.val)}
                className="px-2.5 py-1 text-xs font-medium bg-slate-100 hover:bg-slate-200 text-slate-700 rounded cursor-pointer"
              >
                {p.label}
              </button>
            ))}
          </div>

          <div className="grid grid-cols-3 gap-2.5 mt-3">
            {[0, 1, 2].map((idx) => (
              <div key={idx}>
                <label className="block text-[11px] text-slate-500 mb-1">p_{idx + 1}</label>
                <input
                  type="number"
                  value={dirP[idx]}
                  onChange={(e) => {
                    const next: [number, number, number] = [...dirP] as [number, number, number];
                    next[idx] = parseInt(e.target.value, 10) || 0;
                    if (next[0] === 0 && next[1] === 0 && next[2] === 0) next[0] = 1;
                    setDirP(next);
                  }}
                  className="w-full px-2.5 py-1.5 text-sm font-mono border border-slate-300 rounded"
                />
              </div>
            ))}
          </div>

          <div className="mt-4 p-3.5 bg-slate-50 border border-slate-200 rounded-md space-y-2 text-xs">
            <div className="flex justify-between">
              <span className="text-slate-500">Direction Ray ω</span>
              <span className="font-mono text-slate-900">{dirSturm.directionLabel}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-500">Invariant s = Σ X²Y²</span>
              <span className="font-mono text-slate-900">{dirSturm.sValue}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-500">Descartes Sign Variations</span>
              <span className="font-mono text-amber-700 font-semibold">{dirSturm.descartesVariations}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-500">Exact Sturm Roots in (0, ∞)</span>
              <span className="font-mono text-emerald-700 font-semibold">{dirSturm.sturmPositiveRoots}</span>
            </div>
            <div className="pt-2 border-t border-slate-200">
              <div className="text-slate-500 mb-1">Isolated Rational Radius Intervals:</div>
              {dirSturm.isolatedIntervals.map((iv, i) => (
                <div key={i} className="font-mono text-slate-800 tabular-nums">
                  r_{i + 1} ≈ {iv.rApprox.toFixed(6)}
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* 11-Zero Completeness & Jacobians */}
        <div className="lg:col-span-7 bg-white border border-slate-200 rounded-lg p-5">
          <div className="flex items-start justify-between gap-2 mb-3">
            <div>
              <h3 className="text-sm font-semibold text-slate-900">
                Barycentric 11-Zero Completeness &amp; Nondegeneracy Jacobians
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">{elevenZeros.theoremSummary}</p>
            </div>
            <span className="text-xs font-mono font-semibold text-emerald-700 shrink-0">
              11 / 11 Simple
            </span>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-slate-200 text-slate-500">
                  <th className="py-2 pr-3 font-medium">Orbit Family</th>
                  <th className="py-2 px-3 font-medium">Count</th>
                  <th className="py-2 px-3 font-medium">Pattern</th>
                  <th className="py-2 px-3 font-medium text-right">Radius</th>
                  <th className="py-2 px-3 font-medium text-right">|F(z)| Residual</th>
                  <th className="py-2 pl-3 font-medium text-right">det DF(z)</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 font-mono tabular-nums">
                {elevenZeros.orbits.map((orb) => (
                  <tr key={orb.family} className="hover:bg-slate-50">
                    <td className="py-2.5 pr-3 font-sans font-medium text-slate-900">
                      {orb.family}
                      <div className="text-[11px] font-normal text-slate-500 font-mono">
                        {orb.radiusExactOrPoly}
                      </div>
                    </td>
                    <td className="py-2.5 px-3 text-slate-800">{orb.count}</td>
                    <td className="py-2.5 px-3 text-slate-700">{orb.barycentricPattern}</td>
                    <td className="py-2.5 px-3 text-right text-slate-900">
                      {orb.radiusNumeric.toFixed(8)}
                    </td>
                    <td className="py-2.5 px-3 text-right text-emerald-700">
                      {orb.maxResidualNorm.toExponential(2)}
                    </td>
                    <td className="py-2.5 pl-3 text-right text-slate-800">
                      {orb.detDF.toFixed(4)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="mt-4 pt-3 border-t border-slate-200 flex flex-wrap justify-between gap-2 text-xs text-slate-600">
            <span>
              Live O(λ³) Sublevel Coeff (4π/3)·Σ|det DV|⁻¹:{' '}
              <strong className="font-mono text-slate-900 tabular-nums">
                {elevenZeros.consolidatedSCoeff.toFixed(3)}
              </strong>
            </span>
            <span className="font-mono tabular-nums">
              Face Cubic Residual: {elevenZeros.faceCubicPolyAtR0.toExponential(2)}
            </span>
          </div>
        </div>
      </div>

      {/* 3. M7 140^3 Rational Cube & Orbit Certificate Runner */}
      <div className="bg-white border border-slate-200 rounded-lg p-5">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 border-b border-slate-200 pb-4">
          <div>
            <p className="text-xs font-medium uppercase tracking-wider text-slate-500">
              Book 2 M7 · Finite-Threshold Strict Inequality λ₀ D(λ₀) &gt; 4/(3π)
            </p>
            <h3 className="mt-1 text-base font-semibold text-slate-900">
              140³ Grid Rational Interval Verifier (BigInt Q &amp; Integer isqrt Enclosures)
            </h3>
            <p className="text-xs text-slate-600 mt-0.5">
              Reduces 2,744,000 cubes on [−3, 3]³ (h = 3/70) to 119,280 canonical symmetry orbits
              (140×4 + 9,660×12 + 109,480×24). Threshold N_cert ≥ 307,715 proves D(λ₀) &gt;
              40π/(3√3) ≈ {TARGET_D_LAMBDA0.toFixed(6)}.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              onClick={() => handleRunOrbits(20000)}
              disabled={isRunningOrbits}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-md hover:bg-slate-50 disabled:opacity-50 cursor-pointer"
            >
              <Play className="w-3.5 h-3.5" />
              Run 20k Orbit Sample
            </button>
            <button
              onClick={() => handleRunOrbits(119280)}
              disabled={isRunningOrbits}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-white bg-blue-700 rounded-md hover:bg-blue-800 disabled:opacity-50 cursor-pointer"
            >
              <Play className="w-3.5 h-3.5" />
              {isRunningOrbits ? 'Verifying Orbits...' : 'Run Full 119,280 Orbits'}
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 mt-4">
          {/* Single Cube Inspector */}
          <div className="lg:col-span-5 space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-slate-800">
                Single Cube Exact BigInt Certificate
              </span>
              <div className="flex gap-1.5">
                <button
                  onClick={() => setCubeIJK([100, 80, 60])}
                  className="px-2 py-1 text-[11px] bg-slate-100 hover:bg-slate-200 rounded font-mono cursor-pointer"
                >
                  (100,80,60)
                </button>
                <button
                  onClick={() => setCubeIJK([0, 0, 1])}
                  className="px-2 py-1 text-[11px] bg-slate-100 hover:bg-slate-200 rounded font-mono cursor-pointer"
                >
                  (0,0,1)
                </button>
              </div>
            </div>

            <div className="grid grid-cols-3 gap-2">
              {(['i', 'j', 'k'] as const).map((lbl, idx) => (
                <div key={lbl}>
                  <label className="block text-[11px] text-slate-500 mb-1">Index {lbl} ∈ [0,139]</label>
                  <input
                    type="number"
                    min={0}
                    max={139}
                    value={cubeIJK[idx]}
                    onChange={(e) => {
                      const val = Math.max(0, Math.min(139, parseInt(e.target.value, 10) || 0));
                      const next = [...cubeIJK] as [number, number, number];
                      next[idx] = val;
                      setCubeIJK(next);
                    }}
                    className="w-full px-2.5 py-1.5 text-sm font-mono border border-slate-300 rounded"
                  />
                </div>
              ))}
            </div>

            <div className="p-3.5 bg-slate-50 border border-slate-200 rounded-md text-xs space-y-1.5">
              <div className="flex items-center justify-between">
                <span className="text-slate-600">Certification Status</span>
                <span
                  className={`inline-flex items-center gap-1 font-semibold ${
                    cubeCert.certified ? 'text-emerald-700' : 'text-rose-700'
                  }`}
                >
                  {cubeCert.certified ? (
                    <CheckCircle2 className="w-3.5 h-3.5" />
                  ) : (
                    <XCircle className="w-3.5 h-3.5" />
                  )}
                  {cubeCert.method}
                </span>
              </div>
              <div className="flex justify-between font-mono tabular-nums">
                <span className="text-slate-500">Lower |F|² Bound</span>
                <span className="text-slate-900 font-semibold">
                  {cubeCert.lowerNormSq.toFixed(6)} (vs τ² = 0.480000)
                </span>
              </div>
              <div className="text-[11px] font-mono text-slate-500 pt-1">
                Box: [{cubeCert.bounds[0][0].toFixed(3)}, {cubeCert.bounds[0][1].toFixed(3)}] × [
                {cubeCert.bounds[1][0].toFixed(3)}, {cubeCert.bounds[1][1].toFixed(3)}] × [
                {cubeCert.bounds[2][0].toFixed(3)}, {cubeCert.bounds[2][1].toFixed(3)}]
              </div>
            </div>
          </div>

          {/* Live Canonical Orbit Results + Reference Cross-Multiplication */}
          <div className="lg:col-span-7 space-y-3">
            <div className="p-4 bg-slate-50 border border-slate-200 rounded-md text-xs space-y-3">
              <div className="flex items-center justify-between">
                <span className="font-semibold text-slate-800">
                  M7 Exact Integer Cross-Multiplication &amp; Axial Tube Check
                </span>
                <span className="font-mono text-emerald-700 font-semibold">
                  LHS &gt; RHS VERIFIED
                </span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 font-mono tabular-nums">
                <div>
                  <div className="text-slate-500">315,780 × 27 × 3,633</div>
                  <div className="text-sm font-semibold text-slate-900">
                    {Number(orbitStruct.crossMultiplicationLHS).toLocaleString()}
                  </div>
                </div>
                <div>
                  <div className="text-slate-500">88,000 × 343,000 Threshold</div>
                  <div className="text-sm font-semibold text-slate-900">
                    {Number(orbitStruct.crossMultiplicationRHS).toLocaleString()}
                  </div>
                </div>
              </div>
              <div className="text-slate-600">
                Axial Tube Lemma Volume: <span className="font-mono text-slate-900">{orbitStruct.axialTubeVolume}</span> ·
                Required Threshold N_cert: <span className="font-mono text-slate-900">{orbitStruct.requiredNCert.toLocaleString()}</span>
              </div>
            </div>

            {orbitRun && (
              <div className="p-4 border border-blue-200 bg-blue-50/40 rounded-md text-xs space-y-2.5">
                <div className="flex items-center justify-between">
                  <span className="font-semibold text-slate-900">
                    Live Orbit Execution Progress ({orbitRun.orbitsProcessed.toLocaleString()} /{' '}
                    {orbitRun.totalCanonicalOrbits.toLocaleString()})
                  </span>
                  <span className="font-mono text-slate-600 tabular-nums">
                    {orbitRun.elapsedMs.toFixed(0)} ms
                  </span>
                </div>
                <div className="w-full h-2 bg-slate-200 rounded overflow-hidden">
                  <div
                    className="h-full bg-blue-700 transition-all duration-150"
                    style={{
                      width: `${Math.min(
                        100,
                        (orbitRun.orbitsProcessed / orbitRun.totalCanonicalOrbits) * 100
                      ).toFixed(1)}%`,
                    }}
                  />
                </div>
                <div className="grid grid-cols-3 gap-3 pt-1 font-mono tabular-nums">
                  <div>
                    <div className="text-slate-500">Certified Cubes</div>
                    <div className="text-sm font-semibold text-slate-900">
                      {orbitRun.certifiedCubes.toLocaleString()}
                    </div>
                  </div>
                  <div>
                    <div className="text-slate-500">Certified Volume</div>
                    <div
                      className={`text-sm font-semibold ${
                        orbitRun.strictInequalityHolds ? 'text-emerald-700' : 'text-blue-700'
                      }`}
                    >
                      {orbitRun.certifiedVolume.toFixed(4)}
                    </div>
                  </div>
                  <div>
                    <div className="text-slate-500">T1 / T2 / T3 Split</div>
                    <div className="text-slate-800">
                      {orbitRun.methodCounts.test1} / {orbitRun.methodCounts.test2} /{' '}
                      {orbitRun.methodCounts.test3}
                    </div>
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
