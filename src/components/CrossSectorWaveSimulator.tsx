import React, {useEffect, useMemo, useRef, useState} from 'react';
import {Activity, Pause, Play, RotateCcw, StepForward, Zap} from 'lucide-react';
import {
  initCrossSectorWaveState,
  injectCrossSectorShock,
  stepCrossSectorWave,
  type CrossSectorWaveParams,
  type CrossSectorWaveState,
} from '../domains/institutionalEngine';

export const CrossSectorWaveSimulator: React.FC = () => {
  const [rieszConstantC, setRieszConstantC] = useState<number>(2.0);
  const [lambdaCap, setLambdaCap] = useState<number>(1.2);
  const [couplingStrength, setCouplingStrength] = useState<number>(0.65);
  const [factorDimensionN, setFactorDimensionN] = useState<number>(32);
  const [isPlaying, setIsPlaying] = useState<boolean>(true);

  const params: CrossSectorWaveParams = useMemo(
    () => ({
      rieszConstantC,
      lambdaCap,
      couplingStrength,
      factorDimensionN,
      alpha: 1.0,
    }),
    [rieszConstantC, lambdaCap, couplingStrength, factorDimensionN]
  );

  const paramsRef = useRef<CrossSectorWaveParams>(params);
  paramsRef.current = params;

  const [waveState, setWaveState] = useState<CrossSectorWaveState>(() =>
    initCrossSectorWaveState({
      rieszConstantC: 2.0,
      lambdaCap: 1.2,
      couplingStrength: 0.65,
      factorDimensionN: 32,
      alpha: 1.0,
    })
  );

  useEffect(() => {
    if (!isPlaying) return;
    const timer = window.setInterval(() => {
      setWaveState((prev) => stepCrossSectorWave(prev, paramsRef.current, 0.045));
    }, 65);
    return () => window.clearInterval(timer);
  }, [isPlaying]);

  const handleStep = () => {
    setWaveState((prev) => stepCrossSectorWave(prev, params, 0.045));
  };

  const handleInjectShock = () => {
    setWaveState((prev) => injectCrossSectorShock(prev, params, -2.25, 1.95));
  };

  const handleReset = () => {
    setWaveState(initCrossSectorWaveState(params));
  };

  // Spatial wave SVG mapping (640 x 235)
  const waveW = 640;
  const waveH = 235;
  const padX = 34;
  const padY = 22;
  const yMax = 3.2;

  const toWaveX = (idx: number) =>
    padX + (idx / Math.max(1, waveState.x.length - 1)) * (waveW - padX * 2);
  const toWaveY = (val: number) => {
    const clamped = Math.max(-yMax, Math.min(yMax, val));
    return padY + ((yMax - clamped) / (2 * yMax)) * (waveH - padY * 2);
  };

  const bankPoints = waveState.fBank.map((v, i) => `${toWaveX(i).toFixed(1)},${toWaveY(v).toFixed(1)}`).join(' ');
  const socialPoints = waveState.fSocial
    .map((v, i) => `${toWaveX(i).toFixed(1)},${toWaveY(v).toFixed(1)}`)
    .join(' ');
  const rfPoints = waveState.rfMagnitude
    .map((v, i) => `${toWaveX(i).toFixed(1)},${toWaveY(v).toFixed(1)}`)
    .join(' ');

  // Bipartite Banking <-> Social Network SVG (520 x 235)
  const bankNodes = waveState.nodes.filter((n) => n.sector === 'banking');
  const socialNodes = waveState.nodes.filter((n) => n.sector === 'social');
  const bankYMap = new Map<string, number>();
  const socialYMap = new Map<string, number>();
  bankNodes.forEach((n, idx) => bankYMap.set(n.id, 32 + idx * 54));
  socialNodes.forEach((n, idx) => socialYMap.set(n.id, 32 + idx * 54));

  // Rolling tail trace polyline (520 x 90)
  const hist = waveState.history;
  const traceW = 520;
  const traceH = 88;
  const maxRatioPlot = Math.max(4.0, ...hist.map((h) => h.classicalLogNRisk + 0.3));
  const traceX = (i: number) =>
    16 + (hist.length <= 1 ? 0 : (i / (hist.length - 1)) * (traceW - 32));
  const traceY = (val: number) =>
    10 + (1 - Math.min(1, Math.max(0, val / maxRatioPlot))) * (traceH - 22);

  const weakTracePts = hist.map((h, i) => `${traceX(i).toFixed(1)},${traceY(h.measuredWeakRatio).toFixed(1)}`).join(' ');
  const cBoundPts = hist.map((h, i) => `${traceX(i).toFixed(1)},${traceY(h.cScaledBound).toFixed(1)}`).join(' ');
  const logNTracePts = hist.map((h, i) => `${traceX(i).toFixed(1)},${traceY(h.classicalLogNRisk).toFixed(1)}`).join(' ');

  return (
    <div className="bg-white border border-slate-200 rounded-lg p-5 space-y-5">
      {/* Header & Playback Controls */}
      <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-4 border-b border-slate-200 pb-4">
        <div className="max-w-3xl">
          <div className="flex items-center gap-2 text-xs font-medium uppercase tracking-wider text-slate-500">
            <Activity className="w-3.5 h-3.5 text-blue-700" />
            <span>Real-Time Coupled Collapse Wave Simulator · Riesz Scaling C</span>
          </div>
          <h3 className="mt-1 text-base font-semibold text-slate-900">
            Interconnected Banking &amp; Social Liquidity Collapse Wave Propagation
          </h3>
          <p className="text-xs text-slate-600 mt-1 leading-relaxed">
            Evolves coupled banking liquidity waves <code className="font-mono">f_B(x,t)</code> and
            social stability waves <code className="font-mono">f_S(x,t)</code> under nonlocal
            fractional diffusion <code className="font-mono">(−Δ)^{'{1/2}'}</code>. The proven
            Stein Riesz constant <code className="font-mono">C ∈ [1.3469, 2.00]</code> directly
            scales cross-sector haircut damping and bounds the empirical collapse wave ceiling{' '}
            <code className="font-mono">(C/λ)‖f‖₁</code> independent of dimension{' '}
            <code className="font-mono">n</code>.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            onClick={() => setIsPlaying((p) => !p)}
            className={`inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-md border cursor-pointer ${
              isPlaying
                ? 'bg-slate-900 text-white border-slate-900 hover:bg-slate-800'
                : 'bg-blue-700 text-white border-blue-700 hover:bg-blue-800'
            }`}
          >
            {isPlaying ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
            <span>{isPlaying ? 'Pause Live' : 'Resume Live'}</span>
          </button>

          <button
            onClick={handleStep}
            disabled={isPlaying}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-md hover:bg-slate-50 disabled:opacity-45 cursor-pointer"
          >
            <StepForward className="w-3.5 h-3.5" />
            <span>Step +Δt</span>
          </button>

          <button
            onClick={handleInjectShock}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-amber-800 bg-amber-50 border border-amber-300 rounded-md hover:bg-amber-100 cursor-pointer"
          >
            <Zap className="w-3.5 h-3.5" />
            <span>Inject Contagion Shock</span>
          </button>

          <button
            onClick={handleReset}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-md hover:bg-slate-50 cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Reset</span>
          </button>
        </div>
      </div>

      {/* Parameter Controls */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div>
          <div className="flex justify-between text-xs font-medium text-slate-700 mb-1">
            <span>Riesz Scaling Constant C</span>
            <span className="font-mono text-blue-700 font-semibold tabular-nums">
              C = {rieszConstantC.toFixed(2)}
            </span>
          </div>
          <input
            type="range"
            min={1.35}
            max={2.0}
            step={0.01}
            value={rieszConstantC}
            onChange={(e) => setRieszConstantC(parseFloat(e.target.value))}
            className="w-full accent-blue-700"
          />
          <div className="flex justify-between gap-2 mt-1">
            <button
              type="button"
              onClick={() => setRieszConstantC(1.35)}
              className="text-[11px] font-mono text-slate-600 hover:text-blue-700 underline cursor-pointer"
            >
              Set K_D ≈ 1.35
            </button>
            <button
              type="button"
              onClick={() => setRieszConstantC(2.0)}
              className="text-[11px] font-mono text-slate-600 hover:text-blue-700 underline cursor-pointer"
            >
              Set Part A C = 2.00
            </button>
          </div>
        </div>

        <div>
          <div className="flex justify-between text-xs font-medium text-slate-700 mb-1">
            <span>Carrying Capacity λ</span>
            <span className="font-mono text-slate-900 tabular-nums">{lambdaCap.toFixed(2)}</span>
          </div>
          <input
            type="range"
            min={0.55}
            max={2.0}
            step={0.05}
            value={lambdaCap}
            onChange={(e) => setLambdaCap(parseFloat(e.target.value))}
            className="w-full accent-blue-700"
          />
        </div>

        <div>
          <div className="flex justify-between text-xs font-medium text-slate-700 mb-1">
            <span>Bank ↔ Social Coupling κ</span>
            <span className="font-mono text-slate-900 tabular-nums">
              {couplingStrength.toFixed(2)}
            </span>
          </div>
          <input
            type="range"
            min={0.15}
            max={1.35}
            step={0.05}
            value={couplingStrength}
            onChange={(e) => setCouplingStrength(parseFloat(e.target.value))}
            className="w-full accent-blue-700"
          />
        </div>

        <div>
          <div className="flex justify-between text-xs font-medium text-slate-700 mb-1">
            <span>System Dimension n</span>
            <span className="font-mono text-slate-900 tabular-nums">n = {factorDimensionN}</span>
          </div>
          <input
            type="range"
            min={2}
            max={128}
            step={2}
            value={factorDimensionN}
            onChange={(e) => setFactorDimensionN(parseInt(e.target.value, 10))}
            className="w-full accent-blue-700"
          />
        </div>
      </div>

      {/* Live Telemetry Metrics */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="border border-slate-200 rounded-md p-3.5 bg-slate-50/60">
          <div className="text-xs text-slate-500">Live Weak-(1,1) Wave Ratio</div>
          <div className="mt-1 text-lg font-semibold font-mono text-blue-700 tabular-nums">
            {waveState.measuredWeakRatio.toFixed(4)} ≤ {rieszConstantC.toFixed(2)}
          </div>
          <div className="text-[11px] font-mono text-slate-500 mt-0.5 tabular-nums">
            t = {waveState.t.toFixed(2)}s · step #{waveState.stepCount}
          </div>
        </div>

        <div className="border border-slate-200 rounded-md p-3.5 bg-slate-50/60">
          <div className="text-xs text-slate-500">Collapse Wave Zone |Ω(t)|</div>
          <div className="mt-1 text-lg font-semibold font-mono text-slate-900 tabular-nums">
            {waveState.empiricalTailPct.toFixed(1)}%
          </div>
          <div className="text-[11px] font-mono text-slate-600 mt-0.5 tabular-nums">
            C-Ceiling: {waveState.cScaledTailCeilingPct.toFixed(1)}% vs O(log n):{' '}
            {waveState.classicalLogNCollapsePct.toFixed(1)}%
          </div>
        </div>

        <div className="border border-slate-200 rounded-md p-3.5 bg-slate-50/60">
          <div className="text-xs text-slate-500">Banking Liquidity Stability</div>
          <div className="mt-1 text-lg font-semibold font-mono text-blue-700 tabular-nums">
            {waveState.bankLiquidityHealthPct.toFixed(1)}%
          </div>
          <div className="text-[11px] text-slate-600 mt-0.5 font-mono tabular-nums">
            Breached Hubs: {bankNodes.filter((n) => n.inCollapseZone).length} / {bankNodes.length}
          </div>
        </div>

        <div className="border border-slate-200 rounded-md p-3.5 bg-slate-50/60">
          <div className="text-xs text-slate-500">Social Sector Stability</div>
          <div className="mt-1 text-lg font-semibold font-mono text-emerald-700 tabular-nums">
            {waveState.socialStabilityHealthPct.toFixed(1)}%
          </div>
          <div className="text-[11px] text-slate-600 mt-0.5 font-mono tabular-nums">
            Breached Hubs: {socialNodes.filter((n) => n.inCollapseZone).length} /{' '}
            {socialNodes.length}
          </div>
        </div>
      </div>

      {/* Dual Synchronized Visual Panels */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
        {/* Left: Real-Time Spatial Wavefronts & Active Collapse Zone */}
        <div className="xl:col-span-7 border border-slate-200 rounded-md p-4">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
            <div>
              <h4 className="text-xs font-semibold text-slate-900">
                Coupled Liquidity Collapse Wavefronts &amp; Active Contact Zone Ω(t)
              </h4>
              <p className="text-[11px] text-slate-500">
                Shaded columns mark active exceedance regions where |Rf_vec(x,t)| &gt; λ.
              </p>
            </div>
            <div className="flex items-center gap-3 text-[11px] font-mono">
              <span className="text-blue-700 font-semibold">― Banking f_B</span>
              <span className="text-emerald-700 font-semibold">― Social f_S</span>
              <span className="text-slate-700">- - |Rf_vec|</span>
            </div>
          </div>

          <svg viewBox={`0 0 ${waveW} ${waveH}`} className="w-full h-auto bg-slate-50/70 rounded border border-slate-200">
            {/* Active collapse zone shaded columns */}
            {waveState.omegaMask.map((flag, i) => {
              if (!flag) return null;
              const x0 = toWaveX(i);
              const colW = (waveW - padX * 2) / Math.max(1, waveState.x.length - 1) + 0.5;
              return (
                <rect
                  key={i}
                  x={x0 - colW / 2}
                  y={padY}
                  width={colW}
                  height={waveH - padY * 2}
                  fill="#f59e0b"
                  opacity={0.18}
                />
              );
            })}

            {/* Zero baseline */}
            <line
              x1={padX}
              y1={toWaveY(0)}
              x2={waveW - padX}
              y2={toWaveY(0)}
              stroke="#cbd5e1"
              strokeWidth={1}
            />

            {/* +lambda and -lambda thresholds */}
            <line
              x1={padX}
              y1={toWaveY(lambdaCap)}
              x2={waveW - padX}
              y2={toWaveY(lambdaCap)}
              stroke="#dc2626"
              strokeDasharray="4 4"
              strokeWidth={1.2}
            />
            <line
              x1={padX}
              y1={toWaveY(-lambdaCap)}
              x2={waveW - padX}
              y2={toWaveY(-lambdaCap)}
              stroke="#dc2626"
              strokeDasharray="4 4"
              strokeWidth={1.2}
            />
            <text x={padX + 4} y={toWaveY(lambdaCap) - 4} fontSize={10} fill="#dc2626" fontFamily="monospace">
              +λ = {lambdaCap.toFixed(2)}
            </text>
            <text x={padX + 4} y={toWaveY(-lambdaCap) + 12} fontSize={10} fill="#dc2626" fontFamily="monospace">
              −λ = -{lambdaCap.toFixed(2)}
            </text>

            {/* |Rf_vec| Riesz magnitude wave */}
            <polyline
              fill="none"
              stroke="#334155"
              strokeWidth={1.3}
              strokeDasharray="3 3"
              points={rfPoints}
            />

            {/* Social wave f_S */}
            <polyline
              fill="none"
              stroke="#047857"
              strokeWidth={2}
              points={socialPoints}
            />

            {/* Banking wave f_B */}
            <polyline
              fill="none"
              stroke="#1d4ed8"
              strokeWidth={2.2}
              points={bankPoints}
            />
          </svg>
        </div>

        {/* Right: Interconnected Banking <-> Social Network & Rolling Tail Trace */}
        <div className="xl:col-span-5 space-y-4">
          <div className="border border-slate-200 rounded-md p-4">
            <div className="flex items-center justify-between mb-2">
              <h4 className="text-xs font-semibold text-slate-900">
                Banking ↔ Social Wave Contagion Mesh
              </h4>
              <span className="text-[11px] font-mono text-slate-500">
                Blue = Cancelling · Amber = Reinforcing
              </span>
            </div>

            <svg viewBox="0 0 520 228" className="w-full h-auto bg-slate-50/70 rounded border border-slate-200">
              {/* Edges */}
              {waveState.edges.map((edge) => {
                const y1 = bankYMap.get(edge.fromId) ?? 40;
                const y2 = socialYMap.get(edge.toId) ?? 40;
                const strokeW = Math.min(4.2, 0.5 + edge.fluxMagnitude * 1.9);
                const opacity = Math.min(0.85, 0.14 + edge.fluxMagnitude * 0.45);
                return (
                  <line
                    key={`${edge.fromId}-${edge.toId}`}
                    x1={164}
                    y1={y1}
                    x2={356}
                    y2={y2}
                    stroke={edge.polarity === 'reinforcing' ? '#d97706' : '#1d4ed8'}
                    strokeWidth={strokeW}
                    opacity={opacity}
                  />
                );
              })}

              {/* Banking nodes (left) */}
              {bankNodes.map((n) => {
                const y = bankYMap.get(n.id) ?? 40;
                return (
                  <g key={n.id}>
                    <rect
                      x={12}
                      y={y - 18}
                      width={152}
                      height={36}
                      rx={4}
                      fill={n.inCollapseZone ? '#fef3c7' : '#ffffff'}
                      stroke={n.inCollapseZone ? '#d97706' : '#1d4ed8'}
                      strokeWidth={1.5}
                    />
                    <text x={20} y={y - 3} fontSize={10.5} fontWeight={600} fill="#0f172a">
                      {n.label}
                    </text>
                    <text x={20} y={y + 11} fontSize={9.5} fontFamily="monospace" fill="#334155">
                      f_B {n.waveLoad >= 0 ? '+' : ''}
                      {n.waveLoad.toFixed(2)} | {(n.distressRatio * 100).toFixed(0)}%λ
                    </text>
                  </g>
                );
              })}

              {/* Social nodes (right) */}
              {socialNodes.map((n) => {
                const y = socialYMap.get(n.id) ?? 40;
                return (
                  <g key={n.id}>
                    <rect
                      x={356}
                      y={y - 18}
                      width={152}
                      height={36}
                      rx={4}
                      fill={n.inCollapseZone ? '#fef3c7' : '#ffffff'}
                      stroke={n.inCollapseZone ? '#d97706' : '#047857'}
                      strokeWidth={1.5}
                    />
                    <text x={364} y={y - 3} fontSize={10.5} fontWeight={600} fill="#0f172a">
                      {n.label}
                    </text>
                    <text x={364} y={y + 11} fontSize={9.5} fontFamily="monospace" fill="#334155">
                      f_S {n.waveLoad >= 0 ? '+' : ''}
                      {n.waveLoad.toFixed(2)} | {(n.distressRatio * 100).toFixed(0)}%λ
                    </text>
                  </g>
                );
              })}
            </svg>
          </div>

          {/* Rolling Weak-(1,1) Trace */}
          <div className="border border-slate-200 rounded-md p-3.5">
            <div className="flex items-center justify-between text-[11px] mb-1.5">
              <span className="font-semibold text-slate-900">
                Real-Time C-Ceiling vs. Classical O(log {factorDimensionN}) Risk Trace
              </span>
              <span className="font-mono text-slate-500 tabular-nums">
                C = {rieszConstantC.toFixed(2)}
              </span>
            </div>
            <svg viewBox={`0 0 ${traceW} ${traceH}`} className="w-full h-auto bg-slate-50/70 rounded border border-slate-200">
              {hist.length > 1 && (
                <>
                  <polyline fill="none" stroke="#d97706" strokeWidth={1.6} strokeDasharray="4 3" points={logNTracePts} />
                  <polyline fill="none" stroke="#1d4ed8" strokeWidth={1.6} strokeDasharray="5 3" points={cBoundPts} />
                  <polyline fill="none" stroke="#047857" strokeWidth={2.2} points={weakTracePts} />
                </>
              )}
            </svg>
            <div className="flex justify-between text-[10.5px] font-mono text-slate-600 mt-1">
              <span className="text-emerald-700">― Empirical Weak-(1,1)</span>
              <span className="text-blue-700">- - Proven Ceiling C</span>
              <span className="text-amber-700">- - Classical O(log n)</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
