/**
 * Unified Proof Verification Suite Orchestrator.
 * Executes all computable modules across Part A and Book 2 Manuscripts 1-7
 * and produces a machine-verifiable JSON certificate bundle.
 */

import {
  computeOneAtomDimensionCurve,
  generatePresetSignal1D,
  runPartAObstacleProof,
  verifyTwoAtom1DTheorem,
  computeAtomGramDiagnostics,
  type FullObstacleProofResult,
  type OneAtomDimensionPoint,
  type TwoAtom1DVerification,
  type GramDiagnostics,
} from './obstacleSolver';
import {
  computeExactOrbitStructure,
  verifyCubeExact,
  verifyElevenZeroCompleteness,
  verifyIntegerDirectionRadialSturm,
  verifySymmetrySliceTheorem,
  type CubeCertificationResult,
  type ElevenZeroCompletenessReport,
  type GenericDirectionSturmResult,
  type OrbitSummary,
  type SymmetrySliceTheoremResult,
} from './tetrahedral';

export interface FullVerificationSuiteReport {
  timestampIso: string;
  durationMs: number;
  allAutomatedChecksPassed: boolean;
  partAObstacle: FullObstacleProofResult;
  oneAtomCurve: OneAtomDimensionPoint[];
  twoAtom1D: TwoAtom1DVerification;
  tetrahedralGramOrigin: GramDiagnostics;
  symmetrySliceTheorem: SymmetrySliceTheoremResult;
  genericDirection123: GenericDirectionSturmResult;
  vertexDirection111: GenericDirectionSturmResult;
  elevenZeroCompleteness: ElevenZeroCompletenessReport;
  cubeUncertified001: CubeCertificationResult;
  cubeCertified1008060: CubeCertificationResult;
  orbitStructure: OrbitSummary;
}

export function runFullVerificationSuite(): FullVerificationSuiteReport {
  const t0 = performance.now();

  // 1. Part A signed fractional-obstacle proof
  const {x, f} = generatePresetSignal1D('signed-dipole', 256, 16);
  const partAObstacle = runPartAObstacleProof(f, x, 0.85, 1, 16);

  // 2. Book 2 1-atom dimension curve
  const oneAtomCurve = computeOneAtomDimensionCurve();

  // 3. Book 2 exact 1D 2-atom theorem
  const twoAtom1D = verifyTwoAtom1DTheorem(3.7, 1.4, 0.42);

  // 4. Book 2 4-atom regular tetrahedron Gram matrix at probe (0.18, -0.09, 0.12)
  const invS3 = 1 / Math.sqrt(3);
  const tetrahedralGramOrigin = computeAtomGramDiagnostics(
    [
      {x: [invS3, invS3, invS3], mass: 0.25},
      {x: [invS3, -invS3, -invS3], mass: 0.25},
      {x: [-invS3, invS3, -invS3], mass: 0.25},
      {x: [-invS3, -invS3, invS3], mass: 0.25},
    ],
    [0.18, -0.09, 0.12]
  );

  // 5. Book 2 M6 Section 760 exact t=0 symmetry-slice theorem
  const symmetrySliceTheorem = verifySymmetrySliceTheorem();

  // 6. Book 2 M6 Section 774 & 777 generic Sturm directions
  const genericDirection123 = verifyIntegerDirectionRadialSturm(1, 2, 3, '(1, 2, 3) / √14');
  const vertexDirection111 = verifyIntegerDirectionRadialSturm(1, 1, 1, '(1, 1, 1) / √3');

  // 7. Book 2 M6 11-zero completeness & Jacobians
  const elevenZeroCompleteness = verifyElevenZeroCompleteness();

  // 8. Book 2 M7 single-cube rational BigInt certificates
  const cubeUncertified001 = verifyCubeExact(0, 0, 1);
  const cubeCertified1008060 = verifyCubeExact(100, 80, 60);
  const orbitStructure = computeExactOrbitStructure();

  const allAutomatedChecksPassed =
    partAObstacle.totalWeak11Ratio <= 2.0001 &&
    partAObstacle.l1TriangleGap >= -1e-9 &&
    partAObstacle.gradientLocalityMaxErr < 1e-8 &&
    twoAtom1D.relativeError < 1e-12 &&
    symmetrySliceTheorem.theoremProved &&
    genericDirection123.sturmPositiveRoots === 2 &&
    elevenZeroCompleteness.totalZeros === 11 &&
    !cubeUncertified001.certified &&
    cubeCertified1008060.certified;

  return {
    timestampIso: new Date().toISOString(),
    durationMs: performance.now() - t0,
    allAutomatedChecksPassed,
    partAObstacle,
    oneAtomCurve,
    twoAtom1D,
    tetrahedralGramOrigin,
    symmetrySliceTheorem,
    genericDirection123,
    vertexDirection111,
    elevenZeroCompleteness,
    cubeUncertified001,
    cubeCertified1008060,
    orbitStructure,
  };
}
