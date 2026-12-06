import React, {useMemo, useState} from 'react';
import {AlertTriangle, CheckCircle2} from 'lucide-react';
import {
  runBankingSystemicStressTest,
  type BankingStressScenarioId,
} from '../domains/institutionalEngine';

const SCENARIO_LABELS: Record<BankingStressScenarioId, string> = {
  'repo-cre-freeze': 'Repo Freeze + CRE Debt Contagion',
  'cross-border-run': 'Cross-Border FX Liquidity Run',
  'sovereign-haircut': 'Sovereign Collateral Haircut Shock',
};

export const BankingStressTestModule: React.FC = () => {
  const [scenarioId, setScenarioId] = useState<BankingStressScenarioId>('repo-cre-freeze');
  const [shockSeverity, setShockSeverity] = useState<number>(1.65);
  const [liquidityThresholdLambda, setLiquidityThresholdLambda] = useState<number>(1.15);
  const [factorDimensionN, setFactorDimensionN] = useState<number>(48);

  const report = useMemo(
    () =>
      runBankingSystemicStressTest({
        scenarioId,
        shockSeverity,
        liquidityThresholdLambda,
        factorDimensionN,
      }),
    [scenarioId, shockSeverity, liquidityThresholdLambda, factorDimensionN]
  );

  // SVG chart: shock severity curve comparing verified Riesz tail vs C=2 vs classical O(log n)
  const w = 620;
  const h = 230;
  const padL = 46;
  const padR = 20;
  const padT = 20;
  const padB = 34;
  const pW = w - padL - padR;
  const pH = h - padT - padB;
  const maxY = Math.max(4.5, ...report.curve.map((c) => c.classicalLogNCollapseRisk * 1.1));

  const xPos = (i: number) => padL + (i / (report.curve.length - 1)) * pW;
  const yPos = (val: number) => padT + (1 - Math.min(val, maxY) / maxY) * pH;

  const steinPath = report.curve
    .map(
      (pt, i) =>
        `${i === 0 ? 'M' : 'L'} ${xPos(i).toFixed(1)} ${yPos(pt.steinVectorTailRatio).toFixed(1)}`
    )
    .join(' ');

  const classicalPath = report.curve
    .map(
      (pt, i) =>
        `${i === 0 ? 'M' : 'L'} ${xPos(i).toFixed(1)} ${yPos(pt.classicalLogNCollapseRisk).toFixed(1)}`
    )
    .join(' ');

  const yC2 = yPos(2.0);
  const isContained = report.collapseVerdict === 'Dimension-Invariant Contained';

  return (
    <div className="bg-white border border-slate-200 rounded-lg p-6 space-y-5">
      {/* Header & Verdict */}
      <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-4 border-b border-slate-200 pb-4">
        <div>
          <p className="text-xs font-medium uppercase tracking-wider text-slate-500">
            Systemic Liquidity Collapse Stress Test · Dimension-Free Riesz Bound
          </p>
          <h3 className="mt-1 text-base font-semibold text-slate-900">
            Interbank Contagion &amp; Haircut Cascade Simulator (C = 2 Invariant Ceiling)
          </h3>
          <p className="mt-1 text-xs text-slate-600 max-w-3xl">
            Simulates multi-desk funding runs across <span className="font-mono">n</span>{' '}
            correlated balance-sheet factors. Verifies whether the dimension-independent bound{' '}
            <span className="font-mono">|&#123;|Rf| &gt; λ&#125;| ≤ (2/λ)||f||₁</span> contains
            systemic distress without triggering <span className="font-mono">O(log n)</span> reserve
            collapse.
          </p>
        </div>

        <div className="inline-flex items-center gap-2 text-xs font-semibold shrink-0 pt-1">
          {isContained ? (
            <CheckCircle2 className="w-4 h-4 text-emerald-700" />
          ) : (
            <AlertTriangle className="w-4 h-4 text-amber-700" />
          )}
          <span className={isContained ? 'text-emerald-700' : 'text-amber-700'}>
            {report.collapseVerdict}
          </span>
        </div>
      </div>

      {/* Stress Parameters */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div>
          <label className="block text-xs font-medium text-slate-600 mb-1.5">
            Collapse Scenario Profile
          </label>
          <select
            value={scenarioId}
            onChange={(e) => setScenarioId(e.target.value as BankingStressScenarioId)}
            className="w-full px-3 py-2 text-xs font-medium bg-white border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-600"
          >
            {(Object.keys(SCENARIO_LABELS) as BankingStressScenarioId[]).map((id) => (
              <option key={id} value={id}>
                {SCENARIO_LABELS[id]}
              </option>
            ))}
          </select>
        </div>

        <div>
          <div className="flex justify-between text-xs font-medium text-slate-600 mb-1.5">
            <span>Shock Severity σ</span>
            <span className="font-mono text-slate-900 tabular-nums">
              {shockSeverity.toFixed(2)}×
            </span>
          </div>
          <input
            type="range"
            min={0.8}
            max={3.0}
            step={0.05}
            value={shockSeverity}
            onChange={(e) => setShockSeverity(parseFloat(e.target.value))}
            className="w-full accent-blue-700 cursor-pointer"
          />
        </div>

        <div>
          <div className="flex justify-between text-xs font-medium text-slate-600 mb-1.5">
            <span>Liquidity Buffer Cap λ</span>
            <span className="font-mono text-slate-900 tabular-nums">
              {liquidityThresholdLambda.toFixed(2)}
            </span>
          </div>
          <input
            type="range"
            min={0.45}
            max={2.2}
            step={0.05}
            value={liquidityThresholdLambda}
            onChange={(e) => setLiquidityThresholdLambda(parseFloat(e.target.value))}
            className="w-full accent-blue-700 cursor-pointer"
          />
        </div>

        <div>
          <div className="flex justify-between text-xs font-medium text-slate-600 mb-1.5">
            <span>Risk Factor Dimension n</span>
            <span className="font-mono text-slate-900 tabular-nums">n = {factorDimensionN}</span>
          </div>
          <input
            type="range"
            min={2}
            max={128}
            step={2}
            value={factorDimensionN}
            onChange={(e) => setFactorDimensionN(parseInt(e.target.value, 10))}
            className="w-full accent-blue-700 cursor-pointer"
          />
        </div>
      </div>

      {/* KPI Metrics Row */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 pt-2">
        <div className="p-3.5 bg-slate-50 border border-slate-200 rounded-md">
          <div className="text-xs text-slate-500">Verified Riesz Tail Ratio</div>
          <div className="mt-1 text-lg font-semibold font-mono text-blue-700 tabular-nums">
            {report.verifiedWeakRatio.toFixed(4)} ≤ 2.0000
          </div>
          <div className="text-[11px] text-slate-600 mt-0.5">Dimension-free upper bound</div>
        </div>

        <div className="p-3.5 bg-slate-50 border border-slate-200 rounded-md">
          <div className="text-xs text-slate-500">Classical O(log n) Risk Ratio</div>
          <div className="mt-1 text-lg font-semibold font-mono text-amber-700 tabular-nums">
            {report.classicalLogNRiskRatio.toFixed(3)}×
          </div>
          <div className="text-[11px] text-emerald-700 mt-0.5 font-mono tabular-nums">
            Buffer bloat saved: {report.liquidityBufferSavedPct.toFixed(1)}%
          </div>
        </div>

        <div className="p-3.5 bg-slate-50 border border-slate-200 rounded-md">
          <div className="text-xs text-slate-500">Backstop Contact Zone |Ω|</div>
          <div className="mt-1 text-lg font-semibold font-mono text-slate-900 tabular-nums">
            {(report.contactBackstopFraction * 100).toFixed(1)}%
          </div>
          <div className="text-[11px] text-slate-600 mt-0.5 font-mono tabular-nums">
            Ceiling ≤ {(report.contactTheoreticalCeiling * 100).toFixed(1)}%
          </div>
        </div>

        <div className="p-3.5 bg-slate-50 border border-slate-200 rounded-md">
          <div className="text-xs text-slate-500">Gram Cross-Desk Cancellation</div>
          <div className="mt-1 text-lg font-semibold font-mono text-slate-900 tabular-nums">
            {report.gramNetCancellation.toExponential(2)}
          </div>
          <div className="text-[11px] text-emerald-700 mt-0.5 font-mono tabular-nums">
            λ_min(G) = {report.gramMinEigenvalue.toExponential(2)} ≥ 0
          </div>
        </div>
      </div>

      {/* Chart + Desk Cascade Table */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 pt-2">
        <div className="lg:col-span-6 border border-slate-200 rounded-md p-4">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
            <h4 className="text-xs font-semibold text-slate-900">
              Liquidity Tail Collapse Curve vs. Shock Severity σ
            </h4>
            <div className="flex items-center gap-3 text-[11px] text-slate-600">
              <span className="inline-flex items-center gap-1">
                <span className="w-3 h-0.5 bg-blue-700 inline-block" /> Stein Riesz Tail
              </span>
              <span className="inline-flex items-center gap-1">
                <span className="w-3 h-0.5 bg-emerald-700 inline-block" /> C = 2 Ceiling
              </span>
              <span className="inline-flex items-center gap-1">
                <span className="w-3 h-0.5 bg-amber-600 inline-block" /> Classical O(log n)
              </span>
            </div>
          </div>

          <svg viewBox={`0 0 ${w} ${h}`} className="w-full h-56 select-none">
            {[0, 1, 2, 3, 4].map((val) => {
              if (val > maxY) return null;
              const y = yPos(val);
              return (
                <g key={val}>
                  <line
                    x1={padL}
                    y1={y}
                    x2={w - padR}
                    y2={y}
                    stroke="#e2e8f0"
                    strokeWidth={1}
                  />
                  <text
                    x={padL - 6}
                    y={y + 3}
                    textAnchor="end"
                    className="text-[10px] fill-slate-500 font-mono"
                  >
                    {val.toFixed(1)}
                  </text>
                </g>
              );
            })}

            <line
              x1={padL}
              y1={yC2}
              x2={w - padR}
              y2={yC2}
              stroke="#047857"
              strokeWidth={1.6}
              strokeDasharray="5 3"
            />

            <path d={classicalPath} fill="none" stroke="#d97706" strokeWidth="2.0" />
            <path d={steinPath} fill="none" stroke="#1d4ed8" strokeWidth="2.4" />

            {report.curve.map((pt, i) => (
              <g key={pt.severity}>
                <circle cx={xPos(i)} cy={yPos(pt.steinVectorTailRatio)} r="3" fill="#1d4ed8" />
                <text
                  x={xPos(i)}
                  y={h - 10}
                  textAnchor="middle"
                  className="text-[10px] fill-slate-500 font-mono"
                >
                  {pt.severity.toFixed(1)}×
                </text>
              </g>
            ))}
          </svg>
        </div>

        <div className="lg:col-span-6 border border-slate-200 rounded-md p-4 overflow-x-auto">
          <h4 className="text-xs font-semibold text-slate-900 mb-2">
            Desk-Level Liquidity Absorption &amp; Rational Residual Status
          </h4>
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-slate-200 text-slate-500">
                <th className="py-2 pr-2 font-medium">Desk</th>
                <th className="py-2 px-2 font-medium text-right">Shock f</th>
                <th className="py-2 px-2 font-medium text-right">Capped μ</th>
                <th className="py-2 px-2 font-medium text-right">Overflow</th>
                <th className="py-2 pl-2 font-medium text-right">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 font-mono tabular-nums">
              {report.desks.map((d) => (
                <tr key={d.deskId} className="hover:bg-slate-50">
                  <td className="py-2 pr-2 font-sans">
                    <div className="font-medium text-slate-900">{d.deskName}</div>
                    <div className="text-[11px] font-mono text-slate-500">{d.deskId}</div>
                  </td>
                  <td className="py-2 px-2 text-right text-slate-700">
                    {d.rawShockExposure >= 0 ? '+' : ''}
                    {d.rawShockExposure.toFixed(3)}
                  </td>
                  <td className="py-2 px-2 text-right font-semibold text-blue-700">
                    {d.stabilizedAllocationMu >= 0 ? '+' : ''}
                    {d.stabilizedAllocationMu.toFixed(3)}
                  </td>
                  <td className="py-2 px-2 text-right text-slate-600">
                    {d.overflowLiquidityGap.toFixed(3)}
                  </td>
                  <td className="py-2 pl-2 text-right font-sans">
                    <span
                      className={`font-medium ${
                        d.backstopTriggered ? 'text-amber-700' : 'text-emerald-700'
                      }`}
                    >
                      {d.survivalStatus}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
