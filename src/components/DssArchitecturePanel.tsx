import React, {useMemo, useState} from 'react';
import {computeDssBenchmarks, DSS_ARCHITECTURE_LAYERS} from '../domains/dssArchitecture';

export const DssArchitecturePanel: React.FC = () => {
  const [factorDimensionN, setFactorDimensionN] = useState<number>(48);
  const [portfolioScaleBillions, setPortfolioScaleBillions] = useState<number>(120);
  const [socialRecordsMillions, setSocialRecordsMillions] = useState<number>(85);
  const [thresholdLambda, setThresholdLambda] = useState<number>(1.15);

  const bench = useMemo(
    () =>
      computeDssBenchmarks({
        factorDimensionN,
        portfolioScaleBillions,
        socialRecordsMillions,
        thresholdLambda,
      }),
    [factorDimensionN, portfolioScaleBillions, socialRecordsMillions, thresholdLambda]
  );

  // Dimension comparison chart points across n = 4..256
  const sampleDims = [4, 8, 16, 32, 64, 128, 256];

  return (
    <div className="space-y-6">
      {/* Architecture Blueprint Pipeline */}
      <div className="bg-white border border-slate-200 rounded-lg p-6">
        <div className="border-b border-slate-200 pb-4">
          <p className="text-xs font-medium uppercase tracking-wider text-slate-500">
            Decision-Support System Architecture · Dimension-Free Weak-(1,1) Kernel
          </p>
          <h2 className="mt-1 text-lg font-semibold text-slate-900">
            Four-Layer Pipeline for Banking Capital Stability &amp; Large-Scale Social Analytics
          </h2>
          <p className="mt-1 text-sm text-slate-600">
            Replaces coordinate-by-coordinate <span className="font-mono">O(log n)</span> risk and
            variance inflation with the dimension-invariant vector Riesz bound{' '}
            <span className="font-mono">|&#123;|Rf| &gt; λ&#125;| ≤ (2/λ)||f||₁</span> and obstacle
            contact sparsification.
          </p>
        </div>

        {/* Clean 4-Layer Architectural Flow */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 mt-5">
          {DSS_ARCHITECTURE_LAYERS.map((layer) => (
            <div
              key={layer.layerNumber}
              className="p-4 bg-slate-50 border border-slate-200 rounded-md flex flex-col justify-between gap-3"
            >
              <div className="space-y-2">
                <div className="flex items-center justify-between text-xs font-mono text-slate-500">
                  <span>Layer {layer.layerNumber}</span>
                </div>
                <h3 className="text-sm font-semibold text-slate-900">{layer.name}</h3>
                <div className="p-2 bg-white border border-slate-200 rounded text-[11px] font-mono text-blue-700">
                  {layer.mathematicalPrimitive}
                </div>
                <div className="text-xs text-slate-600 space-y-1.5 pt-1">
                  <div>
                    <strong className="text-slate-800">Banking:</strong> {layer.bankingRole}
                  </div>
                  <div>
                    <strong className="text-slate-800">Social:</strong> {layer.socialRole}
                  </div>
                </div>
              </div>
              <div className="pt-2 border-t border-slate-200 text-[11px] font-medium text-emerald-700">
                {layer.guarantee}
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Live Banking Stability & Social Throughput Benchmark Simulator */}
      <div className="bg-white border border-slate-200 rounded-lg p-6">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-2 border-b border-slate-200 pb-4">
          <div>
            <h3 className="text-base font-semibold text-slate-900">
              Quantitative Impact Simulator: Capital Stability &amp; Streaming Efficiency
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Adjust factor dimensionality n and portfolio/dataset scale to measure eliminated
              O(log n) reserve distortion and Ω-filtering speedup.
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mt-4">
          <div>
            <div className="flex justify-between text-xs font-medium text-slate-600 mb-1">
              <span>Feature / Risk Factors n</span>
              <span className="font-mono text-slate-900 tabular-nums">n = {factorDimensionN}</span>
            </div>
            <input
              type="range"
              min={4}
              max={256}
              step={4}
              value={factorDimensionN}
              onChange={(e) => setFactorDimensionN(parseInt(e.target.value, 10))}
              className="w-full accent-blue-700"
            />
          </div>

          <div>
            <div className="flex justify-between text-xs font-medium text-slate-600 mb-1">
              <span>Banking Exposure Pool ($B)</span>
              <span className="font-mono text-slate-900 tabular-nums">
                ${portfolioScaleBillions}B
              </span>
            </div>
            <input
              type="range"
              min={10}
              max={500}
              step={10}
              value={portfolioScaleBillions}
              onChange={(e) => setPortfolioScaleBillions(parseInt(e.target.value, 10))}
              className="w-full accent-blue-700"
            />
          </div>

          <div>
            <div className="flex justify-between text-xs font-medium text-slate-600 mb-1">
              <span>Social Records Stream (M)</span>
              <span className="font-mono text-slate-900 tabular-nums">
                {socialRecordsMillions}M rows
              </span>
            </div>
            <input
              type="range"
              min={10}
              max={300}
              step={5}
              value={socialRecordsMillions}
              onChange={(e) => setSocialRecordsMillions(parseInt(e.target.value, 10))}
              className="w-full accent-blue-700"
            />
          </div>

          <div>
            <div className="flex justify-between text-xs font-medium text-slate-600 mb-1">
              <span>Obstacle Threshold λ</span>
              <span className="font-mono text-slate-900 tabular-nums">
                {thresholdLambda.toFixed(2)}
              </span>
            </div>
            <input
              type="range"
              min={0.5}
              max={2.0}
              step={0.05}
              value={thresholdLambda}
              onChange={(e) => setThresholdLambda(parseFloat(e.target.value))}
              className="w-full accent-blue-700"
            />
          </div>
        </div>

        {/* Results Row */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mt-5 pt-4 border-t border-slate-100">
          <div className="p-3.5 bg-slate-50 border border-slate-200 rounded-md">
            <div className="text-xs text-slate-500">Classical O(log n) vs. Stein C = 2</div>
            <div className="mt-1 text-xl font-semibold font-mono text-slate-900 tabular-nums">
              {bench.classicalLogNFactor.toFixed(2)}× → 2.00×
            </div>
            <div className="text-xs text-emerald-700 mt-1 font-mono tabular-nums">
              Buffer bloat removed: {bench.capitalBufferReductionPct.toFixed(1)}%
            </div>
          </div>

          <div className="p-3.5 bg-slate-50 border border-slate-200 rounded-md">
            <div className="text-xs text-slate-500">Banking Liquidity Capital Released</div>
            <div className="mt-1 text-xl font-semibold font-mono text-blue-700 tabular-nums">
              ${bench.capitalReleasedBillions.toFixed(2)}B
            </div>
            <div className="text-xs text-slate-500 mt-1 font-mono tabular-nums">
              Exact Q: {bench.exactCapitalRatioQ}
            </div>
          </div>

          <div className="p-3.5 bg-slate-50 border border-slate-200 rounded-md">
            <div className="text-xs text-slate-500">Social Anomaly Isolation |Ω|</div>
            <div className="mt-1 text-xl font-semibold font-mono text-slate-900 tabular-nums">
              {bench.recordsIsolatedToOmegaMillions.toFixed(1)}M / {socialRecordsMillions}M
            </div>
            <div className="text-xs text-slate-600 mt-1 font-mono tabular-nums">
              {(bench.contactZoneFraction * 100).toFixed(1)}% active contact set
            </div>
          </div>

          <div className="p-3.5 bg-slate-50 border border-slate-200 rounded-md">
            <div className="text-xs text-slate-500">Vector Pipeline Throughput Gain</div>
            <div className="mt-1 text-xl font-semibold font-mono text-emerald-700 tabular-nums">
              {bench.processingSpeedupFactor.toFixed(1)}× faster
            </div>
            <div className="text-xs text-slate-500 mt-1 font-mono tabular-nums">
              vs {factorDimensionN} scalar R_j coordinate passes
            </div>
          </div>
        </div>

        {/* Scaling Chart across n = 4..256 */}
        <div className="mt-5 pt-4 border-t border-slate-100">
          <div className="text-xs font-semibold text-slate-800 mb-3">
            Systemic Tail Reserve Multiplier Across Factor Dimension n ∈ [4, 256]
          </div>
          <div className="space-y-2 text-xs font-mono tabular-nums">
            {sampleDims.map((d) => {
              const row = computeDssBenchmarks({
                factorDimensionN: d,
                portfolioScaleBillions,
                socialRecordsMillions,
                thresholdLambda,
              });
              const maxBar = 5.0;
              return (
                <div key={d} className="flex items-center gap-3">
                  <span className="w-12 text-slate-600">n={d}</span>
                  <div className="flex-1 h-4 bg-slate-100 rounded relative overflow-hidden">
                    <div
                      className="h-full bg-amber-500/80"
                      style={{width: `${Math.min(100, (row.classicalLogNFactor / maxBar) * 100)}%`}}
                    />
                    <div
                      className="absolute top-0 bottom-0 w-0.5 bg-blue-700"
                      style={{left: `${(2.0 / maxBar) * 100}%`}}
                    />
                  </div>
                  <span className="w-24 text-right text-slate-700">
                    {row.classicalLogNFactor.toFixed(2)} vs 2.00
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
};
