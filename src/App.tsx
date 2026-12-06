import {useCallback, useMemo, useState} from 'react';
import {RefreshCw} from 'lucide-react';
import {runFullVerificationSuite, type FullVerificationSuiteReport} from './math/proofRunner';
import {ProofChainView} from './components/ProofChainView';
import {ObstacleSolverView} from './components/ObstacleSolverView';
import {TetrahedralCertifierView} from './components/TetrahedralCertifierView';
import {InstitutionalSystemsView} from './components/InstitutionalSystemsView';
import {DssArchitecturePanel} from './components/DssArchitecturePanel';
import {Lean4FormalizerView} from './components/Lean4FormalizerView';
import {MetaVrView} from './components/MetaVrView';
import {AuditRegisterView} from './components/AuditRegisterView';

type ActiveTab = 'chain' | 'obstacle' | 'tetrahedral' | 'lean4' | 'institutional' | 'metavr';

const NAV_TABS: Array<{id: ActiveTab; label: string}> = [
  {id: 'chain', label: 'Proof Chain'},
  {id: 'obstacle', label: 'Obstacle Lab'},
  {id: 'tetrahedral', label: 'Tetrahedral'},
  {id: 'lean4', label: 'Lean 4'},
  {id: 'institutional', label: 'Institutional'},
  {id: 'metavr', label: 'Meta VR'},
];

export default function App() {
  const [activeTab, setActiveTab] = useState<ActiveTab>('chain');
  const [chainSubView, setChainSubView] = useState<'overview' | 'audit'>('overview');
  const [instSubView, setInstSubView] = useState<'engine' | 'dss'>('engine');
  const [runCounter, setRunCounter] = useState<number>(0);

  const report: FullVerificationSuiteReport = useMemo(() => {
    void runCounter;
    return runFullVerificationSuite();
  }, [runCounter]);

  const handleRerunVerification = useCallback(() => {
    setRunCounter((c) => c + 1);
  }, []);

  const handleExportCertificate = useCallback(() => {
    const serializable = {
      timestampIso: report.timestampIso,
      durationMs: report.durationMs,
      allAutomatedChecksPassed: report.allAutomatedChecksPassed,
      partAObstacleSummary: {
        alpha: report.partAObstacle.alpha,
        lambda: report.partAObstacle.lambda,
        l1F: report.partAObstacle.l1F,
        l1MuSigned: report.partAObstacle.l1MuSigned,
        l1TriangleGap: report.partAObstacle.l1TriangleGap,
        totalWeak11Ratio: report.partAObstacle.totalWeak11Ratio,
        gradientLocalityMaxErr: report.partAObstacle.gradientLocalityMaxErr,
      },
      twoAtom1D: report.twoAtom1D,
      symmetrySliceTheorem: report.symmetrySliceTheorem,
      genericDirection123: report.genericDirection123,
      vertexDirection111: report.vertexDirection111,
      elevenZeroCompleteness: report.elevenZeroCompleteness,
      cubeUncertified001: report.cubeUncertified001,
      cubeCertified1008060: report.cubeCertified1008060,
      orbitStructure: report.orbitStructure,
    };
    const blob = new Blob([JSON.stringify(serializable, null, 2)], {type: 'application/json'});
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'stein-vector-riesz-proof-certificate.json';
    a.click();
    URL.revokeObjectURL(url);
  }, [report]);

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 flex flex-col">
      {/* Sticky 3-Zone Top Bar */}
      <header className="sticky top-0 z-30 bg-white border-b border-slate-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-6">
          {/* Zone 1: Single-line Brand Wordmark */}
          <span className="font-display font-semibold text-sm sm:text-base tracking-tight text-slate-900 whitespace-nowrap shrink-0">
            Stein Vector Riesz Lab
          </span>

          {/* Zone 2: Single-line Navigation */}
          <nav className="hidden md:flex items-center gap-1">
            {NAV_TABS.map((tab) => {
              const isActive = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  onClick={() => setActiveTab(tab.id)}
                  className={`px-3 py-1.5 text-sm font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    isActive
                      ? 'bg-slate-900 text-white'
                      : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </nav>

          {/* Zone 3: Single Primary Action */}
          <button
            onClick={handleRerunVerification}
            className="inline-flex items-center gap-2 px-3.5 py-2 text-xs sm:text-sm font-medium text-white bg-blue-700 rounded-md hover:bg-blue-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            <span>Run Verification</span>
          </button>
        </div>

        {/* Mobile Tab Row */}
        <div className="md:hidden border-t border-slate-200 px-4 py-2 flex items-center gap-1.5 overflow-x-auto">
          {NAV_TABS.map((tab) => {
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id)}
                className={`px-2.5 py-1 text-xs font-medium rounded whitespace-nowrap shrink-0 cursor-pointer ${
                  isActive ? 'bg-slate-900 text-white' : 'text-slate-600 bg-slate-100'
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 py-6">
        {activeTab === 'chain' && (
          <div className="space-y-4">
            <div className="inline-flex items-center gap-1 p-1 bg-slate-200/70 rounded-md text-xs">
              <button
                onClick={() => setChainSubView('overview')}
                className={`px-3 py-1.5 rounded font-medium whitespace-nowrap cursor-pointer ${
                  chainSubView === 'overview'
                    ? 'bg-white text-slate-900 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Proof Pipeline &amp; Bounds
              </button>
              <button
                onClick={() => setChainSubView('audit')}
                className={`px-3 py-1.5 rounded font-medium whitespace-nowrap cursor-pointer ${
                  chainSubView === 'audit'
                    ? 'bg-white text-slate-900 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Manuscript Audit Register
              </button>
            </div>
            {chainSubView === 'overview' ? (
              <ProofChainView
                report={report}
                onNavigate={setActiveTab}
                onExportCertificate={handleExportCertificate}
              />
            ) : (
              <AuditRegisterView />
            )}
          </div>
        )}

        {activeTab === 'obstacle' && <ObstacleSolverView />}
        {activeTab === 'tetrahedral' && <TetrahedralCertifierView />}
        {activeTab === 'lean4' && <Lean4FormalizerView />}

        {activeTab === 'institutional' && (
          <div className="space-y-4">
            <div className="inline-flex items-center gap-1 p-1 bg-slate-200/70 rounded-md text-xs">
              <button
                onClick={() => setInstSubView('engine')}
                className={`px-3 py-1.5 rounded font-medium whitespace-nowrap cursor-pointer ${
                  instSubView === 'engine'
                    ? 'bg-white text-slate-900 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Live Sector Risk &amp; Policy Engine
              </button>
              <button
                onClick={() => setInstSubView('dss')}
                className={`px-3 py-1.5 rounded font-medium whitespace-nowrap cursor-pointer ${
                  instSubView === 'dss'
                    ? 'bg-white text-slate-900 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                DSS Architecture &amp; Benchmarks
              </button>
            </div>
            {instSubView === 'engine' ? <InstitutionalSystemsView /> : <DssArchitecturePanel />}
          </div>
        )}

        {activeTab === 'metavr' && <MetaVrView />}
      </main>
    </div>
  );
}
