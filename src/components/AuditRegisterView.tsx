import React from 'react';
import {CheckCircle2, AlertCircle} from 'lucide-react';

interface AuditItem {
  id: string;
  manuscript: string;
  topic: string;
  resolution: string;
  status: 'Corrected & Implemented' | 'Preprint-Conditional' | 'Formally Open';
}

const AUDIT_ITEMS: AuditItem[] = [
  {
    id: 'PART-A-CORR-A',
    manuscript: 'Part A · Signed Decomposition',
    topic: 'Signed Triangle Inequality ||μ₊ − μ₋||₁ ≤ ||f||₁',
    resolution:
      'Replaced invalid disjoint-support equality with exact pointwise bound |μ₊ − μ₋| ≤ μ₊ + μ₋; both mass conservation and Plancherel ||μ||₂² ≤ λ||f||₁ remain intact even when μ₊ and μ₋ overlap.',
    status: 'Corrected & Implemented',
  },
  {
    id: 'PART-A-CORR-B',
    manuscript: 'Part A · Energy Cutoff',
    topic: 'Cutoff Sign Preservation in Mass Identity',
    resolution:
      'Fixed sign of cutoff energy identity −E_α(u, χ_ρ) = ∫(f − μ)χ_ρ → 0 as ρ → ∞, establishing ∫μ = ∫f for α ∈ (0, 2).',
    status: 'Corrected & Implemented',
  },
  {
    id: 'PART-A-CORR-C-E',
    manuscript: 'Part A · Density & Real Data',
    topic: 'L¹ ∩ L² Truncation + Fatou Passage & Real-Valued f',
    resolution:
      'Restricted proof to real-valued f ∈ L¹(ℝⁿ) (complex case C=4) and verified L¹ ∩ L² truncation f_k → f using Calderon–Zygmund weak-(1,1) convergence and Fatou lemma.',
    status: 'Corrected & Implemented',
  },
  {
    id: 'PART-A-COND-1.2',
    manuscript: 'Part A · Theorem 1.2 Open Verification',
    topic: 'Fractional-Obstacle Decomposition Existence/Closure',
    resolution:
      'Preprint arXiv:2608.18068v1 claims C = 2 via obstacle decomposition, while community review notes Theorem 1.2 remains under independent verification; numerical FISTA solver confirms all discrete estimates here.',
    status: 'Preprint-Conditional',
  },
  {
    id: 'BK2-M3-CORR-1',
    manuscript: 'Book 2 M3–M4 · High-Threshold Expansion',
    topic: 'Vertex Asymmetry Correction 9/(512π⁵) & Exact e₄(r)',
    resolution:
      'Replaced 9/(2048π⁵) with exact third-order term 9/(512π⁵)λ⁻³ in D(λ), and restored missing symmetric polynomial coefficient (16/9)(1 − 4s)r⁴ in e₄.',
    status: 'Corrected & Implemented',
  },
  {
    id: 'BK2-M3-CORR-2',
    manuscript: 'Book 2 M4–M5 · Sobol Sec 347 Withdrawn',
    topic: 'Unverified Section 347 Sobol Table Superseded by M7',
    resolution:
      'Audited Section 347 unverified table and replaced heuristic Monte Carlo estimates at λ₀ = √3/(10π²) with rigorous BigInt 140³ cube intervals in Manuscript 7.',
    status: 'Corrected & Implemented',
  },
  {
    id: 'BK2-M6-CORR-3',
    manuscript: 'Book 2 M6 · Low Threshold & 11 Zeros',
    topic: 'Restored +λ^(2/3) Sign, Face Cubic r₀, and Axis Hessian Δ_a',
    resolution:
      'Corrected far-field sign error proving λD(λ) = 4/(3π) + (8π^(1/3)/9)λ^(2/3) + O(λ) > 4/(3π); restored 9r₀³+15r₀²+19r₀−3=0 (r₀ ≈ 0.1408971595) and full off-diagonal axis Hessian Δ_a = 81(33+20√3)/(4096π⁶).',
    status: 'Corrected & Implemented',
  },
  {
    id: 'OPEN-SHARP-CONST',
    manuscript: 'Global Open Problem · Sharp Constant',
    topic: 'Exact Universal Constant C_vec ∈ [π²/(8β(2)), 2]',
    resolution:
      'Exact value between Bañuelos–Hormozi–Volberg coordinate lower bound K_D ≈ 1.3469 and the Part A upper bound C = 2 (as well as global optimal tetrahedral threshold λ_*) remains open.',
    status: 'Formally Open',
  },
];

export const AuditRegisterView: React.FC = () => {
  return (
    <div className="space-y-6">
      <div className="bg-white border border-slate-200 rounded-lg p-6">
        <div className="border-b border-slate-200 pb-4">
          <p className="text-xs font-medium uppercase tracking-wider text-slate-500">
            Manuscript Integrity &amp; Open Problem Boundaries
          </p>
          <h2 className="mt-1 text-lg font-semibold text-slate-900">
            Technical Revision Audit Register (Part A &amp; Book 2 Manuscripts 1–7)
          </h2>
          <p className="mt-1 text-sm text-slate-600">
            Every formula inside the executable engines strictly incorporates the audited post-revision
            expressions while preserving full transparency on preprint-conditional steps and open bounds.
          </p>
        </div>

        <div className="divide-y divide-slate-200 mt-2">
          {AUDIT_ITEMS.map((item) => {
            const isCorrected = item.status === 'Corrected & Implemented';
            const isConditional = item.status === 'Preprint-Conditional';
            return (
              <div key={item.id} className="py-4 flex flex-col lg:flex-row lg:items-start gap-4">
                <div className="lg:w-60 shrink-0">
                  <div className="font-mono text-xs text-slate-500">{item.id}</div>
                  <div className="text-sm font-medium text-slate-900 mt-0.5">{item.manuscript}</div>
                  <div className="mt-1 inline-flex items-center gap-1.5 text-xs font-medium">
                    {isCorrected ? (
                      <CheckCircle2 className="w-3.5 h-3.5 text-emerald-700" />
                    ) : (
                      <AlertCircle
                        className={`w-3.5 h-3.5 ${isConditional ? 'text-amber-700' : 'text-blue-700'}`}
                      />
                    )}
                    <span
                      className={
                        isCorrected
                          ? 'text-emerald-700'
                          : isConditional
                          ? 'text-amber-700'
                          : 'text-blue-700'
                      }
                    >
                      {item.status}
                    </span>
                  </div>
                </div>

                <div className="flex-1">
                  <div className="text-sm font-semibold text-slate-900">{item.topic}</div>
                  <p className="text-sm text-slate-600 mt-1 leading-relaxed">{item.resolution}</p>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};
