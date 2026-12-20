import * as THREE from 'three';
import type { Focus, Mood } from './scientistBrain';
import type { PhoneRig } from './labDetail';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { skinTexture, skinRoughnessTexture, jawTexture, hairTexture, hairAlphaTexture, irisTexture, coatFoldBump, weaveBump } from './scientistTex';
import { badgeTexture, logoPatchTexture, pocketTexture } from './logoTex';

// "Dr. Wire": a lab technician (named for the wireframe he started as; he is now a solid, shaded figure) with a skeleton (hips, spine, two-bone arms and
// legs solved with inverse kinematics), hands with fingers, a face that blinks and talks, a lab coat,
// goggles and a badge. He walks around the lab on a waypoint graph, sits at the workstation, uses real
// stations (gauge, notebook, rack knob, door seal, laser head, phone) and fidgets when idle.

const WAYPOINTS: Record<string, [number, number]> = {
  backCenter: [0.2, -1.75], backRight: [1.8, -1.6], bench: [2.7, -1.2], backLeft: [-1.6, -1.7], rack: [-2.35, 0.15],
  frontLeft: [-1.9, 1.7], door: [-0.55, 1.75], frontRight: [1.15, 1.7], right: [2.2, 0.3], stageSpot: [0.55, 1.8],
  leftSide: [-1.55, -0.3], benchLeft: [2.3, -1.25], chair: [2.9, -0.65], phone: [1.3, -2.05],
};
const EDGES: [string, string][] = [
  ['backCenter', 'backRight'], ['backCenter', 'backLeft'], ['backRight', 'bench'], ['backRight', 'right'], ['bench', 'right'], ['right', 'frontRight'], ['frontRight', 'stageSpot'],
  ['stageSpot', 'door'], ['door', 'frontLeft'], ['frontLeft', 'rack'], ['rack', 'backLeft'], ['frontRight', 'backRight'],
  ['leftSide', 'rack'], ['leftSide', 'backLeft'], ['leftSide', 'frontLeft'], ['benchLeft', 'bench'], ['benchLeft', 'backRight'], ['chair', 'bench'], ['chair', 'right'],
  ['phone', 'backCenter'], ['phone', 'backRight'],
];
const FOCUS_SPOT: Record<Focus, string[]> = {
  chamber: ['stageSpot', 'frontRight', 'door'], stage: ['stageSpot', 'frontRight'], door: ['door', 'stageSpot'], rack: ['rack', 'frontLeft'], bench: ['bench', 'backRight'], none: [],
};
const LOOK_AT: Record<Focus, [number, number]> = { chamber: [0, 0.3], stage: [0, 0.3], door: [-0.2, 0.6], rack: [-3.15, -0.5], bench: [2.9, -1.9], none: [0, 0] };
const OBST = { x: 0, z: 0, r: 1.25 };
const SIT_SPOT = { x: 2.9, z: -1.18, heading: Math.PI };

export type GestureKind = 'point' | 'scratch' | 'write' | 'wave' | 'hip' | 'watch' | 'sip' | 'cross' | 'type' | 'knob' | 'readGauge' | 'inspect' | 'pointUp' | 'stretch' | 'reachPhone' | 'nod';
export type StationName = 'gauge' | 'notebook' | 'rackKnob' | 'workstation' | 'doorSeal' | 'laser' | 'phone' | 'stage' | 'board';
export type SciMode = 'idle' | 'wander' | 'goto' | 'gesture' | 'phone' | 'task' | 'react';
const STATIONS: Record<StationName, { node: string; look: string; gesture: GestureKind; sit?: boolean }> = {
  gauge: { node: 'leftSide', look: 'gauge', gesture: 'readGauge' },
  notebook: { node: 'benchLeft', look: 'notebook', gesture: 'write' },
  rackKnob: { node: 'rack', look: 'rackKnob', gesture: 'knob' },
  workstation: { node: 'chair', look: 'monitor', gesture: 'type', sit: true },
  doorSeal: { node: 'door', look: 'doorEdge', gesture: 'inspect' },
  laser: { node: 'stageSpot', look: 'ldvHead', gesture: 'pointUp' },
  phone: { node: 'phone', look: 'phone', gesture: 'reachPhone' },
  stage: { node: 'stageSpot', look: 'stage', gesture: 'point' },
  board: { node: 'backCenter', look: 'board', gesture: 'point' },
};

const segHitsObstacle = (a: [number, number], b: [number, number]) => {
  const dx = b[0] - a[0], dz = b[1] - a[1], l2 = dx * dx + dz * dz || 1;
  const t = Math.max(0, Math.min(1, ((OBST.x - a[0]) * dx + (OBST.z - a[1]) * dz) / l2));
  return Math.hypot(a[0] + t * dx - OBST.x, a[1] + t * dz - OBST.z) < OBST.r;
};
void segHitsObstacle;
const adj: Record<string, string[]> = {};
for (const [a, b] of EDGES) { (adj[a] = adj[a] || []).push(b); (adj[b] = adj[b] || []).push(a); }
const nearestNode = (p: [number, number]) => Object.keys(WAYPOINTS).reduce((best, k) => (Math.hypot(WAYPOINTS[k][0] - p[0], WAYPOINTS[k][1] - p[1]) < Math.hypot(WAYPOINTS[best][0] - p[0], WAYPOINTS[best][1] - p[1]) ? k : best));
function route(from: string, to: string): string[] {
  const prev: Record<string, string | null> = { [from]: null }; const q = [from];
  while (q.length) { const n = q.shift() as string; if (n === to) break; for (const m of adj[n] || []) if (!(m in prev)) { prev[m] = n; q.push(m); } }
  if (!(to in prev)) return [to];
  const out: string[] = []; for (let n: string | null = to; n; n = prev[n]) out.unshift(n); return out.slice(1);
}

const DOWN = new THREE.Vector3(0, -1, 0);
const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));
const smooth = (u: number) => { const c = clamp(u, 0, 1); return c * c * (3 - 2 * c); };

type Act = { start?: () => void; tick?: (dt: number) => void; done: () => boolean; end?: () => void; resolve: (ok: boolean) => void };
type Gesture = { kind: GestureKind; t: number; dur: number; target: THREE.Vector3 | null };
type Finger = { joints: THREE.Group[] };
type Hand = { root: THREE.Group; fingers: Finger[]; thumb: Finger; curl: number; wantCurl: number; indexOut: boolean };

export class Scientist {
  root = new THREE.Group();
  private body = new THREE.Group(); private hips = new THREE.Group(); private torso = new THREE.Group(); private neck = new THREE.Group(); private head = new THREE.Group(); private jaw = new THREE.Group();
  private armU: THREE.Group[] = [new THREE.Group(), new THREE.Group()]; private armL: THREE.Group[] = [new THREE.Group(), new THREE.Group()];
  private legU: THREE.Group[] = [new THREE.Group(), new THREE.Group()]; private legL: THREE.Group[] = [new THREE.Group(), new THREE.Group()]; private foot: THREE.Group[] = [new THREE.Group(), new THREE.Group()];
  private hands: Hand[] = [];
  private coat!: THREE.Mesh; private eyes: THREE.Object3D[] = []; private brows: THREE.Mesh[] = []; private mouth!: THREE.Mesh; private goggles = new THREE.Group(); private mug = new THREE.Mesh(); private clip = new THREE.Mesh();
  private detail = new THREE.Group();
  // realism-pass parts: rotating eyelid shells, eyeballs (gaze saccades), lash lines, tongue; fine detail hidden at low LOD
  private lidsU: THREE.Group[] = []; private lidsL: THREE.Group[] = []; private eyeBalls: THREE.Mesh[] = []; private lashes: THREE.Mesh[] = [];
  private tongue!: THREE.Mesh; private faceDetail = new THREE.Group(); private fineParts: THREE.Object3D[] = [];
  private blinkT = -1; private gaze = new THREE.Vector2(); private gazeTo = new THREE.Vector2(); private nextSaccade = 0.8;
  private mats: THREE.Material[] = []; private geos: THREE.BufferGeometry[] = []; private texs: THREE.Texture[] = []; private coatMat!: THREE.MeshStandardMaterial;
  private node = 'backRight'; private path: string[] = []; private target: [number, number] | null = null;
  private heading = Math.PI; private wantHeading = Math.PI; private phase = 0; private moveBlend = 0; private lastStepSign = 1;
  private idleUntil = 2; private nextWander = 14; private lookYaw = 0; private lookTo = 0; private nextLook = 1.5; private nextBlink = 2; private blink = 0;
  private gesture: Gesture | null = null; private nextGesture = 5; private talkUntil = 0; private faceFocus: Focus = 'none'; private mood: Mood = 'neutral';
  private clock = 0; private posture = 0; private postureWant = 0; private seated = false; private lean = 0;
  private armPos = [new THREE.Vector3(-0.17, 1.02, 0.22), new THREE.Vector3(0.25, 0.82, 0.05)];
  private queue: Act[] = []; private cur: Act | null = null;
  private lastPos = new THREE.Vector3(); private vel = new THREE.Vector3(); private coatSpring = new THREE.Vector2(); private stopLean = 0;
  private world: Record<string, THREE.Vector3> = {};
  private phoneRig: PhoneRig | null = null; private holdPhone = false; private phoneReach = 0; private taskLock = false; private lastSayAt = -99;
  mouthLevel = 0; speakingExternal = false; timeScale = 1;
  reduced = false; laserOn = false; wander = true;
  onStep: ((side: number) => void) | null = null;
  onEvent: ((name: string) => void) | null = null;

  constructor() {
    // Solid, shaded materials so he matches the realistic lab. Real-world sizes in metres.
    const std = (color: number, rough = 0.7, metal = 0, extra: THREE.MeshStandardMaterialParameters = {}) => { const m = new THREE.MeshStandardMaterial({ color, roughness: rough, metalness: metal, ...extra }); this.mats.push(m); return m; };
    const skinMap = skinTexture(), skinRough = skinRoughnessTexture(), jawMap = jawTexture(), hairMap = hairTexture(), hairAlpha = hairAlphaTexture(), irisMap = irisTexture(), coatBump = coatFoldBump(), shirtBump = weaveBump([10, 6], 5), pantsBump = weaveBump([14, 10]);
    this.texs.push(skinMap, skinRough, jawMap, hairMap, hairAlpha, irisMap, coatBump, shirtBump, pantsBump);
    const phys = (color: number, rough: number, extra: THREE.MeshPhysicalMaterialParameters = {}) => { const m = new THREE.MeshPhysicalMaterial({ color, roughness: rough, ...extra }); this.mats.push(m); return m; };
    // roughnessMap multiplies `roughness`, so 1.0 here lets the painted T-zone/cheek variation drive it
    const skin = phys(0xffffff, 1, { map: skinMap, roughnessMap: skinRough, bumpMap: skinRough, bumpScale: 0.35, sheen: 0.6, sheenRoughness: 0.45, sheenColor: new THREE.Color(0xffc9a8), clearcoat: 0.08, clearcoatRoughness: 0.5 }); const skinDark = std(0xc58f6c, 0.7);
    const lidSkin = phys(0xdda67e, 0.52, { sheen: 0.5, sheenRoughness: 0.5, sheenColor: new THREE.Color(0xffc9a8), side: THREE.DoubleSide });
    const jawSkin = phys(0xffffff, 0.62, { map: jawMap, bumpMap: jawMap, bumpScale: 0.3, sheen: 0.5, sheenRoughness: 0.5, sheenColor: new THREE.Color(0xffc9a8) }), handSkin = phys(0xe0ab86, 0.95, { roughnessMap: skinRough, sheen: 0.5, sheenRoughness: 0.5, sheenColor: new THREE.Color(0xffc9a8) });
    const hairM = phys(0xffffff, 0.55, { map: hairMap, bumpMap: hairMap, bumpScale: 1.5, sheen: 0.8, sheenRoughness: 0.35, sheenColor: new THREE.Color(0x8a6a52) }), browM = std(0x2f2119, 0.9);
    const hairCardM = std(0xffffff, 0.75, 0, { map: hairAlpha, transparent: true, alphaTest: 0.28, side: THREE.DoubleSide, depthWrite: false });
    const coatM = std(0xf3f5f7, 0.88, 0, { side: THREE.DoubleSide, bumpMap: coatBump, bumpScale: 1.6 }), shirtM = std(0x7ea6d4, 0.8, 0, { bumpMap: shirtBump, bumpScale: 0.6 }), pants = std(0x353c47, 0.85, 0, { bumpMap: pantsBump, bumpScale: 1.2 }), shoeM = std(0x1b1c20, 0.38, 0.05), sole = std(0x8b9097, 0.8);
    const limbal = std(0x2a1d14, 0.4), catchM = new THREE.MeshBasicMaterial({ color: 0xffffff }); this.mats.push(catchM);
    // wet eye: clearcoat over a near-smooth white; iris fibres painted in the map
    const eyeW = phys(0xf7f7f4, 0.16, { clearcoat: 1, clearcoatRoughness: 0.08 }), iris = phys(0xffffff, 0.22, { map: irisMap, clearcoat: 1, clearcoatRoughness: 0.06 }), pupil = std(0x050505, 0.2), lipM = phys(0xb27a70, 0.42, { clearcoat: 0.35, clearcoatRoughness: 0.4 }), mouthM = std(0x4a1c1c, 0.8, 0, { side: THREE.DoubleSide });
    const teethM = phys(0xf4efe4, 0.28, { clearcoat: 0.5, clearcoatRoughness: 0.25 }), tongueM = phys(0xa8524f, 0.35, { clearcoat: 0.7, clearcoatRoughness: 0.2 }), lashM = std(0x241812, 0.85);
    const tearM = phys(0xdfeef2, 0.05, { transparent: true, opacity: 0.55, clearcoat: 1 });
    const frame = std(0x15171b, 0.35, 0.3), strapM = std(0x1d2a44, 0.8), glassM = std(0x9fe7f3, 0.05, 0, { transparent: true, opacity: 0.3, side: THREE.DoubleSide, depthWrite: false });
    const nail = std(0xf1d4c4, 0.3); const paper = std(0xfdfdfb, 0.9), board = std(0x2d3946, 0.5), ceramic = std(0xf1f3f5, 0.3), metalM = std(0xaab2bb, 0.35, 0.8);
    this.coatMat = coatM;
    const g = <T extends THREE.BufferGeometry>(geo: T) => { this.geos.push(geo); return geo; };
    const part = (geo: THREE.BufferGeometry, mat: THREE.Material, parent: THREE.Object3D, x = 0, y = 0, z = 0) => { const m = new THREE.Mesh(g(geo), mat); m.position.set(x, y, z); parent.add(m); return m; };
    const rbox = (w: number, h: number, d: number, r = 0.012) => new RoundedBoxGeometry(w, h, d, 3, r);
    const ell = (geo: THREE.BufferGeometry, mat: THREE.Material, parent: THREE.Object3D, sx: number, sy: number, sz: number, x = 0, y = 0, z = 0) => { const m = part(geo, mat, parent, x, y, z); m.scale.set(sx, sy, sz); return m; };
    const SPH = (r = 1, w = 24, h = 16) => new THREE.SphereGeometry(r, w, h);
    // Sculpt a unit sphere toward a head: flattened temples, brow ridge, cheekbones, tapered jaw, slight left/right asymmetry.
    // Displacements are in unit-sphere space (the mesh scale turns them into metres); UVs are untouched so the skin map still lands.
    const gauss = (v: number, mu: number, sig: number) => Math.exp(-((v - mu) * (v - mu)) / (2 * sig * sig));
    const sculptHead = (geo: THREE.BufferGeometry, jawTaper = 1) => {
      const p = geo.attributes.position as THREE.BufferAttribute;
      for (let i = 0; i < p.count; i++) {
        let x = p.getX(i), y = p.getY(i), z = p.getZ(i);
        const front = Math.max(0, z), side = Math.abs(x);
        x *= 1 - 0.10 * gauss(y, 0.28, 0.34) * gauss(side, 0.92, 0.3);                                  // temples flatten
        z += 0.045 * gauss(y, 0.34, 0.16) * front * front;                                              // brow ridge
        const cheek = gauss(y, -0.08, 0.3) * gauss(side, 0.68, 0.34) * front;
        x *= 1 + 0.05 * cheek * (x < 0 ? 1.25 : 0.8); z += 0.035 * cheek;                               // cheekbones (left a touch stronger)
        const jaw = gauss(y, -0.78, 0.42) * jawTaper;
        x *= 1 - 0.20 * jaw; z -= 0.05 * jaw * front;                                                   // jaw tapers toward the chin
        if (z < 0) z *= 0.96;                                                                           // occiput slightly flatter than the face
        y += 0.012 * x * gauss(y, 0.1, 0.5);                                                            // barely-there asymmetry
        p.setXYZ(i, x, y, z);
      }
      geo.computeVertexNormals(); return geo;
    };
    this.root.add(this.body); this.body.add(this.hips); this.hips.position.y = 0.93;
    part(rbox(0.3, 0.15, 0.2, 0.04), pants, this.hips, 0, 0, 0); // pelvis
    // legs: trousers and shoes (two-bone IK; joints hang along -Y)
    for (const i of [0, 1]) {
      const side = i ? 1 : -1; const U = this.legU[i], Lw = this.legL[i], F = this.foot[i];
      U.position.set(side * 0.09, -0.02, 0); this.hips.add(U); part(new THREE.CapsuleGeometry(0.07, 0.3, 4, 14), pants, U, 0, -0.215, 0);
      Lw.position.set(0, -0.43, 0); U.add(Lw); part(new THREE.CapsuleGeometry(0.052, 0.3, 4, 14), pants, Lw, 0, -0.205, 0);
      // pressed trouser crease down the front of each leg (fine detail, dropped at low LOD)
      const creaseM = std(0x454e5c, 0.85);
      this.fineParts.push(part(rbox(0.006, 0.34, 0.004, 0.002), creaseM, U, 0, -0.22, 0.068), part(rbox(0.005, 0.32, 0.004, 0.002), creaseM, Lw, 0, -0.21, 0.05));
      F.position.set(0, -0.41, 0); Lw.add(F);
      part(rbox(0.095, 0.075, 0.26, 0.032), shoeM, F, 0, -0.04, 0.06); part(rbox(0.1, 0.016, 0.27, 0.006), sole, F, 0, -0.082, 0.06);
      ell(SPH(1, 12, 8), shoeM, F, 0.046, 0.03, 0.055, 0, -0.052, 0.165);                               // rounded toe cap
      part(rbox(0.088, 0.03, 0.05, 0.008), sole, F, 0, -0.075, -0.045);                                 // heel block
    }
    // torso: blue shirt, belt, open white lab coat
    this.torso.position.y = 0.02; this.hips.add(this.torso);
    ell(new THREE.CapsuleGeometry(0.14, 0.3, 6, 16), shirtM, this.torso, 1, 1, 0.72, 0, 0.27, 0);
    part(new THREE.CylinderGeometry(0.146, 0.15, 0.04, 20), std(0x24282f, 0.5), this.torso, 0, -0.07, 0).scale.z = 0.72;
    this.fineParts.push(part(rbox(0.026, 0.34, 0.006, 0.003), shirtM, this.torso, 0, 0.28, 0.098));   // shirt placket
    for (let i = 0; i < 4; i++) ell(SPH(1, 8, 6), std(0xf4f4f0, 0.35), this.torso, 0.0075, 0.0075, 0.004, 0, 0.14 + i * 0.075, 0.102);   // shirt buttons
    for (const sx of [-1, 1]) { const sc = part(rbox(0.055, 0.07, 0.008, 0.004), shirtM, this.torso, sx * 0.042, 0.545, 0.082); sc.rotation.set(0.3, sx * 0.25, sx * -0.5); this.fineParts.push(sc); }   // shirt collar points
    part(rbox(0.03, 0.026, 0.01, 0.004), metalM, this.torso, 0, -0.07, 0.108);   // belt buckle
    const COAT_TOP = 0.19, COAT_BOT = 0.27, GAP = 0.17;
    const coatR = (y: number) => COAT_TOP + ((0.45 - y) / 0.9) * (COAT_BOT - COAT_TOP);
    this.coat = part(new THREE.CylinderGeometry(COAT_TOP, COAT_BOT, 0.9, 40, 6, true, GAP, Math.PI * 2 - 2 * GAP), coatM, this.torso, 0, 0, 0); this.coat.scale.z = 0.72;
    { // gentle vertex drape: hem flares and ripples a little instead of a perfect cone (fold shading comes from the bump map)
      const p = this.coat.geometry.attributes.position as THREE.BufferAttribute;
      for (let i = 0; i < p.count; i++) {
        const x = p.getX(i), y = p.getY(i), z = p.getZ(i), v = (0.45 - y) / 0.9, ang = Math.atan2(x, z);
        const ripple = 1 + (Math.sin(ang * 7 + v * 2.4) * 0.012 + Math.sin(ang * 13 + 1.7) * 0.007) * v * v;
        p.setX(i, x * ripple); p.setZ(i, z * ripple);
      }
      this.coat.geometry.computeVertexNormals();
    }
    // hem band + back vent slit, children of the coat so they follow its sway (z-scale inherited)
    part(new THREE.CylinderGeometry(COAT_BOT + 0.003, COAT_BOT + 0.009, 0.04, 40, 1, true, GAP, Math.PI * 2 - 2 * GAP), coatM, this.coat, 0, -0.438, 0);
    const vent = part(rbox(0.008, 0.17, 0.006, 0.002), std(0xd8dde2, 0.9), this.coat, 0, -0.365, -COAT_BOT - 0.002); this.fineParts.push(vent);
    for (const sx of [-1, 1]) { const sh = part(rbox(0.19, 0.1, 0.2, 0.04), coatM, this.torso, sx * 0.13, 0.5, 0); sh.rotation.z = sx * -0.18; }
    // neck + head (ellipsoid skull so it reads as a person, not a ball)
    this.neck.position.set(0, 0.58, 0); this.torso.add(this.neck); part(new THREE.CylinderGeometry(0.042, 0.05, 0.09, 16), skin, this.neck, 0, 0.03, 0);
    part(new THREE.TorusGeometry(0.052, 0.012, 8, 20), shirtM, this.neck, 0, -0.005, 0).rotation.x = Math.PI / 2;
    this.head.position.y = 0.092; this.neck.add(this.head);
    ell(sculptHead(SPH(1, 40, 28)), skin, this.head, 0.092, 0.118, 0.103, 0, 0.1, 0);
    // subtle cheek pads and a brow bar over the sculpted forms, so light breaks across the face instead of one smooth ellipsoid
    for (const sx of [-1, 1]) { const ch = ell(SPH(1, 14, 10), skin, this.head, 0.034, 0.026, 0.02, sx * 0.052, 0.082, 0.068); ch.rotation.y = sx * 0.5; this.fineParts.push(ch); }
    const browBar = ell(SPH(1, 16, 10), skin, this.head, 0.066, 0.016, 0.02, 0, 0.136, 0.082); browBar.rotation.x = 0.25; this.fineParts.push(browBar);
    const hair = ell(SPH(1, 32, 20), hairM, this.head, 0.099, 0.123, 0.11, 0, 0.1, -0.008); hair.geometry.dispose(); hair.geometry = g(new THREE.SphereGeometry(1, 32, 20, 0, Math.PI * 2, 0, 1.55)); hair.rotation.x = -0.5;
    // second, slightly smaller/offset hair layer for depth at the crown and sides (fine detail)
    const hair2 = ell(SPH(1, 28, 16), hairM, this.head, 0.1, 0.12, 0.108, 0.004, 0.112, -0.016); hair2.geometry.dispose(); hair2.geometry = g(new THREE.SphereGeometry(1, 28, 16, 0, Math.PI * 2, 0, 1.3)); hair2.rotation.x = -0.62; this.fineParts.push(hair2);
    ell(SPH(1, 16, 10), hairM, this.head, 0.062, 0.034, 0.05, 0, 0.212, 0.035);
    for (const sx of [-1, 1]) part(rbox(0.012, 0.05, 0.04, 0.005), hairM, this.head, sx * 0.093, 0.118, 0.004);   // sideburns
    for (let i = 0; i < 6; i++) { const t = (i - 2.5) / 2.5; const c = ell(SPH(1, 10, 8), hairM, this.head, 0.026, 0.012, 0.03, t * 0.062, 0.196 - Math.abs(t) * 0.02 + (i % 2) * 0.004, 0.082 - Math.abs(t) * 0.012); c.rotation.set(0.55, 0, -t * 0.5); }   // fringe, uneven hairline
    ell(SPH(1, 14, 10), hairM, this.head, 0.088, 0.075, 0.07, 0, 0.12, -0.05);   // hair at the back of the head
    // alpha strand cards along the hairline and sideburns (fine detail; the solid fringe above carries low LOD)
    this.faceDetail.name = 'faceDetail'; this.head.add(this.faceDetail);
    for (let i = 0; i < 7; i++) {
      const t = (i - 3) / 3, card = part(new THREE.PlaneGeometry(0.034, 0.05 + (i % 3) * 0.008), hairCardM, this.faceDetail, t * 0.064, 0.188 - Math.abs(t) * 0.026, 0.088 - Math.abs(t) * 0.02);
      card.rotation.set(-0.38, t * 0.55, -t * 0.28); card.renderOrder = 3;
    }
    for (const sx of [-1, 1]) {
      const sb = part(new THREE.PlaneGeometry(0.03, 0.062), hairCardM, this.faceDetail, sx * 0.096, 0.122, 0.012);
      sb.rotation.set(0, sx * Math.PI / 2, 0); sb.renderOrder = 3;
      const tuft = ell(SPH(1, 10, 8), hairM, this.faceDetail, 0.02, 0.045, 0.05, sx * 0.09, 0.155, -0.045); tuft.rotation.z = sx * 0.2;   // side layer above the ear
    }
    // face
    const face = new THREE.Group(); this.head.add(face);
    for (const sx of [-1, 1]) {
      const eye = new THREE.Group(); eye.position.set(sx * 0.037, 0.112, 0.085); face.add(eye); this.eyes.push(eye);
      const ball = ell(SPH(1, 20, 14), eyeW, eye, 0.0125, 0.0125, 0.0105); this.eyeBalls.push(ball);   // shifts a millimetre for gaze saccades
      part(new THREE.CircleGeometry(0.62, 20), limbal, ball, 0, 0, 1.008);
      part(new THREE.CircleGeometry(0.54, 20), iris, ball, 0, 0, 1.01);
      part(new THREE.CircleGeometry(0.13, 10), catchM, ball, 0.2, 0.24, 1.03);   // the eyeball is a scaled unit sphere, so these are in its units
      part(new THREE.CircleGeometry(0.06, 8), catchM, ball, -0.24, -0.3, 1.03);   // secondary bounce catchlight
      part(new THREE.CircleGeometry(0.26, 14), pupil, ball, 0, 0, 1.02);
      // eyelid shells: front caps of a sphere a hair larger than the eyeball, on pivots at the eye centre.
      // Open, the upper shell rotates up into a lid fold; blinking rotates it down over the eye (no more scaleY squash).
      const lidGeo = (arc: number) => { const geo = new THREE.SphereGeometry(1, 18, 10, 0, Math.PI * 2, 0, arc); geo.rotateX(Math.PI / 2); return geo; };
      const lidU = new THREE.Group(); eye.add(lidU); this.lidsU.push(lidU); lidU.rotation.x = -1.12;
      ell(lidGeo(1.72), lidSkin, lidU, 0.0138, 0.0138, 0.0118);
      const lidL = new THREE.Group(); eye.add(lidL); this.lidsL.push(lidL); lidL.rotation.x = 0.95;
      ell(lidGeo(1.25), lidSkin, lidL, 0.0134, 0.0134, 0.0114);
      // lash line along the upper lid edge + a glossy tear meniscus along the lower (eye moisture)
      const lash = part(new THREE.TorusGeometry(0.0126, 0.0013, 6, 18, Math.PI), lashM, eye, 0, 0.001, 0.0098); this.lashes.push(lash); this.fineParts.push(lash);
      const tear = part(new THREE.TorusGeometry(0.0118, 0.0016, 6, 18, Math.PI), tearM, eye, 0, -0.001, 0.0092); tear.rotation.z = Math.PI; this.fineParts.push(tear);
      const brow = new THREE.Mesh(g(rbox(0.046, 0.0062, 0.01, 0.003)), browM);
      brow.position.set(sx * 0.04, sx < 0 ? 0.1435 : 0.1418, 0.092);   // left brow sits a fraction higher: nobody is symmetric
      face.add(brow); this.brows.push(brow);
      // ear: outer shell, helix rim, lobe; right ear a touch lower
      const earY = sx < 0 ? 0.1 : 0.0975;
      ell(SPH(1, 12, 10), skin, face, 0.011, 0.028, 0.018, sx * 0.0925, earY, -0.004);
      const helix = part(new THREE.TorusGeometry(0.016, 0.0032, 6, 16, Math.PI * 1.25), skinDark, face, sx * 0.099, earY + 0.004, -0.004);
      helix.rotation.set(0, sx * Math.PI / 2, sx * 0.5); this.fineParts.push(helix);
      ell(SPH(1, 10, 8), skin, face, 0.008, 0.011, 0.011, sx * 0.0925, earY - 0.026, -0.002);   // lobe
      const rim = part(new THREE.TorusGeometry(0.0285, 0.0028, 8, 24), frame, face, sx * 0.037, 0.112, 0.1); rim.scale.set(1.08, 0.92, 1);     // glasses
      part(new THREE.CircleGeometry(0.027, 20), glassM, face, sx * 0.037, 0.112, 0.1);
      part(new THREE.CylinderGeometry(0.0022, 0.0022, 0.085, 6), frame, face, sx * 0.0925, 0.115, 0.05).rotation.x = Math.PI / 2;   // temple arms
    }
    part(new THREE.CylinderGeometry(0.002, 0.002, 0.02, 6), frame, face, 0, 0.116, 0.1).rotation.z = Math.PI / 2;   // bridge
    // nose: tapered bridge from between the brows, tip, alae wings, angled nostrils
    const bridge = part(new THREE.CapsuleGeometry(0.0075, 0.026, 4, 10), skin, face, 0, 0.1, 0.096); bridge.rotation.x = 0.32; bridge.scale.set(0.85, 1, 0.8);
    ell(SPH(1, 14, 10), skinDark, face, 0.0135, 0.018, 0.018, 0.0008, 0.082, 0.101);   // tip, a hair off-centre
    for (const sx of [-1, 1]) {
      const ala = ell(SPH(1, 10, 8), skin, face, 0.0075, 0.0065, 0.009, sx * 0.011, 0.072, 0.097); ala.rotation.z = sx * -0.35;
      const nos = ell(SPH(1, 8, 6), std(0x4a2b22, 0.8), face, sx < 0 ? 0.0038 : 0.0032, 0.0026, 0.004, sx * 0.0085, 0.0685, 0.107);
      nos.rotation.set(0.5, 0, sx * 0.4);
    }
    const upLip = ell(SPH(1, 14, 8), lipM, face, 0.0155, 0.0042, 0.0068, 0, 0.0405, 0.0955); upLip.rotation.z = 0.025;   // upper lip, slight asymmetric lift
    // upper teeth strip (fixed to the skull; the jaw drops away from it when he talks)
    const upTeeth = part(new THREE.CylinderGeometry(0.03, 0.03, 0.0085, 14, 1, true, -0.62, 1.24), teethM, face, 0, 0.0355, 0.062);
    this.fineParts.push(upTeeth);
    this.jaw.position.set(0, 0.05, 0); face.add(this.jaw);
    ell(SPH(1, 14, 8), lipM, this.jaw, 0.0145, 0.0048, 0.0072, 0, -0.0205, 0.0935);   // lower lip, moves with the jaw
    ell(sculptHead(SPH(1, 24, 16), 0.7), jawSkin, this.jaw, 0.066, 0.052, 0.062, 0, -0.045, 0.034);   // chin and jaw line, tapered
    // mouth cavity set back behind the teeth; lower teeth + tongue ride the jaw and show as it opens
    this.mouth = new THREE.Mesh(g(new THREE.CircleGeometry(0.024, 16)), mouthM); this.mouth.position.set(0, -0.005, 0.078); this.mouth.rotation.z = -0.02; this.jaw.add(this.mouth);
    const lip = new THREE.Mesh(g(new THREE.CircleGeometry(0.03, 16)), lipM); lip.position.z = -0.0006; this.mouth.add(lip);
    const loTeeth = part(new THREE.CylinderGeometry(0.028, 0.028, 0.007, 14, 1, true, -0.55, 1.1), teethM, this.jaw, 0, -0.0145, 0.062); this.fineParts.push(loTeeth);
    this.tongue = ell(SPH(1, 14, 10), tongueM, this.jaw, 0.0115, 0.0045, 0.016, 0, -0.017, 0.074);
    // goggles (pushed up on the forehead until the laser is on)
    for (const sx of [-1, 1]) { part(new THREE.TorusGeometry(0.034, 0.0065, 8, 20), frame, this.goggles, sx * 0.047, 0, 0); part(new THREE.CircleGeometry(0.033, 16), glassM, this.goggles, sx * 0.047, 0, 0); }
    part(rbox(0.03, 0.014, 0.012, 0.004), frame, this.goggles, 0, 0, 0);
    const strap = part(new THREE.TorusGeometry(0.1, 0.006, 6, 28), strapM, this.goggles, 0, 0, -0.045); strap.rotation.x = Math.PI / 2; strap.scale.set(0.95, 1.1, 1);
    this.goggles.scale.setScalar(0.95); this.goggles.position.set(0, 0.19, 0.096); this.goggles.rotation.x = -0.55; this.head.add(this.goggles);
    // coat details (dropped at low quality): collar, lapels, pocket outlines
    this.detail.name = 'detail'; this.torso.add(this.detail);
    for (const sx of [-1, 1]) { const col = part(rbox(0.075, 0.085, 0.014, 0.005), coatM, this.detail, sx * 0.062, 0.575, 0.105); col.rotation.set(0.35, 0, sx * -0.55); }
    const pocketTex = pocketTexture(), logoTex = logoPatchTexture(), badgeTex = badgeTexture(); this.texs.push(pocketTex, logoTex, badgeTex);
    const decal = (tex: THREE.Texture, parent: THREE.Object3D, y: number, thetaCenter: number, widthM: number, heightM: number, off = 0.004) => {
      const rT = coatR(y + heightM / 2) + off, rB = coatR(y - heightM / 2) + off, len = widthM / ((rT + rB) / 2); const m = new THREE.MeshStandardMaterial({ map: tex, transparent: true, roughness: 0.8, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2, depthWrite: false }); this.mats.push(m);
      const d = new THREE.Mesh(g(new THREE.CylinderGeometry(rT, rB, heightM, 20, 1, true, thetaCenter - len / 2, len)), m); d.position.y = y; d.renderOrder = 2; parent.add(d); return d;
    };
    for (const sx of [-1, 1]) decal(pocketTex, this.detail, -0.13, sx * 0.85, 0.12, 0.105, 0.002).userData.coatChild = true;
    // the project's logo on the left chest and large on the back, plus the ID badge on the right chest
    decal(logoTex, this.coat, 0.3, 0.62, 0.105, 0.082).name = 'logo-chest';
    decal(logoTex, this.coat, 0.18, Math.PI, 0.25, 0.195).name = 'logo-back';
    decal(badgeTex, this.coat, 0.33, -0.55, 0.055, 0.082).name = 'badge';
    // arms: coat sleeve to the elbow, bare forearm with the cuff rolled, hands with fingers
    for (const i of [0, 1]) {
      const side = i ? 1 : -1; const U = this.armU[i], Lw = this.armL[i];
      U.position.set(side * 0.2, 0.5, 0); this.torso.add(U); part(new THREE.CapsuleGeometry(0.05, 0.2, 5, 14), coatM, U, 0, -0.15, 0);
      // sleeve wrinkle rings where the coat bunches above the elbow (fine detail)
      for (const wy of [-0.24, -0.275]) { const wr = part(new THREE.TorusGeometry(0.051, 0.006, 6, 16), coatM, U, 0, wy, 0); wr.rotation.x = Math.PI / 2; wr.scale.set(1, 1, 0.7); this.fineParts.push(wr); }
      Lw.position.set(0, -0.3, 0); U.add(Lw); part(new THREE.CapsuleGeometry(0.039, 0.17, 5, 14), handSkin, Lw, 0, -0.135, 0);
      const cuff = part(new THREE.TorusGeometry(0.047, 0.013, 8, 18), coatM, Lw, 0, -0.012, 0); cuff.rotation.x = Math.PI / 2;
      const cuff2 = part(new THREE.TorusGeometry(0.045, 0.008, 6, 18), coatM, Lw, 0, -0.036, 0); cuff2.rotation.x = Math.PI / 2; this.fineParts.push(cuff2);   // rolled-cuff second fold
      const hand = new THREE.Group(); hand.position.set(0, -0.27, 0); Lw.add(hand);
      // tapered palm: narrower at the wrist, wider across the knuckles, with a thenar (thumb) mound
      part(rbox(0.068, 0.09, 0.03, 0.012), handSkin, hand, 0, -0.045, 0);
      ell(SPH(1, 12, 8), handSkin, hand, 0.036, 0.02, 0.016, 0, -0.088, 0.002);                        // knuckle bar
      const thenar = ell(SPH(1, 12, 8), handSkin, hand, 0.016, 0.032, 0.014, side * -0.026, -0.05, 0.008); thenar.rotation.z = side * 0.35;
      ell(SPH(1, 10, 8), handSkin, hand, 0.026, 0.02, 0.013, 0, -0.008, 0);                            // wrist taper into the forearm
      const fingers: Finger[] = [];
      const fingerLen = [0.92, 1.05, 1, 0.8];                                                            // index..pinky relative lengths
      for (let f = 0; f < 4; f++) {
        const fl = fingerLen[f];
        const f1 = new THREE.Group(); f1.position.set(-0.026 + f * 0.0175, -0.09, 0); hand.add(f1); part(new THREE.CapsuleGeometry(0.0078, 0.02 * fl, 3, 6), handSkin, f1, 0, -0.016 * fl, 0);
        ell(SPH(1, 8, 6), handSkin, f1, 0.0088, 0.0082, 0.0088, 0, -0.002, 0.003);                      // base knuckle bump
        const f2 = new THREE.Group(); f2.position.set(0, -0.034 * fl, 0); f1.add(f2); part(new THREE.CapsuleGeometry(0.0072, 0.018 * fl, 3, 6), handSkin, f2, 0, -0.014 * fl, 0);
        ell(SPH(1, 8, 6), handSkin, f2, 0.008, 0.0074, 0.008, 0, -0.001, 0.003);                        // mid knuckle bump
        ell(SPH(1, 8, 6), nail, f2, 0.0052, 0.0075, 0.0026, 0, -0.026 * fl, 0.0062);
        fingers.push({ joints: [f1, f2] });
      }
      const t1 = new THREE.Group(); t1.position.set(side * -0.04, -0.045, 0.01); hand.add(t1);
      t1.rotation.set(0, side * -0.38, side * 0.6);                                                     // thumb opposed toward the palm, not in its plane
      part(new THREE.CapsuleGeometry(0.0088, 0.022, 3, 6), handSkin, t1, 0, -0.018, 0);
      ell(SPH(1, 8, 6), handSkin, t1, 0.0096, 0.009, 0.0096, 0, -0.004, 0.002);                         // thumb base knuckle
      const t2 = new THREE.Group(); t2.position.set(0, -0.04, 0); t1.add(t2); part(new THREE.CapsuleGeometry(0.0078, 0.016, 3, 6), handSkin, t2, 0, -0.012, 0);
      this.hands.push({ root: hand, fingers, thumb: { joints: [t1, t2] }, curl: 0.3, wantCurl: 0.3, indexOut: false });
    }
    // clipboard in the left hand (with paper and a clip), coffee mug for the right
    this.clip = part(rbox(0.2, 0.26, 0.014, 0.006), board, this.hands[0].root, 0.0, -0.14, 0.07); this.clip.rotation.set(0.15, 0.3, 0);
    part(new THREE.PlaneGeometry(0.17, 0.225), paper, this.clip, 0, -0.01, 0.0085); part(rbox(0.06, 0.03, 0.016, 0.005), metalM, this.clip, 0, 0.12, 0.012);
    this.mug = part(new THREE.CylinderGeometry(0.035, 0.032, 0.08, 20), ceramic, this.hands[1].root, 0, -0.07, 0.04); this.mug.visible = false;
    part(new THREE.TorusGeometry(0.02, 0.005, 6, 12, Math.PI), ceramic, this.mug, 0.04, 0, 0).rotation.z = -Math.PI / 2;
    this.root.position.set(WAYPOINTS.backRight[0], 0, WAYPOINTS.backRight[1]); this.root.rotation.y = this.heading; this.lastPos.copy(this.root.position);
    // Only the large parts cast shadows: glasses, eyes, buttons and the like are invisible in a shadow and cost a draw call each.
    this.body.updateMatrixWorld(true); const whole = new THREE.Box3().setFromObject(this.body), tall = Math.max(0.001, whole.max.y - whole.min.y), bb = new THREE.Box3(), sz = new THREE.Vector3();
    this.body.traverse(o => { const m = o as THREE.Mesh; if (m.isMesh) { bb.setFromObject(m); bb.getSize(sz); m.castShadow = !(m.material as THREE.Material).transparent && Math.max(sz.x, sz.y, sz.z) >= tall * 0.07; m.receiveShadow = false; } });
  }

  // ───────────────────────── public API ─────────────────────────
  get headWorld() { return this.root.localToWorld(new THREE.Vector3(0, this.seated ? 1.62 : 1.98, 0)); }
  get position() { return this.root.position; }
  get mode(): SciMode {
    if (this.holdPhone) return 'phone'; if (this.taskLock) return 'task';
    if (this.cur) return this.target || this.path.length ? 'goto' : 'gesture';
    if (this.gesture) return 'gesture'; if (this.target || this.path.length) return 'wander'; if (this.clock - this.lastSayAt < 5) return 'react'; return 'idle';
  }
  get busy() { return !!this.cur || this.queue.length > 0 || this.holdPhone || this.taskLock; }
  get onPhone() { return this.holdPhone; }
  get nodeName() { return this.target || this.path.length ? this.node : nearestNode([this.root.position.x, this.root.position.z]); }
  isAt(node: string, tol = 0.25) { const w = WAYPOINTS[node]; return !!w && Math.hypot(w[0] - this.root.position.x, w[1] - this.root.position.z) < tol; }
  setWorld(w: Record<string, THREE.Vector3>) { this.world = w; }
  attachPhone(r: PhoneRig) { this.phoneRig = r; }
  setLOD(high: boolean) {
    this.detail.visible = high; this.faceDetail.visible = high;
    this.fineParts.forEach(p => { p.visible = high; });
    this.hands.forEach(h => h.fingers.forEach(f => f.joints.forEach(j => { j.visible = high; })));
  }
  setTaskLock(on: boolean) { this.taskLock = on; }

  say(focus: Focus, mood: Mood, textLen: number, now: number) {
    void now; this.mood = mood; this.faceFocus = focus; this.lastSayAt = this.clock; this.talkUntil = this.clock + Math.min(7, 1.6 + textLen * 0.035);
    this.idleUntil = Math.max(this.idleUntil, this.clock + 3);
    if (this.busy) return;
    const spots = FOCUS_SPOT[focus];
    if (spots.length && !this.reduced) { const dest = spots[Math.floor(Math.random() * spots.length)]; this.goTo(dest); }
    if (!this.gesture && !this.reduced) this.gesture = { kind: focus === 'none' ? (mood === 'happy' ? 'wave' : 'hip') : 'point', t: 0, dur: 1.8, target: null };
  }

  private enqueue(a: Omit<Act, 'resolve'>): Promise<boolean> { return new Promise<boolean>(res => { this.queue.push({ ...a, resolve: res }); }); }
  walkTo(node: string) { return this.enqueue({ start: () => { if (this.seated) this.leaveSeat(); this.goTo(node); }, done: () => !this.target && !this.path.length && !this.seatMoving() }); }
  doGesture(kind: GestureKind, dur = 2, targetName?: string) { return this.enqueue({ start: () => { const tv = targetName ? this.world[targetName] : null; this.gesture = { kind, t: 0, dur, target: tv ? tv.clone() : null }; }, done: () => this.gesture === null, end: () => { this.gesture = null; } }); }
  wait(sec: number) { let t = 0; return this.enqueue({ tick: dt => { t += dt; }, done: () => t >= sec }); }
  sitDown() { return this.enqueue({ start: () => { this.seated = true; this.postureWant = 1; }, done: () => this.posture > 0.97 || this.reduced }); }
  standUp() { return this.enqueue({ start: () => this.leaveSeat(), done: () => this.posture < 0.03 || this.reduced }); }
  /** Walk to a station, face what he is working on and perform its gesture. */
  async visit(name: StationName, dur = 2.4): Promise<boolean> {
    const st = STATIONS[name]; let ok = await this.walkTo(st.node); if (!ok) return false;
    if (st.sit) { ok = await this.sitDown(); if (!ok) return false; }
    this.lookName = st.look; ok = await this.doGesture(st.gesture, dur, st.look); if (name === 'rackKnob') this.onEvent?.('knob'); return ok;
  }
  private lookName = '';
  async pickUpPhone(): Promise<boolean> {
    const rig = this.phoneRig; if (!rig) return false;
    let ok = await this.walkTo('phone'); if (!ok) return false;
    this.lookName = 'phone'; ok = await this.doGesture('reachPhone', 1.2, 'phone'); if (!ok) return false;
    rig.takeOff(this.hands[1].root); rig.handset.position.set(0, -0.04, 0.0); rig.handset.rotation.set(Math.PI / 2, 0, 0);
    this.holdPhone = true; this.phoneReach = 0; this.onEvent?.('pickup'); await this.wait(0.7); return true;
  }
  async hangUpPhone(): Promise<boolean> {
    const rig = this.phoneRig; if (!rig || !this.holdPhone) return false;
    this.lookName = 'phone'; this.holdPhone = false; await this.doGesture('reachPhone', 1.0, 'phone'); rig.hangUp(); this.onEvent?.('hangup'); await this.wait(0.3); this.lookName = ''; return true;
  }
  cancelAll() {
    const all = [this.cur, ...this.queue].filter(Boolean) as Act[]; this.cur = null; this.queue = []; this.path = []; this.target = null; this.gesture = null;
    for (const a of all) { try { a.end?.(); } catch { /* ignore */ } a.resolve(false); }
    if (this.phoneRig && this.phoneRig.offHook && !this.holdPhone) this.phoneRig.hangUp();
  }
  /** Used by tests and the call logic: is the whole route finished? */
  get idleNow() { return !this.cur && !this.queue.length && !this.target && !this.path.length && !this.gesture; }

  // ───────────────────────── internals ─────────────────────────
  private seatMoving() { return this.seated ? this.posture < 0.97 : this.posture > 0.03; }
  private leaveSeat() { this.seated = false; this.postureWant = 0; }
  private goTo(name: string) {
    if (this.reduced) { const w = WAYPOINTS[name]; if (w) { this.root.position.set(w[0], 0, w[1]); this.node = name; this.target = null; this.path = []; } return; }
    const from = this.path.length || this.target ? this.node : nearestNode([this.root.position.x, this.root.position.z]);
    this.node = from; this.path = route(from, name); this.target = null;
    const wp = WAYPOINTS[name]; if (!this.path.length && wp && Math.hypot(wp[0] - this.root.position.x, wp[1] - this.root.position.z) > 0.15) this.path = [name];
  }
  dispose() { this.geos.forEach(x => x.dispose()); this.mats.forEach(x => x.dispose()); this.texs.forEach(x => x.dispose()); }

  private tq = new THREE.Quaternion(); private tv = new THREE.Vector3(); private tv2 = new THREE.Vector3(); private tv3 = new THREE.Vector3();
  /** Two-bone IK: place the end of the chain (upper+lower) at `target` (in the parent space of `upper`), elbow/knee bends toward `pole`. */
  private ik(upper: THREE.Group, lower: THREE.Group, lenU: number, lenL: number, target: THREE.Vector3, pole: THREE.Vector3) {
    const d = this.tv.copy(target).sub(upper.position); let dist = d.length(); const dir = d.normalize();
    dist = clamp(dist, Math.abs(lenU - lenL) + 0.02, lenU + lenL - 0.002);
    const a = Math.acos(clamp((lenU * lenU + dist * dist - lenL * lenL) / (2 * lenU * dist), -1, 1));
    const perp = this.tv2.copy(pole).addScaledVector(dir, -pole.dot(dir)); if (perp.lengthSq() < 1e-6) perp.set(0, 0, 1); perp.normalize();
    const eDir = this.tv3.copy(dir).multiplyScalar(Math.cos(a)).addScaledVector(perp, Math.sin(a)).normalize();
    upper.quaternion.setFromUnitVectors(DOWN, eDir);
    const lowerVec = new THREE.Vector3().copy(dir).multiplyScalar(dist).addScaledVector(eDir, -lenU).normalize().applyQuaternion(this.tq.copy(upper.quaternion).invert());
    lower.quaternion.setFromUnitVectors(DOWN, lowerVec);
  }
  private rootToTorso(v: THREE.Vector3, out: THREE.Vector3) { out.copy(v).sub(this.hips.position).sub(this.torso.position).applyQuaternion(this.tq.copy(this.torso.quaternion).invert()); return out; }
  private worldToRootLocal(w: THREE.Vector3) { return this.root.worldToLocal(w.clone()); }

  update(dt0: number, cameraPos: THREE.Vector3) {
    const dt = dt0 * this.timeScale;
    this.clock += dt; const t = this.clock; const pos = this.root.position;
    // ── actions queue ──
    if (!this.cur && this.queue.length) { this.cur = this.queue.shift() as Act; this.cur.start?.(); }
    if (this.cur) { this.cur.tick?.(dt); if (this.cur.done()) { const a = this.cur; this.cur = null; a.end?.(); a.resolve(true); } }
    const scripted = !!this.cur || this.holdPhone || this.taskLock;
    // ── routing ──
    if (!this.target && this.path.length) { const n = this.path.shift() as string; this.node = n; this.target = WAYPOINTS[n]; }
    if (!this.target && !this.path.length && !scripted && this.wander && t > this.nextWander && t > this.talkUntil && !this.reduced && !this.seated && !this.gesture) {
      const names = Object.keys(WAYPOINTS).filter(k => k !== this.node && k !== 'phone'); this.goTo(names[Math.floor(Math.random() * names.length)]); this.nextWander = t + 10 + Math.random() * 14;
    }
    let walking = false;
    if (this.target && !this.reduced) {
      const dx = this.target[0] - pos.x, dz = this.target[1] - pos.z, d = Math.hypot(dx, dz);
      if (d < 0.08) { this.target = null; this.idleUntil = t + 1 + Math.random() * 3; }
      else {
        walking = true; const sp = Math.min(d / Math.max(dt, 1e-3), 0.9); const step = sp * dt; let nx = pos.x + (dx / d) * step, nz = pos.z + (dz / d) * step;
        const od = Math.hypot(nx - OBST.x, nz - OBST.z); if (od < OBST.r - 0.05) { const k = (OBST.r - 0.05) / (od || 1); nx = OBST.x + (nx - OBST.x) * k; nz = OBST.z + (nz - OBST.z) * k; }
        pos.x = nx; pos.z = nz; this.wantHeading = Math.atan2(dx, dz);
      }
    } else if (this.target && this.reduced) { this.target = null; }
    // seat: glide to the chair when sitting, back to the waypoint when standing
    this.posture += (this.postureWant - this.posture) * Math.min(1, dt * 2.6); if (this.reduced) this.posture = this.postureWant;
    if (this.seated && !walking) { pos.x += (SIT_SPOT.x - pos.x) * Math.min(1, dt * 3); pos.z += (SIT_SPOT.z - pos.z) * Math.min(1, dt * 3); this.wantHeading = SIT_SPOT.heading; }
    // ── looking / facing ──
    const talking = t < this.talkUntil || this.speakingExternal;
    const lookW = this.lookName && this.world[this.lookName] ? this.world[this.lookName] : null;
    if (!walking) {
      const f = LOOK_AT[this.faceFocus];
      if (lookW && (this.cur || this.holdPhone || this.gesture)) this.wantHeading = Math.atan2(lookW.x - pos.x, lookW.z - pos.z) + (this.seated ? 0 : 0);
      else if (talking && this.faceFocus !== 'none') this.wantHeading = Math.atan2(f[0] - pos.x, f[1] - pos.z);
      else if (talking) this.wantHeading = Math.atan2(cameraPos.x - pos.x, cameraPos.z - pos.z);
      else if (!scripted && !this.seated && t > this.idleUntil && Math.random() < dt * 0.15) { this.wantHeading = this.heading + (Math.random() - 0.5) * 1.6; this.idleUntil = t + 3 + Math.random() * 4; }
    }
    if (this.seated && !walking) this.wantHeading = SIT_SPOT.heading;
    let dh = this.wantHeading - this.heading; dh = Math.atan2(Math.sin(dh), Math.cos(dh)); this.heading += dh * Math.min(1, dt * 5); this.root.rotation.y = this.heading;
    this.moveBlend += ((walking ? 1 : 0) - this.moveBlend) * Math.min(1, dt * 6);
    if (walking) this.phase += dt * 6.4;
    const w = this.moveBlend, s = Math.sin(this.phase), c = Math.cos(this.phase);
    if (walking) { const sg = s >= 0 ? 1 : -1; if (sg !== this.lastStepSign) { this.lastStepSign = sg; this.onStep?.(sg); } }
    // velocity (secondary motion)
    this.vel.copy(pos).sub(this.lastPos).divideScalar(Math.max(dt, 1e-3)); this.lastPos.copy(pos);
    const prevMove = this.moveBlend;
    this.stopLean += ((walking ? 0.0 : 0) - this.stopLean) * Math.min(1, dt * 5) + (prevMove > 0.5 && !walking ? 0.04 : 0);

    // ── body pose ──
    const sit = this.posture; const worried = this.mood === 'worried' && talking;
    const breathe = Math.sin(t * 1.9) * 0.006;
    // weight shift into a turn: lean a little toward the new heading while it is still changing
    const turnLean = clamp(dh, -0.8, 0.8) * 0.045 * (1 - sit);
    this.hips.position.y = (0.93 - sit * 0.34) - Math.abs(c) * 0.03 * w * (1 - sit) + (Math.sin(t * 1.4) * 0.004);
    this.hips.rotation.y = s * 0.07 * w; this.hips.rotation.z = Math.sin(this.phase) * 0.03 * w + Math.sin(t * 0.5) * 0.01 * (1 - sit) + turnLean;
    this.torso.rotation.set(0.05 * w + (worried ? 0.1 : 0) + sit * 0.06 + this.stopLean + this.lean + Math.sin(t * 1.6) * 0.012, -s * 0.12 * w, -this.hips.rotation.z * 0.5);
    this.torso.scale.set(1, 1 + breathe, 1 + breathe);
    this.neck.position.y = 0.58 + Math.sin(t * 1.9) * 0.0028 * (1 - w);   // shoulders/neck rise a little with each breath at rest

    // ── legs (IK) ──
    this.root.updateMatrixWorld(true);
    for (const i of [0, 1]) {
      const side = i ? 1 : -1; const ph = this.phase + (i ? Math.PI : 0);
      // foot planting: 0.22 m half-stride at phase rate 6.4 makes the stance foot travel backward at ≈0.9 m/s,
      // matching root speed, so the planted foot barely slides; lift is shaped so it rises late and lands flat
      const stride = Math.sin(ph) * 0.22 * w, lift = Math.pow(Math.max(0, Math.cos(ph)), 1.5) * 0.085 * w;
      const standT = this.tv3.set(side * 0.095, 0.065 + lift, stride - 0.01 * (1 - w));
      const sitT = new THREE.Vector3(side * 0.11, 0.065, 0.36 + 0.02 * side);
      const tgt = new THREE.Vector3().lerpVectors(standT, sitT, sit); tgt.sub(this.hips.position); tgt.x += 0.0;
      this.ik(this.legU[i], this.legL[i], 0.43, 0.41, tgt, new THREE.Vector3(0, 0, 1));
      // heel-to-toe roll through stance, toe-off at the end, slight toe-down in swing
      const roll = (Math.sin(ph) * 0.14 - Math.max(0, Math.cos(ph)) * 0.3) * w;
      this.foot[i].quaternion.copy(this.legU[i].quaternion).multiply(this.legL[i].quaternion).invert().multiply(this.tq.setFromAxisAngle(new THREE.Vector3(1, 0, 0), roll));
    }

    // ── arms: decide where each hand wants to be (root space), then IK ──
    const talk = talking ? 1 : 0;
    const want = [new THREE.Vector3(-0.17, 1.03, 0.24), new THREE.Vector3(0.26, 0.84, 0.03)];
    const pole = [new THREE.Vector3(-0.6, -0.5, -0.6), new THREE.Vector3(0.6, -0.5, -0.6)];
    let curl = [0.55, 0.3], indexOut = [false, false]; this.mug.visible = false; this.clip.visible = true;
    if (this.seated) { want[0].set(-0.12, 0.8, 0.3); want[1].set(0.12, 0.8, 0.3); curl = [0.3, 0.3]; }
    if (walking) { want[0].z += -s * 0.16 * w; want[0].y += 0.0; want[1].z += s * 0.18 * w; want[1].x += 0.0; want[0].x = -0.2; want[1].x = 0.24; want[0].y = 0.9; want[1].y = 0.82 - Math.abs(s) * 0.02; curl = [0.5, 0.35]; }
    else if (talk && !this.holdPhone) { want[1].set(0.24 + Math.sin(t * 2.3) * 0.05, 1.1 + Math.sin(t * 3.1) * 0.06, 0.32 + Math.sin(t * 4.2) * 0.04); curl[1] = 0.25; indexOut[1] = Math.sin(t * 1.1) > 0.5; }
    if (this.gesture) {
      const g = this.gesture; g.t += dt; const u = g.t / g.dur; const e = smooth(Math.min(1, g.t / 0.45, (g.dur - g.t) / 0.45));
      if (u >= 1) { this.gesture = null; this.nextGesture = t + 4 + Math.random() * 6; if (this.lookName && !this.cur) this.lookName = ''; }
      else {
        const tgtLocal = g.target ? this.worldToRootLocal(g.target) : null; const mix = (a: THREE.Vector3, b: THREE.Vector3) => a.lerp(b, e);
        switch (g.kind) {
          case 'point': { const p = tgtLocal ? this.tv.copy(tgtLocal).normalize().multiplyScalar(0.55).add(new THREE.Vector3(0.1, 1.2, 0)) : new THREE.Vector3(0.22, 1.28, 0.5); mix(want[1], p); indexOut[1] = true; curl[1] = 0.8; break; }
          case 'pointUp': { const p = tgtLocal ? this.tv.copy(tgtLocal).sub(new THREE.Vector3(0, 1.45, 0)).normalize().multiplyScalar(0.58).add(new THREE.Vector3(0.12, 1.45, 0)) : new THREE.Vector3(0.2, 1.9, 0.3); mix(want[1], p); indexOut[1] = true; curl[1] = 0.8; this.lean = 0; break; }
          case 'scratch': mix(want[1], new THREE.Vector3(0.1, 1.64, 0.07 + Math.sin(t * 14) * 0.015)); curl[1] = 0.5; break;
          case 'wave': mix(want[1], new THREE.Vector3(0.3 + Math.sin(t * 11) * 0.07, 1.75, 0.15)); curl[1] = 0.05; break;
          case 'hip': mix(want[1], new THREE.Vector3(0.3, 0.98, -0.06)); curl[1] = 0.6; break;
          case 'watch': mix(want[0], new THREE.Vector3(-0.05, 1.24, 0.3)); this.clip.visible = false; curl[0] = 0.2; break;
          case 'sip': this.mug.visible = true; mix(want[1], new THREE.Vector3(0.03, 1.52, 0.2 + (Math.sin(t * 2) > 0.7 ? 0.0 : 0.03))); curl[1] = 0.75; break;
          case 'cross': mix(want[0], new THREE.Vector3(0.14, 1.12, 0.22)); mix(want[1], new THREE.Vector3(-0.14, 1.16, 0.24)); this.clip.visible = false; break;
          case 'stretch': mix(want[0], new THREE.Vector3(-0.2, 1.95, 0.05)); mix(want[1], new THREE.Vector3(0.2, 1.95, 0.05)); curl = [0.1, 0.1]; this.lean = -0.05 * e; break;
          case 'write': mix(want[0], new THREE.Vector3(-0.1, 1.13, 0.3)); mix(want[1], new THREE.Vector3(-0.04 + Math.sin(t * 9) * 0.015, 1.1 + Math.sin(t * 7) * 0.01, 0.32)); curl[1] = 0.85; break;
          case 'type': { const k2 = tgtLocal ? tgtLocal.clone() : new THREE.Vector3(0, 0.95, 0.46); mix(want[0], k2.clone().add(new THREE.Vector3(-0.1, 0.02, 0))); mix(want[1], k2.clone().add(new THREE.Vector3(0.1, 0.02, 0))); want[0].y += Math.sin(t * 17) * 0.006; want[1].y += Math.sin(t * 15) * 0.006; curl = [0.4, 0.4]; break; }
          case 'knob': { const p = tgtLocal || new THREE.Vector3(0.0, 1.2, 0.5); mix(want[1], p.clone()); curl[1] = 0.6; this.lean = 0.12 * e; break; }
          case 'readGauge': { const p = tgtLocal || new THREE.Vector3(0.0, 1.2, 0.5); mix(want[1], p.clone().multiplyScalar(0.85).add(new THREE.Vector3(0, 0.1, 0))); indexOut[1] = true; curl[1] = 0.8; this.lean = 0.16 * e; break; }
          case 'inspect': { const p = tgtLocal || new THREE.Vector3(0.0, 1.1, 0.5); mix(want[1], p.clone().add(new THREE.Vector3(0, Math.sin(t * 2.2) * 0.12, 0))); curl[1] = 0.2; this.lean = 0.1 * e; break; }
          case 'reachPhone': { const p = tgtLocal || new THREE.Vector3(0.3, 1.2, 0.6); mix(want[1], p.clone()); curl[1] = 0.6; this.lean = 0.08 * e; break; }
          case 'nod': break;
        }
      }
    } else { this.lean += (0 - this.lean) * Math.min(1, dt * 4);
      if (!walking && !scripted && !talk && t > this.nextGesture && !this.reduced && !this.seated) {
        const kinds: GestureKind[] = ['scratch', 'write', 'hip', 'watch', 'sip', 'cross', 'stretch', 'point']; this.gesture = { kind: kinds[Math.floor(Math.random() * kinds.length)], t: 0, dur: 2.2 + Math.random() * 1.8, target: null }; this.nextGesture = t + 99;
      } }
    if (this.holdPhone) { this.phoneReach += (1 - this.phoneReach) * Math.min(1, dt * 4); want[1].lerp(new THREE.Vector3(0.13, 1.56, 0.07), this.phoneReach); curl[1] = 0.7; }
    if (this.reduced && !scripted && !this.gesture) { want[0].set(-0.17, 1.03, 0.24); want[1].set(0.26, 0.84, 0.03); }
    this.root.updateMatrixWorld(true);
    for (const i of [0, 1]) {
      this.armPos[i].lerp(want[i], Math.min(1, dt * (this.gesture || this.holdPhone ? 9 : 7)));
      const tt = this.rootToTorso(this.armPos[i], new THREE.Vector3());
      this.ik(this.armU[i], this.armL[i], 0.3, 0.27, tt, pole[i]);
      const h = this.hands[i]; h.wantCurl = curl[i]; h.curl += (h.wantCurl - h.curl) * Math.min(1, dt * 10);
      h.fingers.forEach((f, k) => { const ext = k === 0 && indexOut[i] ? 0.1 : 1; const cv = h.curl * ext * 1.5 + Math.sin(t * 3 + k + i) * 0.03; f.joints[0].rotation.x = -cv * 0.8; f.joints[1].rotation.x = -cv * 0.9; });
      h.thumb.joints[0].rotation.x = -h.curl * 0.5; h.thumb.joints[1].rotation.x = -h.curl * 0.4;
    }
    // ── head, face ──
    this.nextLook -= dt;
    if (this.nextLook < 0) {
      this.lookTo = (Math.random() - 0.5) * 1.1; this.nextLook = 1.5 + Math.random() * 3.5;
      if (!this.reduced && Math.random() < 0.45) this.blinkT = 0;   // people often blink as their gaze shifts
    }
    this.lookYaw += (this.lookTo - this.lookYaw) * Math.min(1, dt * 3);
    // gaze saccades: the eyeballs flick to a new fixation every second or two and settle fast (skipped in reduced motion)
    this.nextSaccade -= dt;
    if (this.nextSaccade < 0) {
      this.nextSaccade = 0.7 + Math.random() * 1.8;
      this.gazeTo.set((Math.random() - 0.5) * 0.0032, (Math.random() - 0.5) * 0.0018);
      if (!this.reduced && Math.random() < 0.18) this.blinkT = 0;
    }
    this.gaze.lerp(this.gazeTo, Math.min(1, dt * 26));
    for (const b of this.eyeBalls) b.position.set(this.reduced ? 0 : this.gaze.x, this.reduced ? 0 : this.gaze.y, 0);
    let yaw = this.lookYaw, pitch = Math.sin(t * 0.8) * 0.02;
    if (talk || this.holdPhone) { const toCam = Math.atan2(cameraPos.x - pos.x, cameraPos.z - pos.z) - this.heading; yaw = clamp(Math.atan2(Math.sin(toCam), Math.cos(toCam)), -1, 1) * 0.6; pitch = Math.sin(t * 5.5) * 0.06; }
    if (lookW && (this.cur || this.gesture)) { const lw = this.root.worldToLocal(lookW.clone()); yaw = clamp(Math.atan2(lw.x, lw.z), -0.9, 0.9); pitch = clamp(-Math.atan2(lw.y - 1.6, Math.hypot(lw.x, lw.z)), -0.5, 0.5) * 0.8; }
    if (this.gesture?.kind === 'watch') pitch = 0.45; if (this.gesture?.kind === 'nod') pitch = Math.sin(t * 6) * 0.15;
    if (this.holdPhone) this.head.rotation.z = -0.12;
    // listening micro-motion: tiny incommensurate drifts so the head is never perfectly still (not in reduced motion)
    const micro = this.reduced ? 0 : 1;
    yaw += (Math.sin(t * 0.63) * 0.012 + Math.sin(t * 1.71) * 0.005) * micro;
    pitch += (Math.sin(t * 0.91 + 1.3) * 0.009 + Math.sin(t * 2.23) * 0.004) * micro * (talk ? 0.4 : 1);
    this.neck.rotation.y += (yaw - this.neck.rotation.y) * Math.min(1, dt * 4);   // head lags behind the body
    this.head.rotation.x += ((pitch + (worried ? 0.08 : 0)) - this.head.rotation.x) * Math.min(1, dt * 6); if (!this.holdPhone) this.head.rotation.z = worried ? Math.sin(t * 1.2) * 0.05 : this.head.rotation.z * 0.9;
    // goggles: pulled over the eyes while the laser is on
    const gw = this.laserOn ? 1 : 0; this.goggles.position.y += ((0.115 + (1 - gw) * 0.07) - this.goggles.position.y) * Math.min(1, dt * 5); this.goggles.rotation.x += (((1 - gw) * -0.5) - this.goggles.rotation.x) * Math.min(1, dt * 5);
    // blink, brows, mouth
    this.nextBlink -= dt; if (this.nextBlink < 0) { this.blinkT = 0; this.nextBlink = 2 + Math.random() * 4; }
    let blinkAmt = 0;
    if (this.blinkT >= 0) {   // ~0.22 s blink: lids sweep down fast, reopen a little slower
      this.blinkT += dt; const u = this.blinkT / 0.22;
      if (u >= 1) this.blinkT = -1; else blinkAmt = Math.sin(Math.min(1, u) * Math.PI) ** 0.8;
    }
    this.blink = blinkAmt;
    for (const l of this.lidsU) l.rotation.x = -1.12 + blinkAmt * 1.14;
    for (const l of this.lidsL) l.rotation.x = 0.95 - blinkAmt * 0.68;
    for (const l of this.lashes) { l.position.y = 0.001 - blinkAmt * 0.0105; l.scale.y = 1 - blinkAmt * 0.55; }
    this.brows.forEach((b, k) => {
      const raise = worried ? 0.012 : talk ? Math.max(0, Math.sin(t * 4)) * 0.008 : 0;
      const base = k === 0 ? 0.1435 : 0.1418;   // preserved asymmetry
      b.position.y += ((base + raise) - b.position.y) * Math.min(1, dt * 8);
      b.rotation.z = (k ? -1 : 1) * (worried ? 0.25 : 0) + (k === 0 ? 0.035 : -0.015);
    });
    const mo = this.speakingExternal ? this.mouthLevel : talk ? (Math.abs(Math.sin(t * 9)) * 0.6 + Math.abs(Math.sin(t * 5.3)) * 0.3) : 0;
    this.jaw.rotation.x += (mo * 0.28 - this.jaw.rotation.x) * Math.min(1, dt * 18); this.mouth.scale.set(1 - mo * 0.12, 0.1 + mo * 0.6, 1);
    // tongue rises/presses forward a little as the mouth opens, so the cavity is never an empty dark disc
    this.tongue.position.set(0, -0.017 + mo * 0.0035, 0.074 + mo * 0.004);
    this.tongue.scale.set(0.0115 * (1 + mo * 0.15), 0.0045 * (1 + mo * 0.5), 0.016);
    // coat sway: follows acceleration, plus a little breathing
    const ax = -this.vel.x * Math.sin(this.heading) * 0.05 - this.vel.z * Math.cos(this.heading) * 0.05;
    this.coatSpring.x += (ax - this.coatSpring.x) * Math.min(1, dt * 6); this.coat.rotation.x = this.coatSpring.x * 0.5 + Math.sin(t * 1.7) * 0.01; this.coat.rotation.z = Math.sin(this.phase * 0.5) * 0.04 * w;
    this.coatMat.color.set(worried ? 0xffe6bd : 0xf3f5f7);
    this.root.position.y = 0;
  }
}
