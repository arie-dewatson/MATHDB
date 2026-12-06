import React, {useMemo, useState} from 'react';
import {
  Check,
  Copy,
  Download,
  Eye,
  FileCode2,
  FileText,
  RefreshCw,
  ShieldCheck,
} from 'lucide-react';
import {
  TRANSLATION_STEPS,
  generatePublicationLatexDocument,
  getLeanProjectFiles,
  type FormalStatus,
} from '../math/leanFormalizer';
import {runFullVerificationSuite} from '../math/proofRunner';

export const Lean4FormalizerView: React.FC = () => {
  const leanFiles = useMemo(() => getLeanProjectFiles(), []);
  const [runCounter, setRunCounter] = useState<number>(0);
  const suiteWitness = useMemo(() => {
    void runCounter;
    return runFullVerificationSuite();
  }, [runCounter]);

  const [selectedStepId, setSelectedStepId] = useState<string>(TRANSLATION_STEPS[0].id);
  const [selectedFilePath, setSelectedFilePath] = useState<string>('SteinRiesz/Obstacle.lean');
  const [copiedPath, setCopiedPath] = useState<string | null>(null);
  const [statusFilter, setStatusFilter] = useState<'ALL' | FormalStatus>('ALL');
  const [includeAllLeanModules, setIncludeAllLeanModules] = useState<boolean>(false);
  const [showLatexPreview, setShowLatexPreview] = useState<boolean>(true);

  const statusCounts = useMemo(
    () => ({
      total: TRANSLATION_STEPS.length,
      kernel: TRANSLATION_STEPS.filter((s) => s.formalStatus === 'Kernel-Discharged').length,
      mathlib: TRANSLATION_STEPS.filter((s) => s.formalStatus === 'Mathlib-Reducible').length,
      open: TRANSLATION_STEPS.filter((s) => s.formalStatus === 'Open-Hypothesis').length,
    }),
    []
  );

  const latexSource = useMemo(
    () =>
      generatePublicationLatexDocument({
        timestampIso: suiteWitness.timestampIso,
        allAutomatedChecksPassed: suiteWitness.allAutomatedChecksPassed,
        symmetrySliceProved: suiteWitness.symmetrySliceTheorem.theoremProved,
        elevenZerosTotal: suiteWitness.elevenZeroCompleteness.totalZeros,
        consolidatedSCoeff: suiteWitness.elevenZeroCompleteness.consolidatedSCoeff,
        weak11MeasuredRatio: suiteWitness.partAObstacle.totalWeak11Ratio,
        crossMultLHS: suiteWitness.orbitStructure.crossMultiplicationLHS,
        crossMultRHS: suiteWitness.orbitStructure.crossMultiplicationRHS,
        options: {
          statusScope: statusFilter,
          includeAllLeanModules,
        },
      }),
    [suiteWitness, statusFilter, includeAllLeanModules]
  );

  const selectedStep = useMemo(
    () => TRANSLATION_STEPS.find((s) => s.id === selectedStepId) ?? TRANSLATION_STEPS[0],
    [selectedStepId]
  );

  const selectedFile = useMemo(
    () => leanFiles.find((f) => f.path === selectedFilePath) ?? leanFiles[0],
    [leanFiles, selectedFilePath]
  );

  const filteredSteps = useMemo(
    () =>
      statusFilter === 'ALL'
        ? TRANSLATION_STEPS
        : TRANSLATION_STEPS.filter((s) => s.formalStatus === statusFilter),
    [statusFilter]
  );

  const handleCopyCode = async (code: string, key: string) => {
    try {
      await navigator.clipboard.writeText(code);
      setCopiedPath(key);
      setTimeout(() => setCopiedPath(null), 1600);
    } catch {
      // Clipboard fallback ignored cleanly
    }
  };

  const handleDownloadProjectBundle = () => {
    const bundle = {
      project: 'SteinRiesz-Lean4',
      leanVersion: 'v4.14.0',
      generatedAt: new Date().toISOString(),
      runtimeWitnessVerification: {
        allAutomatedChecksPassed: suiteWitness.allAutomatedChecksPassed,
        symmetrySliceProved: suiteWitness.symmetrySliceTheorem.theoremProved,
        elevenZerosTotal: suiteWitness.elevenZeroCompleteness.totalZeros,
        crossMultLHS: suiteWitness.orbitStructure.crossMultiplicationLHS,
        crossMultRHS: suiteWitness.orbitStructure.crossMultiplicationRHS,
      },
      files: leanFiles.map((f) => ({path: f.path, content: f.code})),
    };
    const blob = new Blob([JSON.stringify(bundle, null, 2)], {type: 'application/json'});
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'stein-riesz-lean4-project.json';
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleDownloadLatexDocument = () => {
    const blob = new Blob([latexSource], {type: 'application/x-tex;charset=utf-8'});
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'stein-riesz-proof-progress.tex';
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleDownloadSingleLeanFile = () => {
    const blob = new Blob([selectedFile.code], {type: 'text/plain;charset=utf-8'});
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = selectedFile.path.split('/').pop() || 'SteinRiesz.lean';
    a.click();
    URL.revokeObjectURL(url);
  };

  const statusTextColor = (st: FormalStatus) => {
    if (st === 'Kernel-Discharged') return 'text-emerald-700';
    if (st === 'Mathlib-Reducible') return 'text-blue-700';
    return 'text-amber-700';
  };

  return (
    <div className="space-y-6">
      {/* Header & Environment Setup Guide */}
      <div className="bg-white border border-slate-200 rounded-lg p-6">
        <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-4 border-b border-slate-200 pb-4">
          <div className="max-w-3xl">
            <p className="text-xs font-medium uppercase tracking-wider text-slate-500">
              Formal Verification Workbench · Lean 4.14.0 + Mathlib4
            </p>
            <h2 className="mt-1 text-xl font-semibold text-slate-900">
              Translating Stein&apos;s Vector Riesz Bound into Machine-Checked Lean 4 Logic
            </h2>
            <p className="mt-1.5 text-sm text-slate-600 leading-relaxed">
              Isolates the unverified preprint existence claim (Theorem 1.2) as an explicit{' '}
              <code className="font-mono text-slate-800">ObstacleDecompositionHyp</code> hypothesis
              so Lean checks every algebraic, Plancherel, signed-triangle, and rational Book 2
              certificate with zero hidden <code className="font-mono text-slate-800">sorry</code>{' '}
              leaks.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              onClick={() => setShowLatexPreview((v) => !v)}
              className="inline-flex items-center gap-2 px-3 py-2 text-xs sm:text-sm font-medium text-slate-700 bg-white border border-slate-300 rounded-md hover:bg-slate-50 transition-colors cursor-pointer"
            >
              <Eye className="w-4 h-4 text-slate-500" />
              <span>{showLatexPreview ? 'Hide LaTeX' : 'Preview LaTeX'}</span>
            </button>
            <button
              onClick={handleDownloadLatexDocument}
              className="inline-flex items-center gap-2 px-3.5 py-2 text-xs sm:text-sm font-medium text-slate-900 bg-slate-100 border border-slate-300 rounded-md hover:bg-slate-200 transition-colors cursor-pointer"
            >
              <FileText className="w-4 h-4 text-slate-700" />
              <span>Export Publication LaTeX (.tex)</span>
            </button>
            <button
              onClick={handleDownloadProjectBundle}
              className="inline-flex items-center gap-2 px-3.5 py-2 text-xs sm:text-sm font-medium text-white bg-blue-700 rounded-md hover:bg-blue-800 transition-colors cursor-pointer"
            >
              <Download className="w-4 h-4" />
              <span>Export Lean 4 Bundle</span>
            </button>
          </div>
        </div>

        {/* 4-Step Environment Setup Strip */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 pt-4 text-xs">
          <div>
            <div className="font-semibold text-slate-900">01. Install Toolchain</div>
            <code className="mt-1 block font-mono text-slate-700 bg-slate-50 border border-slate-200 rounded px-2.5 py-1.5">
              elan toolchain install v4.14.0
            </code>
          </div>
          <div>
            <div className="font-semibold text-slate-900">02. Fetch Mathlib Cache</div>
            <code className="mt-1 block font-mono text-slate-700 bg-slate-50 border border-slate-200 rounded px-2.5 py-1.5">
              lake exe cache get
            </code>
          </div>
          <div>
            <div className="font-semibold text-slate-900">03. Kernel Check All Proofs</div>
            <code className="mt-1 block font-mono text-slate-700 bg-slate-50 border border-slate-200 rounded px-2.5 py-1.5">
              lake build SteinRiesz
            </code>
          </div>
          <div>
            <div className="font-semibold text-slate-900">04. Verify Zero Hidden Axioms</div>
            <code className="mt-1 block font-mono text-slate-700 bg-slate-50 border border-slate-200 rounded px-2.5 py-1.5">
              #print axioms partA_weak_type
            </code>
          </div>
        </div>
      </div>

      {showLatexPreview && (
        <div className="bg-white border border-slate-200 rounded-lg p-5">
          <div className="flex flex-wrap items-start justify-between gap-3 mb-4 border-b border-slate-200 pb-4">
            <div>
              <h3 className="text-sm font-semibold text-slate-900">
                Publication LaTeX Manuscript Generator (stein-riesz-proof-progress.tex)
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                Synchronized AMS LaTeX generator pulling live verification state, sub-lemma status
                ledger, BigInt certificates, and Lean 4 source listings.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button
                onClick={() => setRunCounter((c) => c + 1)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-md hover:bg-slate-50 cursor-pointer"
              >
                <RefreshCw className="w-3.5 h-3.5 text-blue-700" />
                <span>Sync Live Verification</span>
              </button>
              <button
                onClick={() => handleCopyCode(latexSource, 'latex-doc')}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-md hover:bg-slate-50 cursor-pointer"
              >
                {copiedPath === 'latex-doc' ? (
                  <Check className="w-3.5 h-3.5 text-emerald-700" />
                ) : (
                  <Copy className="w-3.5 h-3.5" />
                )}
                <span>{copiedPath === 'latex-doc' ? 'Copied .tex' : 'Copy LaTeX'}</span>
              </button>
              <button
                onClick={handleDownloadLatexDocument}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-white bg-blue-700 rounded-md hover:bg-blue-800 cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Download .tex</span>
              </button>
            </div>
          </div>

          {/* Sub-Lemma Verification Status Tracker + Generator Options */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 mb-4">
            <div className="border border-slate-200 rounded-md p-3 bg-slate-50/70">
              <div className="text-[11px] font-medium text-slate-500">Kernel-Discharged</div>
              <div className="mt-0.5 text-lg font-semibold font-mono text-emerald-700 tabular-nums">
                {statusCounts.kernel} / {statusCounts.total}
              </div>
            </div>
            <div className="border border-slate-200 rounded-md p-3 bg-slate-50/70">
              <div className="text-[11px] font-medium text-slate-500">Mathlib-Reducible</div>
              <div className="mt-0.5 text-lg font-semibold font-mono text-blue-700 tabular-nums">
                {statusCounts.mathlib} / {statusCounts.total}
              </div>
            </div>
            <div className="border border-slate-200 rounded-md p-3 bg-slate-50/70">
              <div className="text-[11px] font-medium text-slate-500">Open-Hypothesis</div>
              <div className="mt-0.5 text-lg font-semibold font-mono text-amber-700 tabular-nums">
                {statusCounts.open} / {statusCounts.total}
              </div>
            </div>
            <div className="border border-slate-200 rounded-md p-3 bg-slate-50/70">
              <div className="text-[11px] font-medium text-slate-500">Live Witness Verdict</div>
              <div className="mt-0.5 text-sm font-semibold font-mono text-slate-900 tabular-nums">
                {suiteWitness.allAutomatedChecksPassed ? 'ALL CHECKS PASS' : 'CHECK REQUIRED'}
              </div>
              <div className="text-[11px] font-mono text-slate-500 truncate tabular-nums">
                Ratio {suiteWitness.partAObstacle.totalWeak11Ratio.toFixed(4)} ≤ 2
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 mb-3 text-xs">
            <div className="flex flex-wrap items-center gap-3">
              <label className="inline-flex items-center gap-2 text-slate-700 font-medium cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={includeAllLeanModules}
                  onChange={(e) => setIncludeAllLeanModules(e.target.checked)}
                  className="rounded border-slate-300 text-blue-700 accent-blue-700"
                />
                <span>Include All 4 .lean Source Modules in Appendix</span>
              </label>
              <span className="text-slate-400">|</span>
              <span className="text-slate-600 font-mono tabular-nums">
                Active Sub-Lemmas in .tex: {filteredSteps.length} ({statusFilter})
              </span>
            </div>
            <span className="text-[11px] font-mono text-slate-500 tabular-nums">
              Synced: {suiteWitness.timestampIso}
            </span>
          </div>

          <pre className="p-4 bg-slate-900 text-slate-100 rounded-md text-xs font-mono overflow-x-auto max-h-[420px] leading-relaxed">
            {latexSource}
          </pre>
        </div>
      )}

      {/* Step-by-Step Math -> Lean Translation Interactive Workbench */}
      <div className="bg-white border border-slate-200 rounded-lg p-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
          <div>
            <h3 className="text-sm font-semibold text-slate-900">
              Step-by-Step Mathematical Translation &amp; Proof Obligation Matrix
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Select a proof stage to inspect its Mathlib4 imports, tactic strategy, and live runtime
              witness check.
            </p>
          </div>
          <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-md text-xs">
            {(['ALL', 'Kernel-Discharged', 'Mathlib-Reducible', 'Open-Hypothesis'] as const).map(
              (f) => (
                <button
                  key={f}
                  onClick={() => setStatusFilter(f)}
                  className={`px-2.5 py-1 rounded font-medium whitespace-nowrap cursor-pointer ${
                    statusFilter === f
                      ? 'bg-white text-slate-900 shadow-sm'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {f === 'ALL' ? 'All Steps' : f}
                </button>
              )
            )}
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          {/* Left: Step List */}
          <div className="lg:col-span-5 divide-y divide-slate-200 border border-slate-200 rounded-md overflow-hidden">
            {filteredSteps.map((step) => {
              const active = step.id === selectedStep.id;
              return (
                <button
                  key={step.id}
                  onClick={() => setSelectedStepId(step.id)}
                  className={`w-full text-left p-3.5 transition-colors cursor-pointer ${
                    active ? 'bg-blue-50/70' : 'bg-white hover:bg-slate-50'
                  }`}
                >
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-mono text-slate-500">Step {step.stageNumber}</span>
                    <span className={`font-medium ${statusTextColor(step.formalStatus)}`}>
                      {step.formalStatus}
                    </span>
                  </div>
                  <div className="mt-1 text-sm font-semibold text-slate-900">{step.title}</div>
                  <div className="mt-1 text-xs font-mono text-slate-600 truncate">
                    {step.mathStatement}
                  </div>
                </button>
              );
            })}
          </div>

          {/* Right: Translation Details */}
          <div className="lg:col-span-7 border border-slate-200 rounded-md p-4 bg-slate-50/60 flex flex-col justify-between gap-4">
            <div className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-mono text-slate-500">
                  Stage {selectedStep.stageNumber} · {selectedStep.formalStatus}
                </span>
                <span className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-700">
                  <ShieldCheck className="w-3.5 h-3.5" />
                  {selectedStep.runtimeWitnessLabel}
                </span>
              </div>

              <h4 className="text-base font-semibold text-slate-900">{selectedStep.title}</h4>

              <div className="p-3 bg-white border border-slate-200 rounded text-xs font-mono text-slate-800">
                {selectedStep.mathStatement}
              </div>

              <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
                {selectedStep.explanation}
              </p>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                <div>
                  <div className="font-medium text-slate-700 mb-1">Required Mathlib4 Imports</div>
                  <div className="space-y-1 font-mono text-[11px] text-slate-600">
                    {selectedStep.mathlibModules.map((m) => (
                      <div key={m}>{m}</div>
                    ))}
                  </div>
                </div>
                <div>
                  <div className="font-medium text-slate-700 mb-1">Core Lean 4 Tactics</div>
                  <div className="space-y-1 font-mono text-[11px] text-blue-700">
                    {selectedStep.tactics.map((t) => (
                      <div key={t}>{t}</div>
                    ))}
                  </div>
                </div>
              </div>
            </div>

            <div>
              <div className="flex items-center justify-between mb-1.5">
                <span className="text-xs font-medium text-slate-700">Lean 4 Excerpt</span>
                <button
                  onClick={() => handleCopyCode(selectedStep.leanCode, selectedStep.id)}
                  className="inline-flex items-center gap-1 text-xs text-blue-700 hover:text-blue-800 cursor-pointer"
                >
                  {copiedPath === selectedStep.id ? (
                    <>
                      <Check className="w-3.5 h-3.5" />
                      <span>Copied</span>
                    </>
                  ) : (
                    <>
                      <Copy className="w-3.5 h-3.5" />
                      <span>Copy Snippet</span>
                    </>
                  )}
                </button>
              </div>
              <pre className="p-3.5 bg-slate-900 text-slate-100 rounded-md text-xs font-mono overflow-x-auto leading-relaxed">
                {selectedStep.leanCode}
              </pre>
            </div>
          </div>
        </div>
      </div>

      {/* Full Lean 4 Project File Explorer */}
      <div className="bg-white border border-slate-200 rounded-lg p-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
          <div>
            <h3 className="text-sm font-semibold text-slate-900">
              Complete Lean 4 Verification Source Tree
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Ready-to-compile Lake modules separating Part A axioms from kernel-checked Book 2
              polynomial &amp; integer proofs.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={() => handleCopyCode(selectedFile.code, selectedFile.path)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-md hover:bg-slate-50 cursor-pointer"
            >
              {copiedPath === selectedFile.path ? (
                <Check className="w-3.5 h-3.5 text-emerald-700" />
              ) : (
                <Copy className="w-3.5 h-3.5" />
              )}
              <span>{copiedPath === selectedFile.path ? 'Copied File' : 'Copy File'}</span>
            </button>
            <button
              onClick={handleDownloadSingleLeanFile}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-md hover:bg-slate-50 cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Download {selectedFile.path.split('/').pop()}</span>
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
          <div className="lg:col-span-4 space-y-1.5">
            {leanFiles.map((file) => {
              const active = file.path === selectedFile.path;
              return (
                <button
                  key={file.path}
                  onClick={() => setSelectedFilePath(file.path)}
                  className={`w-full text-left p-3 rounded-md border transition-colors cursor-pointer ${
                    active
                      ? 'bg-slate-900 text-white border-slate-900'
                      : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                  }`}
                >
                  <div className="flex items-center gap-2 font-mono text-xs font-semibold">
                    <FileCode2 className="w-3.5 h-3.5 shrink-0" />
                    <span className="truncate">{file.path}</span>
                  </div>
                  <p
                    className={`mt-1 text-[11px] leading-snug ${
                      active ? 'text-slate-300' : 'text-slate-500'
                    }`}
                  >
                    {file.description}
                  </p>
                </button>
              );
            })}
          </div>

          <div className="lg:col-span-8">
            <pre className="p-4 bg-slate-900 text-slate-100 rounded-md text-xs font-mono overflow-x-auto max-h-[440px] leading-relaxed">
              {selectedFile.code}
            </pre>
          </div>
        </div>
      </div>
    </div>
  );
};
