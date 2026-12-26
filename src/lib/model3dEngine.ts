import {
  inferMaterialFromLabel,
  Model3DMaterialPreset,
  normalizeMaterialPreset,
} from './threeMaterials';

export type Model3DPrimitiveKind =
  | 'box'
  | 'sphere'
  | 'cylinder'
  | 'cone'
  | 'torus'
  | 'torusKnot'
  | 'octahedron'
  | 'icosahedron'
  | 'dodecahedron'
  | 'capsule'
  | 'lathe'
  | 'tube'
  | 'extrude'
  | 'plane';

export interface Model3DPart {
  id: string;
  label: string;
  type: Model3DPrimitiveKind;
  position: [number, number, number];
  rotation: [number, number, number];
  scale: [number, number, number];
  size: number[];
  points2d?: [number, number][];
  curvePoints?: [number, number, number][];
  color: string;
  material?: Model3DMaterialPreset;
  metalness: number;
  roughness: number;
  opacity: number;
  emissive: string;
  emissiveIntensity: number;
  mass: number;
  velocity: [number, number, number];
}

export type Polytope4DShape =
  | 'tesseract'
  | '16cell'
  | '5cell'
  | 'duoprism'
  | 'clifford_torus';

export interface Model4DSpec {
  shape: Polytope4DShape;
  size: number;
  distance4d: number;
  xwAngle: number;
  ywAngle: number;
  zwAngle: number;
  edgeColor: string;
  vertexColor: string;
}

export type Polytope5DShape =
  | 'penteract'
  | '5orthoplex'
  | '5simplex'
  | 'demipenteract'
  | '5torus';

export interface Model5DSpec {
  shape: Polytope5DShape;
  size: number;
  distance5d: number;
  distance4d: number;
  xwAngle: number;
  ywAngle: number;
  xvAngle: number;
  wvAngle: number;
  edgeColor: string;
  vertexColor: string;
}

export type Galaxy3DVariant = 'milky_way' | 'andromeda' | 'ring' | 'elliptical';

export interface Galaxy3DSpec {
  variant: Galaxy3DVariant;
  starCount: number;
  arms: number;
  radius: number;
  spin: number;
  rotationSpeed: number;
  coreColor: string;
  innerColor: string;
  outerColor: string;
  showDustLanes: boolean;
  showSolarMarker: boolean;
}

export interface Universe3DSpec {
  galaxyCount: number;
  clusterCount: number;
  expansionScale: number;
  cosmicAgeGyr: number;
  showFilaments: boolean;
  showBackgroundStars: boolean;
  accentColor: string;
}

export type NationPresetKey =
  | 'vietnam'
  | 'japan'
  | 'usa'
  | 'france'
  | 'korea'
  | 'china'
  | 'world'
  | 'custom';

export interface NationCityNode {
  name: string;
  x: number;
  z: number;
  heightFactor: number;
  isCapital?: boolean;
  populationLabel?: string;
}

export interface NationMountainNode {
  name: string;
  x: number;
  z: number;
  height: number;
  radius: number;
  snowCap?: boolean;
}

export interface NationPresetData {
  key: NationPresetKey;
  displayName: string;
  subtitle: string;
  outline: [number, number][];
  islands: [number, number][][];
  cities: NationCityNode[];
  mountains: NationMountainNode[];
  routes: Array<[number, number]>;
  capitalLatLon: [number, number];
  terrainColor: string;
  oceanColor: string;
  primaryColor: string;
}

export interface Nation3DSpec {
  countryKey: NationPresetKey;
  countryName: string;
  viewStyle: 'diorama' | 'globe';
  elevationScale: number;
  cityDensity: number;
  showRoutes: boolean;
  showOcean: boolean;
  primaryColor: string;
  terrainColor: string;
  oceanColor: string;
}

export interface SpiralGalaxyBuffers {
  positions: Float32Array;
  colors: Float32Array;
  sizes: Float32Array;
  phases: Float32Array;
  nebulaPositions: Float32Array;
  nebulaColors: Float32Array;
  dustPositions: Float32Array;
  haloPositions: Float32Array;
  haloColors: Float32Array;
  starCount: number;
  nebulaCount: number;
  dustCount: number;
  haloCount: number;
}

export interface UniverseClusterNode {
  x: number;
  y: number;
  z: number;
  radius: number;
  color: string;
}

export interface UniverseGalaxyInstance {
  x: number;
  y: number;
  z: number;
  clusterIdx: number;
  scale: number;
  rotX: number;
  rotY: number;
  rotZ: number;
  color: string;
  spinSpeed: number;
}

export interface UniverseCosmicWebData {
  clusters: UniverseClusterNode[];
  galaxies: UniverseGalaxyInstance[];
  filamentSegments: Float32Array;
  filamentColors: Float32Array;
  bgStarPositions: Float32Array;
  bgStarColors: Float32Array;
}

export interface Model3DSpec {
  title: string;
  subtitle?: string;
  category:
    | 'design_3d'
    | 'object_3d'
    | 'architecture_3d'
    | 'shape_4d'
    | 'shape_5d'
    | 'image_3d'
    | 'galaxy_3d'
    | 'universe_3d'
    | 'nation_3d';
  parts: Model3DPart[];
  model4d?: Model4DSpec;
  model5d?: Model5DSpec;
  galaxy3d?: Galaxy3DSpec;
  universe3d?: Universe3DSpec;
  nation3d?: Nation3DSpec;
  imageSource?: string;
  reconMode?: 'volumetric' | 'lathe' | 'relief' | 'cad';
  depthScale?: number;
  material?: Model3DMaterialPreset;
  wireframe?: boolean;
  showFloor?: boolean;
  float?: boolean;
  autoRotate?: boolean;
}

export interface Polytope4DFrame {
  vertices: [number, number, number][];
  edges: [number, number][];
  faces: [number, number, number][];
  wDepths: number[];
}

export interface Polytope5DFrame {
  vertices: [number, number, number][];
  edges: [number, number][];
  faces: [number, number, number][];
  vDepths: number[];
  wDepths: number[];
}

export interface ExtractedImageReliefGeometry {
  cols: number;
  rows: number;
  positions: Float32Array;
  colors: Float32Array;
  uvs: Float32Array;
  indices: Uint32Array;
  boundsMin: [number, number, number];
  boundsMax: [number, number, number];
  estimatedMassKg: number;
  mode?: 'volumetric' | 'lathe' | 'relief';
  foregroundRatio?: number;
}

export interface PartPhysicsSummary {
  id: string;
  label: string;
  mass: number;
  center: [number, number, number];
  halfExtents: [number, number, number];
  velocity: [number, number, number];
  speed: number;
}

export interface ModelPhysicsSummary {
  totalMassKg: number;
  centerOfMass: [number, number, number];
  boundsMin: [number, number, number];
  boundsMax: [number, number, number];
  dimensions: [number, number, number];
  momentOfInertia: [number, number, number];
  partCount: number;
  parts: PartPhysicsSummary[];
}

const DEFAULT_PALETTE = ['#3b82f6', '#94a3b8', '#e2e8f0', '#f59e0b', '#10b981', '#6366f1'];

function toVec3(val: any, fallback: [number, number, number]): [number, number, number] {
  if (Array.isArray(val) && val.length >= 3) {
    const x = Number(val[0]);
    const y = Number(val[1]);
    const z = Number(val[2]);
    return [
      Number.isFinite(x) ? x : fallback[0],
      Number.isFinite(y) ? y : fallback[1],
      Number.isFinite(z) ? z : fallback[2],
    ];
  }
  return fallback;
}

function clamp(n: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, n));
}

function normalizePrimitiveKind(raw?: string): Model3DPrimitiveKind {
  const k = String(raw || 'box').toLowerCase().trim();
  if (k === 'cube' || k === 'rect' || k === 'beam' || k === 'wall') return 'box';
  if (k === 'ball' || k === 'orb') return 'sphere';
  if (k === 'tube_pipe' || k === 'pipe') return 'cylinder';
  if (k === 'pyramid' || k === 'tetrahedron') return 'cone';
  if (k === 'ring' || k === 'donut') return 'torus';
  if (k === 'torusknot' || k === 'knot') return 'torusKnot';
  if (k === 'diamond') return 'octahedron';
  if (k === 'polygon' || k === 'bevel' || k === 'prism') return 'extrude';
  const valid: Model3DPrimitiveKind[] = [
    'box', 'sphere', 'cylinder', 'cone', 'torus', 'torusKnot',
    'octahedron', 'icosahedron', 'dodecahedron', 'capsule', 'lathe', 'tube', 'extrude', 'plane',
  ];
  return (valid.find((v) => v.toLowerCase() === k) as Model3DPrimitiveKind) || 'box';
}

export function normalize4DShape(raw?: string): Polytope4DShape {
  const s = String(raw || '').toLowerCase();
  if (/16|octa|cross/.test(s)) return '16cell';
  if (/5|simplex|pentachoron|tetra/.test(s)) return '5cell';
  if (/duo|prism/.test(s)) return 'duoprism';
  if (/clifford|torus|hypersphere/.test(s)) return 'clifford_torus';
  return 'tesseract';
}

export function normalize5DShape(raw?: string): Polytope5DShape {
  const s = String(raw || '').toLowerCase();
  if (/orthoplex|pentacross|cross|32|10-?vertex/.test(s)) return '5orthoplex';
  if (/simplex|hexateron|6-?vertex/.test(s)) return '5simplex';
  if (/demi|half/.test(s)) return 'demipenteract';
  if (/torus|duotorus|5torus/.test(s)) return '5torus';
  return 'penteract';
}

function fold3dText(raw: string): string {
  return String(raw || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/[^a-z0-9\s-]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function createSeededRandom(seed: number): () => number {
  let s = (seed | 0) || 1;
  return () => {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function hexToRgb01(hex: string): [number, number, number] {
  const clean = String(hex || '#ffffff').replace('#', '').trim();
  const full = clean.length === 3 ? clean.split('').map((c) => c + c).join('') : clean.padEnd(6, 'f').slice(0, 6);
  const num = parseInt(full, 16);
  if (!Number.isFinite(num)) return [1, 1, 1];
  return [((num >> 16) & 255) / 255, ((num >> 8) & 255) / 255, (num & 255) / 255];
}

function lerpRgb(a: [number, number, number], b: [number, number, number], t: number): [number, number, number] {
  const k = clamp(t, 0, 1);
  return [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k];
}

export function normalizeGalaxyVariant(raw?: string): Galaxy3DVariant {
  const f = fold3dText(raw || '');
  if (/andromeda|m31/.test(f)) return 'andromeda';
  if (/ring|hoag|vanh/.test(f)) return 'ring';
  if (/ellip|elip|m87/.test(f)) return 'elliptical';
  return 'milky_way';
}

export function normalizeNationKey(raw?: string): NationPresetKey {
  const f = fold3dText(raw || '');
  if (/viet\s*nam|\bvn\b|ha\s*noi|sai\s*gon|ho\s*chi\s*minh|da\s*nang/.test(f)) return 'vietnam';
  if (/nhat\s*ban|japan|tokyo|kyoto|osaka/.test(f)) return 'japan';
  if (/hoa\s*ky|\busa\b|america|united\s*states|nuoc\s*my|\bmy\b|new\s*york|washington/.test(f)) return 'usa';
  if (/nuoc\s*phap|\bphap\b|france|paris/.test(f)) return 'france';
  if (/han\s*quoc|korea|seoul|busan/.test(f)) return 'korea';
  if (/trung\s*quoc|china|bac\s*kinh|beijing|thuong\s*hai|shanghai/.test(f)) return 'china';
  if (/the\s*gioi|world|earth|trai\s*dat|qua\s*dia\s*cau|globe|toan\s*cau/.test(f)) return 'world';
  return 'custom';
}

function extractCustomCountryName(raw: string): string {
  const cleaned = String(raw || '')
    .replace(/(?:hãy|vui\s+lòng|giúp\s+tôi|cho\s+tôi|vẽ|dựng|tạo|mô\s+phỏng|quốc\s+gia|đất\s+nước|bản\s+đồ|3d|three\.?js|bằng|của|nhé|đi|một)/gi, ' ')
    .replace(/[,.;:!?]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  if (!cleaned || cleaned.length < 2) return 'Quốc gia 3D';
  return cleaned.slice(0, 36);
}

export function getNationPresetData(key: NationPresetKey, customName?: string): NationPresetData {
  if (key === 'vietnam') {
    return {
      key: 'vietnam',
      displayName: 'Việt Nam',
      subtitle: 'Địa hình chữ S · Dãy Hoàng Liên Sơn, Trường Sơn · Hoàng Sa & Trường Sa',
      outline: [
        [-1.08, -2.55], [-0.42, -2.72], [0.22, -2.42], [0.68, -2.02], [0.46, -1.58],
        [0.12, -1.18], [0.35, -0.58], [0.78, -0.1], [1.04, 0.56], [1.14, 1.24],
        [0.92, 1.88], [0.44, 2.26], [0.06, 2.72], [-0.36, 2.48], [-0.22, 1.98],
        [0.18, 1.62], [0.42, 0.96], [0.16, 0.25], [-0.28, -0.35], [-0.66, -1.04],
        [-0.98, -1.64], [-1.22, -2.12],
      ],
      islands: [
        [[-0.64, 2.18], [-0.48, 2.15], [-0.5, 2.42], [-0.66, 2.38]], // Phú Quốc
        [[1.46, -0.46], [1.66, -0.42], [1.62, -0.26], [1.44, -0.3]], // Hoàng Sa
        [[1.82, 0.92], [2.04, 0.98], [1.96, 1.18], [1.74, 1.08]], // Trường Sa
        [[1.42, 1.46], [1.58, 1.44], [1.55, 1.6], [1.4, 1.56]],
        [[0.26, 2.28], [0.36, 2.24], [0.34, 2.38], [0.25, 2.35]], // Côn Đảo
      ],
      cities: [
        { name: 'Hà Nội', x: 0.02, z: -1.96, heightFactor: 1.45, isCapital: true, populationLabel: '8.5M' },
        { name: 'Hải Phòng', x: 0.34, z: -1.84, heightFactor: 0.95, populationLabel: '2.1M' },
        { name: 'Đà Nẵng', x: 0.66, z: -0.05, heightFactor: 1.1, populationLabel: '1.2M' },
        { name: 'TP.HCM', x: 0.32, z: 1.88, heightFactor: 1.78, populationLabel: '9.4M' },
        { name: 'Cần Thơ', x: -0.02, z: 2.26, heightFactor: 0.85, populationLabel: '1.3M' },
      ],
      mountains: [
        { name: 'Fansipan (Hoàng Liên Sơn)', x: -0.68, z: -2.26, height: 0.92, radius: 0.42, snowCap: true },
        { name: 'Trường Sơn Bắc', x: -0.22, z: -0.92, height: 0.62, radius: 0.35 },
        { name: 'Ngọc Linh', x: 0.48, z: 0.48, height: 0.68, radius: 0.32 },
        { name: 'Langbiang (Đà Lạt)', x: 0.72, z: 1.24, height: 0.56, radius: 0.28 },
      ],
      routes: [[0, 1], [0, 2], [2, 3], [0, 3], [3, 4]],
      capitalLatLon: [21.0285, 105.8542],
      terrainColor: '#3f7d52',
      oceanColor: '#0c436b',
      primaryColor: '#f59e0b',
    };
  }
  if (key === 'japan') {
    return {
      key: 'japan',
      displayName: 'Nhật Bản',
      subtitle: 'Quần đảo Mặt Trời mọc · Honshu, Hokkaido, Kyushu & Núi Phú Sĩ',
      outline: [
        [-1.35, 0.85], [-0.88, 0.38], [-0.28, -0.02], [0.22, -0.46], [0.68, -0.92],
        [0.98, -1.42], [1.22, -1.24], [0.95, -0.62], [0.58, 0.08], [0.16, 0.52],
        [-0.36, 0.76], [-0.88, 1.12],
      ],
      islands: [
        [[0.84, -2.55], [1.46, -2.42], [1.86, -1.96], [1.42, -1.58], [0.94, -1.78]], // Hokkaido
        [[-0.74, 1.14], [-0.28, 1.02], [-0.24, 1.32], [-0.72, 1.38]], // Shikoku
        [[-1.62, 1.12], [-1.06, 1.08], [-1.12, 1.88], [-1.52, 1.82]], // Kyushu
      ],
      cities: [
        { name: 'Tokyo', x: 0.58, z: -0.02, heightFactor: 1.9, isCapital: true, populationLabel: '37.4M' },
        { name: 'Osaka', x: -0.22, z: 0.54, heightFactor: 1.35, populationLabel: '19.1M' },
        { name: 'Kyoto', x: -0.02, z: 0.36, heightFactor: 0.92, populationLabel: '1.5M' },
        { name: 'Sapporo', x: 1.24, z: -2.02, heightFactor: 1.05, populationLabel: '2.0M' },
        { name: 'Fukuoka', x: -1.36, z: 1.32, heightFactor: 1.0, populationLabel: '1.6M' },
      ],
      mountains: [
        { name: 'Núi Phú Sĩ', x: 0.34, z: 0.16, height: 1.08, radius: 0.44, snowCap: true },
        { name: 'Alps Nhật Bản', x: 0.16, z: -0.22, height: 0.72, radius: 0.32, snowCap: true },
        { name: 'Daisetsuzan', x: 1.44, z: -2.06, height: 0.66, radius: 0.3, snowCap: true },
      ],
      routes: [[0, 1], [0, 3], [1, 4], [0, 4], [1, 2]],
      capitalLatLon: [35.6762, 139.6503],
      terrainColor: '#4c7c59',
      oceanColor: '#0e3a5f',
      primaryColor: '#ef4444',
    };
  }
  if (key === 'usa') {
    return {
      key: 'usa',
      displayName: 'Hoa Kỳ',
      subtitle: 'Lục địa Bắc Mỹ · Dãy Rocky, Appalachian & Đô thị bờ Đông – Tây',
      outline: [
        [-2.75, -1.25], [-1.55, -1.28], [0.0, -1.25], [1.45, -1.16], [2.45, -1.04],
        [2.78, -0.45], [2.52, 0.25], [2.05, 0.92], [1.72, 1.56], [1.38, 1.05],
        [0.65, 1.02], [-0.08, 1.58], [-0.62, 1.25], [-1.62, 1.02], [-2.52, 0.62],
        [-2.82, -0.35],
      ],
      islands: [
        [[-2.62, 1.72], [-2.35, 1.68], [-2.38, 1.88], [-2.65, 1.86]], // Hawaii stylized
      ],
      cities: [
        { name: 'Washington D.C.', x: 2.02, z: -0.02, heightFactor: 1.25, isCapital: true, populationLabel: '6.4M' },
        { name: 'New York', x: 2.38, z: -0.44, heightFactor: 1.98, populationLabel: '19.8M' },
        { name: 'Chicago', x: 0.92, z: -0.52, heightFactor: 1.48, populationLabel: '9.4M' },
        { name: 'Los Angeles', x: -2.28, z: 0.56, heightFactor: 1.42, populationLabel: '12.9M' },
        { name: 'San Francisco', x: -2.48, z: -0.05, heightFactor: 1.32, populationLabel: '4.7M' },
      ],
      mountains: [
        { name: 'Rocky Mountains', x: -1.22, z: -0.25, height: 1.02, radius: 0.62, snowCap: true },
        { name: 'Sierra Nevada', x: -2.02, z: 0.14, height: 0.78, radius: 0.42, snowCap: true },
        { name: 'Appalachians', x: 1.55, z: 0.22, height: 0.54, radius: 0.36 },
      ],
      routes: [[0, 1], [1, 2], [2, 3], [2, 4], [1, 3]],
      capitalLatLon: [38.9072, -77.0369],
      terrainColor: '#56784e',
      oceanColor: '#0f395a',
      primaryColor: '#3b82f6',
    };
  }
  if (key === 'france') {
    return {
      key: 'france',
      displayName: 'Pháp',
      subtitle: 'Lục giác Tây Âu · Dãy Alps, Pyrenees & Thủ đô Paris',
      outline: [
        [-0.35, -1.95], [0.58, -1.62], [1.62, -0.92], [1.45, 0.18], [1.72, 1.05],
        [0.95, 1.48], [0.12, 1.72], [-1.05, 1.58], [-1.38, 0.72], [-1.62, -0.18],
        [-2.05, -0.78], [-1.08, -1.28],
      ],
      islands: [
        [[2.05, 1.36], [2.36, 1.32], [2.32, 1.98], [2.02, 1.92]], // Corsica
      ],
      cities: [
        { name: 'Paris', x: -0.05, z: -0.82, heightFactor: 1.68, isCapital: true, populationLabel: '11.2M' },
        { name: 'Lyon', x: 0.76, z: 0.38, heightFactor: 1.12, populationLabel: '1.7M' },
        { name: 'Marseille', x: 0.85, z: 1.24, heightFactor: 1.06, populationLabel: '1.6M' },
        { name: 'Bordeaux', x: -0.88, z: 0.78, heightFactor: 0.92, populationLabel: '1.0M' },
      ],
      mountains: [
        { name: 'Mont Blanc (Alps)', x: 1.32, z: 0.42, height: 1.0, radius: 0.48, snowCap: true },
        { name: 'Pyrenees', x: -0.35, z: 1.42, height: 0.68, radius: 0.38, snowCap: true },
      ],
      routes: [[0, 1], [1, 2], [0, 3], [2, 3]],
      capitalLatLon: [48.8566, 2.3522],
      terrainColor: '#4c7e54',
      oceanColor: '#123e64',
      primaryColor: '#60a5fa',
    };
  }
  if (key === 'korea') {
    return {
      key: 'korea',
      displayName: 'Hàn Quốc',
      subtitle: 'Bán đảo Triều Tiên · Seoul, Busan & Đảo Jeju',
      outline: [
        [-0.92, -1.68], [0.22, -1.85], [0.76, -1.18], [1.05, -0.15], [1.14, 0.72],
        [0.82, 1.32], [0.22, 1.56], [-0.45, 1.46], [-0.88, 1.05], [-0.72, 0.12],
        [-1.08, -0.78],
      ],
      islands: [
        [[-0.36, 2.02], [0.26, 1.98], [0.22, 2.28], [-0.38, 2.25]], // Jeju
      ],
      cities: [
        { name: 'Seoul', x: -0.32, z: -0.92, heightFactor: 1.78, isCapital: true, populationLabel: '25.6M' },
        { name: 'Busan', x: 0.78, z: 1.05, heightFactor: 1.32, populationLabel: '3.4M' },
        { name: 'Daegu', x: 0.42, z: 0.44, heightFactor: 1.0, populationLabel: '2.4M' },
        { name: 'Incheon', x: -0.68, z: -0.78, heightFactor: 1.15, populationLabel: '3.0M' },
      ],
      mountains: [
        { name: 'Seoraksan', x: 0.46, z: -1.12, height: 0.76, radius: 0.36, snowCap: true },
        { name: 'Hallasan (Jeju)', x: -0.06, z: 2.12, height: 0.48, radius: 0.22, snowCap: true },
      ],
      routes: [[0, 3], [0, 2], [2, 1], [0, 1]],
      capitalLatLon: [37.5665, 126.978],
      terrainColor: '#487956',
      oceanColor: '#0e3c60',
      primaryColor: '#38bdf8',
    };
  }
  if (key === 'china') {
    return {
      key: 'china',
      displayName: 'Trung Quốc',
      subtitle: 'Cao nguyên Tây Tạng, Himalaya & Siêu đô thị ven biển Đông',
      outline: [
        [-2.75, -0.58], [-1.85, -1.62], [-0.72, -1.42], [0.42, -1.55], [1.45, -2.02],
        [2.25, -2.05], [2.75, -1.48], [2.42, -0.75], [2.62, 0.05], [2.45, 0.88],
        [1.92, 1.55], [1.12, 1.88], [0.22, 1.65], [-0.55, 1.52], [-1.52, 1.12],
        [-2.35, 0.65], [-2.85, 0.12],
      ],
      islands: [[[0.95, 2.2], [1.25, 2.15], [1.22, 2.48], [0.92, 2.45]]],
      cities: [
        { name: 'Bắc Kinh', x: 1.52, z: -0.82, heightFactor: 1.65, isCapital: true, populationLabel: '21.8M' },
        { name: 'Thượng Hải', x: 2.22, z: 0.25, heightFactor: 1.85, populationLabel: '24.8M' },
        { name: 'Thâm Quyến', x: 1.48, z: 1.38, heightFactor: 1.55, populationLabel: '17.6M' },
        { name: 'Thành Đô', x: -0.22, z: 0.42, heightFactor: 1.2, populationLabel: '21.2M' },
        { name: 'Tây An', x: 0.55, z: -0.05, heightFactor: 1.0, populationLabel: '13.0M' },
      ],
      mountains: [
        { name: 'Himalaya / Tây Tạng', x: -1.65, z: 0.45, height: 1.15, radius: 0.72, snowCap: true },
        { name: 'Thiên Sơn', x: -2.05, z: -0.72, height: 0.78, radius: 0.45, snowCap: true },
      ],
      routes: [[0, 1], [1, 2], [0, 4], [4, 3], [3, 2], [0, 2]],
      capitalLatLon: [39.9042, 116.4074],
      terrainColor: '#566b4c',
      oceanColor: '#10395c',
      primaryColor: '#d97706',
    };
  }
  if (key === 'world') {
    return {
      key: 'world',
      displayName: 'Trái Đất & Mạng lưới Quốc gia',
      subtitle: 'Địa cầu PBR 3D · Khí quyển Rayleigh, mây bay & ánh đèn đô thị ban đêm',
      outline: [[-2.0, -1.0], [2.0, -1.0], [2.0, 1.0], [-2.0, 1.0]],
      islands: [],
      cities: [
        { name: 'Hà Nội', x: 0.85, z: 0.35, heightFactor: 1.25, isCapital: true },
        { name: 'Tokyo', x: 1.45, z: -0.15, heightFactor: 1.4 },
        { name: 'Paris', x: -0.35, z: -0.65, heightFactor: 1.3 },
        { name: 'New York', x: -1.45, z: -0.45, heightFactor: 1.5 },
      ],
      mountains: [],
      routes: [[0, 1], [0, 2], [2, 3], [1, 3]],
      capitalLatLon: [21.0285, 105.8542],
      terrainColor: '#3a6d52',
      oceanColor: '#0c355b',
      primaryColor: '#f59e0b',
    };
  }

  const rng = createSeededRandom(
    Array.from(customName || 'nation').reduce((acc, ch) => acc * 31 + ch.charCodeAt(0), 17)
  );
  const count = 14;
  const outline: [number, number][] = [];
  for (let i = 0; i < count; i++) {
    const ang = (i / count) * Math.PI * 2;
    const rad = 1.55 + (rng() - 0.5) * 0.72;
    outline.push([Number((Math.cos(ang) * rad * 1.15).toFixed(2)), Number((Math.sin(ang) * rad * 0.92).toFixed(2))]);
  }
  return {
    key: 'custom',
    displayName: customName || 'Quốc gia 3D',
    subtitle: 'Địa hình procedural Three.js · Núi cao, đô thị & tuyến kết nối',
    outline,
    islands: [[[1.95, 1.2], [2.22, 1.18], [2.18, 1.42], [1.92, 1.4]]],
    cities: [
      { name: 'Thủ đô', x: 0.15, z: -0.1, heightFactor: 1.5, isCapital: true },
      { name: 'Cảng Đông', x: 0.95, z: 0.35, heightFactor: 1.05 },
      { name: 'Thành phố Bắc', x: -0.45, z: -0.78, heightFactor: 0.95 },
    ],
    mountains: [
      { name: 'Đỉnh Bắc', x: -0.65, z: 0.32, height: 0.85, radius: 0.44, snowCap: true },
      { name: 'Rặng Trung Tâm', x: 0.45, z: 0.62, height: 0.62, radius: 0.34 },
    ],
    routes: [[0, 1], [0, 2], [1, 2]],
    capitalLatLon: [20, 105],
    terrainColor: '#487956',
    oceanColor: '#0e3c62',
    primaryColor: '#d97706',
  };
}

export function detectCosmicOrNationScene(
  text: string
): { category: 'galaxy_3d' | 'universe_3d' | 'nation_3d'; spec: Partial<Model3DSpec> } | null {
  const f = fold3dText(text);
  if (!f) return null;

  if (/(?:ho\s*den|black\s*hole|gargantua|he\s*mat\s*troi|solar\s*system|sao\s*tho|sao\s*moc|sao\s*hoa|sao\s*kim|sao\s*thuy)/.test(f)) {
    return null;
  }

  if (/(?:dai\s*ngan\s*ha|giai\s*ngan\s*ha|ngan\s*ha|thien\s*ha|milky\s*way|andromeda|spiral\s*galaxy|\bgalaxy\b|tinh\s*van|nebula)/.test(f)) {
    const variant = normalizeGalaxyVariant(f);
    const title =
      variant === 'andromeda'
        ? 'Thiên hà Andromeda (M31)'
        : variant === 'ring'
        ? 'Thiên hà Vành (Ring Galaxy)'
        : variant === 'elliptical'
        ? 'Thiên hà Elip (Elliptical)'
        : 'Dải Ngân Hà (Milky Way)';
    return {
      category: 'galaxy_3d',
      spec: {
        title,
        subtitle: 'Three.js GLSL · Nhánh xoắn ốc logarit · Nhân sao, bụi tối & tinh vân H-II',
        category: 'galaxy_3d',
        galaxy3d: {
          variant,
          starCount: 11000,
          arms: variant === 'andromeda' ? 2 : 4,
          radius: 6.2,
          spin: variant === 'andromeda' ? 1.85 : 1.55,
          rotationSpeed: 0.28,
          coreColor: '#fff4d4',
          innerColor: '#7dd3fc',
          outerColor: '#818cf8',
          showDustLanes: true,
          showSolarMarker: variant === 'milky_way',
        },
        showFloor: false,
        autoRotate: true,
      },
    };
  }

  if (/(?:vu\s*tru|\buniverse\b|\bcosmos\b|cosmic\s*web|mang\s*luoi\s*vu\s*tru|sieu\s*cum\s*thien\s*ha|supercluster|big\s*bang|vu\s*tru\s*gian\s*no)/.test(f)) {
    return {
      category: 'universe_3d',
      spec: {
        title: 'Mô phỏng Vũ trụ & Mạng lưới Thiên hà',
        subtitle: 'Three.js · Siêu cụm thiên hà · Sợi vật chất tối & dịch chuyển đỏ Hubble',
        category: 'universe_3d',
        universe3d: {
          galaxyCount: 380,
          clusterCount: 9,
          expansionScale: 1.0,
          cosmicAgeGyr: 13.8,
          showFilaments: true,
          showBackgroundStars: true,
          accentColor: '#60a5fa',
        },
        showFloor: false,
        autoRotate: true,
      },
    };
  }

  if (
    /(?:mo\s*phong\s*quoc\s*gia|quoc\s*gia|dat\s*nuoc|ban\s*do\s*(?:3d|the\s*gioi|quoc\s*gia)|qua\s*dia\s*cau|dia\s*cau\s*3d|country\s*(?:3d|sim)|nation\s*(?:3d|sim)|world\s*globe|\bglobe\b)/.test(f) ||
    /(?:ve|mo\s*phong|dung|tao|render|show).{0,36}(?:viet\s*nam|nhat\s*ban|hoa\s*ky|\busa\b|nuoc\s*phap|france|han\s*quoc|korea|trung\s*quoc|china|the\s*gioi)/.test(f)
  ) {
    const key = normalizeNationKey(f);
    const customName = key === 'custom' ? extractCustomCountryName(text) : undefined;
    const preset = getNationPresetData(key, customName);
    const wantsGlobe = key === 'world' || /(?:dia\s*cau|globe|trai\s*dat|toan\s*cau|the\s*gioi)/.test(f);
    return {
      category: 'nation_3d',
      spec: {
        title: key === 'world' ? preset.displayName : `Mô phỏng Quốc gia: ${preset.displayName}`,
        subtitle: preset.subtitle,
        category: 'nation_3d',
        nation3d: {
          countryKey: key,
          countryName: preset.displayName,
          viewStyle: wantsGlobe ? 'globe' : 'diorama',
          elevationScale: 1.0,
          cityDensity: 1.0,
          showRoutes: true,
          showOcean: true,
          primaryColor: preset.primaryColor,
          terrainColor: preset.terrainColor,
          oceanColor: preset.oceanColor,
        },
        showFloor: false,
        autoRotate: true,
      },
    };
  }

  return null;
}

export function generateSpiralGalaxyBuffers(spec: Galaxy3DSpec, seed = 42): SpiralGalaxyBuffers {
  const rng = createSeededRandom(seed);
  const starCount = clamp(Math.round(spec.starCount || 9000), 800, 14000);
  const arms = clamp(Math.round(spec.arms || 4), 2, 6);
  const radius = clamp(Number(spec.radius) || 6.0, 2.5, 10.0);
  const spin = Number.isFinite(spec.spin) ? clamp(spec.spin, 0.2, 3.2) : 1.5;

  const coreRgb = hexToRgb01(spec.coreColor || '#fff4d4');
  const innerRgb = hexToRgb01(spec.innerColor || '#7dd3fc');
  const outerRgb = hexToRgb01(spec.outerColor || '#818cf8');
  const warmGiantRgb: [number, number, number] = [1.0, 0.68, 0.42];
  const nebulaPink: [number, number, number] = [0.96, 0.42, 0.68];

  const positions = new Float32Array(starCount * 3);
  const colors = new Float32Array(starCount * 3);
  const sizes = new Float32Array(starCount);
  const phases = new Float32Array(starCount);

  for (let i = 0; i < starCount; i++) {
    const u = rng();
    const isBulge = spec.variant === 'elliptical' ? true : u < 0.24;
    let x = 0;
    let y = 0;
    let z = 0;
    let rgb: [number, number, number] = coreRgb;
    let size = 1.0;

    if (spec.variant === 'ring') {
      const isCore = u < 0.24;
      const r = isCore ? Math.pow(rng(), 1.6) * radius * 0.24 : radius * (0.62 + (rng() - 0.5) * 0.26);
      const ang = rng() * Math.PI * 2;
      const spreadY = isCore ? 0.26 * radius * 0.28 : 0.14;
      x = Math.cos(ang) * r;
      z = Math.sin(ang) * r;
      y = (rng() + rng() - 1) * spreadY * (isCore ? 1 - r / radius : 1);
      rgb = isCore ? coreRgb : lerpRgb(innerRgb, outerRgb, rng());
      size = isCore ? 1.15 + rng() * 1.4 : 0.75 + rng() * 1.25;
    } else if (isBulge) {
      const r = Math.pow(rng(), 1.75) * (spec.variant === 'elliptical' ? radius * 0.88 : radius * 0.28);
      const theta = rng() * Math.PI * 2;
      const phi = Math.acos(2 * rng() - 1);
      const flatten = spec.variant === 'elliptical' ? 0.56 : 0.42;
      // Central galactic bar elongation on Milky Way (SBbc morphology)
      const barStretch = spec.variant === 'milky_way' ? 1.42 : 1.0;
      x = Math.sin(phi) * Math.cos(theta) * r * barStretch;
      y = Math.cos(phi) * r * flatten;
      z = Math.sin(phi) * Math.sin(theta) * r * (spec.variant === 'milky_way' ? 0.68 : 1.0);
      const t = clamp(r / (spec.variant === 'elliptical' ? radius * 0.88 : radius * 0.3), 0, 1);
      rgb = lerpRgb(coreRgb, warmGiantRgb, t * 0.55);
      size = 0.95 + rng() * 1.55;
    } else {
      const rNorm = Math.pow(rng(), 0.78);
      const r = rNorm * radius;
      const armIdx = i % arms;
      const baseAngle = (armIdx / arms) * Math.PI * 2;
      const spiralAngle = Math.pow(rNorm, 0.9) * spin * Math.PI * 1.5;
      const scatter = (0.1 + rNorm * 0.27) * (spec.variant === 'andromeda' ? 1.12 : 0.88);
      const gauss = ((rng() + rng() + rng()) / 3 - 0.5) * 2.5;
      const totalAngle = baseAngle + spiralAngle + gauss * scatter;
      const verticalThick = 0.14 + (1 - rNorm) * 0.32;
      x = Math.cos(totalAngle) * r + (rng() - 0.5) * 0.22;
      z = Math.sin(totalAngle) * r + (rng() - 0.5) * 0.22;
      y = (rng() + rng() - 1) * verticalThick;

      if (rNorm < 0.26) {
        rgb = lerpRgb(coreRgb, warmGiantRgb, rNorm / 0.55);
      } else if (rNorm < 0.58) {
        rgb = lerpRgb(innerRgb, outerRgb, (rNorm - 0.26) / 0.32);
      } else {
        rgb = lerpRgb(outerRgb, [0.46, 0.54, 0.96], (rNorm - 0.58) / 0.42);
      }
      const hotStar = rng();
      if (hotStar > 0.93) {
        rgb = lerpRgb(rgb, [0.92, 0.97, 1.0], 0.72);
        size = 1.6 + rng() * 1.9;
      } else if (hotStar < 0.08) {
        rgb = lerpRgb(rgb, warmGiantRgb, 0.55);
        size = 1.2 + rng() * 1.1;
      } else {
        size = 0.65 + (1 - rNorm) * 0.9 + rng() * 0.4;
      }
    }

    positions[i * 3] = x;
    positions[i * 3 + 1] = y;
    positions[i * 3 + 2] = z;
    colors[i * 3] = rgb[0];
    colors[i * 3 + 1] = rgb[1];
    colors[i * 3 + 2] = rgb[2];
    sizes[i] = size;
    phases[i] = rng() * Math.PI * 2;
  }

  const nebulaCount = spec.variant === 'elliptical' ? 45 : 220;
  const nebulaPositions = new Float32Array(nebulaCount * 3);
  const nebulaColors = new Float32Array(nebulaCount * 3);
  for (let i = 0; i < nebulaCount; i++) {
    const rNorm = 0.22 + rng() * 0.68;
    const r = spec.variant === 'ring' ? radius * (0.62 + (rng() - 0.5) * 0.16) : rNorm * radius;
    const armIdx = i % arms;
    const ang =
      spec.variant === 'ring' || spec.variant === 'elliptical'
        ? rng() * Math.PI * 2
        : (armIdx / arms) * Math.PI * 2 + Math.pow(rNorm, 0.9) * spin * Math.PI * 1.5 + (rng() - 0.5) * 0.22;
    nebulaPositions[i * 3] = Math.cos(ang) * r;
    nebulaPositions[i * 3 + 1] = (rng() - 0.5) * 0.18;
    nebulaPositions[i * 3 + 2] = Math.sin(ang) * r;
    const c = rng() > 0.42 ? lerpRgb(nebulaPink, outerRgb, 0.28) : lerpRgb(innerRgb, [0.18, 0.8, 0.98], 0.5);
    nebulaColors[i * 3] = c[0];
    nebulaColors[i * 3 + 1] = c[1];
    nebulaColors[i * 3 + 2] = c[2];
  }

  const dustCount = spec.showDustLanes ? Math.floor(starCount * 0.18) : 0;
  const dustPositions = new Float32Array(dustCount * 3);
  for (let i = 0; i < dustCount; i++) {
    const rNorm = 0.18 + rng() * 0.72;
    const r = rNorm * radius;
    const armIdx = i % arms;
    const ang = (armIdx / arms) * Math.PI * 2 + Math.pow(rNorm, 0.9) * spin * Math.PI * 1.5 - 0.18 + (rng() - 0.5) * 0.18;
    dustPositions[i * 3] = Math.cos(ang) * r;
    dustPositions[i * 3 + 1] = (rng() - 0.5) * 0.12;
    dustPositions[i * 3 + 2] = Math.sin(ang) * r;
  }

  const haloCount = 900;
  const haloPositions = new Float32Array(haloCount * 3);
  const haloColors = new Float32Array(haloCount * 3);
  for (let i = 0; i < haloCount; i++) {
    const r = radius * (1.2 + rng() * 3.4);
    const theta = rng() * Math.PI * 2;
    const phi = Math.acos(2 * rng() - 1);
    haloPositions[i * 3] = Math.sin(phi) * Math.cos(theta) * r;
    haloPositions[i * 3 + 1] = Math.cos(phi) * r;
    haloPositions[i * 3 + 2] = Math.sin(phi) * Math.sin(theta) * r;
    const temp = rng();
    const lum = 0.65 + rng() * 0.35;
    haloColors[i * 3] = lum * (temp > 0.72 ? 1.0 : temp > 0.4 ? 0.95 : 0.78);
    haloColors[i * 3 + 1] = lum * (temp > 0.72 ? 0.85 : 0.93);
    haloColors[i * 3 + 2] = lum * (temp > 0.72 ? 0.68 : 1.0);
  }

  return {
    positions,
    colors,
    sizes,
    phases,
    nebulaPositions,
    nebulaColors,
    dustPositions,
    haloPositions,
    haloColors,
    starCount,
    nebulaCount,
    dustCount,
    haloCount,
  };
}

export function generateUniverseCosmicWebData(spec: Universe3DSpec, seed = 108): UniverseCosmicWebData {
  const rng = createSeededRandom(seed);
  const clusterCount = clamp(Math.round(spec.clusterCount || 9), 4, 16);
  const galaxyCount = clamp(Math.round(spec.galaxyCount || 360), 40, 480);
  const palette = ['#93c5fd', '#fde68a', '#f8fafc', '#c4b5fd', '#67e8f9', '#fdba74'];

  const clusters: UniverseClusterNode[] = [];
  for (let i = 0; i < clusterCount; i++) {
    const ang = (i / clusterCount) * Math.PI * 2 + (rng() - 0.5) * 0.55;
    const elev = (rng() - 0.5) * 1.15;
    const dist = i === 0 ? 0.35 : 2.3 + rng() * 3.4;
    clusters.push({
      x: Math.cos(ang) * Math.cos(elev) * dist,
      y: Math.sin(elev) * dist * 0.72,
      z: Math.sin(ang) * Math.cos(elev) * dist,
      radius: 0.85 + rng() * 0.95,
      color: i % 3 === 0 ? '#93c5fd' : i % 3 === 1 ? '#fde68a' : '#c4b5fd',
    });
  }

  const pairs: Array<[number, number]> = [];
  for (let i = 0; i < clusters.length; i++) {
    const dists = clusters
      .map((c, j) => ({
        j,
        d: Math.hypot(c.x - clusters[i].x, c.y - clusters[i].y, c.z - clusters[i].z),
      }))
      .filter((o) => o.j !== i)
      .sort((a, b) => a.d - b.d)
      .slice(0, 3);
    for (const item of dists) {
      const a = Math.min(i, item.j);
      const b = Math.max(i, item.j);
      if (!pairs.some(([pa, pb]) => pa === a && pb === b)) {
        pairs.push([a, b]);
      }
    }
  }

  const galaxies: UniverseGalaxyInstance[] = [];
  const filPts: number[] = [];
  const filCols: number[] = [];
  const accentRgb = hexToRgb01(spec.accentColor || '#60a5fa');

  if (spec.showFilaments) {
    for (const [ia, ib] of pairs) {
      const ca = clusters[ia];
      const cb = clusters[ib];
      // 4 slightly curved segments per filament bridge for organic cosmic web feel
      const mx = (ca.x + cb.x) * 0.5 + (rng() - 0.5) * 0.55;
      const my = (ca.y + cb.y) * 0.5 + (rng() - 0.5) * 0.45;
      const mz = (ca.z + cb.z) * 0.5 + (rng() - 0.5) * 0.55;
      const steps = 4;
      for (let s = 0; s < steps; s++) {
        const t0 = s / steps;
        const t1 = (s + 1) / steps;
        const x0 = (1 - t0) * (1 - t0) * ca.x + 2 * (1 - t0) * t0 * mx + t0 * t0 * cb.x;
        const y0 = (1 - t0) * (1 - t0) * ca.y + 2 * (1 - t0) * t0 * my + t0 * t0 * cb.y;
        const z0 = (1 - t0) * (1 - t0) * ca.z + 2 * (1 - t0) * t0 * mz + t0 * t0 * cb.z;
        const x1 = (1 - t1) * (1 - t1) * ca.x + 2 * (1 - t1) * t1 * mx + t1 * t1 * cb.x;
        const y1 = (1 - t1) * (1 - t1) * ca.y + 2 * (1 - t1) * t1 * my + t1 * t1 * cb.y;
        const z1 = (1 - t1) * (1 - t1) * ca.z + 2 * (1 - t1) * t1 * mz + t1 * t1 * cb.z;
        filPts.push(x0, y0, z0, x1, y1, z1);
        const w0 = 0.45 + 0.55 * Math.abs(t0 - 0.5) * 2;
        const w1 = 0.45 + 0.55 * Math.abs(t1 - 0.5) * 2;
        filCols.push(
          accentRgb[0] * w0,
          accentRgb[1] * w0 * 0.85,
          accentRgb[2] * (0.75 + w0 * 0.25),
          accentRgb[0] * w1,
          accentRgb[1] * w1 * 0.85,
          accentRgb[2] * (0.75 + w1 * 0.25)
        );
      }
    }
  }

  for (let i = 0; i < galaxyCount; i++) {
    const onFilament = pairs.length > 0 && rng() < 0.44;
    let gx = 0;
    let gy = 0;
    let gz = 0;
    let cIdx = 0;

    if (onFilament) {
      const [ia, ib] = pairs[Math.floor(rng() * pairs.length)];
      const t = rng();
      const ca = clusters[ia];
      const cb = clusters[ib];
      cIdx = t < 0.5 ? ia : ib;
      const spread = 0.52;
      gx = ca.x + (cb.x - ca.x) * t + (rng() - 0.5) * spread;
      gy = ca.y + (cb.y - ca.y) * t + (rng() - 0.5) * spread;
      gz = ca.z + (cb.z - ca.z) * t + (rng() - 0.5) * spread;
    } else {
      cIdx = i % clusters.length;
      const c = clusters[cIdx];
      const r = Math.pow(rng(), 1.32) * c.radius * 1.45;
      const theta = rng() * Math.PI * 2;
      const phi = Math.acos(2 * rng() - 1);
      gx = c.x + Math.sin(phi) * Math.cos(theta) * r;
      gy = c.y + Math.cos(phi) * r * 0.82;
      gz = c.z + Math.sin(phi) * Math.sin(theta) * r;
    }

    galaxies.push({
      x: gx,
      y: gy,
      z: gz,
      clusterIdx: cIdx,
      scale: 0.42 + rng() * 0.92,
      rotX: rng() * Math.PI,
      rotY: rng() * Math.PI * 2,
      rotZ: rng() * Math.PI,
      color: palette[Math.floor(rng() * palette.length)],
      spinSpeed: 0.25 + rng() * 0.85,
    });
  }

  const bgCount = spec.showBackgroundStars ? 1200 : 0;
  const bgStarPositions = new Float32Array(bgCount * 3);
  const bgStarColors = new Float32Array(bgCount * 3);
  for (let i = 0; i < bgCount; i++) {
    const r = 18 + rng() * 26;
    const theta = rng() * Math.PI * 2;
    const phi = Math.acos(2 * rng() - 1);
    bgStarPositions[i * 3] = Math.sin(phi) * Math.cos(theta) * r;
    bgStarPositions[i * 3 + 1] = Math.cos(phi) * r;
    bgStarPositions[i * 3 + 2] = Math.sin(phi) * Math.sin(theta) * r;
    const temp = rng();
    const lum = 0.55 + rng() * 0.45;
    bgStarColors[i * 3] = lum * (temp > 0.7 ? 1.0 : 0.82);
    bgStarColors[i * 3 + 1] = lum * (temp > 0.7 ? 0.88 : 0.94);
    bgStarColors[i * 3 + 2] = lum * (temp > 0.7 ? 0.72 : 1.0);
  }

  return {
    clusters,
    galaxies,
    filamentSegments: new Float32Array(filPts),
    filamentColors: new Float32Array(filCols),
    bgStarPositions,
    bgStarColors,
  };
}

function estimatePartMass(type: Model3DPrimitiveKind, size: number[], scale: [number, number, number]): number {
  const s = size.length ? size : [1, 1, 1];
  let vol = 1;
  if (type === 'box' || type === 'plane') {
    vol = (s[0] ?? 1) * (s[1] ?? 1) * (s[2] ?? 1);
  } else if (type === 'sphere' || type === 'icosahedron' || type === 'octahedron' || type === 'dodecahedron') {
    const r = s[0] ?? 0.6;
    vol = (4 / 3) * Math.PI * r * r * r;
  } else if (type === 'cylinder' || type === 'capsule') {
    const r = ((s[0] ?? 0.4) + (s[1] ?? s[0] ?? 0.4)) / 2;
    const h = s[2] ?? 1.2;
    vol = Math.PI * r * r * h;
  } else if (type === 'cone') {
    const r = s[0] ?? 0.6;
    const h = s[1] ?? 1.2;
    vol = (1 / 3) * Math.PI * r * r * h;
  } else if (type === 'torus' || type === 'torusKnot') {
    const R = s[0] ?? 0.8;
    const r = s[1] ?? 0.22;
    vol = 2 * Math.PI * Math.PI * R * r * r;
  } else if (type === 'extrude') {
    vol = (s[0] ?? 1) * (s[1] ?? 1) * (s[2] ?? 0.35);
  }
  const scaled = Math.abs(vol * scale[0] * scale[1] * scale[2]);
  return Math.max(0.25, Number((scaled * 2.4).toFixed(2)));
}

function estimateHalfExtents(part: Model3DPart): [number, number, number] {
  const s = part.size;
  const sc = part.scale;
  switch (part.type) {
    case 'box':
    case 'plane':
    case 'extrude':
      return [
        Math.abs(((s[0] ?? 1) * sc[0]) / 2),
        Math.abs(((s[1] ?? 1) * sc[1]) / 2),
        Math.abs(((s[2] ?? (part.type === 'extrude' ? 0.35 : 1)) * sc[2]) / 2),
      ];
    case 'cylinder':
    case 'capsule': {
      const r = Math.max(s[0] ?? 0.4, s[1] ?? 0.4);
      const h = s[2] ?? 1.2;
      return [Math.abs(r * sc[0]), Math.abs((h / 2) * sc[1]), Math.abs(r * sc[2])];
    }
    case 'cone': {
      const r = s[0] ?? 0.6;
      const h = s[1] ?? 1.2;
      return [Math.abs(r * sc[0]), Math.abs((h / 2) * sc[1]), Math.abs(r * sc[2])];
    }
    case 'torus':
    case 'torusKnot': {
      const outer = (s[0] ?? 0.8) + (s[1] ?? 0.22);
      return [Math.abs(outer * sc[0]), Math.abs(outer * sc[1]), Math.abs((s[1] ?? 0.25) * sc[2])];
    }
    default: {
      const r = s[0] ?? 0.7;
      return [Math.abs(r * sc[0]), Math.abs(r * sc[1]), Math.abs(r * sc[2])];
    }
  }
}

export function buildPreset3DParts(preset: string): Model3DPart[] {
  const p = preset.toLowerCase();
  if (/chair|ghế|furniture|nội thất/.test(p)) {
    return [
      { id: 'seat', label: 'Đệm ngồi', type: 'box', position: [0, 0.9, 0], rotation: [0, 0, 0], scale: [1, 1, 1], size: [1.3, 0.14, 1.25], color: '#334155', metalness: 0.15, roughness: 0.65, opacity: 1, emissive: '#000000', emissiveIntensity: 0, mass: 3.2, velocity: [0, 0, 0] },
      { id: 'back', label: 'Tựa lưng', type: 'box', position: [0, 1.55, -0.55], rotation: [-0.08, 0, 0], scale: [1, 1, 1], size: [1.26, 1.15, 0.12], color: '#475569', metalness: 0.15, roughness: 0.6, opacity: 1, emissive: '#000000', emissiveIntensity: 0, mass: 2.8, velocity: [0, 0, 0] },
      { id: 'leg-fl', label: 'Chân trước trái', type: 'cylinder', position: [-0.52, 0.45, 0.48], rotation: [0, 0, 0], scale: [1, 1, 1], size: [0.05, 0.04, 0.9], color: '#94a3b8', metalness: 0.85, roughness: 0.25, opacity: 1, emissive: '#000000', emissiveIntensity: 0, mass: 0.9, velocity: [0, 0, 0] },
      { id: 'leg-fr', label: 'Chân trước phải', type: 'cylinder', position: [0.52, 0.45, 0.48], rotation: [0, 0, 0], scale: [1, 1, 1], size: [0.05, 0.04, 0.9], color: '#94a3b8', metalness: 0.85, roughness: 0.25, opacity: 1, emissive: '#000000', emissiveIntensity: 0, mass: 0.9, velocity: [0, 0, 0] },
      { id: 'leg-bl', label: 'Chân sau trái', type: 'cylinder', position: [-0.52, 0.45, -0.48], rotation: [0, 0, 0], scale: [1, 1, 1], size: [0.05, 0.04, 0.9], color: '#94a3b8', metalness: 0.85, roughness: 0.25, opacity: 1, emissive: '#000000', emissiveIntensity: 0, mass: 0.9, velocity: [0, 0, 0] },
      { id: 'leg-br', label: 'Chân sau phải', type: 'cylinder', position: [0.52, 0.45, -0.48], rotation: [0, 0, 0], scale: [1, 1, 1], size: [0.05, 0.04, 0.9], color: '#94a3b8', metalness: 0.85, roughness: 0.25, opacity: 1, emissive: '#000000', emissiveIntensity: 0, mass: 0.9, velocity: [0, 0, 0] },
    ];
  }

  if (/house|nhà|villa|building|kiến trúc|architecture/.test(p)) {
    return [
      { id: 'plinth', label: 'Nền móng', type: 'box', position: [0, 0.12, 0], rotation: [0, 0, 0], scale: [1, 1, 1], size: [4.2, 0.24, 3.2], color: '#334155', metalness: 0.1, roughness: 0.85, opacity: 1, emissive: '#000000', emissiveIntensity: 0, mass: 12, velocity: [0, 0, 0] },
      { id: 'main-block', label: 'Khối nhà chính', type: 'box', position: [-0.35, 1.15, 0], rotation: [0, 0, 0], scale: [1, 1, 1], size: [2.8, 1.8, 2.3], color: '#e2e8f0', metalness: 0.05, roughness: 0.72, opacity: 1, emissive: '#000000', emissiveIntensity: 0, mass: 18, velocity: [0, 0, 0] },
      { id: 'glass-wing', label: 'Mặt kính hiện đại', type: 'box', position: [1.15, 1.05, 0.15], rotation: [0, 0, 0], scale: [1, 1, 1], size: [0.95, 1.6, 1.85], color: '#38bdf8', metalness: 0.2, roughness: 0.12, opacity: 0.52, emissive: '#0284c7', emissiveIntensity: 0.15, mass: 4.5, velocity: [0, 0, 0] },
      { id: 'roof', label: 'Mái nghiêng', type: 'box', position: [-0.1, 2.15, 0], rotation: [0, 0, -0.09], scale: [1, 1, 1], size: [3.8, 0.18, 2.7], color: '#1e293b', metalness: 0.45, roughness: 0.4, opacity: 1, emissive: '#000000', emissiveIntensity: 0, mass: 7.4, velocity: [0, 0, 0] },
      { id: 'pillar', label: 'Cột đỡ hiên', type: 'cylinder', position: [1.52, 1.12, 0.95], rotation: [0, 0, 0], scale: [1, 1, 1], size: [0.08, 0.08, 1.95], color: '#94a3b8', metalness: 0.85, roughness: 0.25, opacity: 1, emissive: '#000000', emissiveIntensity: 0, mass: 2.1, velocity: [0, 0, 0] },
    ];
  }

  // Default mechanical / product design composite assembly
  return [
    { id: 'chassis', label: 'Thân máy chính', type: 'box', position: [0, 0.75, 0], rotation: [0, 0, 0], scale: [1, 1, 1], size: [2.2, 0.7, 1.4], color: '#334155', metalness: 0.72, roughness: 0.28, opacity: 1, emissive: '#000000', emissiveIntensity: 0, mass: 6.4, velocity: [0.8, 0, 0] },
    { id: 'core', label: 'Lõi động cơ', type: 'cylinder', position: [0, 1.2, 0], rotation: [0, 0, Math.PI / 2], scale: [1, 1, 1], size: [0.42, 0.42, 1.6], color: '#3b82f6', metalness: 0.88, roughness: 0.18, opacity: 1, emissive: '#1d4ed8', emissiveIntensity: 0.25, mass: 4.1, velocity: [0, 0.35, 0] },
    { id: 'ring', label: 'Vành truyền động', type: 'torus', position: [0, 1.2, 0], rotation: [0, Math.PI / 2, 0], scale: [1, 1, 1], size: [0.68, 0.09], color: '#e2e8f0', metalness: 0.92, roughness: 0.15, opacity: 1, emissive: '#000000', emissiveIntensity: 0, mass: 1.9, velocity: [0, 0.4, 0.6] },
    { id: 'lens', label: 'Vỏ kính quang học', type: 'sphere', position: [0.95, 1.2, 0], rotation: [0, 0, 0], scale: [1, 1, 1], size: [0.34], color: '#38bdf8', metalness: 0.15, roughness: 0.08, opacity: 0.58, emissive: '#0284c7', emissiveIntensity: 0.2, mass: 0.85, velocity: [1.1, 0.15, 0] },
    { id: 'stand', label: 'Chân đế', type: 'cylinder', position: [0, 0.22, 0], rotation: [0, 0, 0], scale: [1, 1, 1], size: [0.75, 0.95, 0.44], color: '#1e293b', metalness: 0.5, roughness: 0.55, opacity: 1, emissive: '#000000', emissiveIntensity: 0, mass: 5.5, velocity: [0, 0, 0] },
  ];
}

export function parseModel3DPayload(raw: string): Model3DSpec {
  const trimmed = String(raw || '').trim();
  let parsed: any = null;

  try {
    parsed = JSON.parse(trimmed);
  } catch {
    const firstBrace = trimmed.indexOf('{');
    const lastBrace = trimmed.lastIndexOf('}');
    if (firstBrace !== -1 && lastBrace > firstBrace) {
      try {
        parsed = JSON.parse(trimmed.slice(firstBrace, lastBrace + 1));
      } catch {
        parsed = null;
      }
    }
  }

  if (!parsed || typeof parsed !== 'object') {
    const cosmicOrNation = detectCosmicOrNationScene(trimmed);
    if (cosmicOrNation) {
      return {
        title: cosmicOrNation.spec.title || 'Mô hình 3D tương tác',
        subtitle: cosmicOrNation.spec.subtitle,
        category: cosmicOrNation.category,
        parts: [],
        galaxy3d: cosmicOrNation.spec.galaxy3d,
        universe3d: cosmicOrNation.spec.universe3d,
        nation3d: cosmicOrNation.spec.nation3d,
        showFloor: false,
        float: false,
        autoRotate: true,
      };
    }

    const looks5d = /\b(5d|penteract|5-?cube|hypercube\s*5|hexateron|5-?simplex|5-?orthoplex|pentacross|demipenteract|5torus|chiều\s*(?:thứ\s*)?5|5\s*chiều)\b/i.test(trimmed);
    if (looks5d) {
      const shape = normalize5DShape(trimmed);
      return {
        title: `Mô hình 5D (${shape})`,
        category: 'shape_5d',
        parts: [],
        model5d: {
          shape,
          size: 0.85,
          distance5d: 4.8,
          distance4d: 4.2,
          xwAngle: 0.4,
          ywAngle: 0.25,
          xvAngle: 0.35,
          wvAngle: 0.3,
          edgeColor: '#a78bfa',
          vertexColor: '#f8fafc',
        },
        showFloor: false,
        autoRotate: true,
      };
    }

    const looks4d = /\b(4d|tesseract|hypercube|16-?cell|5-?cell|duoprism|chiều\s*(?:thứ\s*)?4|4\s*chiều)\b/i.test(trimmed);
    if (looks4d) {
      const shape = normalize4DShape(trimmed);
      return {
        title: `Mô hình 4D (${shape})`,
        category: 'shape_4d',
        parts: [],
        model4d: {
          shape,
          size: 0.9,
          distance4d: 3.8,
          xwAngle: 0.45,
          ywAngle: 0.35,
          zwAngle: 0.2,
          edgeColor: '#38bdf8',
          vertexColor: '#f8fafc',
        },
        showFloor: false,
        autoRotate: true,
      };
    }

    return {
      title: trimmed.slice(0, 60) || 'Mô hình thiết kế 3D',
      category: 'design_3d',
      parts: buildPreset3DParts(trimmed),
      showFloor: true,
      autoRotate: false,
    };
  }

  const rawCat = String(parsed.category || parsed.type || '').toLowerCase();
  const shapeStr = String(parsed.shape || parsed.shape5d || parsed.shape4d || '');
  const isGalaxy =
    Boolean(parsed.galaxy3d) ||
    rawCat.includes('galaxy') ||
    rawCat.includes('milky') ||
    rawCat.includes('ngan_ha');
  const isUniverse =
    !isGalaxy &&
    (Boolean(parsed.universe3d) || rawCat.includes('universe') || rawCat.includes('cosmos') || rawCat.includes('vu_tru'));
  const isNation =
    !isGalaxy &&
    !isUniverse &&
    (Boolean(parsed.nation3d) || rawCat.includes('nation') || rawCat.includes('country') || rawCat.includes('quoc_gia') || rawCat.includes('globe'));
  const is5d =
    !isGalaxy &&
    !isUniverse &&
    !isNation &&
    (Boolean(parsed.model5d) ||
      rawCat.includes('5d') ||
      /penteract|5orthoplex|5simplex|hexateron|pentacross|demipenteract|5torus|5_cube|5cube/i.test(shapeStr));
  const is4d =
    !isGalaxy &&
    !isUniverse &&
    !isNation &&
    !is5d &&
    (Boolean(parsed.model4d) ||
      rawCat.includes('4d') ||
      /tesseract|hypercube|16cell|5cell|duoprism|clifford_torus/i.test(shapeStr));

  const category: Model3DSpec['category'] = isGalaxy
    ? 'galaxy_3d'
    : isUniverse
    ? 'universe_3d'
    : isNation
    ? 'nation_3d'
    : is5d
    ? 'shape_5d'
    : is4d
    ? 'shape_4d'
    : rawCat.includes('image')
    ? 'image_3d'
    : rawCat.includes('arch')
    ? 'architecture_3d'
    : rawCat.includes('design')
    ? 'design_3d'
    : 'object_3d';

  const rawParts = Array.isArray(parsed.parts)
    ? parsed.parts
    : Array.isArray(parsed.objects)
    ? parsed.objects
    : Array.isArray(parsed.meshes)
    ? parsed.meshes
    : [];

  const parts: Model3DPart[] = rawParts.map((item: any, idx: number) => {
    const kind = normalizePrimitiveKind(item?.type || item?.geometry || item?.shape);
    const size = Array.isArray(item?.size)
      ? item.size.map((n: any) => (Number.isFinite(Number(n)) ? Number(n) : 1))
      : Array.isArray(item?.args)
      ? item.args.map((n: any) => (Number.isFinite(Number(n)) ? Number(n) : 1))
      : [
          Number(item?.width ?? item?.radius ?? 1),
          Number(item?.height ?? item?.tube ?? 1),
          Number(item?.depth ?? 1),
        ];
    const scale = toVec3(item?.scale, [1, 1, 1]);
    const mass = Number.isFinite(Number(item?.mass))
      ? Math.max(0.05, Number(item.mass))
      : estimatePartMass(kind, size, scale);

    const partLabel = String(item?.label || item?.name || `Khối ${idx + 1}`);
    const rawMat = item?.material ?? item?.texture ?? item?.surface;
    const explicitMat = rawMat ? normalizeMaterialPreset(String(rawMat)) : 'auto';
    const resolvedPartMat = explicitMat !== 'auto' ? explicitMat : inferMaterialFromLabel(partLabel) ?? 'auto';

    return {
      id: String(item?.id || `part-${idx + 1}`),
      label: partLabel,
      type: kind,
      position: toVec3(item?.position, [0, 0, 0]),
      rotation: toVec3(item?.rotation, [0, 0, 0]),
      scale,
      size,
      points2d: Array.isArray(item?.points2d) ? item.points2d : undefined,
      curvePoints: Array.isArray(item?.curvePoints) ? item.curvePoints : undefined,
      color: typeof item?.color === 'string' && item.color.trim() ? item.color.trim() : DEFAULT_PALETTE[idx % DEFAULT_PALETTE.length],
      material: resolvedPartMat,
      metalness: clamp(Number.isFinite(Number(item?.metalness)) ? Number(item.metalness) : 0.35, 0, 1),
      roughness: clamp(Number.isFinite(Number(item?.roughness)) ? Number(item.roughness) : 0.45, 0, 1),
      opacity: clamp(Number.isFinite(Number(item?.opacity)) ? Number(item.opacity) : 1, 0.05, 1),
      emissive: typeof item?.emissive === 'string' ? item.emissive : '#000000',
      emissiveIntensity: clamp(Number.isFinite(Number(item?.emissiveIntensity)) ? Number(item.emissiveIntensity) : 0, 0, 3),
      mass,
      velocity: toVec3(item?.velocity, [0, 0, 0]),
    };
  });

  const model4d: Model4DSpec | undefined = is4d
    ? {
        shape: normalize4DShape(parsed.model4d?.shape || parsed.shape || parsed.shape4d || parsed.title),
        size: clamp(Number(parsed.model4d?.size ?? parsed.size ?? 1.35) || 1.35, 0.4, 3.5),
        distance4d: clamp(Number(parsed.model4d?.distance4d ?? parsed.distance4d ?? 2.8) || 2.8, 1.8, 6),
        xwAngle: Number(parsed.model4d?.xwAngle ?? 0.45) || 0,
        ywAngle: Number(parsed.model4d?.ywAngle ?? 0.35) || 0,
        zwAngle: Number(parsed.model4d?.zwAngle ?? 0.2) || 0,
        edgeColor: typeof parsed.model4d?.edgeColor === 'string' ? parsed.model4d.edgeColor : '#38bdf8',
        vertexColor: typeof parsed.model4d?.vertexColor === 'string' ? parsed.model4d.vertexColor : '#f8fafc',
      }
    : undefined;

  const model5d: Model5DSpec | undefined = is5d
    ? {
        shape: normalize5DShape(parsed.model5d?.shape || parsed.shape || parsed.shape5d || parsed.title),
        size: clamp(Number(parsed.model5d?.size ?? parsed.size ?? 1.35) || 1.35, 0.4, 3.5),
        distance5d: clamp(Number(parsed.model5d?.distance5d ?? parsed.distance5d ?? 3.4) || 3.4, 2.0, 6.5),
        distance4d: clamp(Number(parsed.model5d?.distance4d ?? parsed.distance4d ?? 3.1) || 3.1, 2.0, 6.0),
        xwAngle: Number(parsed.model5d?.xwAngle ?? 0.4) || 0,
        ywAngle: Number(parsed.model5d?.ywAngle ?? 0.25) || 0,
        xvAngle: Number(parsed.model5d?.xvAngle ?? 0.35) || 0,
        wvAngle: Number(parsed.model5d?.wvAngle ?? 0.3) || 0,
        edgeColor: typeof parsed.model5d?.edgeColor === 'string' ? parsed.model5d.edgeColor : '#a78bfa',
        vertexColor: typeof parsed.model5d?.vertexColor === 'string' ? parsed.model5d.vertexColor : '#f8fafc',
      }
    : undefined;

  const galaxy3d: Galaxy3DSpec | undefined = isGalaxy
    ? {
        variant: normalizeGalaxyVariant(parsed.galaxy3d?.variant || parsed.variant || parsed.title),
        starCount: clamp(Number(parsed.galaxy3d?.starCount ?? 11000) || 11000, 800, 14000),
        arms: clamp(Math.round(Number(parsed.galaxy3d?.arms ?? 4) || 4), 2, 6),
        radius: clamp(Number(parsed.galaxy3d?.radius ?? 6.2) || 6.2, 2.5, 10),
        spin: clamp(Number(parsed.galaxy3d?.spin ?? 1.55) || 1.55, 0.2, 3.2),
        rotationSpeed: clamp(Number(parsed.galaxy3d?.rotationSpeed ?? 0.28) || 0.28, 0, 1.5),
        coreColor: typeof parsed.galaxy3d?.coreColor === 'string' ? parsed.galaxy3d.coreColor : '#fff4d4',
        innerColor: typeof parsed.galaxy3d?.innerColor === 'string' ? parsed.galaxy3d.innerColor : '#7dd3fc',
        outerColor: typeof parsed.galaxy3d?.outerColor === 'string' ? parsed.galaxy3d.outerColor : '#818cf8',
        showDustLanes: parsed.galaxy3d?.showDustLanes !== false,
        showSolarMarker: parsed.galaxy3d?.showSolarMarker !== false,
      }
    : undefined;

  const universe3d: Universe3DSpec | undefined = isUniverse
    ? {
        galaxyCount: clamp(Math.round(Number(parsed.universe3d?.galaxyCount ?? 380) || 380), 40, 480),
        clusterCount: clamp(Math.round(Number(parsed.universe3d?.clusterCount ?? 9) || 9), 4, 16),
        expansionScale: clamp(Number(parsed.universe3d?.expansionScale ?? 1.0) || 1.0, 0.5, 2.2),
        cosmicAgeGyr: clamp(Number(parsed.universe3d?.cosmicAgeGyr ?? 13.8) || 13.8, 0.5, 20),
        showFilaments: parsed.universe3d?.showFilaments !== false,
        showBackgroundStars: parsed.universe3d?.showBackgroundStars !== false,
        accentColor: typeof parsed.universe3d?.accentColor === 'string' ? parsed.universe3d.accentColor : '#60a5fa',
      }
    : undefined;

  const nationKeyResolved = isNation
    ? normalizeNationKey(parsed.nation3d?.countryKey || parsed.countryKey || parsed.nation3d?.countryName || parsed.title)
    : 'vietnam';
  const nationPreset = isNation
    ? getNationPresetData(nationKeyResolved, parsed.nation3d?.countryName || parsed.title)
    : undefined;
  const nation3d: Nation3DSpec | undefined = isNation && nationPreset
    ? {
        countryKey: nationKeyResolved,
        countryName: String(parsed.nation3d?.countryName || nationPreset.displayName),
        viewStyle:
          parsed.nation3d?.viewStyle === 'globe' || parsed.viewStyle === 'globe' || nationKeyResolved === 'world'
            ? 'globe'
            : 'diorama',
        elevationScale: clamp(Number(parsed.nation3d?.elevationScale ?? 1.0) || 1.0, 0.3, 2.5),
        cityDensity: clamp(Number(parsed.nation3d?.cityDensity ?? 1.0) || 1.0, 0.2, 1.8),
        showRoutes: parsed.nation3d?.showRoutes !== false,
        showOcean: parsed.nation3d?.showOcean !== false,
        primaryColor: typeof parsed.nation3d?.primaryColor === 'string' ? parsed.nation3d.primaryColor : nationPreset.primaryColor,
        terrainColor: typeof parsed.nation3d?.terrainColor === 'string' ? parsed.nation3d.terrainColor : nationPreset.terrainColor,
        oceanColor: typeof parsed.nation3d?.oceanColor === 'string' ? parsed.nation3d.oceanColor : nationPreset.oceanColor,
      }
    : undefined;

  const finalParts =
    parts.length > 0
      ? parts
      : isGalaxy || isUniverse || isNation || is4d || is5d || category === 'image_3d'
      ? []
      : buildPreset3DParts(String(parsed.preset || parsed.title || ''));

  const specMat = parsed.material ? normalizeMaterialPreset(String(parsed.material)) : 'auto';
  const rawRecon = String(parsed.reconMode || parsed.reconstruction || parsed.mode || '').toLowerCase();
  const reconMode: Model3DSpec['reconMode'] =
    rawRecon === 'lathe' || rawRecon === 'revolve' || rawRecon === '360'
      ? 'lathe'
      : rawRecon === 'relief' || rawRecon === 'heightmap'
      ? 'relief'
      : rawRecon === 'cad' || rawRecon === 'parts'
      ? 'cad'
      : category === 'image_3d'
      ? 'volumetric'
      : undefined;
  const parsedDepth = Number(parsed.depth ?? parsed.depthScale ?? parsed.thickness);

  return {
    title: String(
      parsed.title ||
        (isGalaxy
          ? 'Dải Ngân Hà (Milky Way)'
          : isUniverse
          ? 'Mô phỏng Vũ trụ & Mạng lưới Thiên hà'
          : isNation && nationPreset
          ? nationPreset.displayName
          : is5d
          ? `Mô hình 5D (${model5d?.shape})`
          : is4d
          ? `Mô hình 4D (${model4d?.shape})`
          : 'Mô hình 3D tương tác')
    ),
    subtitle: typeof parsed.subtitle === 'string' ? parsed.subtitle : nationPreset?.subtitle,
    category,
    parts: finalParts,
    model4d,
    model5d,
    galaxy3d,
    universe3d,
    nation3d,
    imageSource: typeof parsed.image === 'string' ? parsed.image : typeof parsed.imageSource === 'string' ? parsed.imageSource : undefined,
    reconMode,
    depthScale: Number.isFinite(parsedDepth) && parsedDepth > 0.05 ? clamp(parsedDepth, 0.15, 2.2) : undefined,
    material: specMat,
    wireframe: Boolean(parsed.wireframe),
    showFloor: parsed.showFloor !== undefined ? Boolean(parsed.showFloor) : false,
    float: parsed.float !== undefined ? Boolean(parsed.float) : !(isGalaxy || isUniverse || isNation),
    autoRotate:
      parsed.autoRotate !== undefined
        ? Boolean(parsed.autoRotate)
        : isGalaxy || isUniverse || isNation || is4d || is5d || category === 'image_3d',
  };
}

export function generate4DPolytopeFrame(
  spec: Model4DSpec,
  angles: { xw: number; yw: number; zw: number }
): Polytope4DFrame {
  const verts4: [number, number, number, number][] = [];
  const edges: [number, number][] = [];

  if (spec.shape === '16cell') {
    const r = spec.size;
    verts4.push(
      [r, 0, 0, 0], [-r, 0, 0, 0],
      [0, r, 0, 0], [0, -r, 0, 0],
      [0, 0, r, 0], [0, 0, -r, 0],
      [0, 0, 0, r], [0, 0, 0, -r]
    );
    for (let i = 0; i < verts4.length; i++) {
      for (let j = i + 1; j < verts4.length; j++) {
        // Connect all non-antipodal vertices
        const dot =
          verts4[i][0] * verts4[j][0] +
          verts4[i][1] * verts4[j][1] +
          verts4[i][2] * verts4[j][2] +
          verts4[i][3] * verts4[j][3];
        if (dot === 0) edges.push([i, j]);
      }
    }
  } else if (spec.shape === '5cell') {
    const s = spec.size * 0.85;
    verts4.push(
      [s, s, s, -s / Math.sqrt(5)],
      [s, -s, -s, -s / Math.sqrt(5)],
      [-s, s, -s, -s / Math.sqrt(5)],
      [-s, -s, s, -s / Math.sqrt(5)],
      [0, 0, 0, (4 * s) / Math.sqrt(5)]
    );
    for (let i = 0; i < 5; i++) {
      for (let j = i + 1; j < 5; j++) edges.push([i, j]);
    }
  } else if (spec.shape === 'duoprism') {
    const n1 = 6;
    const n2 = 6;
    const r1 = spec.size * 0.85;
    const r2 = spec.size * 0.85;
    for (let i = 0; i < n1; i++) {
      const a = (i / n1) * Math.PI * 2;
      for (let j = 0; j < n2; j++) {
        const b = (j / n2) * Math.PI * 2;
        verts4.push([r1 * Math.cos(a), r1 * Math.sin(a), r2 * Math.cos(b), r2 * Math.sin(b)]);
      }
    }
    for (let i = 0; i < n1; i++) {
      for (let j = 0; j < n2; j++) {
        const idx = i * n2 + j;
        const nextJ = i * n2 + ((j + 1) % n2);
        const nextI = ((i + 1) % n1) * n2 + j;
        edges.push([idx, nextJ], [idx, nextI]);
      }
    }
  } else if (spec.shape === 'clifford_torus') {
    const n1 = 12;
    const n2 = 12;
    const r = spec.size * 0.9;
    for (let i = 0; i < n1; i++) {
      const u = (i / n1) * Math.PI * 2;
      for (let j = 0; j < n2; j++) {
        const v = (j / n2) * Math.PI * 2;
        verts4.push([r * Math.cos(u), r * Math.sin(u), r * Math.cos(v), r * Math.sin(v)]);
      }
    }
    for (let i = 0; i < n1; i++) {
      for (let j = 0; j < n2; j++) {
        const idx = i * n2 + j;
        edges.push([idx, i * n2 + ((j + 1) % n2)], [idx, ((i + 1) % n1) * n2 + j]);
      }
    }
  } else {
    // 4D Tesseract (Hypercube): 16 vertices, 32 edges
    const h = spec.size * 0.72;
    for (let mask = 0; mask < 16; mask++) {
      verts4.push([
        mask & 1 ? h : -h,
        mask & 2 ? h : -h,
        mask & 4 ? h : -h,
        mask & 8 ? h : -h,
      ]);
    }
    for (let a = 0; a < 16; a++) {
      for (let bit = 0; bit < 4; bit++) {
        const b = a ^ (1 << bit);
        if (a < b) edges.push([a, b]);
      }
    }
  }

  // Generate 2D triangle faces for Solid rendering mode on 4D polytopes
  const faces: [number, number, number][] = [];
  if (spec.shape === 'tesseract') {
    for (let a = 0; a < 16; a++) {
      for (let b1 = 0; b1 < 4; b1++) {
        for (let b2 = b1 + 1; b2 < 4; b2++) {
          const v00 = a;
          const v10 = a ^ (1 << b1);
          const v01 = a ^ (1 << b2);
          const v11 = a ^ (1 << b1) ^ (1 << b2);
          if (v00 < v10 && v00 < v01 && v00 < v11) {
            faces.push([v00, v10, v11], [v00, v11, v01]);
          }
        }
      }
    }
  } else if (spec.shape === '5cell') {
    for (let i = 0; i < 5; i++) {
      for (let j = i + 1; j < 5; j++) {
        for (let k = j + 1; k < 5; k++) {
          faces.push([i, j, k]);
        }
      }
    }
  } else if (spec.shape === '16cell') {
    for (let i = 0; i < 8; i++) {
      for (let j = i + 1; j < 8; j++) {
        if ((i ^ 1) === j) continue;
        for (let k = j + 1; k < 8; k++) {
          if ((i ^ 1) === k || (j ^ 1) === k) continue;
          faces.push([i, j, k]);
        }
      }
    }
  } else if (spec.shape === 'duoprism' || spec.shape === 'clifford_torus') {
    const n1 = spec.shape === 'duoprism' ? 6 : 12;
    const n2 = spec.shape === 'duoprism' ? 6 : 12;
    for (let i = 0; i < n1; i++) {
      for (let j = 0; j < n2; j++) {
        const a = i * n2 + j;
        const b = i * n2 + ((j + 1) % n2);
        const c = ((i + 1) % n1) * n2 + j;
        const d = ((i + 1) % n1) * n2 + ((j + 1) % n2);
        faces.push([a, b, d], [a, d, c]);
      }
    }
  }

  const cx = Math.cos(angles.xw), sx = Math.sin(angles.xw);
  const cy = Math.cos(angles.yw), sy = Math.sin(angles.yw);
  const cz = Math.cos(angles.zw), sz = Math.sin(angles.zw);

  const vertices: [number, number, number][] = [];
  const wDepths: number[] = [];

  for (const [vx, vy, vz, vw] of verts4) {
    // Rotate XW
    const x1 = vx * cx - vw * sx;
    const w1 = vx * sx + vw * cx;
    // Rotate YW
    const y2 = vy * cy - w1 * sy;
    const w2 = vy * sy + w1 * cy;
    // Rotate ZW
    const z3 = vz * cz - w2 * sz;
    const w3 = vz * sz + w2 * cz;

    const denom = Math.max(1.2, spec.distance4d - w3);
    const scale = Math.min(2.2, spec.distance4d / denom);
    vertices.push([x1 * scale, y2 * scale, z3 * scale]);
    wDepths.push(w3);
  }

  return { vertices, edges, faces, wDepths };
}

export function generate5DPolytopeFrame(
  rawSpec: Partial<Model5DSpec> & { shape: Polytope5DShape },
  rawAngles?: { xw?: number; yw?: number; xv?: number; wv?: number }
): Polytope5DFrame {
  const spec = {
    shape: rawSpec.shape,
    size: rawSpec.size ?? 0.85,
    distance5d: rawSpec.distance5d ?? 4.8,
    distance4d: rawSpec.distance4d ?? 4.2,
    xwAngle: rawSpec.xwAngle ?? 0.42,
    ywAngle: rawSpec.ywAngle ?? 0.25,
    xvAngle: rawSpec.xvAngle ?? 0.36,
    wvAngle: rawSpec.wvAngle ?? 0.3,
  };
  const angles = {
    xw: rawAngles?.xw ?? spec.xwAngle,
    yw: rawAngles?.yw ?? spec.ywAngle,
    xv: rawAngles?.xv ?? spec.xvAngle,
    wv: rawAngles?.wv ?? spec.wvAngle,
  };
  const verts5: [number, number, number, number, number][] = [];
  const edges: [number, number][] = [];
  const faces: [number, number, number][] = [];

  if (spec.shape === '5orthoplex') {
    // 5-orthoplex (pentacross): 10 vertices, 40 edges
    const r = spec.size * 1.05;
    for (let axis = 0; axis < 5; axis++) {
      const pos: [number, number, number, number, number] = [0, 0, 0, 0, 0];
      const neg: [number, number, number, number, number] = [0, 0, 0, 0, 0];
      pos[axis] = r;
      neg[axis] = -r;
      verts5.push(pos, neg);
    }
    for (let i = 0; i < 10; i++) {
      for (let j = i + 1; j < 10; j++) {
        if ((i ^ 1) !== j) edges.push([i, j]);
      }
    }
    for (let i = 0; i < 10; i++) {
      for (let j = i + 1; j < 10; j++) {
        if ((i ^ 1) === j) continue;
        for (let k = j + 1; k < 10; k++) {
          if ((i ^ 1) === k || (j ^ 1) === k) continue;
          faces.push([i, j, k]);
        }
      }
    }
  } else if (spec.shape === '5simplex') {
    // 5-simplex (hexateron): 6 vertices, 15 edges, 20 triangular faces
    const s = spec.size * 0.95;
    const raw6: [number, number, number, number, number][] = [
      [1, 1, 1, 1, -1 / Math.sqrt(6)],
      [1, -1, -1, 1, -1 / Math.sqrt(6)],
      [-1, 1, -1, 1, -1 / Math.sqrt(6)],
      [-1, -1, 1, 1, -1 / Math.sqrt(6)],
      [0, 0, 0, -2, -1 / Math.sqrt(6)],
      [0, 0, 0, 0, 5 / Math.sqrt(6)],
    ];
    for (const v of raw6) {
      verts5.push([v[0] * s * 0.65, v[1] * s * 0.65, v[2] * s * 0.65, v[3] * s * 0.55, v[4] * s * 0.75]);
    }
    for (let i = 0; i < 6; i++) {
      for (let j = i + 1; j < 6; j++) {
        edges.push([i, j]);
        for (let k = j + 1; k < 6; k++) {
          faces.push([i, j, k]);
        }
      }
    }
  } else if (spec.shape === 'demipenteract') {
    // Half-penteract (16 vertices, even parity of 5-cube, 80 edges)
    const h = spec.size * 0.72;
    const evenMasks: number[] = [];
    for (let mask = 0; mask < 32; mask++) {
      let bits = 0;
      for (let b = 0; b < 5; b++) if (mask & (1 << b)) bits++;
      if (bits % 2 === 0) {
        evenMasks.push(mask);
        verts5.push([
          mask & 1 ? h : -h,
          mask & 2 ? h : -h,
          mask & 4 ? h : -h,
          mask & 8 ? h : -h,
          mask & 16 ? h : -h,
        ]);
      }
    }
    for (let i = 0; i < evenMasks.length; i++) {
      for (let j = i + 1; j < evenMasks.length; j++) {
        const diff = evenMasks[i] ^ evenMasks[j];
        let diffBits = 0;
        for (let b = 0; b < 5; b++) if (diff & (1 << b)) diffBits++;
        if (diffBits === 2) edges.push([i, j]);
      }
    }
    // Triangles of vertices mutually separated by Hamming distance 2
    const edgeSet = new Set(edges.map(([a, b]) => `${a}:${b}`));
    for (let i = 0; i < evenMasks.length; i++) {
      for (let j = i + 1; j < evenMasks.length; j++) {
        if (!edgeSet.has(`${i}:${j}`)) continue;
        for (let k = j + 1; k < evenMasks.length; k++) {
          if (edgeSet.has(`${i}:${k}`) && edgeSet.has(`${j}:${k}`)) {
            faces.push([i, j, k]);
          }
        }
      }
    }
  } else if (spec.shape === '5torus') {
    // 5D Torus embedding (S1 x S1 embedded across 5 axes)
    const n1 = 10;
    const n2 = 10;
    const r = spec.size * 0.72;
    for (let i = 0; i < n1; i++) {
      const u = (i / n1) * Math.PI * 2;
      for (let j = 0; j < n2; j++) {
        const v = (j / n2) * Math.PI * 2;
        verts5.push([
          r * Math.cos(u),
          r * Math.sin(u),
          r * Math.cos(v),
          r * Math.sin(v),
          r * 0.55 * Math.cos(u + v),
        ]);
      }
    }
    for (let i = 0; i < n1; i++) {
      for (let j = 0; j < n2; j++) {
        const a = i * n2 + j;
        const b = i * n2 + ((j + 1) % n2);
        const c = ((i + 1) % n1) * n2 + j;
        const d = ((i + 1) % n1) * n2 + ((j + 1) % n2);
        edges.push([a, b], [a, c]);
        faces.push([a, b, d], [a, d, c]);
      }
    }
  } else {
    // Penteract (5-cube): 32 vertices, 80 edges, 80 square faces (160 triangles)
    const h = spec.size * 0.62;
    for (let mask = 0; mask < 32; mask++) {
      verts5.push([
        mask & 1 ? h : -h,
        mask & 2 ? h : -h,
        mask & 4 ? h : -h,
        mask & 8 ? h : -h,
        mask & 16 ? h : -h,
      ]);
    }
    for (let a = 0; a < 32; a++) {
      for (let bit = 0; bit < 5; bit++) {
        const b = a ^ (1 << bit);
        if (a < b) edges.push([a, b]);
      }
    }
    for (let a = 0; a < 32; a++) {
      for (let b1 = 0; b1 < 5; b1++) {
        for (let b2 = b1 + 1; b2 < 5; b2++) {
          const v00 = a;
          const v10 = a ^ (1 << b1);
          const v01 = a ^ (1 << b2);
          const v11 = a ^ (1 << b1) ^ (1 << b2);
          if (v00 < v10 && v00 < v01 && v00 < v11) {
            faces.push([v00, v10, v11], [v00, v11, v01]);
          }
        }
      }
    }
  }

  const cxw = Math.cos(angles.xw), sxw = Math.sin(angles.xw);
  const cyw = Math.cos(angles.yw), syw = Math.sin(angles.yw);
  const cxv = Math.cos(angles.xv), sxv = Math.sin(angles.xv);
  const cwv = Math.cos(angles.wv), swv = Math.sin(angles.wv);

  const vertices: [number, number, number][] = [];
  const vDepths: number[] = [];
  const wDepths: number[] = [];

  for (const [vx, vy, vz, vw, vv] of verts5) {
    // 1. Rotate XW
    const x1 = vx * cxw - vw * sxw;
    const w1 = vx * sxw + vw * cxw;
    // 2. Rotate YW
    const y2 = vy * cyw - w1 * syw;
    const w2 = vy * syw + w1 * cyw;
    // 3. Rotate XV
    const x3 = x1 * cxv - vv * sxv;
    const v3 = x1 * sxv + vv * cxv;
    // 4. Rotate WV
    const w4 = w2 * cwv - v3 * swv;
    const v4 = w2 * swv + v3 * cwv;

    // Perspective 5D -> 4D
    const denom5 = Math.max(1.4, spec.distance5d - v4);
    const scale5 = Math.min(1.8, spec.distance5d / denom5);
    const x4d = x3 * scale5;
    const y4d = y2 * scale5;
    const z4d = vz * scale5;
    const w4d = w1 * scale5;

    // Perspective 4D -> 3D
    const denom4 = Math.max(1.4, spec.distance4d - w4d);
    const scale4 = Math.min(1.8, spec.distance4d / denom4);
    vertices.push([x4d * scale4, y4d * scale4, z4d * scale4]);
    vDepths.push(v4);
    wDepths.push(w4d);
  }

  return { vertices, edges, faces, vDepths, wDepths };
}

export interface ForegroundSegmentationResult {
  width: number;
  height: number;
  mask: Uint8Array;
  bounds: { minX: number; maxX: number; minY: number; maxY: number };
  foregroundRatio: number;
}

/**
 * Segments the foreground subject from a 2D RGBA buffer using alpha-channel detection
 * or multi-cluster border background color clustering + border-connected flood fill.
 */
export function segmentForegroundFromPixels(
  pixels: Uint8ClampedArray,
  imgWidth: number,
  imgHeight: number
): ForegroundSegmentationResult {
  const w = Math.max(4, Math.floor(imgWidth));
  const h = Math.max(4, Math.floor(imgHeight));
  const total = w * h;
  const mask = new Uint8Array(total);

  // 1. Check if PNG/WebP already provides a clean alpha cutout
  let borderAlphaLow = 0;
  let borderSamplesCount = 0;
  const borderColors: Array<[number, number, number]> = [];

  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const isBorder = x <= 1 || x >= w - 2 || y <= 1 || y >= h - 2;
      if (!isBorder) continue;
      const pIdx = (y * w + x) * 4;
      const a = pixels[pIdx + 3] ?? 255;
      borderSamplesCount++;
      if (a < 220) borderAlphaLow++;
      borderColors.push([pixels[pIdx] ?? 255, pixels[pIdx + 1] ?? 255, pixels[pIdx + 2] ?? 255]);
    }
  }

  const useAlphaMask = borderSamplesCount > 0 && borderAlphaLow / borderSamplesCount > 0.15;

  if (useAlphaMask) {
    for (let i = 0; i < total; i++) {
      mask[i] = (pixels[i * 4 + 3] ?? 0) >= 64 ? 1 : 0;
    }
  } else {
    // 2. Quantize border colors into up to 4 representative background clusters
    const bgClusters: Array<{ r: number; g: number; b: number; count: number }> = [];
    for (const [r, g, b] of borderColors) {
      let matched = false;
      for (const cl of bgClusters) {
        const dist = Math.hypot(r - cl.r, g - cl.g, b - cl.b);
        if (dist < 38) {
          cl.r = (cl.r * cl.count + r) / (cl.count + 1);
          cl.g = (cl.g * cl.count + g) / (cl.count + 1);
          cl.b = (cl.b * cl.count + b) / (cl.count + 1);
          cl.count++;
          matched = true;
          break;
        }
      }
      if (!matched && bgClusters.length < 6) {
        bgClusters.push({ r, g, b, count: 1 });
      }
    }
    bgClusters.sort((a, b) => b.count - a.count);
    const activeBg = bgClusters.slice(0, 4);

    // Estimate border variance to adapt threshold to clean vs textured backgrounds
    let bgSpreadSum = 0;
    for (const [r, g, b] of borderColors) {
      let minD = Infinity;
      for (const cl of activeBg) {
        const d = Math.hypot(r - cl.r, g - cl.g, b - cl.b);
        if (d < minD) minD = d;
      }
      bgSpreadSum += minD;
    }
    const avgBgSpread = borderColors.length > 0 ? bgSpreadSum / borderColors.length : 10;
    const fgThreshold = clamp(18 + avgBgSpread * 1.25, 16, 48);

    // Precompute luminance and Sobel edge gradient so light garments (e.g. white coat on light gray bg) stop flood fill at crisp outlines
    const lumaBuf = new Float32Array(total);
    for (let i = 0; i < total; i++) {
      const p = i * 4;
      lumaBuf[i] = 0.299 * (pixels[p] ?? 0) + 0.587 * (pixels[p + 1] ?? 0) + 0.114 * (pixels[p + 2] ?? 0);
    }
    const edgeGrad = new Float32Array(total);
    for (let y = 1; y < h - 1; y++) {
      for (let x = 1; x < w - 1; x++) {
        const idx = y * w + x;
        const gx =
          -lumaBuf[idx - w - 1] + lumaBuf[idx - w + 1] -
          2 * lumaBuf[idx - 1] + 2 * lumaBuf[idx + 1] -
          lumaBuf[idx + w - 1] + lumaBuf[idx + w + 1];
        const gy =
          -lumaBuf[idx - w - 1] - 2 * lumaBuf[idx - w] - lumaBuf[idx - w + 1] +
          lumaBuf[idx + w - 1] + 2 * lumaBuf[idx + w] + lumaBuf[idx + w + 1];
        edgeGrad[idx] = Math.sqrt(gx * gx + gy * gy) * 0.25;
      }
    }

    // Compute per-pixel background similarity + flood-fill connected background from outer edges
    const visitedBg = new Uint8Array(total);
    const stack = new Int32Array(total);
    let sp = 0;

    const minBgDistAt = (idx: number): number => {
      const p = idx * 4;
      const r = pixels[p] ?? 0;
      const g = pixels[p + 1] ?? 0;
      const b = pixels[p + 2] ?? 0;
      let minD = Infinity;
      for (let k = 0; k < activeBg.length; k++) {
        const cl = activeBg[k];
        const dr = r - cl.r;
        const dg = g - cl.g;
        const db = b - cl.b;
        const d = Math.sqrt(dr * dr + dg * dg + db * db);
        if (d < minD) minD = d;
      }
      return minD;
    };

    // Seed flood-fill on outer border pixels matching background
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        if (x === 0 || x === w - 1 || y === 0 || y === h - 1) {
          const idx = y * w + x;
          if (minBgDistAt(idx) <= fgThreshold * 1.15 && !visitedBg[idx]) {
            visitedBg[idx] = 1;
            stack[sp++] = idx;
          }
        }
      }
    }

    while (sp > 0) {
      const cur = stack[--sp];
      const cx = cur % w;
      const cy = (cur - cx) / w;
      const neighbors = [
        cx > 0 ? cur - 1 : -1,
        cx < w - 1 ? cur + 1 : -1,
        cy > 0 ? cur - w : -1,
        cy < h - 1 ? cur + w : -1,
      ];
      for (let n = 0; n < 4; n++) {
        const nb = neighbors[n];
        if (nb < 0 || visitedBg[nb]) continue;
        // Stop flood fill at sharp Sobel outline barrier unless pixel is unequivocally identical to outer background
        const dBg = minBgDistAt(nb);
        if (dBg <= fgThreshold && (edgeGrad[nb] < 16 || dBg <= fgThreshold * 0.48)) {
          visitedBg[nb] = 1;
          stack[sp++] = nb;
        }
      }
    }

    for (let i = 0; i < total; i++) {
      mask[i] = visitedBg[i] ? 0 : 1;
    }

    // 3x3 morphological majority filter to remove isolated background specks
    const smoothed = new Uint8Array(total);
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        let count = 0;
        let neighborsTotal = 0;
        for (let dy = -1; dy <= 1; dy++) {
          const ny = y + dy;
          if (ny < 0 || ny >= h) continue;
          for (let dx = -1; dx <= 1; dx++) {
            const nx = x + dx;
            if (nx < 0 || nx >= w) continue;
            neighborsTotal++;
            count += mask[ny * w + nx];
          }
        }
        const i = y * w + x;
        smoothed[i] = count * 2 >= neighborsTotal ? 1 : 0;
      }
    }
    mask.set(smoothed);
  }

  let fgCount = 0;
  let minX = w;
  let maxX = -1;
  let minY = h;
  let maxY = -1;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      if (mask[y * w + x]) {
        fgCount++;
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
      }
    }
  }

  // Fallback: if image fills frame completely or segmentation collapsed (< 2%), keep centered ellipse/full region
  const ratio = fgCount / Math.max(1, total);
  if (ratio < 0.02 || maxX <= minX || maxY <= minY) {
    mask.fill(1);
    return {
      width: w,
      height: h,
      mask,
      bounds: { minX: 0, maxX: w - 1, minY: 0, maxY: h - 1 },
      foregroundRatio: 1,
    };
  }

  return {
    width: w,
    height: h,
    mask,
    bounds: { minX, maxX, minY, maxY },
    foregroundRatio: Number(ratio.toFixed(3)),
  };
}

/**
 * 2-pass Chamfer distance transform returning both normalized [0..1] and raw pixel distances.
 */
function computeMaskDistanceField(
  mask: Uint8Array,
  w: number,
  h: number
): { norm: Float32Array; raw: Float32Array; maxDist: number } {
  const raw = new Float32Array(w * h);
  const INF = 1e6;
  for (let i = 0; i < w * h; i++) {
    raw[i] = mask[i] ? INF : 0;
  }

  // Forward pass
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const i = y * w + x;
      if (!mask[i]) continue;
      let d = raw[i];
      if (x > 0) d = Math.min(d, raw[i - 1] + 1);
      if (y > 0) d = Math.min(d, raw[i - w] + 1);
      if (x > 0 && y > 0) d = Math.min(d, raw[i - w - 1] + 1.414);
      if (x < w - 1 && y > 0) d = Math.min(d, raw[i - w + 1] + 1.414);
      raw[i] = d;
    }
  }

  // Backward pass
  let maxDist = 0;
  for (let y = h - 1; y >= 0; y--) {
    for (let x = w - 1; x >= 0; x--) {
      const i = y * w + x;
      if (!mask[i]) continue;
      let d = raw[i];
      if (x < w - 1) d = Math.min(d, raw[i + 1] + 1);
      if (y < h - 1) d = Math.min(d, raw[i + w] + 1);
      if (x < w - 1 && y < h - 1) d = Math.min(d, raw[i + w + 1] + 1.414);
      if (x > 0 && y < h - 1) d = Math.min(d, raw[i + w - 1] + 1.414);
      raw[i] = d;
      if (d > maxDist && d < INF * 0.5) maxDist = d;
    }
  }

  const normDenom = maxDist > 0.001 ? maxDist : 1;
  const norm = new Float32Array(w * h);
  for (let i = 0; i < w * h; i++) {
    norm[i] = mask[i] ? clamp(raw[i] / normDenom, 0, 1) : 0;
  }
  return { norm, raw, maxDist: normDenom };
}

/**
 * Reconstructs a closed, watertight, double-sided 3D solid mesh from a 2D object or character image:
 * - Automatically strips the background via Sobel-barrier foreground segmentation
 * - Blends global core distance with local cross-section span so thin arms/legs/ears inflate cylindrically
 * - Applies 2-pass masked Laplacian smoothing & stitches front (+Z) / back (-Z) with accurate original-image UVs
 */
export function extractVolumetricObjectFromPixels(
  pixels: Uint8ClampedArray,
  imgWidth: number,
  imgHeight: number,
  cols = 112,
  rows = 112,
  depthScale = 0.85,
  planeWidth = 3.2
): ExtractedImageReliefGeometry {
  const seg = segmentForegroundFromPixels(pixels, imgWidth, imgHeight);
  const safeCols = Math.max(12, Math.min(144, Math.round(cols)));
  const safeRows = Math.max(12, Math.min(144, Math.round(rows)));

  const padX = Math.max(1, Math.round((seg.bounds.maxX - seg.bounds.minX) * 0.04));
  const padY = Math.max(1, Math.round((seg.bounds.maxY - seg.bounds.minY) * 0.04));
  const cropMinX = Math.max(0, seg.bounds.minX - padX);
  const cropMaxX = Math.min(imgWidth - 1, seg.bounds.maxX + padX);
  const cropMinY = Math.max(0, seg.bounds.minY - padY);
  const cropMaxY = Math.min(imgHeight - 1, seg.bounds.maxY + padY);
  const cropW = Math.max(1, cropMaxX - cropMinX);
  const cropH = Math.max(1, cropMaxY - cropMinY);

  const aspect = cropH / cropW;
  const planeHeight = planeWidth * clamp(aspect, 0.35, 2.4);

  const gridSize = safeCols * safeRows;
  const gridMask = new Uint8Array(gridSize);
  const lumas = new Float32Array(gridSize);
  const gridRgb = new Float32Array(gridSize * 3);
  const gridUvs = new Float32Array(gridSize * 2);

  for (let r = 0; r < safeRows; r++) {
    const rv = r / (safeRows - 1);
    const py = Math.min(imgHeight - 1, Math.round(cropMinY + rv * cropH));
    for (let c = 0; c < safeCols; c++) {
      const cu = c / (safeCols - 1);
      const px = Math.min(imgWidth - 1, Math.round(cropMinX + cu * cropW));
      const idx = r * safeCols + c;
      const pIdx = (py * imgWidth + px) * 4;

      const cr = (pixels[pIdx] ?? 128) / 255;
      const cg = (pixels[pIdx + 1] ?? 128) / 255;
      const cb = (pixels[pIdx + 2] ?? 128) / 255;
      gridRgb[idx * 3] = cr;
      gridRgb[idx * 3 + 1] = cg;
      gridRgb[idx * 3 + 2] = cb;
      lumas[idx] = 0.299 * cr + 0.587 * cg + 0.114 * cb;

      const origU = px / Math.max(1, imgWidth - 1);
      const origV = 1 - py / Math.max(1, imgHeight - 1);
      gridUvs[idx * 2] = origU;
      gridUvs[idx * 2 + 1] = origV;

      // Keep outer ring as 0 so silhouette perimeter is cleanly bounded inside grid
      if (r === 0 || r === safeRows - 1 || c === 0 || c === safeCols - 1) {
        gridMask[idx] = 0;
      } else {
        gridMask[idx] = seg.mask[py * imgWidth + px];
      }
    }
  }

  const distRes = computeMaskDistanceField(gridMask, safeCols, safeRows);

  // Measure local horizontal & vertical contiguous run-lengths so thin limbs (arms, legs, ears, tails) inflate cylindrically
  const horizSpan = new Float32Array(gridSize);
  for (let r = 0; r < safeRows; r++) {
    let c = 0;
    while (c < safeCols) {
      if (!gridMask[r * safeCols + c]) {
        c++;
        continue;
      }
      const start = c;
      while (c < safeCols && gridMask[r * safeCols + c]) c++;
      const span = c - start;
      for (let k = start; k < c; k++) horizSpan[r * safeCols + k] = span;
    }
  }
  const vertSpan = new Float32Array(gridSize);
  for (let c = 0; c < safeCols; c++) {
    let r = 0;
    while (r < safeRows) {
      if (!gridMask[r * safeCols + c]) {
        r++;
        continue;
      }
      const start = r;
      while (r < safeRows && gridMask[r * safeCols + c]) r++;
      const span = r - start;
      for (let k = start; k < r; k++) vertSpan[k * safeCols + c] = span;
    }
  }

  // Smooth the inflated depth with 2 Laplacian passes so silhouette contour is organic & free of staircase steps
  const zVals = new Float32Array(gridSize);
  for (let i = 0; i < gridSize; i++) {
    if (!gridMask[i]) {
      zVals[i] = 0;
      continue;
    }
    const minSpanHalf = Math.max(1.2, Math.min(horizSpan[i], vertSpan[i]) * 0.5);
    const localCrossNorm = clamp(distRes.raw[i] / minSpanHalf, 0, 1);
    const d = clamp(distRes.norm[i] * 0.42 + localCrossNorm * 0.58, 0, 1);
    const radialBulge = Math.sqrt(d);
    const detail = (lumas[i] - 0.5) * 0.14 * d;
    zVals[i] = Math.max(0.015, (radialBulge * 0.85 + detail) * depthScale * 0.72);
  }

  const smoothZ = new Float32Array(gridSize);
  smoothZ.set(zVals);
  const scratchZ = new Float32Array(gridSize);
  for (let pass = 0; pass < 2; pass++) {
    scratchZ.set(smoothZ);
    for (let r = 1; r < safeRows - 1; r++) {
      for (let c = 1; c < safeCols - 1; c++) {
        const i = r * safeCols + c;
        if (!gridMask[i]) {
          smoothZ[i] = 0;
          continue;
        }
        smoothZ[i] =
          (scratchZ[i] * 2 +
            scratchZ[i - 1] +
            scratchZ[i + 1] +
            scratchZ[i - safeCols] +
            scratchZ[i + safeCols]) /
          6;
      }
    }
  }

  // Front vertices: 0 .. gridSize-1, Back vertices: gridSize .. 2*gridSize-1
  const totalVerts = gridSize * 2;
  const positions = new Float32Array(totalVerts * 3);
  const colors = new Float32Array(totalVerts * 3);
  const uvs = new Float32Array(totalVerts * 2);

  let minZ = Infinity;
  let maxZ = -Infinity;
  let sumVol = 0;

  for (let r = 0; r < safeRows; r++) {
    const rv = r / (safeRows - 1);
    const y = (0.5 - rv) * planeHeight;
    for (let c = 0; c < safeCols; c++) {
      const cu = c / (safeCols - 1);
      const x = (cu - 0.5) * planeWidth;
      const i = r * safeCols + c;
      const z = gridMask[i] ? smoothZ[i] : 0;

      // Front vertex
      positions[i * 3] = x;
      positions[i * 3 + 1] = y;
      positions[i * 3 + 2] = z;
      colors[i * 3] = gridRgb[i * 3];
      colors[i * 3 + 1] = gridRgb[i * 3 + 1];
      colors[i * 3 + 2] = gridRgb[i * 3 + 2];
      uvs[i * 2] = gridUvs[i * 2];
      uvs[i * 2 + 1] = gridUvs[i * 2 + 1];

      // Back vertex (mirrored depth & mirrored U so back shows consistent wrap texture)
      const bi = gridSize + i;
      positions[bi * 3] = x;
      positions[bi * 3 + 1] = y;
      positions[bi * 3 + 2] = -z;
      colors[bi * 3] = gridRgb[i * 3] * 0.92;
      colors[bi * 3 + 1] = gridRgb[i * 3 + 1] * 0.92;
      colors[bi * 3 + 2] = gridRgb[i * 3 + 2] * 0.92;
      uvs[bi * 2] = gridUvs[i * 2];
      uvs[bi * 2 + 1] = gridUvs[i * 2 + 1];

      if (gridMask[i]) {
        if (-z < minZ) minZ = -z;
        if (z > maxZ) maxZ = z;
        sumVol += z * 2;
      }
    }
  }

  const triList: number[] = [];
  const activeTri = (a: number, b: number, c: number) =>
    gridMask[a] + gridMask[b] + gridMask[c] >= 2;

  for (let r = 0; r < safeRows - 1; r++) {
    for (let c = 0; c < safeCols - 1; c++) {
      const tl = r * safeCols + c;
      const tr = tl + 1;
      const bl = (r + 1) * safeCols + c;
      const br = bl + 1;

      if (activeTri(tl, bl, tr)) {
        // Front CCW
        triList.push(tl, bl, tr);
        // Back CCW (viewed from -Z)
        triList.push(gridSize + tl, gridSize + tr, gridSize + bl);
      }
      if (activeTri(tr, bl, br)) {
        triList.push(tr, bl, br);
        triList.push(gridSize + tr, gridSize + br, gridSize + bl);
      }
    }
  }

  const indices = new Uint32Array(triList);
  if (!Number.isFinite(minZ)) minZ = -0.2;
  if (!Number.isFinite(maxZ)) maxZ = 0.2;

  const cellArea = (planeWidth / safeCols) * (planeHeight / safeRows);
  const estimatedMassKg = Math.max(0.4, Number((sumVol * cellArea * 2.2).toFixed(2)));

  return {
    cols: safeCols,
    rows: safeRows,
    positions,
    colors,
    uvs,
    indices,
    boundsMin: [-planeWidth / 2, -planeHeight / 2, minZ],
    boundsMax: [planeWidth / 2, planeHeight / 2, maxZ],
    estimatedMassKg,
    mode: 'volumetric',
    foregroundRatio: seg.foregroundRatio,
  };
}

/**
 * Reconstructs a full 360-degree radially symmetric 3D object (bottles, cups, vases, lamps,
 * chess pieces, wheels) by measuring the foreground contour radius along Y and revolving 360°.
 */
export function extractLatheObjectFromPixels(
  pixels: Uint8ClampedArray,
  imgWidth: number,
  imgHeight: number,
  slices = 52,
  radialSegments = 40,
  planeHeight = 3.0
): ExtractedImageReliefGeometry {
  const seg = segmentForegroundFromPixels(pixels, imgWidth, imgHeight);
  const safeRows = Math.max(12, Math.min(84, Math.round(slices)));
  const safeCols = Math.max(16, Math.min(64, Math.round(radialSegments)));

  const { minX, maxX, minY, maxY } = seg.bounds;
  const objW = Math.max(1, maxX - minX);
  const objH = Math.max(1, maxY - minY);
  const aspectWidth = clamp(objW / objH, 0.22, 1.8);
  const maxRadius = (planeHeight * aspectWidth) / 2;

  const rawRadii = new Float32Array(safeRows);
  const sliceUvs = new Float32Array(safeRows * 2);
  const sliceRgb = new Float32Array(safeRows * 3);

  for (let r = 0; r < safeRows; r++) {
    const v = r / (safeRows - 1);
    const py = Math.min(imgHeight - 1, Math.round(minY + v * objH));
    let leftX = maxX;
    let rightX = minX;
    let sumR = 0;
    let sumG = 0;
    let sumB = 0;
    let cnt = 0;

    for (let x = minX; x <= maxX; x++) {
      if (seg.mask[py * imgWidth + x]) {
        if (x < leftX) leftX = x;
        if (x > rightX) rightX = x;
        const pIdx = (py * imgWidth + x) * 4;
        sumR += (pixels[pIdx] ?? 180) / 255;
        sumG += (pixels[pIdx + 1] ?? 180) / 255;
        sumB += (pixels[pIdx + 2] ?? 180) / 255;
        cnt++;
      }
    }

    const halfSpan = cnt > 0 ? Math.max(1, rightX - leftX) / objW : 0;
    rawRadii[r] = r === 0 || r === safeRows - 1 ? 0 : halfSpan * maxRadius;
    sliceRgb[r * 3] = cnt > 0 ? sumR / cnt : 0.7;
    sliceRgb[r * 3 + 1] = cnt > 0 ? sumG / cnt : 0.7;
    sliceRgb[r * 3 + 2] = cnt > 0 ? sumB / cnt : 0.7;
    sliceUvs[r * 2] = (leftX + rightX) * 0.5 / Math.max(1, imgWidth - 1);
    sliceUvs[r * 2 + 1] = 1 - py / Math.max(1, imgHeight - 1);
  }

  // Gentle 1D smoothing along Y profile
  const radii = new Float32Array(safeRows);
  for (let r = 1; r < safeRows - 1; r++) {
    radii[r] = (rawRadii[r - 1] + rawRadii[r] * 2 + rawRadii[r + 1]) / 4;
  }

  const ringStride = safeCols + 1;
  const vertCount = safeRows * ringStride;
  const positions = new Float32Array(vertCount * 3);
  const colors = new Float32Array(vertCount * 3);
  const uvs = new Float32Array(vertCount * 2);

  let maxRadFound = 0.2;
  let volAcc = 0;

  for (let r = 0; r < safeRows; r++) {
    const v = r / (safeRows - 1);
    const y = (0.5 - v) * planeHeight;
    const rad = radii[r];
    if (rad > maxRadFound) maxRadFound = rad;
    volAcc += Math.PI * rad * rad * (planeHeight / safeRows);

    const py = Math.min(imgHeight - 1, Math.round(minY + v * objH));
    const origV = 1 - py / Math.max(1, imgHeight - 1);
    const minOrigU = minX / Math.max(1, imgWidth - 1);
    const maxOrigU = maxX / Math.max(1, imgWidth - 1);

    for (let c = 0; c <= safeCols; c++) {
      const cu = c / safeCols;
      const theta = cu * Math.PI * 2;
      const x = Math.cos(theta) * rad;
      const z = Math.sin(theta) * rad;
      const idx = r * ringStride + c;

      positions[idx * 3] = x;
      positions[idx * 3 + 1] = y;
      positions[idx * 3 + 2] = z;

      // Project cylindrical angle cleanly onto front/back of the object's bounding box in photo
      const frontFactor = (Math.sin(theta) + 1) * 0.5;
      const pxSample = Math.min(
        imgWidth - 1,
        Math.max(0, Math.round(minX + frontFactor * objW))
      );
      const pIdx = (py * imgWidth + pxSample) * 4;
      colors[idx * 3] = (pixels[pIdx] ?? sliceRgb[r * 3] * 255) / 255;
      colors[idx * 3 + 1] = (pixels[pIdx + 1] ?? sliceRgb[r * 3 + 1] * 255) / 255;
      colors[idx * 3 + 2] = (pixels[pIdx + 2] ?? sliceRgb[r * 3 + 2] * 255) / 255;

      uvs[idx * 2] = minOrigU + frontFactor * (maxOrigU - minOrigU);
      uvs[idx * 2 + 1] = origV;
    }
  }

  const indices = new Uint32Array((safeRows - 1) * safeCols * 6);
  let ptr = 0;
  for (let r = 0; r < safeRows - 1; r++) {
    for (let c = 0; c < safeCols; c++) {
      const tl = r * ringStride + c;
      const tr = tl + 1;
      const bl = (r + 1) * ringStride + c;
      const br = bl + 1;
      indices[ptr++] = tl;
      indices[ptr++] = bl;
      indices[ptr++] = tr;
      indices[ptr++] = tr;
      indices[ptr++] = bl;
      indices[ptr++] = br;
    }
  }

  return {
    cols: safeCols,
    rows: safeRows,
    positions,
    colors,
    uvs,
    indices,
    boundsMin: [-maxRadFound, -planeHeight / 2, -maxRadFound],
    boundsMax: [maxRadFound, planeHeight / 2, maxRadFound],
    estimatedMassKg: Math.max(0.4, Number((volAcc * 1.4).toFixed(2))),
    mode: 'lathe',
    foregroundRatio: seg.foregroundRatio,
  };
}

export function extractHeightmapGeometryFromPixels(
  pixels: Uint8ClampedArray,
  imgWidth: number,
  imgHeight: number,
  cols = 48,
  rows = 48,
  depthScale = 0.75,
  planeWidth = 3.2
): ExtractedImageReliefGeometry {
  const safeCols = Math.max(8, Math.min(96, Math.round(cols)));
  const safeRows = Math.max(8, Math.min(96, Math.round(rows)));
  const aspect = imgHeight > 0 && imgWidth > 0 ? imgHeight / imgWidth : 1;
  const planeHeight = planeWidth * clamp(aspect, 0.4, 2.2);

  const vertCount = safeCols * safeRows;
  const positions = new Float32Array(vertCount * 3);
  const colors = new Float32Array(vertCount * 3);
  const uvs = new Float32Array(vertCount * 2);
  const heights = new Float32Array(vertCount);

  for (let r = 0; r < safeRows; r++) {
    const v = r / (safeRows - 1);
    const py = Math.min(imgHeight - 1, Math.floor(v * (imgHeight - 1)));
    for (let c = 0; c < safeCols; c++) {
      const u = c / (safeCols - 1);
      const px = Math.min(imgWidth - 1, Math.floor(u * (imgWidth - 1)));
      const pIdx = (py * imgWidth + px) * 4;
      const cr = (pixels[pIdx] ?? 128) / 255;
      const cg = (pixels[pIdx + 1] ?? 128) / 255;
      const cb = (pixels[pIdx + 2] ?? 128) / 255;
      const ca = (pixels[pIdx + 3] ?? 255) / 255;

      const luma = (0.299 * cr + 0.587 * cg + 0.114 * cb) * ca;
      const i = r * safeCols + c;
      heights[i] = luma;

      const x = (u - 0.5) * planeWidth;
      const y = (0.5 - v) * planeHeight;
      const z = luma * depthScale;

      positions[i * 3] = x;
      positions[i * 3 + 1] = y;
      positions[i * 3 + 2] = z;

      colors[i * 3] = cr;
      colors[i * 3 + 1] = cg;
      colors[i * 3 + 2] = cb;

      uvs[i * 2] = u;
      uvs[i * 2 + 1] = 1 - v;
    }
  }

  // Subtle Laplacian edge boost to emphasize design contours
  for (let r = 1; r < safeRows - 1; r++) {
    for (let c = 1; c < safeCols - 1; c++) {
      const i = r * safeCols + c;
      const avg =
        (heights[i - 1] + heights[i + 1] + heights[i - safeCols] + heights[i + safeCols]) * 0.25;
      const edge = Math.abs(heights[i] - avg);
      positions[i * 3 + 2] += edge * depthScale * 0.55;
    }
  }

  const indices = new Uint32Array((safeCols - 1) * (safeRows - 1) * 6);
  let ptr = 0;
  for (let r = 0; r < safeRows - 1; r++) {
    for (let c = 0; c < safeCols - 1; c++) {
      const tl = r * safeCols + c;
      const tr = tl + 1;
      const bl = (r + 1) * safeCols + c;
      const br = bl + 1;
      indices[ptr++] = tl;
      indices[ptr++] = bl;
      indices[ptr++] = tr;
      indices[ptr++] = tr;
      indices[ptr++] = bl;
      indices[ptr++] = br;
    }
  }

  let minZ = Infinity;
  let maxZ = -Infinity;
  let sumH = 0;
  for (let i = 0; i < vertCount; i++) {
    const z = positions[i * 3 + 2];
    if (z < minZ) minZ = z;
    if (z > maxZ) maxZ = z;
    sumH += Math.max(0.05, z + 0.08);
  }

  const avgThick = sumH / Math.max(1, vertCount);
  const estimatedMassKg = Number((planeWidth * planeHeight * avgThick * 1.8).toFixed(2));

  return {
    cols: safeCols,
    rows: safeRows,
    positions,
    colors,
    uvs,
    indices,
    boundsMin: [-planeWidth / 2, -planeHeight / 2, minZ],
    boundsMax: [planeWidth / 2, planeHeight / 2, maxZ],
    estimatedMassKg: Math.max(0.5, estimatedMassKg),
    mode: 'relief',
    foregroundRatio: 1,
  };
}

export function computePhysicsSummary(parts: Model3DPart[]): ModelPhysicsSummary {
  if (!parts || parts.length === 0) {
    return {
      totalMassKg: 1.5,
      centerOfMass: [0, 0, 0],
      boundsMin: [-1, -1, -1],
      boundsMax: [1, 1, 1],
      dimensions: [2, 2, 2],
      momentOfInertia: [0.8, 0.8, 0.8],
      partCount: 0,
      parts: [],
    };
  }

  let totalMass = 0;
  let cx = 0;
  let cy = 0;
  let cz = 0;
  const min: [number, number, number] = [Infinity, Infinity, Infinity];
  const max: [number, number, number] = [-Infinity, -Infinity, -Infinity];
  const summaries: PartPhysicsSummary[] = [];

  for (const part of parts) {
    const m = Math.max(0.05, part.mass);
    const [px, py, pz] = part.position;
    const he = estimateHalfExtents(part);
    totalMass += m;
    cx += px * m;
    cy += py * m;
    cz += pz * m;

    min[0] = Math.min(min[0], px - he[0]);
    min[1] = Math.min(min[1], py - he[1]);
    min[2] = Math.min(min[2], pz - he[2]);
    max[0] = Math.max(max[0], px + he[0]);
    max[1] = Math.max(max[1], py + he[1]);
    max[2] = Math.max(max[2], pz + he[2]);

    const speed = Math.hypot(part.velocity[0], part.velocity[1], part.velocity[2]);
    summaries.push({
      id: part.id,
      label: part.label,
      mass: Number(m.toFixed(2)),
      center: [px, py, pz],
      halfExtents: he,
      velocity: part.velocity,
      speed: Number(speed.toFixed(2)),
    });
  }

  const com: [number, number, number] = [
    Number((cx / totalMass).toFixed(2)),
    Number((cy / totalMass).toFixed(2)),
    Number((cz / totalMass).toFixed(2)),
  ];

  let ix = 0;
  let iy = 0;
  let iz = 0;
  for (const ps of summaries) {
    const dx = ps.center[0] - com[0];
    const dy = ps.center[1] - com[1];
    const dz = ps.center[2] - com[2];
    const w = ps.halfExtents[0] * 2;
    const h = ps.halfExtents[1] * 2;
    const d = ps.halfExtents[2] * 2;
    ix += ps.mass * ((h * h + d * d) / 12 + dy * dy + dz * dz);
    iy += ps.mass * ((w * w + d * d) / 12 + dx * dx + dz * dz);
    iz += ps.mass * ((w * w + h * h) / 12 + dx * dx + dy * dy);
  }

  return {
    totalMassKg: Number(totalMass.toFixed(2)),
    centerOfMass: com,
    boundsMin: min.map((v) => Number(v.toFixed(2))) as [number, number, number],
    boundsMax: max.map((v) => Number(v.toFixed(2))) as [number, number, number],
    dimensions: [
      Number((max[0] - min[0]).toFixed(2)),
      Number((max[1] - min[1]).toFixed(2)),
      Number((max[2] - min[2]).toFixed(2)),
    ],
    momentOfInertia: [Number(ix.toFixed(2)), Number(iy.toFixed(2)), Number(iz.toFixed(2))],
    partCount: summaries.length,
    parts: summaries,
  };
}
