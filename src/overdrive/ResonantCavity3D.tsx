import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import type { LocationalStateId } from '../simulation/overdrive';

export interface ResonantCavity3DProps {
  engaged: boolean;
  driveVrms: number;
  radialBreathingNm: number;
  emCouplingPct: number;
  emPhaseDeg: number;
  deltaLambda: number;
  locationalState: LocationalStateId;
  dispXNm: number;
  dispYNm: number;
  dispZNm: number;
  dispTotalNm: number;
  isLcMatched: boolean;
  ldvActive: boolean;
  primaryFreqKhz: number;
  anomalyStep: boolean;
}

const STATE_HEX: Record<LocationalStateId, number> = {
  STANDBY: 0x64748b,
  BASELINE_ANCHORED: 0x22d3ee,
  SPECTRAL_SATURATION: 0x38bdf8,
  PHASE_DECOUPLING: 0xa855f7,
  LOCATIONAL_DRIFT: 0xf59e0b,
  TARGET_LOCK_SHIFT: 0x10b981,
};

export default function ResonantCavity3D(props: ResonantCavity3DProps) {
  const hostRef = useRef<HTMLDivElement>(null);
  const liveRef = useRef(props);
  liveRef.current = props;
  const [webglFailed, setWebglFailed] = useState(false);
  const [autoOrbit, setAutoOrbit] = useState(true);
  const autoOrbitRef = useRef(autoOrbit);
  autoOrbitRef.current = autoOrbit;
  const resetRef = useRef<(() => void) | null>(null);

  useEffect(() => {
    const container = hostRef.current;
    if (!container) return;

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' });
    } catch {
      setWebglFailed(true);
      return;
    }

    const width = Math.max(container.clientWidth, 320);
    const height = Math.max(container.clientHeight, 280);
    renderer.setSize(width, height);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.75));
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    const canvas = renderer.domElement;
    canvas.setAttribute('role', 'img');
    canvas.setAttribute('aria-label', 'Interactive 3D 101.6 mm (4 in) OD, 1.5875 mm wall OFHC copper resonant cavity (synthetic) with 4x PZT-8 actuators, fused silica suspension fibers, and tri-axial 3D SLDV lasers. Drag to orbit.');
    container.appendChild(canvas);

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(44, width / height, 0.1, 100);
    camera.position.set(3.5, 2.25, 4.1);
    camera.lookAt(0, 0, 0);

    // Lighting matching Protocol LOC-1 metallic copper + cyan/emerald accents
    scene.add(new THREE.AmbientLight(0xffffff, 0.72));
    const warmLight = new THREE.PointLight(0xffb86c, 2.8, 24);
    warmLight.position.set(4.2, 5.0, 4.2);
    scene.add(warmLight);
    const coolLight = new THREE.PointLight(0x22d3ee, 1.8, 24);
    coolLight.position.set(-4.0, -3.0, -4.0);
    scene.add(coolLight);
    const rimLight = new THREE.DirectionalLight(0xe2e8f0, 0.9);
    rimLight.position.set(-2, 4, 3);
    scene.add(rimLight);

    const assembly = new THREE.Group();
    scene.add(assembly);

    // Reference origin ghost sphere (marks baseline coordinate frame A)
    const ghostGeo = new THREE.SphereGeometry(1.13, 20, 20);
    const ghostMat = new THREE.MeshBasicMaterial({
      color: 0x64748b,
      wireframe: true,
      transparent: true,
      opacity: 0.14,
    });
    const ghostSphere = new THREE.Mesh(ghostGeo, ghostMat);
    assembly.add(ghostSphere);

    // Subtle origin crosshair axes
    const axesHelper = new THREE.AxesHelper(1.75);
    const axesMat = axesHelper.material as THREE.Material;
    axesMat.transparent = true;
    axesMat.opacity = 0.28;
    assembly.add(axesHelper);

    // Movable target sphere group (displaces in 3D when locational drift occurs)
    const sphereGroup = new THREE.Group();
    assembly.add(sphereGroup);

    // 101.6 mm (4 in) OD, 1.5875 mm wall OFHC copper hollow sphere (synthetic)
    const sphereGeo = new THREE.SphereGeometry(1.12, 48, 48);
    const sphereMat = new THREE.MeshStandardMaterial({
      color: 0xd97706,
      emissive: 0x000000,
      emissiveIntensity: 0,
      metalness: 0.86,
      roughness: 0.22,
    });
    const copperSphere = new THREE.Mesh(sphereGeo, sphereMat);
    sphereGroup.add(copperSphere);

    // Acoustic Nodal Wireframe Overlay
    const wireGeo = new THREE.SphereGeometry(1.145, 24, 24);
    const wireMat = new THREE.MeshBasicMaterial({
      color: 0x22d3ee,
      wireframe: true,
      transparent: true,
      opacity: 0.2,
    });
    const nodalMesh = new THREE.Mesh(wireGeo, wireMat);
    sphereGroup.add(nodalMesh);

    // 4x PZT-8 Equatorial Transducers (90 deg separation)
    const pztGeo = new THREE.CylinderGeometry(0.18, 0.18, 0.09, 24);
    const pztMat = new THREE.MeshStandardMaterial({
      color: 0x38bdf8,
      emissive: 0x0284c7,
      emissiveIntensity: 0.15,
      metalness: 0.55,
      roughness: 0.28,
    });
    const pztConfigs = [
      { pos: [1.21, 0, 0] as [number, number, number], rot: [0, 0, Math.PI / 2] as [number, number, number] },
      { pos: [-1.21, 0, 0] as [number, number, number], rot: [0, 0, Math.PI / 2] as [number, number, number] },
      { pos: [0, 0, 1.21] as [number, number, number], rot: [Math.PI / 2, 0, 0] as [number, number, number] },
      { pos: [0, 0, -1.21] as [number, number, number], rot: [Math.PI / 2, 0, 0] as [number, number, number] },
    ];
    for (const cfg of pztConfigs) {
      const pzt = new THREE.Mesh(pztGeo, pztMat);
      pzt.position.set(...cfg.pos);
      pzt.rotation.set(...cfg.rot);
      sphereGroup.add(pzt);
    }

    // 3x Fused Silica Suspension Filaments (top mount anchored to frame, lower end tracks sphere)
    const fiberMat = new THREE.LineBasicMaterial({ color: 0x94a3b8, transparent: true, opacity: 0.65 });
    const fiberLines: { line: THREE.Line; geo: THREE.BufferGeometry; anchorTop: THREE.Vector3; attachLocal: THREE.Vector3 }[] = [];
    [0, (2 * Math.PI) / 3, (4 * Math.PI) / 3].forEach(angle => {
      const x = 0.58 * Math.cos(angle);
      const z = 0.58 * Math.sin(angle);
      const attachLocal = new THREE.Vector3(x, 0.96, z);
      const anchorTop = new THREE.Vector3(x * 0.42, 2.35, z * 0.42);
      const geo = new THREE.BufferGeometry().setFromPoints([attachLocal.clone(), anchorTop.clone()]);
      const line = new THREE.Line(geo, fiberMat);
      assembly.add(line);
      fiberLines.push({ line, geo, anchorTop, attachLocal });
    });

    // Tri-Axial 3D SLDV 1550 nm Laser Beams (0 deg, 90 deg, 45 deg pitch)
    const laserMat = new THREE.LineBasicMaterial({ color: 0x10b981, transparent: true, opacity: 0.85 });
    const localTargetSpot = new THREE.Vector3(0.79, 0.53, 0.56);
    const laserOrigins = [
      new THREE.Vector3(2.8, 0.53, 0.56),
      new THREE.Vector3(0.79, 0.53, 2.8),
      new THREE.Vector3(2.2, 2.2, 2.0),
    ];
    const laserLines: { geo: THREE.BufferGeometry; origin: THREE.Vector3 }[] = [];
    for (const origin of laserOrigins) {
      const geo = new THREE.BufferGeometry().setFromPoints([origin.clone(), localTargetSpot.clone()]);
      assembly.add(new THREE.Line(geo, laserMat));
      laserLines.push({ geo, origin });
    }

    // Converging SLDV laser spot indicator
    const spotGeo = new THREE.SphereGeometry(0.055, 16, 16);
    const spotMat = new THREE.MeshBasicMaterial({ color: 0x34d399 });
    const spotMesh = new THREE.Mesh(spotGeo, spotMat);
    spotMesh.position.copy(localTargetSpot);
    sphereGroup.add(spotMesh);

    // Orthogonal Pulsed EM Field Coupling Rings (Gate 2 E x H visual)
    const emRingGeo = new THREE.TorusGeometry(1.56, 0.014, 12, 72);
    const emRingMatA = new THREE.MeshBasicMaterial({ color: 0xa855f7, transparent: true, opacity: 0.0 });
    const emRingMatB = new THREE.MeshBasicMaterial({ color: 0x22d3ee, transparent: true, opacity: 0.0 });
    const emRingA = new THREE.Mesh(emRingGeo, emRingMatA);
    const emRingB = new THREE.Mesh(emRingGeo, emRingMatB);
    emRingB.rotation.x = Math.PI / 2;
    assembly.add(emRingA);
    assembly.add(emRingB);

    // Drag-to-orbit interaction
    let isDragging = false;
    let prevPos = { x: 0, y: 0 };

    const onMouseDown = (e: MouseEvent) => {
      isDragging = true;
      prevPos = { x: e.clientX, y: e.clientY };
    };
    const onMouseUp = () => { isDragging = false; };
    const onMouseMove = (e: MouseEvent) => {
      if (!isDragging) return;
      assembly.rotation.y += (e.clientX - prevPos.x) * 0.008;
      assembly.rotation.x = Math.max(-1.1, Math.min(1.1, assembly.rotation.x + (e.clientY - prevPos.y) * 0.008));
      prevPos = { x: e.clientX, y: e.clientY };
    };
    const onTouchStart = (e: TouchEvent) => {
      if (e.touches.length === 1) {
        isDragging = true;
        prevPos = { x: e.touches[0].clientX, y: e.touches[0].clientY };
      }
    };
    const onTouchEnd = () => { isDragging = false; };
    const onTouchMove = (e: TouchEvent) => {
      if (!isDragging || e.touches.length !== 1) return;
      assembly.rotation.y += (e.touches[0].clientX - prevPos.x) * 0.008;
      assembly.rotation.x = Math.max(-1.1, Math.min(1.1, assembly.rotation.x + (e.touches[0].clientY - prevPos.y) * 0.008));
      prevPos = { x: e.touches[0].clientX, y: e.touches[0].clientY };
    };

    container.addEventListener('mousedown', onMouseDown);
    window.addEventListener('mouseup', onMouseUp);
    window.addEventListener('mousemove', onMouseMove);
    container.addEventListener('touchstart', onTouchStart, { passive: true });
    window.addEventListener('touchend', onTouchEnd);
    window.addEventListener('touchmove', onTouchMove, { passive: true });

    resetRef.current = () => {
      assembly.rotation.set(0, 0, 0);
    };

    const onResize = () => {
      if (!container) return;
      const w = Math.max(container.clientWidth, 280);
      const h = Math.max(container.clientHeight, 240);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };
    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(onResize) : null;
    ro?.observe(container);

    const reducedMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    let rafId = 0;
    let clock = 0;

    const animate = () => {
      rafId = window.requestAnimationFrame(animate);
      const cur = liveRef.current;
      clock += reducedMotion ? 0.03 : 0.14;

      // S_00 radial breathing scale modulated by live drive & breathing amplitude
      const ampNorm = cur.engaged ? Math.min(1, cur.driveVrms / 100) * (0.35 + 0.65 * Math.min(1, cur.radialBreathingNm / 160)) : 0.03;
      const pulse = 1 + Math.sin(clock * 2.4) * 0.042 * ampNorm;
      const pulseHarmonic = 1 + Math.sin(clock * 4.8 + 0.6) * 0.015 * ampNorm;
      copperSphere.scale.set(pulse, pulse, pulse);
      nodalMesh.scale.set(pulseHarmonic * 1.015, pulse * 1.015, pulseHarmonic * 1.015);

      // Visualized locational shift (nanometers exaggerated into clear 3D displacement vector, capped to stay in cavity)
      const visScale = 1 / 1200; // 1200 nm -> ~1.0 scene unit? Keep subtle & clear: 600 nm -> ~0.24 units
      const dx = Math.max(-0.55, Math.min(0.55, cur.dispXNm * visScale * 0.45));
      const dy = Math.max(-0.45, Math.min(0.45, cur.dispYNm * visScale * 0.45));
      const dz = Math.max(-0.55, Math.min(0.55, cur.dispZNm * visScale * 0.45));
      const shimmer = cur.deltaLambda > 0.3 && !reducedMotion ? Math.sin(clock * 7.5) * 0.012 * cur.deltaLambda : 0;
      sphereGroup.position.set(dx + shimmer, dy, dz);

      // Update fused silica fibers & SLDV laser endpoints to track displaced sphere
      for (const f of fiberLines) {
        const posAttr = f.geo.getAttribute('position') as THREE.BufferAttribute;
        posAttr.setXYZ(0, f.attachLocal.x + sphereGroup.position.x, f.attachLocal.y + sphereGroup.position.y, f.attachLocal.z + sphereGroup.position.z);
        posAttr.needsUpdate = true;
      }
      const liveSpotX = localTargetSpot.x * pulse + sphereGroup.position.x;
      const liveSpotY = localTargetSpot.y * pulse + sphereGroup.position.y;
      const liveSpotZ = localTargetSpot.z * pulse + sphereGroup.position.z;
      for (const l of laserLines) {
        const posAttr = l.geo.getAttribute('position') as THREE.BufferAttribute;
        posAttr.setXYZ(1, liveSpotX, liveSpotY, liveSpotZ);
        posAttr.needsUpdate = true;
      }

      // Color & emissive feedback for sphere, nodal mesh, PZT actuators, EM rings, and SLDV lasers
      const stateHex = STATE_HEX[cur.locationalState] ?? 0x22d3ee;
      wireMat.color.setHex(cur.anomalyStep ? 0xfbbf24 : stateHex);
      wireMat.opacity = cur.engaged ? Math.min(0.62, 0.2 + ampNorm * 0.26 + cur.deltaLambda * 0.16) : 0.14;

      sphereMat.emissive.setHex(cur.anomalyStep ? 0xf59e0b : stateHex);
      sphereMat.emissiveIntensity = cur.engaged ? Math.min(0.45, cur.deltaLambda * 0.34 + (cur.anomalyStep ? 0.18 : 0)) : 0;

      pztMat.color.setHex(!cur.engaged ? 0x38bdf8 : cur.isLcMatched ? 0x22d3ee : 0xf43f5e);
      pztMat.emissive.setHex(!cur.engaged ? 0x0284c7 : cur.isLcMatched ? 0x06b6d4 : 0xe11d48);
      pztMat.emissiveIntensity = cur.engaged ? 0.35 + ampNorm * 0.85 : 0.12;

      laserMat.opacity = cur.ldvActive ? 0.88 : 0.12;
      spotMat.color.setHex(cur.ldvActive ? 0x34d399 : 0x475569);

      const emOpacity = cur.engaged && cur.emCouplingPct > 2 ? (cur.emCouplingPct / 100) * (0.22 + 0.18 * Math.sin(clock * 1.9)) : 0;
      emRingMatA.opacity = emOpacity;
      emRingMatB.opacity = emOpacity * 0.85;
      emRingA.rotation.z = clock * 0.12 + (cur.emPhaseDeg * Math.PI) / 180;
      emRingB.rotation.y = -clock * 0.1;

      if (!isDragging && autoOrbitRef.current && !reducedMotion) {
        assembly.rotation.y += 0.0032;
      }
      renderer.render(scene, camera);
    };

    animate();

    return () => {
      window.cancelAnimationFrame(rafId);
      ro?.disconnect();
      container.removeEventListener('mousedown', onMouseDown);
      window.removeEventListener('mouseup', onMouseUp);
      window.removeEventListener('mousemove', onMouseMove);
      container.removeEventListener('touchstart', onTouchStart);
      window.removeEventListener('touchend', onTouchEnd);
      window.removeEventListener('touchmove', onTouchMove);
      ghostGeo.dispose(); ghostMat.dispose();
      sphereGeo.dispose(); sphereMat.dispose();
      wireGeo.dispose(); wireMat.dispose();
      pztGeo.dispose(); pztMat.dispose();
      fiberMat.dispose(); fiberLines.forEach(f => f.geo.dispose());
      laserMat.dispose(); laserLines.forEach(l => l.geo.dispose());
      spotGeo.dispose(); spotMat.dispose();
      emRingGeo.dispose(); emRingMatA.dispose(); emRingMatB.dispose();
      axesHelper.dispose();
      renderer.dispose();
      if (canvas.parentNode === container) container.removeChild(canvas);
    };
  }, []);

  if (webglFailed) {
    return (
      <div className="flex h-72 flex-col items-center justify-center rounded-xl border border-zinc-800 bg-black/50 p-4 text-center text-xs text-zinc-400">
        <div className="font-mono text-sky-300">101.6 mm (4 in) OD OFHC Cu Resonant Cavity (2D Fallback, synthetic)</div>
        <svg viewBox="0 0 260 170" className="mt-2 h-44 w-full max-w-[260px]" role="img" aria-label="2D fallback of resonant cavity">
          <circle cx="130" cy="85" r="46" fill="none" stroke="#475569" strokeDasharray="4 3" />
          <circle cx={130 + Math.max(-24, Math.min(24, props.dispXNm / 40))} cy={85 - Math.max(-20, Math.min(20, props.dispYNm / 40))} r={44 + (props.engaged ? 3 : 0)} fill="#92400e" stroke="#22d3ee" strokeWidth="2" />
          <line x1="220" y1="35" x2="152" y2="68" stroke="#10b981" strokeWidth="1.5" />
          <line x1="230" y1="85" x2="155" y2="85" stroke="#10b981" strokeWidth="1.5" />
          <text x="130" y="158" textAnchor="middle" fill="#94a3b8" fontSize="10">WebGL unavailable · Showing live displacement schematic</text>
        </svg>
      </div>
    );
  }

  return (
    <div className="relative overflow-hidden rounded-xl border border-zinc-800 bg-[#040812]">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-zinc-800/80 bg-zinc-950/90 px-3 py-2 text-[11px] font-mono">
        <div className="flex items-center gap-2">
          <span className={`h-2 w-2 rounded-full ${props.engaged ? 'bg-cyan-400 animate-pulse' : 'bg-zinc-600'}`} />
          <span className="font-bold text-zinc-200">3D CAVITY &amp; SLDV OBSERVER</span>
          <span className="rounded border border-amber-500/40 bg-amber-500/15 px-1.5 py-0.5 text-[10px] text-amber-300">
            {props.primaryFreqKhz.toFixed(3)} kHz
          </span>
        </div>
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => setAutoOrbit(v => !v)}
            className="rounded border border-zinc-700 bg-zinc-900 px-2 py-0.5 text-[10px] text-zinc-300 hover:border-cyan-500/50 hover:text-cyan-300"
          >
            {autoOrbit ? 'Pause Orbit' : 'Auto Orbit'}
          </button>
          <button
            type="button"
            onClick={() => resetRef.current?.()}
            className="rounded border border-zinc-700 bg-zinc-900 px-2 py-0.5 text-[10px] text-zinc-300 hover:border-cyan-500/50 hover:text-cyan-300"
          >
            Reset View
          </button>
        </div>
      </div>

      <div
        ref={hostRef}
        className="h-72 w-full cursor-grab active:cursor-grabbing sm:h-80"
      />

      <div className="pointer-events-none absolute bottom-2.5 left-2.5 flex flex-wrap gap-1.5 text-[10px] font-mono">
        <span className="rounded border border-zinc-800 bg-zinc-950/85 px-2 py-0.5 text-zinc-400">
          Drag to orbit · 4× PZT-8 + 3× 1550 nm SLDV
        </span>
        {props.dispTotalNm > 1 && (
          <span className="rounded border border-cyan-500/40 bg-cyan-950/80 px-2 py-0.5 text-cyan-200">
            Δr = {props.dispTotalNm.toFixed(1)} nm (exaggerated vs origin ghost)
          </span>
        )}
      </div>
    </div>
  );
}
