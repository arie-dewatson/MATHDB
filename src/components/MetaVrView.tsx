import React, {useEffect, useMemo, useRef, useState} from 'react';
import * as THREE from 'three';
import {OrbitControls} from 'three/examples/jsm/controls/OrbitControls.js';
import {RoomEnvironment} from 'three/examples/jsm/environments/RoomEnvironment.js';
import {ChevronDown, ChevronUp, Eye, Glasses, RotateCcw} from 'lucide-react';
import {evalF, TETRA_VERTICES} from '../math/tetrahedral';
import {
  runInstitutionalAnalysis,
  type InstitutionalSector,
} from '../domains/institutionalEngine';

type VrSceneMode = 'tetrahedral' | 'two-atom' | 'institutional';
type CameraPreset = 'overview' | 'origin' | 'axis';

// Module-scope reusable scratch objects (Zero GC in animation/update loops)
const _dummyObj = new THREE.Object3D();
const _dirVec = new THREE.Vector3();
const _upVec = new THREE.Vector3(0, 1, 0);
const _quat = new THREE.Quaternion();
const _color = new THREE.Color();
const _targetCamPos = new THREE.Vector3();
const _targetLookAt = new THREE.Vector3(0, 0, 0);

function detectSoftwareGl(): boolean {
  try {
    const canvas = document.createElement('canvas');
    const gl = canvas.getContext('webgl2');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param) || '');
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
}

function createProceduralDialTexture(): THREE.CanvasTexture {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(0, 0, size, size);

    const cx = size / 2;
    const cy = size / 2;
    ctx.strokeStyle = '#1e293b';
    ctx.lineWidth = 2;
    for (let r = 40; r <= 230; r += 38) {
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.stroke();
    }

    ctx.strokeStyle = '#334155';
    ctx.lineWidth = 1.5;
    for (let a = 0; a < 24; a++) {
      const ang = (a / 24) * Math.PI * 2;
      const inner = a % 6 === 0 ? 40 : 180;
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(ang) * inner, cy + Math.sin(ang) * inner);
      ctx.lineTo(cx + Math.cos(ang) * 236, cy + Math.sin(ang) * 236);
      ctx.stroke();
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Multi-part composite procedural beacon (base collar + mast + faceted core + gimbal ring + cap)
 */
function buildCompositeBeacon(
  coreHex: number,
  ringHex: number,
  scale: number,
  roughnessCore: number
): THREE.Group {
  const group = new THREE.Group();

  const metalMat = new THREE.MeshStandardMaterial({
    color: 0x334155,
    metalness: 0.85,
    roughness: 0.25,
  });
  const coreMat = new THREE.MeshStandardMaterial({
    color: coreHex,
    emissive: coreHex,
    emissiveIntensity: 0.35,
    metalness: 0.2,
    roughness: roughnessCore,
  });
  const ringMat = new THREE.MeshStandardMaterial({
    color: ringHex,
    metalness: 0.9,
    roughness: 0.18,
  });

  const base = new THREE.Mesh(new THREE.CylinderGeometry(0.11 * scale, 0.14 * scale, 0.05 * scale, 16), metalMat);
  base.position.y = -0.1 * scale;
  base.castShadow = true;

  const core = new THREE.Mesh(new THREE.OctahedronGeometry(0.095 * scale, 0), coreMat);
  core.castShadow = true;

  const gimbal = new THREE.Mesh(new THREE.TorusGeometry(0.145 * scale, 0.015 * scale, 10, 28), ringMat);
  gimbal.rotation.x = Math.PI / 2;

  const cap = new THREE.Mesh(new THREE.ConeGeometry(0.05 * scale, 0.065 * scale, 8), metalMat);
  cap.position.y = 0.13 * scale;

  group.add(base, core, gimbal, cap);
  return group;
}

function disposeObjectTree(obj: THREE.Object3D): void {
  obj.traverse((child) => {
    const mesh = child as THREE.Mesh;
    if (mesh.geometry) mesh.geometry.dispose();
    if (mesh.material) {
      if (Array.isArray(mesh.material)) {
        mesh.material.forEach((m) => m.dispose());
      } else {
        mesh.material.dispose();
      }
    }
  });
}

export const MetaVrView: React.FC = () => {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const [sceneMode, setSceneMode] = useState<VrSceneMode>('tetrahedral');
  const [sector, setSector] = useState<InstitutionalSector>('banking');
  const [lambdaCap, setLambdaCap] = useState<number>(1.25);
  const [autoOrbit, setAutoOrbit] = useState<boolean>(false);
  const [hudCollapsed, setHudCollapsed] = useState<boolean>(false);
  const [stereoPreview, setStereoPreview] = useState<boolean>(false);
  const [xrSupported, setXrSupported] = useState<boolean | null>(null);
  const [xrActive, setXrActive] = useState<boolean>(false);
  const [xrMessage, setXrMessage] = useState<string>('Checking WebXR device support...');
  const [selectedNodeLabel, setSelectedNodeLabel] = useState<string>(
    'Origin Barycenter · (4) Zero · DF(0) = −(4/3)I₃'
  );
  const [webglLost, setWebglLost] = useState<boolean>(false);

  const institutionalData = useMemo(
    () =>
      runInstitutionalAnalysis({
        sector,
        lambdaCap,
        dimensionN: 16,
        alpha: 1.0,
        shockMultiplier: 1.0,
      }),
    [sector, lambdaCap]
  );

  // Refs for imperative Three.js scene orchestration without tearing down WebGL context
  const sceneStateRef = useRef<{
    renderer?: THREE.WebGLRenderer;
    scene?: THREE.Scene;
    camera?: THREE.PerspectiveCamera;
    controls?: OrbitControls;
    dataGroup?: THREE.Group;
    requestRender?: () => void;
    cameraTransition?: {active: boolean; targetPos: THREE.Vector3; targetLook: THREE.Vector3};
    stereoActive: boolean;
    autoOrbitActive: boolean;
    clickableGroups: THREE.Object3D[];
  }>({
    stereoActive: false,
    autoOrbitActive: false,
    clickableGroups: [],
  });

  // Check WebXR headset capability cleanly
  useEffect(() => {
    const navXr = (navigator as Navigator & {xr?: XRSystem}).xr;
    if (!navXr) {
      setXrSupported(false);
      setXrMessage('Desktop 3D Mode (WebXR headset browser not detected)');
      return;
    }
    navXr
      .isSessionSupported('immersive-vr')
      .then((supported) => {
        setXrSupported(supported);
        setXrMessage(
          supported
            ? 'Meta Quest / WebXR Ready — Click Enter Meta VR'
            : 'Desktop 3D Mode (Connect Meta Quest Browser for Immersive VR)'
        );
      })
      .catch(() => {
        setXrSupported(false);
        setXrMessage('Desktop 3D Mode (WebXR unavailable in sandbox)');
      });
  }, []);

  // Sync flags cleanly without rebuilding renderer
  useEffect(() => {
    sceneStateRef.current.stereoActive = stereoPreview;
    sceneStateRef.current.requestRender?.();
  }, [stereoPreview]);

  useEffect(() => {
    sceneStateRef.current.autoOrbitActive = autoOrbit;
    if (sceneStateRef.current.controls) {
      sceneStateRef.current.controls.autoRotate = autoOrbit && !detectSoftwareGl();
    }
    sceneStateRef.current.requestRender?.();
  }, [autoOrbit]);

  // Initialize WebGLRenderer, RoomEnvironment, Studio Lighting, Ground Pedestal, and WebXR Controllers once
  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const isSoftwareGl = detectSoftwareGl();
    const renderer = new THREE.WebGLRenderer({
      antialias: !isSoftwareGl,
      powerPreference: 'high-performance',
    });
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.1;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.xr.enabled = true;

    const rect = container.getBoundingClientRect();
    const width = Math.max(320, rect.width || 960);
    const height = Math.max(420, rect.height || 580);
    renderer.setSize(width, height);
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    renderer.domElement.style.display = 'block';
    container.appendChild(renderer.domElement);

    const onContextLost = (e: Event) => {
      e.preventDefault();
      setWebglLost(true);
    };
    const onContextRestored = () => {
      setWebglLost(false);
      requestRender();
    };
    renderer.domElement.addEventListener('webglcontextlost', onContextLost);
    renderer.domElement.addEventListener('webglcontextrestored', onContextRestored);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x0b1120);
    scene.fog = new THREE.FogExp2(0x0b1120, 0.055);

    const pmrem = new THREE.PMREMGenerator(renderer);
    const roomTex = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environment = roomTex;
    pmrem.dispose();

    const camera = new THREE.PerspectiveCamera(48, width / height, 0.1, 80);
    camera.position.set(2.4, 1.55, 2.7);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = !isSoftwareGl;
    controls.dampingFactor = 0.06;
    controls.minDistance = 0.9;
    controls.maxDistance = 9.0;
    controls.target.set(0, 0, 0);

    // 3-point warm/cool studio lighting rig (max 1 shadow caster)
    const hemi = new THREE.HemisphereLight(0xdbeafe, 0x1e293b, 0.85);
    scene.add(hemi);

    const keyLight = new THREE.DirectionalLight(0xfffbeb, 2.2);
    keyLight.position.set(4.5, 6.5, 4.0);
    keyLight.castShadow = !isSoftwareGl;
    keyLight.shadow.mapSize.set(1024, 1024);
    keyLight.shadow.camera.left = -3.5;
    keyLight.shadow.camera.right = 3.5;
    keyLight.shadow.camera.top = 3.5;
    keyLight.shadow.camera.bottom = -3.5;
    keyLight.shadow.bias = -0.0005;
    keyLight.shadow.normalBias = 0.02;
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0x60a5fa, 1.15);
    rimLight.position.set(-4.0, 2.5, -4.5);
    scene.add(rimLight);

    // Grounded Observatory Stage Pedestal (multi-part, y = -1.35)
    const stageGroup = new THREE.Group();
    const dialTex = createProceduralDialTexture();
    dialTex.anisotropy = renderer.capabilities.getMaxAnisotropy();

    const upperDeck = new THREE.Mesh(
      new THREE.CylinderGeometry(2.55, 2.65, 0.08, 48),
      new THREE.MeshStandardMaterial({
        map: dialTex,
        metalness: 0.35,
        roughness: 0.65,
      })
    );
    upperDeck.position.y = -1.35;
    upperDeck.receiveShadow = true;

    const outerBezel = new THREE.Mesh(
      new THREE.TorusGeometry(2.6, 0.04, 12, 64),
      new THREE.MeshStandardMaterial({color: 0x475569, metalness: 0.85, roughness: 0.22})
    );
    outerBezel.rotation.x = Math.PI / 2;
    outerBezel.position.y = -1.31;

    const plinthBase = new THREE.Mesh(
      new THREE.CylinderGeometry(2.8, 3.1, 0.24, 48),
      new THREE.MeshStandardMaterial({color: 0x0f172a, metalness: 0.5, roughness: 0.55})
    );
    plinthBase.position.y = -1.51;
    stageGroup.add(upperDeck, outerBezel, plinthBase);
    scene.add(stageGroup);

    const dataGroup = new THREE.Group();
    scene.add(dataGroup);

    // WebXR Spatial Controllers (Controller 0 & 1 rays)
    const rayGeo = new THREE.BufferGeometry().setFromPoints([
      new THREE.Vector3(0, 0, 0),
      new THREE.Vector3(0, 0, -4),
    ]);
    const rayMat = new THREE.LineBasicMaterial({color: 0x60a5fa});
    const xrRaycaster = new THREE.Raycaster();
    const tempMatrix = new THREE.Matrix4();

    for (let cIdx = 0; cIdx < 2; cIdx++) {
      const controller = renderer.xr.getController(cIdx);
      const beam = new THREE.Line(rayGeo, rayMat);
      controller.add(beam);
      controller.addEventListener('selectstart', () => {
        tempMatrix.identity().extractRotation(controller.matrixWorld);
        xrRaycaster.ray.origin.setFromMatrixPosition(controller.matrixWorld);
        xrRaycaster.ray.direction.set(0, 0, -1).applyMatrix4(tempMatrix);
        const hits = xrRaycaster.intersectObjects(sceneStateRef.current.clickableGroups, true);
        if (hits.length > 0) {
          let obj: THREE.Object3D | null = hits[0].object;
          while (obj && !obj.userData.label) obj = obj.parent;
          if (obj?.userData.label) {
            setSelectedNodeLabel(String(obj.userData.label));
          }
        }
      });
      scene.add(controller);
    }

    // Desktop click raycasting
    const mouse = new THREE.Vector2();
    const clickRay = new THREE.Raycaster();
    const onPointerDown = (ev: PointerEvent) => {
      const r = renderer.domElement.getBoundingClientRect();
      mouse.x = ((ev.clientX - r.left) / r.width) * 2 - 1;
      mouse.y = -((ev.clientY - r.top) / r.height) * 2 + 1;
      clickRay.setFromCamera(mouse, camera);
      const hits = clickRay.intersectObjects(sceneStateRef.current.clickableGroups, true);
      if (hits.length > 0) {
        let obj: THREE.Object3D | null = hits[0].object;
        while (obj && !obj.userData.label) obj = obj.parent;
        if (obj?.userData.label) {
          setSelectedNodeLabel(String(obj.userData.label));
        }
      }
    };
    renderer.domElement.addEventListener('pointerdown', onPointerDown);

    // Paced render scheduling adhering to software WebGL guard
    let frameId = 0;
    let renderBusy = false;
    let renderDirty = false;
    const stereoEffectCamLeft = new THREE.PerspectiveCamera(48, width / 2 / height, 0.1, 80);
    const stereoEffectCamRight = new THREE.PerspectiveCamera(48, width / 2 / height, 0.1, 80);
    const clock = new THREE.Clock();

    function drawFrame() {
      const delta = Math.min(clock.getDelta(), 0.05);
      const state = sceneStateRef.current;

      if (state.cameraTransition?.active) {
        const k = 1 - Math.exp(-6 * delta);
        camera.position.lerp(state.cameraTransition.targetPos, k);
        controls.target.lerp(state.cameraTransition.targetLook, k);
        if (
          camera.position.distanceTo(state.cameraTransition.targetPos) < 0.02 &&
          controls.target.distanceTo(state.cameraTransition.targetLook) < 0.02
        ) {
          state.cameraTransition.active = false;
        }
      }

      controls.update();

      const curW = renderer.domElement.clientWidth || width;
      const curH = renderer.domElement.clientHeight || height;

      if (state.stereoActive && !renderer.xr.isPresenting) {
        const eyeOffset = 0.032;
        const rightVec = new THREE.Vector3(1, 0, 0).applyQuaternion(camera.quaternion);
        renderer.setScissorTest(true);

        stereoEffectCamLeft.copy(camera);
        stereoEffectCamLeft.aspect = curW / 2 / curH;
        stereoEffectCamLeft.position.copy(camera.position).addScaledVector(rightVec, -eyeOffset);
        stereoEffectCamLeft.updateProjectionMatrix();
        renderer.setViewport(0, 0, curW / 2, curH);
        renderer.setScissor(0, 0, curW / 2, curH);
        renderer.render(scene, stereoEffectCamLeft);

        stereoEffectCamRight.copy(camera);
        stereoEffectCamRight.aspect = curW / 2 / curH;
        stereoEffectCamRight.position.copy(camera.position).addScaledVector(rightVec, eyeOffset);
        stereoEffectCamRight.updateProjectionMatrix();
        renderer.setViewport(curW / 2, 0, curW / 2, curH);
        renderer.setScissor(curW / 2, 0, curW / 2, curH);
        renderer.render(scene, stereoEffectCamRight);

        renderer.setScissorTest(false);
        renderer.setViewport(0, 0, curW, curH);
      } else {
        renderer.render(scene, camera);
      }
    }

    function afterDraw(cb: () => void) {
      const gl = renderer.getContext() as WebGL2RenderingContext;
      const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      const poll = () => {
        const s = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
        if (s === gl.UNSIGNALED) {
          frameId = window.setTimeout(poll, 5);
        } else {
          if (sync) gl.deleteSync(sync);
          frameId = window.setTimeout(cb, 80);
        }
      };
      frameId = window.setTimeout(poll, 5);
    }

    function requestRender() {
      if (renderer.xr.isPresenting) return;
      if (renderBusy) {
        renderDirty = true;
        return;
      }
      renderBusy = true;
      frameId = requestAnimationFrame(() => {
        renderDirty = false;
        drawFrame();
        const done = () => {
          renderBusy = false;
          if (
            renderDirty ||
            sceneStateRef.current.cameraTransition?.active ||
            sceneStateRef.current.autoOrbitActive
          ) {
            requestRender();
          }
        };
        if (isSoftwareGl) afterDraw(done);
        else done();
      });
    }

    controls.addEventListener('change', requestRender);
    controls.addEventListener('start', () => {
      if (sceneStateRef.current.cameraTransition) {
        sceneStateRef.current.cameraTransition.active = false;
      }
    });

    const onResize = () => {
      if (!container) return;
      const r = container.getBoundingClientRect();
      const w = Math.max(320, r.width);
      const h = Math.max(420, r.height);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
      requestRender();
    };
    window.addEventListener('resize', onResize);

    // Pre-warm shaders on GPU
    if (!isSoftwareGl) {
      renderer.compile(scene, camera);
    }

    sceneStateRef.current = {
      ...sceneStateRef.current,
      renderer,
      scene,
      camera,
      controls,
      dataGroup,
      requestRender,
      cameraTransition: {
        active: false,
        targetPos: new THREE.Vector3(2.4, 1.55, 2.7),
        targetLook: new THREE.Vector3(0, 0, 0),
      },
    };

    requestRender();

    return () => {
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      window.removeEventListener('resize', onResize);
      controls.removeEventListener('change', requestRender);
      renderer.domElement.removeEventListener('pointerdown', onPointerDown);
      renderer.domElement.removeEventListener('webglcontextlost', onContextLost);
      renderer.domElement.removeEventListener('webglcontextrestored', onContextRestored);
      renderer.setAnimationLoop(null);
      controls.dispose();
      disposeObjectTree(scene);
      dialTex.dispose();
      roomTex.dispose();
      rayGeo.dispose();
      rayMat.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, []);

  // Populate dynamic mathematical geometry whenever sceneMode / sector / lambdaCap changes
  useEffect(() => {
    const state = sceneStateRef.current;
    const dataGroup = state.dataGroup;
    if (!dataGroup) return;

    while (dataGroup.children.length > 0) {
      const child = dataGroup.children[0];
      dataGroup.remove(child);
      disposeObjectTree(child);
    }
    state.clickableGroups = [];

    if (sceneMode === 'tetrahedral') {
      // 1. 4 Composite Tetrahedral Vertex Beacons
      TETRA_VERTICES.forEach((v, idx) => {
        const beacon = buildCompositeBeacon(0x1d4ed8, 0x93c5fd, 1.0, 0.28);
        beacon.position.set(v.x, v.y, v.z);
        beacon.userData.label = `Tetrahedral Vertex c_${idx + 1} · Mass 1/4 · Singular Pole`;
        dataGroup.add(beacon);
        state.clickableGroups.push(beacon);
      });

      // Tetrahedral edge wireframe frame
      const edges: Array<[number, number]> = [
        [0, 1],
        [0, 2],
        [0, 3],
        [1, 2],
        [1, 3],
        [2, 3],
      ];
      const edgeMat = new THREE.LineBasicMaterial({color: 0x60a5fa, transparent: true, opacity: 0.55});
      edges.forEach(([a, b]) => {
        const va = TETRA_VERTICES[a];
        const vb = TETRA_VERTICES[b];
        const g = new THREE.BufferGeometry().setFromPoints([
          new THREE.Vector3(va.x, va.y, va.z),
          new THREE.Vector3(vb.x, vb.y, vb.z),
        ]);
        dataGroup.add(new THREE.Line(g, edgeMat));
      });

      // 2. All 11 Exact Zeros (1 Origin + 4 Face-normal + 6 Coordinate-axis)
      const originNode = buildCompositeBeacon(0x10b981, 0x6ee7b7, 0.72, 0.2);
      originNode.position.set(0, 0, 0);
      originNode.userData.label = 'Origin Barycenter · Pattern (4) · DF(0) = −(4/3)I₃';
      dataGroup.add(originNode);
      state.clickableGroups.push(originNode);

      const r0 = 0.1408971595;
      TETRA_VERTICES.forEach((v, idx) => {
        const fNode = buildCompositeBeacon(0x34d399, 0xa7f3d0, 0.45, 0.25);
        fNode.position.set(-r0 * v.x, -r0 * v.y, -r0 * v.z);
        fNode.userData.label = `Face-Normal Zero #${idx + 1} · r₀ ≈ 0.1409 · 9r₀³+15r₀²+19r₀−3 = 0`;
        dataGroup.add(fNode);
        state.clickableGroups.push(fNode);
      });

      const rAx = Math.sqrt(2 / Math.sqrt(3) - 1);
      const axesPos: Array<[number, number, number]> = [
        [rAx, 0, 0],
        [-rAx, 0, 0],
        [0, rAx, 0],
        [0, -rAx, 0],
        [0, 0, rAx],
        [0, 0, -rAx],
      ];
      axesPos.forEach(([ax, ay, az], idx) => {
        const aNode = buildCompositeBeacon(0xf59e0b, 0xfde68a, 0.48, 0.3);
        aNode.position.set(ax, ay, az);
        aNode.userData.label = `Coordinate-Axis Zero #${idx + 1} · r_ax ≈ 0.3933 · Δ_a = 81(33+20√3)/(4096π⁶)`;
        dataGroup.add(aNode);
        state.clickableGroups.push(aNode);
      });

      // 3. Instanced Vector Field Arrows showing F(x) around tetrahedron
      const samplePts: Array<{pos: THREE.Vector3; dir: THREE.Vector3; mag: number}> = [];
      for (let gx = -1.1; gx <= 1.11; gx += 0.44) {
        for (let gy = -1.1; gy <= 1.11; gy += 0.44) {
          for (let gz = -1.1; gz <= 1.11; gz += 0.44) {
            const fv = evalF(gx, gy, gz);
            const mag = Math.hypot(fv.x, fv.y, fv.z);
            if (!isFinite(mag) || mag < 0.05 || mag > 25) continue;
            samplePts.push({
              pos: new THREE.Vector3(gx, gy, gz),
              dir: new THREE.Vector3(fv.x / mag, fv.y / mag, fv.z / mag),
              mag,
            });
          }
        }
      }
      const coneGeo = new THREE.ConeGeometry(0.026, 0.11, 8);
      const coneMat = new THREE.MeshStandardMaterial({
        color: 0xffffff,
        metalness: 0.35,
        roughness: 0.4,
      });
      const arrows = new THREE.InstancedMesh(coneGeo, coneMat, samplePts.length);
      samplePts.forEach((pt, i) => {
        _dummyObj.position.copy(pt.pos);
        _quat.setFromUnitVectors(_upVec, pt.dir);
        _dummyObj.quaternion.copy(_quat);
        const sc = THREE.MathUtils.clamp(0.55 + Math.log1p(pt.mag) * 0.35, 0.5, 1.5);
        _dummyObj.scale.set(sc, sc, sc);
        _dummyObj.updateMatrix();
        arrows.setMatrixAt(i, _dummyObj.matrix);
        // Amber if strictly inside M7 superlevel |F| > 2*sqrt(3)/5, cool slate-blue otherwise
        if (pt.mag > (2 * Math.sqrt(3)) / 5) {
          _color.setHex(0xf59e0b);
        } else {
          _color.setHex(0x3b82f6);
        }
        arrows.setColorAt(i, _color);
      });
      arrows.instanceMatrix.needsUpdate = true;
      if (arrows.instanceColor) arrows.instanceColor.needsUpdate = true;
      arrows.computeBoundingSphere();
      dataGroup.add(arrows);
    } else if (sceneMode === 'two-atom') {
      // Exact 2-Atom Cancellation Ball |x - e_1/2| < 1/2
      const atom0 = buildCompositeBeacon(0x1d4ed8, 0x93c5fd, 1.1, 0.25);
      atom0.position.set(-0.75, 0, 0);
      atom0.userData.label = 'Atom 0 · Base δ₀ · Inner Cancellation Origin';

      const atom1 = buildCompositeBeacon(0x1d4ed8, 0x93c5fd, 1.1, 0.25);
      atom1.position.set(0.75, 0, 0);
      atom1.userData.label = 'Atom 1 · Shifted δ_{e₁} · Opposing Dipole Partner';

      dataGroup.add(atom0, atom1);
      state.clickableGroups.push(atom0, atom1);

      // Translucent Cancellation Ball Sphere (radius 0.75 centered at origin)
      const sphereMat = new THREE.MeshPhysicalMaterial({
        color: 0x3b82f6,
        transparent: true,
        opacity: 0.24,
        roughness: 0.15,
        metalness: 0.05,
        depthWrite: false,
      });
      const cancelBall = new THREE.Mesh(new THREE.SphereGeometry(0.75, 36, 24), sphereMat);
      cancelBall.renderOrder = 5;
      cancelBall.userData.label = '2-Atom Cancellation Ball |x − e₁/2| < 1/2 · Cross-Term ⟨G₁₂⟩ < 0';
      dataGroup.add(cancelBall);
      state.clickableGroups.push(cancelBall);

      // Equatorial wireframe rings
      const eqRing = new THREE.Mesh(
        new THREE.TorusGeometry(0.75, 0.012, 10, 48),
        new THREE.MeshStandardMaterial({color: 0x60a5fa, metalness: 0.8, roughness: 0.2})
      );
      eqRing.rotation.x = Math.PI / 2;
      dataGroup.add(eqRing);
    } else {
      // Institutional 3D Network from live Banking / Social / Government engine
      const {tranches, gramDiagnostics} = institutionalData;
      const nodePositions: THREE.Vector3[] = [];

      tranches.forEach((tr) => {
        const px = tr.coordinates[0] * 1.45;
        const pz = tr.coordinates[1] * 1.45;
        const py = tr.coordinates[2] * 0.55;
        nodePositions.push(new THREE.Vector3(px, py, pz));

        const nodeGroup = buildCompositeBeacon(
          tr.inContactZone ? 0xf59e0b : 0x10b981,
          tr.signedExposure >= 0 ? 0x60a5fa : 0xf43f5e,
          0.65 + Math.abs(tr.allocatedMu) * 0.25,
          0.25
        );
        nodeGroup.position.set(px, py, pz);
        nodeGroup.userData.label = `${tr.id} (${tr.label}) · μ=${tr.allocatedMu.toFixed(3)} · ${
          tr.inContactZone ? 'Saturated Ω' : 'Unconstrained'
        }`;
        dataGroup.add(nodeGroup);
        state.clickableGroups.push(nodeGroup);
      });

      // Gram matrix off-diagonal coupling edges
      for (let i = 0; i < nodePositions.length; i++) {
        for (let j = i + 1; j < nodePositions.length; j++) {
          const gij = gramDiagnostics.gramMatrix[i]?.[j] ?? 0;
          const color = gij < 0 ? 0x3b82f6 : 0xf59e0b;
          const mat = new THREE.LineBasicMaterial({
            color,
            transparent: true,
            opacity: 0.55,
          });
          const geo = new THREE.BufferGeometry().setFromPoints([
            nodePositions[i],
            nodePositions[j],
          ]);
          dataGroup.add(new THREE.Line(geo, mat));
        }
      }
    }

    state.requestRender?.();
  }, [sceneMode, institutionalData]);

  const handleCameraPreset = (preset: CameraPreset) => {
    const state = sceneStateRef.current;
    if (!state.cameraTransition) return;
    if (preset === 'overview') {
      _targetCamPos.set(2.4, 1.55, 2.7);
      _targetLookAt.set(0, 0, 0);
    } else if (preset === 'origin') {
      _targetCamPos.set(0.75, 0.55, 0.85);
      _targetLookAt.set(0, 0, 0);
    } else {
      _targetCamPos.set(1.9, 0.3, 0.15);
      _targetLookAt.set(0.39, 0, 0);
    }
    state.cameraTransition.targetPos.copy(_targetCamPos);
    state.cameraTransition.targetLook.copy(_targetLookAt);
    state.cameraTransition.active = true;
    state.requestRender?.();
  };

  const handleEnterWebXR = async () => {
    const navXr = (navigator as Navigator & {xr?: XRSystem}).xr;
    const renderer = sceneStateRef.current.renderer;
    if (!navXr || !renderer) return;
    try {
      const session = await navXr.requestSession('immersive-vr', {
        optionalFeatures: ['local-floor', 'bounded-floor', 'hand-tracking'],
      });
      await renderer.xr.setSession(session);
      setXrActive(true);
      setXrMessage('Immersive Meta VR Session Active');
      renderer.setAnimationLoop(() => {
        if (sceneStateRef.current.scene && sceneStateRef.current.camera) {
          renderer.render(sceneStateRef.current.scene, sceneStateRef.current.camera);
        }
      });
      session.addEventListener('end', () => {
        setXrActive(false);
        setXrMessage('WebXR Session Ended — Desktop 3D Mode');
        renderer.setAnimationLoop(null);
        sceneStateRef.current.requestRender?.();
      });
    } catch {
      setXrMessage('WebXR launch requires Meta Quest / compatible VR headset');
    }
  };

  return (
    <div className="relative w-full h-[640px] bg-slate-950 rounded-lg overflow-hidden border border-slate-800 select-none">
      {/* Dedicated Empty WebGL Mount Ref Container */}
      <div ref={mountRef} className="w-full h-full" />

      {webglLost && (
        <div className="absolute inset-0 bg-slate-950/90 flex items-center justify-center text-sm text-slate-200 z-30">
          WebGL context lost — awaiting GPU restoration.
        </div>
      )}

      {/* Top-Left Minimal Spec & Selection Readout (Zero @keyframes pulse dots) */}
      <div className="absolute top-4 left-4 z-10 max-w-md pointer-events-none">
        <div className="bg-slate-900/95 border border-slate-700 rounded-md px-3.5 py-2.5 text-slate-100">
          <div className="text-[11px] font-mono text-blue-400">{xrMessage}</div>
          <div className="text-xs font-semibold mt-0.5">{selectedNodeLabel}</div>
          <div className="text-[11px] text-slate-400 mt-0.5">
            Drag to orbit · Scroll to zoom · Click nodes or pull VR trigger to inspect
          </div>
        </div>
      </div>

      {/* Collapsible Bottom Control Dock (Zero Mid-Side Viewport Occlusion, No backdrop-filter) */}
      <div
        className={`absolute left-1/2 -translate-x-1/2 z-20 transition-transform duration-200 w-[min(940px,94%)] ${
          hudCollapsed ? 'bottom-0 translate-y-[calc(100%-34px)]' : 'bottom-4 translate-y-0'
        }`}
      >
        <div className="flex justify-center">
          <button
            onClick={() => setHudCollapsed((c) => !c)}
            className="inline-flex items-center gap-1.5 px-3 py-1 bg-slate-900 border border-b-0 border-slate-700 rounded-t-md text-[11px] font-medium text-slate-200 hover:text-white cursor-pointer"
          >
            {hudCollapsed ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
            <span>{hudCollapsed ? 'Show Meta VR Controls' : 'Hide Controls'}</span>
          </button>
        </div>

        <div className="bg-slate-900 border border-slate-700 rounded-lg p-3.5 text-xs text-slate-100 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            {/* Scene Mode Tabs */}
            <div className="flex items-center gap-1 bg-slate-950 p-1 rounded-md border border-slate-800">
              {(
                [
                  {id: 'tetrahedral', label: 'Tetrahedral 11-Zero'},
                  {id: 'two-atom', label: '2-Atom Cancellation'},
                  {id: 'institutional', label: 'Institutional 3D'},
                ] as const
              ).map((m) => (
                <button
                  key={m.id}
                  onClick={() => setSceneMode(m.id)}
                  className={`px-2.5 py-1.5 rounded font-medium whitespace-nowrap cursor-pointer ${
                    sceneMode === m.id
                      ? 'bg-blue-700 text-white'
                      : 'text-slate-300 hover:text-white hover:bg-slate-800'
                  }`}
                >
                  {m.label}
                </button>
              ))}
            </div>

            {/* Camera & Stereoscopic Controls */}
            <div className="flex flex-wrap items-center gap-2">
              <button
                onClick={() => handleCameraPreset('overview')}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 bg-slate-800 hover:bg-slate-700 rounded text-slate-200 cursor-pointer"
              >
                <RotateCcw className="w-3 h-3" />
                Overview
              </button>
              <button
                onClick={() => handleCameraPreset('origin')}
                className="px-2.5 py-1.5 bg-slate-800 hover:bg-slate-700 rounded text-slate-200 cursor-pointer"
              >
                Origin Core
              </button>
              <button
                onClick={() => handleCameraPreset('axis')}
                className="px-2.5 py-1.5 bg-slate-800 hover:bg-slate-700 rounded text-slate-200 cursor-pointer"
              >
                Axis Saddle
              </button>
              <button
                onClick={() => setStereoPreview((s) => !s)}
                className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded border cursor-pointer ${
                  stereoPreview
                    ? 'bg-emerald-700 border-emerald-600 text-white'
                    : 'bg-slate-800 border-slate-700 text-slate-200 hover:bg-slate-700'
                }`}
              >
                <Eye className="w-3.5 h-3.5" />
                <span>Stereo Split</span>
              </button>
              <button
                onClick={() => setAutoOrbit((a) => !a)}
                className={`px-2.5 py-1.5 rounded border cursor-pointer ${
                  autoOrbit
                    ? 'bg-blue-700 border-blue-600 text-white'
                    : 'bg-slate-800 border-slate-700 text-slate-200 hover:bg-slate-700'
                }`}
              >
                Orbit
              </button>
              <button
                onClick={handleEnterWebXR}
                disabled={!xrSupported || xrActive}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-blue-600 hover:bg-blue-500 disabled:bg-slate-800 disabled:text-slate-400 text-white font-semibold rounded cursor-pointer"
              >
                <Glasses className="w-3.5 h-3.5" />
                <span>{xrActive ? 'VR Active' : xrSupported ? 'Enter Meta VR' : 'WebXR (Quest Ready)'}</span>
              </button>
            </div>
          </div>

          {sceneMode === 'institutional' && (
            <div className="pt-2.5 border-t border-slate-800 flex flex-wrap items-center justify-between gap-4">
              <div className="flex items-center gap-1.5">
                {(['banking', 'social', 'government'] as const).map((sec) => (
                  <button
                    key={sec}
                    onClick={() => setSector(sec)}
                    className={`px-2.5 py-1 rounded capitalize cursor-pointer ${
                      sector === sec
                        ? 'bg-slate-100 text-slate-900 font-semibold'
                        : 'bg-slate-800 text-slate-300 hover:text-white'
                    }`}
                  >
                    {sec}
                  </button>
                ))}
              </div>
              <div className="flex items-center gap-3 flex-1 max-w-xs">
                <span className="text-slate-400 whitespace-nowrap">Cap λ = {lambdaCap.toFixed(2)}</span>
                <input
                  type="range"
                  min={0.6}
                  max={2.2}
                  step={0.05}
                  value={lambdaCap}
                  onChange={(e) => setLambdaCap(parseFloat(e.target.value))}
                  className="w-full accent-blue-500"
                />
              </div>
              <div className="font-mono text-[11px] text-emerald-400 tabular-nums">
                Weak Ratio: {institutionalData.obstacleProof.totalWeak11Ratio.toFixed(4)} ≤ 2.00
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
