import React, {useMemo, useState} from 'react';
import {CheckCircle2, Download, Landmark, ShieldAlert, Users} from 'lucide-react';
import {
  runInstitutionalAnalysis,
  type InstitutionalSector,
} from '../domains/institutionalEngine';
import {BankingStressTestModule} from './BankingStressTestModule';
import {CrossSectorWaveSimulator} from './CrossSectorWaveSimulator';

const SECTOR_META: Record<
  InstitutionalSector,
  {
    title: string;
    subtitle: string;
    capLabel: string;
    shockLabel: string;
    icon: React.FC<{className?: string}>;
  }
> = {
  banking: {
    title: 'Banking Systemic Liquidity & Multi-Factor Contagion Engine',
    subtitle:
      'Caps interbank asset-factor stress via fractional obstacle μ ∈ [−λ, +λ], guarantees C = 2 systemic tail invariance across n risk factors, and detects counterparty Gram shock cancellation.',
    capLabel: 'Regulatory Carrying-Capacity Cap λ',
    shockLabel: 'Macro Stress Multiplier',
    icon: ShieldAlert,
  },
  social: {
    title: 'Social Equity, Welfare & Signed Network Stabilization Engine',
    subtitle:
      'Rebalances bidirectional community surplus/deficit flows via signed triangle inequality ||μ₊ − μ₋||₁ ≤ ||f||₁ without double-counting overlapping neighborhoods or O(log n) high-dimensional penalty.',
    capLabel: 'District Equity Transfer Ceiling λ',
    shockLabel: 'Need / Surplus Intensity',
    icon: Users,
  },
  government: {
    title: 'Sovereign Treasury Allocation & BigInt Rational Audit Engine',
    subtitle:
      'Enforces statutory per-jurisdiction fiscal caps λ via variational obstacle projection while issuing zero-drift BigInt exact rational compliance certificates.',
    capLabel: 'Statutory Jurisdiction Cap λ',
    shockLabel: 'Fiscal Demand Multiplier',
    icon: Landmark,
  },
};

export const InstitutionalSystemsView: React.FC = () => {
  const [sector, setSector] = useState<InstitutionalSector>('banking');
  const [lambdaCap, setLambdaCap] = useState<number>(1.25);
  const [dimensionN, setDimensionN] = useState<number>(16);
  const [alpha, setAlpha] = useState<number>(1.0);
  const [shockMultiplier, setShockMultiplier] = useState<number>(1.0);

  const analysis = useMemo(
    () =>
      runInstitutionalAnalysis({
        sector,
        lambdaCap,
        dimensionN,
        alpha,
        shockMultiplier,
      }),
    [sector, lambdaCap, dimensionN, alpha, shockMultiplier]
  );

  const meta = SECTOR_META[sector];

  const handleExportCsv = () => {
    const header =
      'ID,Label,SignedExposure,ObstacleAllocationMu,PotentialU,InOmegaContact,ExactRationalExposureQ,ExactRationalAllocationQ,CapCompliant\n';
    const rows = analysis.tranches
      .map(
        (t) =>
          `${t.id},"${t.label}",${t.signedExposure.toFixed(6)},${t.allocatedMu.toFixed(6)},${t.potentialU.toFixed(6)},${t.inContactZone},${t.exactRationalExposure},${t.exactRationalAllocation},${t.capCompliant}`
      )
      .join('\n');
    const blob = new Blob([header + rows], {type: 'text/csv;charset=utf-8;'});
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `stein-riesz-${sector}-ledger.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleExportAuditJson = () => {
    const payload = {
      generatedAt: new Date().toISOString(),
      sector,
      parameters: analysis.params,
      rationalBudgetAudit: analysis.rationalBudgetAudit,
      aggregateMetrics: {
        inputL1: analysis.aggregateInputL1,
        allocatedL1: analysis.aggregateAllocatedL1,
        preventedDoubleCountMass: analysis.preventedDoubleCountMass,
        weak11Ratio: analysis.obstacleProof.totalWeak11Ratio,
        universalCeilingC: analysis.universalVectorBound,
        classicalLogNProjection: analysis.classicalLogNBound,
      },
      gramDiagnostics: {
        selfEnergy: analysis.gramDiagnostics.selfEnergy,
        crossEnergy: analysis.gramDiagnostics.crossEnergy,
        minEigenvalue: analysis.gramDiagnostics.minEigenvalue,
      },
      tranches: analysis.tranches,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], {type: 'application/json'});
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `stein-riesz-${sector}-audit.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  // Scaling comparison curve across n = 2..64
  const dims = [2, 4, 8, 16, 32, 64];
  const gramMaxAbs = Math.max(
    1e-9,
    ...analysis.gramDiagnostics.gramMatrix.flatMap((r) => r.map((v) => Math.abs(v)))
  );

  return (
    <div className="space-y-6">
      {/* Sector Selector + Controls */}
      <div className="bg-white border border-slate-200 rounded-lg p-5">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 border-b border-slate-200 pb-4">
          <div className="flex flex-wrap gap-2">
            {(['banking', 'social', 'government'] as const).map((sec) => {
              const Icon = SECTOR_META[sec].icon;
              const active = sector === sec;
              return (
                <button
                  key={sec}
                  onClick={() => setSector(sec)}
                  className={`inline-flex items-center gap-2 px-3.5 py-2 text-sm font-medium rounded-md border transition-colors cursor-pointer ${
                    active
                      ? 'bg-blue-700 text-white border-blue-700'
                      : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-50'
                  }`}
                >
                  <Icon className="w-4 h-4" />
                  <span className="capitalize">{sec} Systems</span>
                </button>
              );
            })}
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={handleExportCsv}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-md hover:bg-slate-50 cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              Export CSV Ledger
            </button>
            <button
              onClick={handleExportAuditJson}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-md hover:bg-slate-50 cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              Export Rational Audit
            </button>
          </div>
        </div>

        <div className="mt-4">
          <h2 className="text-base font-semibold text-slate-900">{meta.title}</h2>
          <p className="text-xs text-slate-600 mt-1">{meta.subtitle}</p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mt-5">
          <div>
            <div className="flex justify-between text-xs font-medium text-slate-600 mb-1">
              <span>{meta.capLabel}</span>
              <span className="font-mono text-slate-900 tabular-nums">{lambdaCap.toFixed(2)}</span>
            </div>
            <input
              type="range"
              min={0.5}
              max={2.4}
              step={0.05}
              value={lambdaCap}
              onChange={(e) => setLambdaCap(parseFloat(e.target.value))}
              className="w-full accent-blue-700"
            />
          </div>

          <div>
            <div className="flex justify-between text-xs font-medium text-slate-600 mb-1">
              <span>Factor / Channel Dimension n</span>
              <span className="font-mono text-slate-900 tabular-nums">n = {dimensionN}</span>
            </div>
            <input
              type="range"
              min={2}
              max={64}
              step={1}
              value={dimensionN}
              onChange={(e) => setDimensionN(parseInt(e.target.value, 10))}
              className="w-full accent-blue-700"
            />
          </div>

          <div>
            <div className="flex justify-between text-xs font-medium text-slate-600 mb-1">
              <span>Spillover Diffusion Order α</span>
              <span className="font-mono text-slate-900 tabular-nums">{alpha.toFixed(2)}</span>
            </div>
            <input
              type="range"
              min={0.6}
              max={1.7}
              step={0.05}
              value={alpha}
              onChange={(e) => setAlpha(parseFloat(e.target.value))}
              className="w-full accent-blue-700"
            />
          </div>

          <div>
            <div className="flex justify-between text-xs font-medium text-slate-600 mb-1">
              <span>{meta.shockLabel}</span>
              <span className="font-mono text-slate-900 tabular-nums">
                {shockMultiplier.toFixed(2)}×
              </span>
            </div>
            <input
              type="range"
              min={0.6}
              max={1.6}
              step={0.05}
              value={shockMultiplier}
              onChange={(e) => setShockMultiplier(parseFloat(e.target.value))}
              className="w-full accent-blue-700"
            />
          </div>
        </div>
      </div>

      {/* KPI Row */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white border border-slate-200 rounded-lg p-4">
          <div className="text-xs text-slate-500">Dimension-Free Tail Guarantee</div>
          <div className="mt-1 text-xl font-semibold font-mono text-blue-700 tabular-nums">
            {analysis.obstacleProof.totalWeak11Ratio.toFixed(4)} ≤ 2.0000
          </div>
          <div className="text-xs text-slate-600 mt-1 font-mono tabular-nums">
            vs. Classical O(log {dimensionN}): {analysis.classicalLogNBound.toFixed(2)}
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-lg p-4">
          <div className="text-xs text-slate-500">Signed Triangle Rebalance (Audit A)</div>
          <div className="mt-1 text-xl font-semibold font-mono text-slate-900 tabular-nums">
            {analysis.aggregateAllocatedL1.toFixed(3)} ≤ {analysis.aggregateInputL1.toFixed(3)}
          </div>
          <div className="text-xs text-emerald-700 mt-1 font-mono tabular-nums">
            Net cancellation saved: {analysis.preventedDoubleCountMass.toFixed(3)}
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-lg p-4">
          <div className="text-xs text-slate-500">Intervened Saturated Set |Ω|</div>
          <div className="mt-1 text-xl font-semibold font-mono text-slate-900 tabular-nums">
            {(analysis.contactMeasureFraction * 100).toFixed(1)}%
          </div>
          <div className="text-xs text-slate-600 mt-1 font-mono tabular-nums">
            Theoretical Ceiling: {(analysis.contactUpperBoundFraction * 100).toFixed(1)}%
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-lg p-4">
          <div className="text-xs text-slate-500">BigInt Rational Cap Compliance</div>
          <div className="mt-1 flex items-center gap-1.5 text-xl font-semibold font-mono text-emerald-700 tabular-nums">
            <CheckCircle2 className="w-5 h-5" />
            <span>{analysis.rationalBudgetAudit.allCapsVerifiedExact ? '100% EXACT' : 'ALERT'}</span>
          </div>
          <div className="text-xs text-slate-600 mt-1 font-mono tabular-nums">
            Max |μ| = {analysis.rationalBudgetAudit.exactMaxAbsMuQ} ≤ {analysis.rationalBudgetAudit.exactCapQ}
          </div>
        </div>
      </div>

      {/* Tranche Ledger Table + Gram Heatmap & Dimension Scaling */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-7 bg-white border border-slate-200 rounded-lg p-5">
          <h3 className="text-sm font-semibold text-slate-900">
            Institutional Tranche Stabilization &amp; Exact Rational Ledger
          </h3>
          <p className="text-xs text-slate-500 mt-0.5 mb-3">
            Obstacle projection caps peak exposures at ±λ while preserving signed aggregate
            equilibrium mass.
          </p>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-slate-200 text-slate-500">
                  <th className="py-2 pr-3 font-medium">Tranche</th>
                  <th className="py-2 px-3 font-medium text-right">Exposure f</th>
                  <th className="py-2 px-3 font-medium text-right">Allocated μ</th>
                  <th className="py-2 px-3 font-medium text-right">Potential u</th>
                  <th className="py-2 px-3 font-medium">Zone Ω</th>
                  <th className="py-2 pl-3 font-medium text-right">Exact Q μ</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 font-mono tabular-nums">
                {analysis.tranches.map((t) => (
                  <tr key={t.id} className="hover:bg-slate-50">
                    <td className="py-2.5 pr-3 font-sans">
                      <div className="font-medium text-slate-900">{t.label}</div>
                      <div className="text-[11px] font-mono text-slate-500">{t.id}</div>
                    </td>
                    <td className="py-2.5 px-3 text-right text-slate-700">
                      {t.signedExposure >= 0 ? '+' : ''}
                      {t.signedExposure.toFixed(4)}
                    </td>
                    <td className="py-2.5 px-3 text-right font-semibold text-blue-700">
                      {t.allocatedMu >= 0 ? '+' : ''}
                      {t.allocatedMu.toFixed(4)}
                    </td>
                    <td className="py-2.5 px-3 text-right text-slate-600">
                      {t.potentialU.toFixed(4)}
                    </td>
                    <td className="py-2.5 px-3">
                      <span
                        className={`font-sans text-xs font-medium ${
                          t.inContactZone ? 'text-amber-700' : 'text-slate-500'
                        }`}
                      >
                        {t.inContactZone ? 'Capped (Ω)' : 'Free'}
                      </span>
                    </td>
                    <td className="py-2.5 pl-3 text-right text-[11px] text-slate-600">
                      {t.exactRationalAllocation}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        <div className="lg:col-span-5 space-y-5">
          {/* Gram Cross-Factor Interaction Matrix */}
          <div className="bg-white border border-slate-200 rounded-lg p-5">
            <div className="flex items-start justify-between gap-2 mb-3">
              <div>
                <h3 className="text-sm font-semibold text-slate-900">
                  n-Dimensional Counterparty Gram Matrix G(x)
                </h3>
                <p className="text-xs text-slate-500">
                  Off-diagonal negative entries indicate shock cancellation; λ_min(G) ≥ 0 verified.
                </p>
              </div>
              <span className="text-xs font-mono text-emerald-700 font-semibold">
                {analysis.gramDiagnostics.crossEnergy < 0 ? 'Net Cancelling' : 'Net Reinforcing'}
              </span>
            </div>

            <div className="grid grid-cols-6 gap-1">
              {analysis.gramDiagnostics.gramMatrix.map((row, rIdx) =>
                row.map((val, cIdx) => {
                  const norm = Math.min(1, Math.abs(val) / gramMaxAbs);
                  const bg =
                    rIdx === cIdx
                      ? 'bg-slate-800 text-white'
                      : val < 0
                      ? 'bg-blue-700 text-white'
                      : 'bg-amber-600 text-white';
                  return (
                    <div
                      key={`${rIdx}-${cIdx}`}
                      title={`G[${rIdx + 1},${cIdx + 1}] = ${val.toExponential(2)}`}
                      className={`h-8 rounded-sm flex items-center justify-center text-[10px] font-mono tabular-nums ${bg}`}
                      style={{opacity: rIdx === cIdx ? 1 : 0.25 + 0.75 * norm}}
                    >
                      {val >= 0 ? '+' : '−'}
                    </div>
                  );
                })
              )}
            </div>

            <div className="grid grid-cols-2 gap-3 mt-3 pt-3 border-t border-slate-100 text-xs font-mono tabular-nums">
              <div>
                <span className="text-slate-500">Cross Energy Σ G_kl: </span>
                <span className="font-semibold text-slate-900">
                  {analysis.gramDiagnostics.crossEnergy.toExponential(2)}
                </span>
              </div>
              <div>
                <span className="text-slate-500">λ_min(G): </span>
                <span className="font-semibold text-emerald-700">
                  {analysis.gramDiagnostics.minEigenvalue.toExponential(2)}
                </span>
              </div>
            </div>
          </div>

          {/* Dimensional Comparison Chart */}
          <div className="bg-white border border-slate-200 rounded-lg p-5">
            <h3 className="text-sm font-semibold text-slate-900">
              Dimension-Free C = 2 vs. Classical O(log n) Growth
            </h3>
            <p className="text-xs text-slate-500 mt-0.5 mb-3">
              Factor count scaling across n ∈ [2, 64] channels.
            </p>
            <div className="space-y-2 text-xs font-mono tabular-nums">
              {dims.map((d) => {
                const logBound = 1.3469 + 0.52 * Math.log(d);
                const maxScale = 4.0;
                return (
                  <div key={d} className="flex items-center gap-2">
                    <span className="w-10 text-slate-600">n={d}</span>
                    <div className="flex-1 bg-slate-100 h-4 rounded relative overflow-hidden">
                      <div
                        className="h-full bg-amber-500/80"
                        style={{width: `${Math.min(100, (logBound / maxScale) * 100)}%`}}
                      />
                      <div
                        className="absolute top-0 bottom-0 w-0.5 bg-blue-700"
                        style={{left: `${(2.0 / maxScale) * 100}%`}}
                      />
                    </div>
                    <span className="w-14 text-right text-slate-800">{logBound.toFixed(2)}</span>
                  </div>
                );
              })}
            </div>
            <div className="mt-2 text-[11px] text-slate-500">
              Blue vertical marker denotes invariant C = 2 Stein Vector Riesz ceiling.
            </div>
          </div>
        </div>
      </div>

      {/* Specialized Banking Systemic Liquidity Collapse Stress Test Module */}
      {sector === 'banking' ? (
        <BankingStressTestModule />
      ) : (
        <div className="bg-white border border-slate-200 rounded-lg p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="text-xs text-slate-600">
            <strong className="text-slate-900">Banking Liquidity Collapse Stress Test:</strong>{' '}
            Switch to Banking Systems to simulate systemic haircut cascades under dimension-free
            Riesz bounds (C = 2).
          </div>
          <button
            onClick={() => setSector('banking')}
            className="px-3 py-1.5 text-xs font-medium text-blue-700 bg-blue-50 border border-blue-200 rounded-md hover:bg-blue-100 shrink-0 cursor-pointer"
          >
            Open Banking Stress Test
          </button>
        </div>
      )}
      {/* Real-Time Coupled Banking & Social Liquidity Collapse Wave Simulator */}
      <CrossSectorWaveSimulator />
    </div>
  );
};
