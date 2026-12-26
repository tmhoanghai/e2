import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import * as THREE from 'three';
import * as CANNON from 'cannon-es';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { GLTFExporter } from 'three/examples/jsm/exporters/GLTFExporter.js';
import { OBJExporter } from 'three/examples/jsm/exporters/OBJExporter.js';
import { Box, ChevronDown, ChevronUp, Download, Eye, Globe, Image as ImageIcon, Maximize2, Minimize2, Orbit, Play, Pause, RotateCcw, Sliders, Sun } from 'lucide-react';
import {
  computePhysicsSummary,
  ExtractedImageReliefGeometry,
  extractHeightmapGeometryFromPixels,
  extractLatheObjectFromPixels,
  extractVolumetricObjectFromPixels,
  Galaxy3DVariant,
  generate4DPolytopeFrame,
  generate5DPolytopeFrame,
  generateSpiralGalaxyBuffers,
  generateUniverseCosmicWebData,
  getNationPresetData,
  Model3DPart,
  Model3DSpec,
  ModelPhysicsSummary,
  NationPresetKey,
  parseModel3DPayload,
} from '../lib/model3dEngine';
import { resolveImageDisplaySrc } from '../lib/fileGenerator';
import { acquireFullscreenLock, releaseFullscreenLock } from '../lib/appStateUtils';
import {
  MODEL_MATERIAL_PRESETS,
  Model3DMaterialPreset,
  ProceduralMaterialRegistry,
} from '../lib/threeMaterials';
import { getUiExtras } from '../lib/i18nExtended';
import { useIsPixelTheme } from '../lib/themeUtils';
import type { Language } from '../types';

export interface Model3DPanelProps {
  config: string;
  theme?: 'dark' | 'light';
  attachedImages?: Record<string, string>;
  language?: Language | string;
}

interface MaterialOverrideState {
  metalness: number;
  roughness: number;
  emissiveIntensity: number;
  opacity: number;
  useOverride: boolean;
}

interface LightingControlState {
  pointEnabled: boolean;
  pointIntensity: number;
  dirEnabled: boolean;
  dirIntensity: number;
  aoEnabled: boolean;
  aoIntensity: number;
}

function createContactShadowTexture(): THREE.CanvasTexture {
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const grad = ctx.createRadialGradient(size / 2, size / 2, 4, size / 2, size / 2, size / 2);
    grad.addColorStop(0, 'rgba(0, 0, 0, 0.72)');
    grad.addColorStop(0.5, 'rgba(0, 0, 0, 0.30)');
    grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, size, size);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.needsUpdate = true;
  return tex;
}

function hash2D(x: number, y: number): number {
  const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453123;
  return s - Math.floor(s);
}

function valueNoise2D(x: number, y: number): number {
  const xi = Math.floor(x);
  const yi = Math.floor(y);
  const xf = x - xi;
  const yf = y - yi;
  const u = xf * xf * (3 - 2 * xf);
  const v = yf * yf * (3 - 2 * yf);
  const a = hash2D(xi, yi);
  const b = hash2D(xi + 1, yi);
  const c = hash2D(xi, yi + 1);
  const d = hash2D(xi + 1, yi + 1);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}

function fbm2D(x: number, y: number, octaves = 4): number {
  let sum = 0;
  let amp = 0.5;
  let freq = 1;
  let norm = 0;
  for (let i = 0; i < octaves; i++) {
    sum += amp * valueNoise2D(x * freq, y * freq);
    norm += amp;
    amp *= 0.5;
    freq *= 2.04;
  }
  return norm > 0 ? sum / norm : 0.5;
}

function createSoftGlowTexture(innerRgba = 'rgba(255,255,255,1)', midRgba = 'rgba(255,244,218,0.45)'): THREE.CanvasTexture {
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const half = size / 2;
    const grad = ctx.createRadialGradient(half, half, 0, half, half, half);
    grad.addColorStop(0, innerRgba);
    grad.addColorStop(0.16, innerRgba);
    grad.addColorStop(0.38, midRgba);
    grad.addColorStop(0.7, 'rgba(255,255,255,0.06)');
    grad.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, size, size);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function createSpiralGalaxySpriteTexture(): THREE.CanvasTexture {
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const cx = size / 2;
    const cy = size / 2;
    ctx.clearRect(0, 0, size, size);

    const halo = ctx.createRadialGradient(cx, cy, 0, cx, cy, cx);
    halo.addColorStop(0, 'rgba(255,252,240,1)');
    halo.addColorStop(0.18, 'rgba(255,235,200,0.85)');
    halo.addColorStop(0.45, 'rgba(190,215,255,0.28)');
    halo.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = halo;
    ctx.fillRect(0, 0, size, size);

    // Draw two crisp spiral arms so instanced galaxies look genuinely spiral
    for (let arm = 0; arm < 2; arm++) {
      const base = arm * Math.PI;
      for (let i = 0; i < 42; i++) {
        const t = i / 41;
        const r = 6 + t * (cx - 10);
        const ang = base + t * 2.95;
        const px = cx + Math.cos(ang) * r;
        const py = cy + Math.sin(ang) * r * 0.72;
        const rad = Math.max(1.5, (1 - t * 0.72) * 8.5);
        const g = ctx.createRadialGradient(px, py, 0, px, py, rad);
        g.addColorStop(0, `rgba(255,255,255,${(1 - t * 0.75) * 0.45})`);
        g.addColorStop(1, 'rgba(255,255,255,0)');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(px, py, rad, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function createOceanRippleBumpTexture(): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const img = ctx.createImageData(size, size);
    const data = img.data;
    for (let y = 0; y < size; y++) {
      const v = (y / size) * Math.PI * 2;
      for (let x = 0; x < size; x++) {
        const u = (x / size) * Math.PI * 2;
        // Periodic trig waves so texture tiles cleanly with zero seam
        const w1 = Math.sin(u * 5 + Math.cos(v * 3) * 0.8);
        const w2 = Math.sin(v * 7 - Math.sin(u * 4) * 0.6);
        const w3 = Math.cos(u * 11 + v * 9) * 0.45;
        const val = Math.round(128 + (w1 + w2 + w3) * 32);
        const c = Math.max(0, Math.min(255, val));
        const idx = (y * size + x) * 4;
        data[idx] = c;
        data[idx + 1] = c;
        data[idx + 2] = c;
        data[idx + 3] = 255;
      }
    }
    ctx.putImageData(img, 0, 0);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(5, 5);
  tex.needsUpdate = true;
  return tex;
}

function createTerrainBiomeTextures(terrainHex: string): { map: THREE.CanvasTexture; bumpMap: THREE.CanvasTexture } {
  const size = 256;
  const baseColor = new THREE.Color(terrainHex || '#2f6d4f');
  const br = Math.round(baseColor.r * 255);
  const bg = Math.round(baseColor.g * 255);
  const bb = Math.round(baseColor.b * 255);

  const albedoCanvas = document.createElement('canvas');
  albedoCanvas.width = size;
  albedoCanvas.height = size;
  const actx = albedoCanvas.getContext('2d');

  const bumpCanvas = document.createElement('canvas');
  bumpCanvas.width = size;
  bumpCanvas.height = size;
  const bctx = bumpCanvas.getContext('2d');

  if (actx && bctx) {
    const aImg = actx.createImageData(size, size);
    const bImg = bctx.createImageData(size, size);
    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        const nx = x / 42;
        const ny = y / 42;
        const n = fbm2D(nx, ny, 4);
        const ridge = fbm2D(nx * 2.3 + 11.4, ny * 2.3 - 5.2, 3);
        const elev = Math.max(0, Math.min(1, n * 0.72 + ridge * 0.28));
        const idx = (y * size + x) * 4;

        let r = br;
        let g = bg;
        let b = bb;
        if (elev < 0.34) {
          // Fertile coastal plains / slight sand warmth
          r = Math.min(255, br * 0.85 + 32);
          g = Math.min(255, bg * 0.96 + 20);
          b = Math.min(255, bb * 0.78 + 14);
        } else if (elev < 0.68) {
          // Dense forest canopy variation
          const shade = 0.76 + (elev - 0.34) * 0.62;
          r = Math.min(255, br * shade);
          g = Math.min(255, bg * shade * 1.06);
          b = Math.min(255, bb * shade * 0.9);
        } else {
          // Highland rocky earth
          const t = (elev - 0.68) / 0.32;
          r = Math.round(br * (1 - t) + 128 * t);
          g = Math.round(bg * (1 - t) + 122 * t);
          b = Math.round(bb * (1 - t) + 108 * t);
        }

        aImg.data[idx] = Math.max(0, Math.min(255, Math.round(r)));
        aImg.data[idx + 1] = Math.max(0, Math.min(255, Math.round(g)));
        aImg.data[idx + 2] = Math.max(0, Math.min(255, Math.round(b)));
        aImg.data[idx + 3] = 255;

        const bv = Math.round(elev * 255);
        bImg.data[idx] = bv;
        bImg.data[idx + 1] = bv;
        bImg.data[idx + 2] = bv;
        bImg.data[idx + 3] = 255;
      }
    }
    actx.putImageData(aImg, 0, 0);
    bctx.putImageData(bImg, 0, 0);
  }

  const map = new THREE.CanvasTexture(albedoCanvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = THREE.RepeatWrapping;
  map.wrapT = THREE.RepeatWrapping;
  map.needsUpdate = true;

  const bumpMap = new THREE.CanvasTexture(bumpCanvas);
  bumpMap.wrapS = THREE.RepeatWrapping;
  bumpMap.wrapT = THREE.RepeatWrapping;
  bumpMap.needsUpdate = true;

  return { map, bumpMap };
}

function createWindowGridTexture(): THREE.CanvasTexture {
  const w = 64;
  const h = 128;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#182436';
    ctx.fillRect(0, 0, w, h);
    for (let y = 4; y < h - 4; y += 8) {
      for (let x = 4; x < w - 4; x += 8) {
        const rnd = hash2D(x * 1.7, y * 2.3);
        if (rnd > 0.62) {
          ctx.fillStyle = rnd > 0.85 ? '#ffe7b3' : '#cfe8ff';
        } else if (rnd > 0.35) {
          ctx.fillStyle = '#334e6f';
        } else {
          ctx.fillStyle = '#111a28';
        }
        ctx.fillRect(x, y, 5, 5);
      }
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.needsUpdate = true;
  return tex;
}

function latLonToSphereVec(latDeg: number, lonDeg: number, radius: number, out: THREE.Vector3): THREE.Vector3 {
  const lat = (latDeg * Math.PI) / 180;
  const lon = (lonDeg * Math.PI) / 180;
  out.set(
    radius * Math.cos(lat) * Math.cos(lon),
    radius * Math.sin(lat),
    -radius * Math.cos(lat) * Math.sin(lon)
  );
  return out;
}

function createRealisticEarthMaps(
  capitalLatLon: [number, number],
  accentHex: string,
  lowDetail: boolean
): {
  colorMap: THREE.CanvasTexture;
  roughnessMap: THREE.CanvasTexture;
  emissiveMap: THREE.CanvasTexture;
  cloudsMap: THREE.CanvasTexture;
} {
  const w = lowDetail ? 512 : 1024;
  const h = lowDetail ? 256 : 512;

  const colorCanvas = document.createElement('canvas');
  colorCanvas.width = w;
  colorCanvas.height = h;
  const cCtx = colorCanvas.getContext('2d');

  const roughCanvas = document.createElement('canvas');
  roughCanvas.width = w;
  roughCanvas.height = h;
  const rCtx = roughCanvas.getContext('2d');

  const emisCanvas = document.createElement('canvas');
  emisCanvas.width = w;
  emisCanvas.height = h;
  const eCtx = emisCanvas.getContext('2d');

  const cloudCanvas = document.createElement('canvas');
  cloudCanvas.width = w;
  cloudCanvas.height = h;
  const clCtx = cloudCanvas.getContext('2d');

  // Rough stylized equirectangular continent blobs (lat, lon, rx, ry, bias)
  const continentBlobs: Array<[number, number, number, number, number]> = [
    // North America
    [48, -104, 34, 24, 0.48], [32, -96, 22, 16, 0.36], [19, -98, 12, 10, 0.25], [64, -142, 16, 10, 0.3],
    // Greenland
    [72, -42, 15, 11, 0.42],
    // South America
    [-8, -58, 17, 17, 0.46], [-28, -62, 12, 17, 0.38], [-44, -69, 7, 12, 0.28],
    // Europe
    [50, 14, 19, 12, 0.38], [62, 18, 14, 9, 0.3], [43, 2, 10, 7, 0.25],
    // Africa
    [18, 12, 22, 16, 0.52], [0, 22, 16, 15, 0.45], [-20, 24, 12, 15, 0.42],
    // Asia
    [54, 78, 42, 20, 0.5], [34, 98, 28, 18, 0.48], [22, 78, 14, 14, 0.38], [16, 104, 9, 10, 0.34], [24, 46, 13, 10, 0.36],
    // Japan / Indonesia / Philippines rough silhouettes
    [36, 139, 5, 7, 0.28], [-2, 114, 14, 5, 0.24],
    // Australia
    [-25, 134, 19, 13, 0.46],
    // Antarctica
    [-82, 0, 180, 13, 0.55],
  ];

  // Nighttime metropolitan light clusters [lat, lon, spreadDeg, intensity]
  const cityHubs: Array<[number, number, number, number]> = [
    [21.0, 105.8, 3.8, 0.95], [10.8, 106.7, 3.6, 0.92], // Hanoi & HCMC
    [35.7, 139.7, 4.8, 1.0], [37.5, 127.0, 3.8, 0.92], // Tokyo & Seoul
    [39.9, 116.4, 5.2, 1.0], [31.2, 121.5, 4.8, 1.0], [22.3, 114.2, 4.0, 0.9], // Beijing, Shanghai, HK
    [48.8, 2.3, 5.5, 0.95], [51.5, -0.1, 4.8, 0.96], [52.5, 13.4, 5.2, 0.88], [41.9, 12.5, 4.2, 0.82], // Europe
    [40.7, -74.0, 6.2, 1.0], [34.0, -118.2, 4.8, 0.9], [41.9, -87.6, 5.2, 0.85], [29.8, -95.4, 4.4, 0.78], // USA
    [19.1, 72.9, 4.8, 0.95], [28.6, 77.2, 5.0, 0.96], [30.0, 31.2, 4.2, 0.88], [1.3, 103.8, 3.0, 0.85], // India, Cairo, SG
    [-23.5, -46.6, 4.4, 0.84], [-34.6, -58.4, 3.8, 0.74], [-33.9, 151.2, 3.6, 0.78], [capitalLatLon[0], capitalLatLon[1], 4.2, 1.0],
  ];

  if (cCtx && rCtx && eCtx && clCtx) {
    const cImg = cCtx.createImageData(w, h);
    const rImg = rCtx.createImageData(w, h);
    const eImg = eCtx.createImageData(w, h);
    const clImg = clCtx.createImageData(w, h);

    for (let y = 0; y < h; y++) {
      const v = y / (h - 1);
      const lat = 90 - v * 180;
      const absLat = Math.abs(lat);
      for (let x = 0; x < w; x++) {
        const u = x / (w - 1);
        const lon = -180 + u * 360;
        const idx = (y * w + x) * 4;

        // Spherical noise sample for seamless wraparound
        const lonRad = (lon * Math.PI) / 180;
        const sx = Math.cos(lonRad) * 2.2 + 4.1;
        const sy = Math.sin(lonRad) * 2.2 + 2.7;
        const sz = lat / 36;
        const detail = fbm2D(sx + sz * 0.65, sy - sz * 0.55, 4);

        let landScore = 0;
        for (let b = 0; b < continentBlobs.length; b++) {
          const [blat, blon, rx, ry, bias] = continentBlobs[b];
          let dlon = Math.abs(lon - blon);
          if (dlon > 180) dlon = 360 - dlon;
          const dlat = lat - blat;
          const q = (dlon / rx) * (dlon / rx) + (dlat / ry) * (dlat / ry);
          if (q < 1.8) {
            const contrib = Math.max(0, 1 - q) * bias;
            if (contrib > landScore) landScore = contrib;
          }
        }

        const heightVal = landScore + (detail - 0.5) * 0.42;
        const isLand = heightVal > 0.16;

        let cr = 0;
        let cg = 0;
        let cb = 0;
        let rough = 52; // ~0.20 glossy ocean glint

        if (!isLand) {
          // Deep ocean bathymetry + turquoise coastal shelf
          const shelf = Math.max(0, Math.min(1, (heightVal + 0.04) / 0.2));
          const depth = Math.max(0, Math.min(1, (0.16 - heightVal) * 2.8));
          cr = Math.round(8 + shelf * 28 - depth * 4);
          cg = Math.round(28 + shelf * 92 - depth * 12);
          cb = Math.round(78 + shelf * 88 - depth * 22);
          rough = Math.round(46 + shelf * 14);
        } else {
          const elev = Math.max(0, Math.min(1, (heightVal - 0.16) / 0.45));
          rough = Math.round(218 + elev * 24); // ~0.88 matte terrain
          if (absLat > 68 || (absLat > 58 && elev > 0.52)) {
            // Polar ice cap
            cr = 224; cg = 232; cb = 240;
          } else if (absLat > 16 && absLat < 34 && lon > -18 && lon < 62) {
            // Sahara / Arabian desert belt
            cr = Math.round(182 + elev * 24);
            cg = Math.round(154 + elev * 18);
            cb = Math.round(108 + elev * 14);
          } else if (absLat < 22) {
            // Tropical rainforest
            cr = Math.round(34 + elev * 36);
            cg = Math.round(88 + elev * 28);
            cb = Math.round(42 + elev * 22);
          } else if (absLat < 52) {
            // Temperate plains & mountains
            cr = Math.round(58 + elev * 72);
            cg = Math.round(98 + elev * 42);
            cb = Math.round(52 + elev * 44);
          } else {
            // Boreal taiga
            cr = Math.round(56 + elev * 44);
            cg = Math.round(76 + elev * 38);
            cb = Math.round(54 + elev * 34);
          }
          if (elev > 0.68) {
            // High mountain rock & snowline
            const mt = (elev - 0.68) / 0.32;
            cr = Math.round(cr * (1 - mt) + 195 * mt);
            cg = Math.round(cg * (1 - mt) + 195 * mt);
            cb = Math.round(cb * (1 - mt) + 200 * mt);
          }
        }

        cImg.data[idx] = Math.max(0, Math.min(255, cr));
        cImg.data[idx + 1] = Math.max(0, Math.min(255, cg));
        cImg.data[idx + 2] = Math.max(0, Math.min(255, cb));
        cImg.data[idx + 3] = 255;

        rImg.data[idx] = rough;
        rImg.data[idx + 1] = rough;
        rImg.data[idx + 2] = rough;
        rImg.data[idx + 3] = 255;

        // Warm amber city lights (strictly on land)
        let glow = 0;
        if (isLand) {
          for (let i = 0; i < cityHubs.length; i++) {
            const [clat, clon, spread, inten] = cityHubs[i];
            let dl = Math.abs(lon - clon);
            if (dl > 180) dl = 360 - dl;
            const d2 = (lat - clat) * (lat - clat) + dl * dl;
            if (d2 < spread * spread * 2.4) {
              const g = Math.exp(-d2 / (spread * spread * 0.55)) * inten;
              if (g > glow) glow = g;
            }
          }
          const sparkle = hash2D(x * 0.9, y * 1.1);
          glow *= 0.45 + sparkle * 0.95;
        }
        eImg.data[idx] = Math.min(255, Math.round(glow * 255));
        eImg.data[idx + 1] = Math.min(255, Math.round(glow * 188));
        eImg.data[idx + 2] = Math.min(255, Math.round(glow * 88));
        eImg.data[idx + 3] = 255;

        // Swirling cloud bands (trade winds + mid-latitude cyclones)
        const cn = fbm2D(sx * 1.45 + Math.sin(lat * 0.08) * 0.9, sy * 1.45 + sz * 1.1, 4);
        const band = 0.08 * Math.cos(lat * 0.14);
        const cloudAlpha = Math.max(0, Math.min(1, (cn + band - 0.5) * 2.85));
        clImg.data[idx] = 246;
        clImg.data[idx + 1] = 250;
        clImg.data[idx + 2] = 255;
        clImg.data[idx + 3] = Math.round(cloudAlpha * 168);
      }
    }

    cCtx.putImageData(cImg, 0, 0);
    rCtx.putImageData(rImg, 0, 0);
    eCtx.putImageData(eImg, 0, 0);
    clCtx.putImageData(clImg, 0, 0);

    // Subtle accent halo around the highlighted nation's capital on albedo map
    const capX = ((capitalLatLon[1] + 180) / 360) * w;
    const capY = ((90 - capitalLatLon[0]) / 180) * h;
    const capGrad = cCtx.createRadialGradient(capX, capY, 1, capX, capY, w * 0.022);
    capGrad.addColorStop(0, accentHex || '#f59e0b');
    capGrad.addColorStop(1, 'rgba(245,158,11,0)');
    cCtx.fillStyle = capGrad;
    cCtx.beginPath();
    cCtx.arc(capX, capY, w * 0.022, 0, Math.PI * 2);
    cCtx.fill();
  }

  const colorMap = new THREE.CanvasTexture(colorCanvas);
  colorMap.colorSpace = THREE.SRGBColorSpace;
  colorMap.needsUpdate = true;

  const roughnessMap = new THREE.CanvasTexture(roughCanvas);
  roughnessMap.needsUpdate = true;

  const emissiveMap = new THREE.CanvasTexture(emisCanvas);
  emissiveMap.colorSpace = THREE.SRGBColorSpace;
  emissiveMap.needsUpdate = true;

  const cloudsMap = new THREE.CanvasTexture(cloudCanvas);
  cloudsMap.colorSpace = THREE.SRGBColorSpace;
  cloudsMap.needsUpdate = true;

  return { colorMap, roughnessMap, emissiveMap, cloudsMap };
}

function buildCannonShapeForPart(part: Model3DPart, halfExtents: THREE.Vector3): CANNON.Shape {
  const maxScale = Math.max(Math.abs(part.scale[0]), Math.abs(part.scale[1]), Math.abs(part.scale[2]), 0.1);
  if (part.type === 'sphere' || part.type === 'icosahedron' || part.type === 'dodecahedron' || part.type === 'octahedron') {
    const radius = Math.max(0.05, (part.size[0] ?? 0.65) * maxScale);
    return new CANNON.Sphere(radius);
  }
  if (part.type === 'cylinder') {
    const rTop = Math.max(0.03, (part.size[0] ?? 0.4) * Math.abs(part.scale[0]));
    const rBot = Math.max(0.03, (part.size[1] ?? part.size[0] ?? 0.4) * Math.abs(part.scale[0]));
    const height = Math.max(0.06, (part.size[2] ?? 1.2) * Math.abs(part.scale[1]));
    return new CANNON.Cylinder(rTop, rBot, height, 12);
  }
  return new CANNON.Box(
    new CANNON.Vec3(
      Math.max(0.04, halfExtents.x),
      Math.max(0.04, halfExtents.y),
      Math.max(0.04, halfExtents.z)
    )
  );
}

function buildThreeGeometry(part: Model3DPart, lowDetail: boolean, isPixel = false): THREE.BufferGeometry {
  const seg = isPixel ? 6 : lowDetail ? 16 : 28;
  const s = part.size;
  switch (part.type) {
    case 'sphere':
      return new THREE.SphereGeometry(Math.max(0.05, s[0] ?? 0.65), seg, isPixel ? 5 : seg);
    case 'cylinder':
      return new THREE.CylinderGeometry(
        Math.max(0.01, s[0] ?? 0.4),
        Math.max(0.01, s[1] ?? s[0] ?? 0.4),
        Math.max(0.05, s[2] ?? 1.2),
        seg
      );
    case 'cone':
      return new THREE.ConeGeometry(Math.max(0.05, s[0] ?? 0.6), Math.max(0.05, s[1] ?? 1.2), seg);
    case 'torus':
      return new THREE.TorusGeometry(
        Math.max(0.1, s[0] ?? 0.8),
        Math.max(0.02, s[1] ?? 0.2),
        isPixel ? 5 : lowDetail ? 12 : 20,
        isPixel ? 10 : lowDetail ? 28 : 48
      );
    case 'torusKnot':
      return new THREE.TorusKnotGeometry(
        Math.max(0.1, s[0] ?? 0.7),
        Math.max(0.02, s[1] ?? 0.18),
        isPixel ? 20 : lowDetail ? 48 : 88,
        isPixel ? 5 : lowDetail ? 10 : 16
      );
    case 'octahedron':
      return new THREE.OctahedronGeometry(Math.max(0.05, s[0] ?? 0.7), 0);
    case 'icosahedron':
      return new THREE.IcosahedronGeometry(Math.max(0.05, s[0] ?? 0.7), 0);
    case 'dodecahedron':
      return new THREE.DodecahedronGeometry(Math.max(0.05, s[0] ?? 0.7), 0);
    case 'capsule':
      return new THREE.CapsuleGeometry(
        Math.max(0.03, s[0] ?? 0.35),
        Math.max(0.05, s[1] ?? 0.9),
        isPixel ? 3 : lowDetail ? 6 : 10,
        seg
      );
    case 'lathe': {
      const pts =
        part.points2d && part.points2d.length >= 2
          ? part.points2d.map(([x, y]) => new THREE.Vector2(Math.max(0, x), y))
          : [
              new THREE.Vector2(0.05, -0.6),
              new THREE.Vector2(0.55, -0.2),
              new THREE.Vector2(0.42, 0.25),
              new THREE.Vector2(0.62, 0.6),
            ];
      return new THREE.LatheGeometry(pts, seg);
    }
    case 'tube': {
      const curvePts =
        part.curvePoints && part.curvePoints.length >= 2
          ? part.curvePoints.map(([x, y, z]) => new THREE.Vector3(x, y, z))
          : [
              new THREE.Vector3(-0.9, -0.3, 0),
              new THREE.Vector3(-0.3, 0.45, 0.35),
              new THREE.Vector3(0.4, -0.25, -0.3),
              new THREE.Vector3(0.95, 0.35, 0),
            ];
      const curve = new THREE.CatmullRomCurve3(curvePts);
      return new THREE.TubeGeometry(curve, isPixel ? 10 : lowDetail ? 24 : 44, Math.max(0.02, s[0] ?? 0.1), isPixel ? 5 : 12, false);
    }
    case 'extrude': {
      const shape = new THREE.Shape();
      if (part.points2d && part.points2d.length >= 3) {
        part.points2d.forEach(([x, y], idx) => {
          if (idx === 0) shape.moveTo(x, y);
          else shape.lineTo(x, y);
        });
        shape.closePath();
      } else {
        const hw = Math.max(0.05, (s[0] ?? 1) * 0.5);
        const hh = Math.max(0.05, (s[1] ?? 1) * 0.5);
        const rad = Math.min(hw, hh) * 0.16;
        shape.moveTo(-hw + rad, -hh);
        shape.lineTo(hw - rad, -hh);
        shape.quadraticCurveTo(hw, -hh, hw, -hh + rad);
        shape.lineTo(hw, hh - rad);
        shape.quadraticCurveTo(hw, hh, hw - rad, hh);
        shape.lineTo(-hw + rad, hh);
        shape.quadraticCurveTo(-hw, hh, -hw, hh - rad);
        shape.lineTo(-hw, -hh + rad);
        shape.quadraticCurveTo(-hw, -hh, -hw + rad, -hh);
      }
      const depth = Math.max(0.04, s[2] ?? 0.35);
      const bevelSize = Math.min(0.045, depth * 0.12);
      const geo = new THREE.ExtrudeGeometry(shape, {
        depth,
        bevelEnabled: true,
        bevelThickness: bevelSize,
        bevelSize,
        bevelSegments: lowDetail ? 2 : 3,
        curveSegments: lowDetail ? 8 : 16,
      });
      geo.center();
      return geo;
    }
    case 'plane':
      return new THREE.BoxGeometry(Math.max(0.05, s[0] ?? 2), Math.max(0.02, s[1] ?? 0.06), Math.max(0.05, s[2] ?? 2));
    case 'box':
    default:
      return new THREE.BoxGeometry(
        Math.max(0.05, s[0] ?? 1),
        Math.max(0.05, s[1] ?? 1),
        Math.max(0.05, s[2] ?? 1)
      );
  }
}

export const Model3DPanel: React.FC<Model3DPanelProps> = ({
  config,
  theme = 'dark',
  attachedImages,
  language,
}) => {
  const m3d = getUiExtras(language).model3d;
  const initialSpec = useMemo<Model3DSpec>(() => parseModel3DPayload(config), [config]);
  const isPixelTheme = useIsPixelTheme();
  const isLight = !isPixelTheme && theme === 'light';

  const mountRef = useRef<HTMLDivElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [wireframe, setWireframe] = useState<boolean>(Boolean(initialSpec.wireframe));
  const [autoRotate, setAutoRotate] = useState<boolean>(Boolean(initialSpec.autoRotate));
  const [isFloating, setIsFloating] = useState<boolean>(initialSpec.float !== false);
  const [materialPreset, setMaterialPreset] = useState<Model3DMaterialPreset>(initialSpec.material ?? 'auto');
  const [showMaterialsDrawer, setShowMaterialsDrawer] = useState<boolean>(false);
  const [showLightingDrawer, setShowLightingDrawer] = useState<boolean>(false);
  const [showPhysicsInspector, setShowPhysicsInspector] = useState<boolean>(false);
  const [physicsSimRunning, setPhysicsSimRunning] = useState<boolean>(false);
  const [liveCollisionCount, setLiveCollisionCount] = useState<number>(0);
  const [liveMaxSpeed, setLiveMaxSpeed] = useState<number>(0);
  const [isFullscreen, setIsFullscreen] = useState<boolean>(false);
  const [webglError, setWebglError] = useState<string | null>(null);

  const [lightingState, setLightingState] = useState<LightingControlState>({
    pointEnabled: true,
    pointIntensity: 1.8,
    dirEnabled: true,
    dirIntensity: 1.9,
    aoEnabled: true,
    aoIntensity: 0.85,
  });

  useEffect(() => {
    if (!isFullscreen) return;
    const lockToken = acquireFullscreenLock();
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setIsFullscreen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      releaseFullscreenLock(lockToken);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [isFullscreen]);

  // Surface material live sliders
  const defaultBaseMat = useMemo(() => {
    const first = initialSpec.parts[0];
    return {
      metalness: first?.metalness ?? 0.35,
      roughness: first?.roughness ?? 0.45,
      emissiveIntensity: first?.emissiveIntensity ?? 0,
      opacity: first?.opacity ?? 1,
      useOverride: false,
    };
  }, [initialSpec]);

  const [matState, setMatState] = useState<MaterialOverrideState>(defaultBaseMat);

  // Image-to-3D & Hybrid reconstruction state
  const hasCadParts = initialSpec.parts.length > 0;
  const hasProceduralScene =
    initialSpec.category === 'galaxy_3d' ||
    initialSpec.category === 'universe_3d' ||
    initialSpec.category === 'nation_3d' ||
    initialSpec.category === 'shape_4d' ||
    initialSpec.category === 'shape_5d';
  const hasBaseModel = hasCadParts || hasProceduralScene;
  const resolvedInitialImage = useMemo(() => {
    if (!initialSpec.imageSource) return undefined;
    return resolveImageDisplaySrc(initialSpec.imageSource, attachedImages);
  }, [initialSpec.imageSource, attachedImages]);

  const [customImageUrl, setCustomImageUrl] = useState<string | undefined>(resolvedInitialImage);
  const [reconMode, setReconMode] = useState<'volumetric' | 'lathe' | 'relief'>(() =>
    initialSpec.reconMode === 'lathe'
      ? 'lathe'
      : initialSpec.reconMode === 'relief'
      ? 'relief'
      : 'volumetric'
  );
  const [viewSourceMode, setViewSourceMode] = useState<'cad' | 'image'>(() =>
    initialSpec.reconMode === 'cad' && hasCadParts
      ? 'cad'
      : initialSpec.imageSource || !hasCadParts
      ? 'image'
      : 'cad'
  );
  const [imageDepthScale, setImageDepthScale] = useState<number>(() => initialSpec.depthScale ?? 0.85);
  const [extractedRelief, setExtractedRelief] = useState<ExtractedImageReliefGeometry | null>(null);
  const [sourceCanvasEl, setSourceCanvasEl] = useState<HTMLCanvasElement | null>(null);
  const [showRefPreview, setShowRefPreview] = useState<boolean>(false);
  const [extractError, setExtractError] = useState<string | null>(null);
  const [isExportingGlb, setIsExportingGlb] = useState<boolean>(false);

  // Disabled per user request: no volumetric/clay image-to-3D blob reconstruction
  const isShowingImage3D = false;

  // 4D interactive projection controls
  const [xwAngle, setXwAngle] = useState<number>(
    initialSpec.model5d?.xwAngle ?? initialSpec.model4d?.xwAngle ?? 0.45
  );
  const [ywAngle, setYwAngle] = useState<number>(
    initialSpec.model5d?.ywAngle ?? initialSpec.model4d?.ywAngle ?? 0.35
  );
  const [zwAngle, setZwAngle] = useState<number>(initialSpec.model4d?.zwAngle ?? 0.2);
  const [dist4d, setDist4d] = useState<number>(
    initialSpec.model5d?.distance4d ?? initialSpec.model4d?.distance4d ?? 2.8
  );

  // 5D extra interactive projection controls
  const [xvAngle, setXvAngle] = useState<number>(initialSpec.model5d?.xvAngle ?? 0.35);
  const [wvAngle, setWvAngle] = useState<number>(initialSpec.model5d?.wvAngle ?? 0.3);
  const [dist5d, setDist5d] = useState<number>(initialSpec.model5d?.distance5d ?? 3.4);

  // Cosmic & Nation realistic simulation controls
  const isCosmicOrNation =
    initialSpec.category === 'galaxy_3d' ||
    initialSpec.category === 'universe_3d' ||
    initialSpec.category === 'nation_3d';
  const [galaxyVariant, setGalaxyVariant] = useState<Galaxy3DVariant>(
    initialSpec.galaxy3d?.variant ?? 'milky_way'
  );
  const [galaxyArms, setGalaxyArms] = useState<number>(initialSpec.galaxy3d?.arms ?? 4);
  const [galaxySpinSpeed, setGalaxySpinSpeed] = useState<number>(
    initialSpec.galaxy3d?.rotationSpeed ?? 0.22
  );
  const [universeExpansion, setUniverseExpansion] = useState<number>(
    initialSpec.universe3d?.expansionScale ?? 1.0
  );
  const [universeShowFilaments, setUniverseShowFilaments] = useState<boolean>(
    initialSpec.universe3d?.showFilaments !== false
  );
  const [nationKey, setNationKey] = useState<NationPresetKey>(
    initialSpec.nation3d?.countryKey ?? 'vietnam'
  );
  const [nationViewStyle, setNationViewStyle] = useState<'diorama' | 'globe'>(
    initialSpec.nation3d?.viewStyle ?? 'diorama'
  );
  const [nationElevation, setNationElevation] = useState<number>(
    initialSpec.nation3d?.elevationScale ?? 1.0
  );
  const [nationCityDensity, setNationCityDensity] = useState<number>(
    initialSpec.nation3d?.cityDensity ?? 1.0
  );
  const [nationShowRoutes, setNationShowRoutes] = useState<boolean>(
    initialSpec.nation3d?.showRoutes !== false
  );
  const [dockCollapsed, setDockCollapsed] = useState<boolean>(false);

  // Mutable Three.js & Cannon.js refs so controls update in-place without rebuilding WebGLRenderer
  const sceneObjectsRef = useRef<{
    renderer?: THREE.WebGLRenderer;
    scene?: THREE.Scene;
    camera?: THREE.PerspectiveCamera;
    controls?: OrbitControls;
    modelGroup?: THREE.Group;
    physicsGroup?: THREE.Group;
    pointLight?: THREE.PointLight;
    keyLight?: THREE.DirectionalLight;
    rimLight?: THREE.DirectionalLight;
    hemiLight?: THREE.HemisphereLight;
    contactShadowMat?: THREE.MeshBasicMaterial;
    physicsWorld?: CANNON.World;
    groundBody?: CANNON.Body;
    meshes: Array<{
      mesh: THREE.Mesh;
      part: Model3DPart;
      material: THREE.MeshStandardMaterial;
      basePos: THREE.Vector3;
      baseQuat: THREE.Quaternion;
      simPos: THREE.Vector3;
      simVel: THREE.Vector3;
      halfExtents: THREE.Vector3;
      boxHelper?: THREE.Box3Helper;
      arrowHelper?: THREE.ArrowHelper;
      cannonBody?: CANNON.Body;
      defaultColorHex: number;
    }>;
    reliefMesh?: THREE.Mesh;
    reliefMat?: THREE.MeshStandardMaterial;
    photoTexture?: THREE.CanvasTexture;
    polytopeLines?: THREE.LineSegments;
    polytopeVerts?: THREE.InstancedMesh;
    polytopeSurface?: THREE.Mesh;
    polytopeSurfaceMat?: THREE.MeshStandardMaterial;
    overallBoxHelper?: THREE.Box3Helper;
    materialRegistry?: ProceduralMaterialRegistry;
    galaxyGroup?: THREE.Group;
    galaxyShaderMat?: THREE.ShaderMaterial;
    universeGalaxiesMesh?: THREE.InstancedMesh;
    universeFilaments?: THREE.LineSegments;
    universeClustersGroup?: THREE.Group;
    universeBaseData?: ReturnType<typeof generateUniverseCosmicWebData>;
    universeBaseColors?: Float32Array;
    nationWireframeMats?: THREE.MeshStandardMaterial[];
    globeCloudsMesh?: THREE.Mesh;
    oceanBumpTex?: THREE.CanvasTexture;
    flightPulses?: Array<{
      mesh: THREE.Mesh;
      curve: THREE.QuadraticBezierCurve3;
      speed: number;
      phase: number;
    }>;
  }>({ meshes: [] });

  const stateRefs = useRef({
    wireframe,
    autoRotate,
    isFloating,
    materialPreset,
    showPhysicsInspector,
    physicsSimRunning,
    lighting: lightingState,
    xwAngle,
    ywAngle,
    zwAngle,
    dist4d,
    xvAngle,
    wvAngle,
    dist5d,
    galaxySpinSpeed,
    universeExpansion,
    universeShowFilaments,
  });

  stateRefs.current = {
    wireframe,
    autoRotate,
    isFloating,
    materialPreset,
    showPhysicsInspector,
    physicsSimRunning,
    lighting: lightingState,
    xwAngle,
    ywAngle,
    zwAngle,
    dist4d,
    xvAngle,
    wvAngle,
    dist5d,
    galaxySpinSpeed,
    universeExpansion,
    universeShowFilaments,
  };

  useEffect(() => {
    setCustomImageUrl(resolvedInitialImage);
  }, [resolvedInitialImage]);

  useEffect(() => {
    setReconMode(
      initialSpec.reconMode === 'lathe'
        ? 'lathe'
        : initialSpec.reconMode === 'relief'
        ? 'relief'
        : 'volumetric'
    );
    setViewSourceMode(
      initialSpec.reconMode === 'cad' && initialSpec.parts.length > 0
        ? 'cad'
        : initialSpec.imageSource || initialSpec.parts.length === 0
        ? 'image'
        : 'cad'
    );
    setImageDepthScale(initialSpec.depthScale ?? 0.85);
    if (initialSpec.galaxy3d) {
      setGalaxyVariant(initialSpec.galaxy3d.variant);
      setGalaxyArms(initialSpec.galaxy3d.arms);
      setGalaxySpinSpeed(initialSpec.galaxy3d.rotationSpeed);
    }
    if (initialSpec.universe3d) {
      setUniverseExpansion(initialSpec.universe3d.expansionScale);
      setUniverseShowFilaments(initialSpec.universe3d.showFilaments);
    }
    if (initialSpec.nation3d) {
      setNationKey(initialSpec.nation3d.countryKey);
      setNationViewStyle(initialSpec.nation3d.viewStyle);
      setNationElevation(initialSpec.nation3d.elevationScale);
      setNationCityDensity(initialSpec.nation3d.cityDensity);
      setNationShowRoutes(initialSpec.nation3d.showRoutes);
    }
  }, [initialSpec]);

  // Disabled volumetric image-to-3D extraction so photos are never turned into melted blobs
  useEffect(() => {
    setExtractedRelief(null);
    setSourceCanvasEl(null);
    setExtractError(null);
  }, [customImageUrl, reconMode, imageDepthScale]);

  const handleUploadImageFor3D = useCallback((e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setCustomImageUrl(reader.result);
        setViewSourceMode('image');
      }
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  }, []);

  // Compute Physics summary for the active model
  const physicsSummary: ModelPhysicsSummary = useMemo(() => {
    if (isShowingImage3D && extractedRelief) {
      const [minX, minY, minZ] = extractedRelief.boundsMin;
      const [maxX, maxY, maxZ] = extractedRelief.boundsMax;
      const w = Number((maxX - minX).toFixed(2));
      const h = Number((maxY - minY).toFixed(2));
      const d = Number(Math.max(0.1, maxZ - minZ).toFixed(2));
      const m = extractedRelief.estimatedMassKg;
      return {
        totalMassKg: m,
        centerOfMass: [0, 0, Number(((minZ + maxZ) / 2).toFixed(2))],
        boundsMin: [Number(minX.toFixed(2)), Number(minY.toFixed(2)), Number(minZ.toFixed(2))],
        boundsMax: [Number(maxX.toFixed(2)), Number(maxY.toFixed(2)), Number(maxZ.toFixed(2))],
        dimensions: [w, h, d],
        momentOfInertia: [
          Number(((m * (h * h + d * d)) / 12).toFixed(2)),
          Number(((m * (w * w + d * d)) / 12).toFixed(2)),
          Number(((m * (w * w + h * h)) / 12).toFixed(2)),
        ],
        partCount: 1,
        parts: [
          {
            id: 'relief-mesh',
            label: m3d.imageExtrudeTitle,
            mass: m,
            center: [0, 0, Number(((minZ + maxZ) / 2).toFixed(2))],
            halfExtents: [w / 2, h / 2, d / 2],
            velocity: [0, 0.4, 0],
            speed: 0.4,
          },
        ],
      };
    }

    if (initialSpec.category === 'shape_4d' || initialSpec.category === 'shape_5d') {
      const s =
        initialSpec.category === 'shape_5d'
          ? initialSpec.model5d?.size ?? 1.35
          : initialSpec.model4d?.size ?? 1.35;
      const massMul = initialSpec.category === 'shape_5d' ? 5.6 : 4.2;
      return {
        totalMassKg: Number((s * massMul).toFixed(2)),
        centerOfMass: [0, 0, 0],
        boundsMin: [-s * 1.4, -s * 1.4, -s * 1.4],
        boundsMax: [s * 1.4, s * 1.4, s * 1.4],
        dimensions: [Number((s * 2.8).toFixed(2)), Number((s * 2.8).toFixed(2)), Number((s * 2.8).toFixed(2))],
        momentOfInertia: [Number((s * 2.1).toFixed(2)), Number((s * 2.1).toFixed(2)), Number((s * 2.1).toFixed(2))],
        partCount: 1,
        parts: [],
      };
    }

    return computePhysicsSummary(initialSpec.parts);
  }, [isShowingImage3D, extractedRelief, initialSpec, m3d.imageExtrudeTitle]);

  // Core Three.js scene mount & disposal
  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: true,
        alpha: true,
        powerPreference: 'high-performance',
      });
    } catch {
      setWebglError(m3d.webglError);
      return;
    }

    const gl = renderer.getContext();
    const dbgInfo = gl ? gl.getExtension('WEBGL_debug_renderer_info') : null;
    const gpuName = dbgInfo && gl ? String(gl.getParameter(dbgInfo.UNMASKED_RENDERER_WEBGL) || '') : '';
    const isSoftwareGl = /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpuName);

    renderer.setPixelRatio(
      Math.min(window.devicePixelRatio || 1, isSoftwareGl ? 1.5 : 2)
    );
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.05;
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    const width = container.clientWidth || 560;
    const height = container.clientHeight || 360;
    renderer.setSize(width, height);
    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const isSpaceScene = initialSpec.category === 'galaxy_3d' || initialSpec.category === 'universe_3d';
    scene.background = new THREE.Color(
      isSpaceScene
        ? '#04060d'
        : initialSpec.category === 'nation_3d' && nationViewStyle === 'globe'
        ? '#050814'
        : isPixelTheme
        ? '#0f0f1b'
        : isLight
        ? '#f4f6f8'
        : '#0b0e14'
    );

    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    const roomEnv = new RoomEnvironment();
    const envRT = pmremGenerator.fromScene(roomEnv, 0.04);
    scene.environment = envRT.texture;
    const initLightCfg = stateRefs.current.lighting;
    scene.environmentIntensity = initLightCfg.aoEnabled
      ? Math.min(1.6, 0.35 + initLightCfg.aoIntensity * 0.7)
      : 0.12;
    roomEnv.dispose();

    const camera = new THREE.PerspectiveCamera(44, width / height, 0.1, 120);
    camera.position.set(4.2, 3.1, 5.2);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.06;
    controls.minDistance = 1.2;
    controls.maxDistance = 26;

    // Dynamic Studio Lighting Rig: Ambient Occlusion (Hemisphere + IBL + Contact AO), Directional Lights, Point Light
    const hemi = new THREE.HemisphereLight(
      0xdbeafe,
      isLight ? 0xcbd5e1 : 0x1e293b,
      initLightCfg.aoEnabled ? initLightCfg.aoIntensity * 0.85 : 0.08
    );
    hemi.visible = initLightCfg.aoEnabled || (!initLightCfg.dirEnabled && !initLightCfg.pointEnabled);
    scene.add(hemi);

    const keyLight = new THREE.DirectionalLight(0xfff1e0, initLightCfg.dirIntensity);
    keyLight.position.set(5, 8, 6);
    keyLight.visible = initLightCfg.dirEnabled;
    if (!isSoftwareGl) {
      keyLight.castShadow = true;
      keyLight.shadow.mapSize.set(1024, 1024);
      keyLight.shadow.camera.near = 1;
      keyLight.shadow.camera.far = 28;
      keyLight.shadow.bias = -0.0005;
    }
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0x93c5fd, initLightCfg.dirIntensity * 0.42);
    rimLight.position.set(-5, 3, -4);
    rimLight.visible = initLightCfg.dirEnabled;
    scene.add(rimLight);

    const pointLight = new THREE.PointLight(0xfef08a, initLightCfg.pointIntensity, 28, 1.3);
    pointLight.position.set(-3.2, 3.6, 3.4);
    pointLight.visible = initLightCfg.pointEnabled;
    scene.add(pointLight);

    // Floating open stage by default (no floor circle or horizon lines unless explicitly requested)
    let floorMesh: THREE.Mesh | null = null;
    let contactShadowMesh: THREE.Mesh | null = null;
    let contactShadowTex: THREE.CanvasTexture | null = null;
    let contactShadowMat: THREE.MeshBasicMaterial | undefined;
    if (
      initialSpec.showFloor === true &&
      !isShowingImage3D &&
      initialSpec.category !== 'shape_4d' &&
      initialSpec.category !== 'shape_5d' &&
      !isCosmicOrNation
    ) {
      const floorGeo = new THREE.CircleGeometry(6.5, 48);
      const floorMat = new THREE.MeshStandardMaterial({
        color: isLight ? 0xe5e7eb : 0x111827,
        roughness: 0.88,
        metalness: 0.05,
        transparent: true,
        opacity: 0.55,
      });
      floorMesh = new THREE.Mesh(floorGeo, floorMat);
      floorMesh.rotation.x = -Math.PI / 2;
      floorMesh.position.y = -0.01;
      floorMesh.receiveShadow = true;
      scene.add(floorMesh);

      contactShadowTex = createContactShadowTexture();
      const shadowPlaneGeo = new THREE.PlaneGeometry(5.6, 5.6);
      contactShadowMat = new THREE.MeshBasicMaterial({
        map: contactShadowTex,
        transparent: true,
        opacity: initLightCfg.aoEnabled ? Math.min(0.75, initLightCfg.aoIntensity * 0.42) : 0,
        depthWrite: false,
      });
      contactShadowMesh = new THREE.Mesh(shadowPlaneGeo, contactShadowMat);
      contactShadowMesh.rotation.x = -Math.PI / 2;
      contactShadowMesh.position.y = 0.002;
      scene.add(contactShadowMesh);
    }

    // Cannon.js Rigid-Body Physics World
    const physicsWorld = new CANNON.World({
      gravity: new CANNON.Vec3(0, -9.82, 0),
    });
    physicsWorld.broadphase = new CANNON.SAPBroadphase(physicsWorld);
    physicsWorld.allowSleep = false;

    const cannonMat = new CANNON.Material('studioMat');
    const cannonContact = new CANNON.ContactMaterial(cannonMat, cannonMat, {
      friction: 0.38,
      restitution: 0.48,
    });
    physicsWorld.addContactMaterial(cannonContact);
    physicsWorld.defaultContactMaterial = cannonContact;

    const groundBody = new CANNON.Body({
      mass: 0,
      material: cannonMat,
      shape: new CANNON.Plane(),
    });
    groundBody.quaternion.setFromEuler(-Math.PI / 2, 0, 0);
    groundBody.position.set(0, 0, 0);
    physicsWorld.addBody(groundBody);

    const modelGroup = new THREE.Group();
    const physicsGroup = new THREE.Group();
    physicsGroup.visible = stateRefs.current.showPhysicsInspector;
    scene.add(modelGroup);
    scene.add(physicsGroup);

    const disposables: Array<{ dispose: () => void }> = [];
    const meshRecords: typeof sceneObjectsRef.current.meshes = [];
    const maxAniso = renderer.capabilities?.getMaxAnisotropy?.() || 4;
    const materialRegistry = new ProceduralMaterialRegistry(Math.min(8, maxAniso));

    sceneObjectsRef.current = {
      renderer,
      scene,
      camera,
      controls,
      modelGroup,
      physicsGroup,
      pointLight,
      keyLight,
      rimLight,
      hemiLight: hemi,
      contactShadowMat,
      physicsWorld,
      groundBody,
      meshes: meshRecords,
      materialRegistry,
    };

    if (isShowingImage3D && extractedRelief) {
      // Image-to-3D reconstructed mesh (Volumetric double-sided solid / 360 Lathe / Relief)
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.BufferAttribute(extractedRelief.positions, 3));
      geo.setAttribute('color', new THREE.BufferAttribute(extractedRelief.colors, 3));
      if (extractedRelief.uvs) {
        geo.setAttribute('uv', new THREE.BufferAttribute(extractedRelief.uvs, 2));
      }
      geo.setIndex(new THREE.BufferAttribute(extractedRelief.indices, 1));
      geo.computeVertexNormals();

      let photoTex: THREE.CanvasTexture | null = null;
      if (sourceCanvasEl) {
        photoTex = new THREE.CanvasTexture(sourceCanvasEl);
        photoTex.colorSpace = THREE.SRGBColorSpace;
        if (isPixelTheme) {
          photoTex.minFilter = THREE.NearestFilter;
          photoTex.magFilter = THREE.NearestFilter;
          photoTex.generateMipmaps = false;
        } else {
          photoTex.anisotropy = Math.min(8, maxAniso);
        }
        photoTex.wrapS = THREE.ClampToEdgeWrapping;
        photoTex.wrapT = THREE.ClampToEdgeWrapping;
        photoTex.needsUpdate = true;
        disposables.push(photoTex);
      }
      sceneObjectsRef.current.photoTexture = photoTex ?? undefined;

      const activePreset = stateRefs.current.materialPreset;
      const presetCfg = MODEL_MATERIAL_PRESETS.find((p) => p.id === activePreset);
      const texBundle = activePreset !== 'auto' ? materialRegistry.getBundle(activePreset) : null;
      const usePhotoMap = Boolean(photoTex) && activePreset === 'auto';

      const mat = new THREE.MeshStandardMaterial({
        color: new THREE.Color('#ffffff'),
        vertexColors: !usePhotoMap && !texBundle,
        map: usePhotoMap ? photoTex : texBundle?.map ?? null,
        bumpMap: texBundle?.bumpMap ?? null,
        bumpScale: texBundle && presetCfg ? presetCfg.bumpScale : 0,
        roughnessMap: texBundle?.roughnessMap ?? null,
        flatShading: isPixelTheme,
        metalness: matState.useOverride
          ? matState.metalness
          : texBundle && presetCfg
          ? presetCfg.metalness
          : 0.14,
        roughness: matState.useOverride
          ? matState.roughness
          : texBundle && presetCfg
          ? presetCfg.roughness
          : 0.48,
        emissive: new THREE.Color('#1d4ed8'),
        emissiveIntensity: matState.useOverride ? matState.emissiveIntensity : 0,
        transparent: matState.useOverride ? matState.opacity < 0.99 : false,
        opacity: matState.useOverride ? matState.opacity : 1,
        wireframe: stateRefs.current.wireframe,
        side: THREE.DoubleSide,
      });
      const mesh = new THREE.Mesh(geo, mat);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      modelGroup.add(mesh);
      disposables.push(geo, mat);

      sceneObjectsRef.current.reliefMesh = mesh;
      sceneObjectsRef.current.reliefMat = mat;

      const box = new THREE.Box3().setFromObject(mesh);
      const boxHelper = new THREE.Box3Helper(box, 0x22d3ee);
      physicsGroup.add(boxHelper);
      sceneObjectsRef.current.overallBoxHelper = boxHelper;

      const velDir = new THREE.Vector3(0, 1, 0);
      const arrow = new THREE.ArrowHelper(velDir, new THREE.Vector3(0, 0, 0.35), 1.1, 0xf59e0b, 0.2, 0.1);
      physicsGroup.add(arrow);
      disposables.push(boxHelper, arrow);

      if (extractedRelief.mode === 'relief') {
        camera.position.set(0, 0.4, 4.4);
      } else {
        camera.position.set(1.85, 0.95, 3.85);
      }
      controls.target.set(0, 0, 0);
      controls.update();
    } else if (
      (initialSpec.category === 'shape_4d' && initialSpec.model4d) ||
      (initialSpec.category === 'shape_5d' && initialSpec.model5d)
    ) {
      // 4D or 5D Polytope live interactive projection + optional Solid facet shell
      const is5dScene = initialSpec.category === 'shape_5d' && Boolean(initialSpec.model5d);
      const frame = is5dScene
        ? generate5DPolytopeFrame(
            {
              ...initialSpec.model5d!,
              distance5d: stateRefs.current.dist5d,
              distance4d: stateRefs.current.dist4d,
            },
            {
              xw: stateRefs.current.xwAngle,
              yw: stateRefs.current.ywAngle,
              xv: stateRefs.current.xvAngle,
              wv: stateRefs.current.wvAngle,
            }
          )
        : generate4DPolytopeFrame(
            { ...initialSpec.model4d!, distance4d: stateRefs.current.dist4d },
            {
              xw: stateRefs.current.xwAngle,
              yw: stateRefs.current.ywAngle,
              zw: stateRefs.current.zwAngle,
            }
          );

      const edgeColor = is5dScene
        ? initialSpec.model5d!.edgeColor || '#a78bfa'
        : initialSpec.model4d!.edgeColor || '#38bdf8';
      const vertexColor = is5dScene
        ? initialSpec.model5d!.vertexColor || '#f8fafc'
        : initialSpec.model4d!.vertexColor || '#f8fafc';

      const posArr = new Float32Array(frame.edges.length * 6);
      frame.edges.forEach(([a, b], idx) => {
        const va = frame.vertices[a];
        const vb = frame.vertices[b];
        posArr[idx * 6] = va[0];
        posArr[idx * 6 + 1] = va[1];
        posArr[idx * 6 + 2] = va[2];
        posArr[idx * 6 + 3] = vb[0];
        posArr[idx * 6 + 4] = vb[1];
        posArr[idx * 6 + 5] = vb[2];
      });
      const lineGeo = new THREE.BufferGeometry();
      lineGeo.setAttribute('position', new THREE.BufferAttribute(posArr, 3));
      const lineMat = new THREE.LineBasicMaterial({
        color: new THREE.Color(edgeColor),
        transparent: true,
        opacity: 0.92,
      });
      const lines = new THREE.LineSegments(lineGeo, lineMat);
      modelGroup.add(lines);
      disposables.push(lineGeo, lineMat);
      sceneObjectsRef.current.polytopeLines = lines;

      if (frame.faces.length > 0) {
        const facePosArr = new Float32Array(frame.faces.length * 9);
        frame.faces.forEach(([ia, ib, ic], fIdx) => {
          const va = frame.vertices[ia];
          const vb = frame.vertices[ib];
          const vc = frame.vertices[ic];
          facePosArr[fIdx * 9] = va[0];
          facePosArr[fIdx * 9 + 1] = va[1];
          facePosArr[fIdx * 9 + 2] = va[2];
          facePosArr[fIdx * 9 + 3] = vb[0];
          facePosArr[fIdx * 9 + 4] = vb[1];
          facePosArr[fIdx * 9 + 5] = vb[2];
          facePosArr[fIdx * 9 + 6] = vc[0];
          facePosArr[fIdx * 9 + 7] = vc[1];
          facePosArr[fIdx * 9 + 8] = vc[2];
        });
        const faceGeo = new THREE.BufferGeometry();
        faceGeo.setAttribute('position', new THREE.BufferAttribute(facePosArr, 3));
        faceGeo.computeVertexNormals();
        const faceMat = new THREE.MeshStandardMaterial({
          color: new THREE.Color(edgeColor),
          metalness: matState.useOverride ? matState.metalness : 0.25,
          roughness: matState.useOverride ? matState.roughness : 0.35,
          emissive: new THREE.Color(edgeColor),
          emissiveIntensity: matState.useOverride ? matState.emissiveIntensity : 0.08,
          transparent: true,
          opacity: matState.useOverride ? Math.min(0.65, matState.opacity * 0.28) : 0.16,
          side: THREE.DoubleSide,
          depthWrite: false,
        });
        const faceMesh = new THREE.Mesh(faceGeo, faceMat);
        faceMesh.visible = !stateRefs.current.wireframe;
        modelGroup.add(faceMesh);
        disposables.push(faceGeo, faceMat);
        sceneObjectsRef.current.polytopeSurface = faceMesh;
        sceneObjectsRef.current.polytopeSurfaceMat = faceMat;
      }

      const sphereGeo = new THREE.SphereGeometry(is5dScene ? 0.048 : 0.055, 12, 12);
      const sphereMat = new THREE.MeshStandardMaterial({
        color: new THREE.Color(vertexColor),
        metalness: 0.5,
        roughness: 0.25,
        emissive: new THREE.Color(edgeColor),
        emissiveIntensity: 0.35,
      });
      const inst = new THREE.InstancedMesh(sphereGeo, sphereMat, frame.vertices.length);
      const dummy = new THREE.Object3D();
      frame.vertices.forEach((v, idx) => {
        dummy.position.set(v[0], v[1], v[2]);
        dummy.updateMatrix();
        inst.setMatrixAt(idx, dummy.matrix);
      });
      inst.instanceMatrix.needsUpdate = true;
      modelGroup.add(inst);
      disposables.push(sphereGeo, sphereMat);
      sceneObjectsRef.current.polytopeVerts = inst;

      const box = new THREE.Box3().setFromObject(modelGroup);
      const boxHelper = new THREE.Box3Helper(box, 0x22d3ee);
      physicsGroup.add(boxHelper);
      sceneObjectsRef.current.overallBoxHelper = boxHelper;
      disposables.push(boxHelper);

      camera.position.set(is5dScene ? 4.0 : 3.4, is5dScene ? 2.8 : 2.4, is5dScene ? 5.0 : 4.4);
      controls.target.set(0, 0, 0);
      controls.update();
    } else if (initialSpec.category === 'galaxy_3d') {
      // Photorealistic Spiral / Barred Spiral Galaxy with custom GLSL twinkling star shader
      const baseSpec = initialSpec.galaxy3d ?? {
        variant: 'milky_way' as Galaxy3DVariant,
        starCount: 10000,
        arms: 4,
        radius: 6.2,
        spin: 1.55,
        rotationSpeed: 0.22,
        coreColor: '#fff6da',
        innerColor: '#7dd3fc',
        outerColor: '#818cf8',
        showDustLanes: true,
        showSolarMarker: true,
      };
      const effSpec = {
        ...baseSpec,
        variant: galaxyVariant,
        arms: galaxyArms,
        starCount: isSoftwareGl ? Math.min(baseSpec.starCount, 4200) : Math.min(baseSpec.starCount, 11000),
      };
      const buffers = generateSpiralGalaxyBuffers(effSpec, 42);
      const gGroup = new THREE.Group();
      // Tilt gracefully for dramatic spiral viewing perspective
      gGroup.rotation.x = 0.28;
      gGroup.rotation.z = -0.14;
      modelGroup.add(gGroup);
      sceneObjectsRef.current.galaxyGroup = gGroup;

      // Deep halo stars
      const haloGeo = new THREE.BufferGeometry();
      haloGeo.setAttribute('position', new THREE.BufferAttribute(buffers.haloPositions, 3));
      haloGeo.setAttribute('color', new THREE.BufferAttribute(buffers.haloColors, 3));
      const softStarTex = createSoftGlowTexture('rgba(255,255,255,0.92)', 'rgba(210,225,245,0.16)');
      const haloMat = new THREE.PointsMaterial({
        size: 0.11,
        map: softStarTex,
        vertexColors: true,
        transparent: true,
        opacity: 0.42,
        depthWrite: false,
      });
      gGroup.add(new THREE.Points(haloGeo, haloMat));
      disposables.push(haloGeo, haloMat, softStarTex);

      // Dark sepia dust absorption lanes
      if (buffers.dustCount > 0) {
        const dustGeo = new THREE.BufferGeometry();
        dustGeo.setAttribute('position', new THREE.BufferAttribute(buffers.dustPositions, 3));
        const dustTex = createSoftGlowTexture('rgba(34,20,14,0.58)', 'rgba(24,14,10,0.22)');
        const dustMat = new THREE.PointsMaterial({
          size: 0.48,
          map: dustTex,
          transparent: true,
          opacity: 0.48,
          depthWrite: false,
        });
        gGroup.add(new THREE.Points(dustGeo, dustMat));
        disposables.push(dustGeo, dustMat, dustTex);
      }

      // Subtle H-II emission nebulae knots (restrained, natural)
      if (buffers.nebulaCount > 0) {
        const nebGeo = new THREE.BufferGeometry();
        nebGeo.setAttribute('position', new THREE.BufferAttribute(buffers.nebulaPositions, 3));
        nebGeo.setAttribute('color', new THREE.BufferAttribute(buffers.nebulaColors, 3));
        const nebTex = createSoftGlowTexture('rgba(255,255,255,0.55)', 'rgba(235,175,205,0.12)');
        const nebMat = new THREE.PointsMaterial({
          size: 0.56,
          map: nebTex,
          vertexColors: true,
          transparent: true,
          opacity: 0.15,
          depthWrite: false,
        });
        gGroup.add(new THREE.Points(nebGeo, nebMat));
        disposables.push(nebGeo, nebMat, nebTex);
      }

      // Custom GLSL ShaderMaterial for crisp natural stars (minimal halo, no neon blow-out)
      const starGeo = new THREE.BufferGeometry();
      starGeo.setAttribute('position', new THREE.BufferAttribute(buffers.positions, 3));
      starGeo.setAttribute('color', new THREE.BufferAttribute(buffers.colors, 3));
      starGeo.setAttribute('aSize', new THREE.BufferAttribute(buffers.sizes, 1));
      starGeo.setAttribute('aPhase', new THREE.BufferAttribute(buffers.phases, 1));
      const starShaderMat = new THREE.ShaderMaterial({
        uniforms: {
          uTime: { value: 0 },
          uPixelRatio: { value: Math.min(window.devicePixelRatio || 1, isSoftwareGl ? 1.5 : 2) },
        },
        vertexShader: `
          attribute float aSize;
          attribute float aPhase;
          varying vec3 vColor;
          varying float vTwinkle;
          uniform float uTime;
          uniform float uPixelRatio;
          void main() {
            vColor = color;
            vTwinkle = 0.88 + 0.12 * sin(uTime * 1.4 + aPhase);
            vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
            float dist = max(1.0, -mvPosition.z);
            gl_PointSize = clamp(aSize * uPixelRatio * (86.0 / dist), 1.2, 13.0);
            gl_Position = projectionMatrix * mvPosition;
          }
        `,
        fragmentShader: `
          varying vec3 vColor;
          varying float vTwinkle;
          void main() {
            float d = length(gl_PointCoord - vec2(0.5));
            if (d > 0.5) discard;
            float core = exp(-d * d * 56.0);
            float halo = pow(max(0.0, 1.0 - d * 2.0), 3.6) * 0.18;
            float alpha = clamp((core + halo) * vTwinkle, 0.0, 0.92);
            vec3 col = mix(vColor, vec3(1.0, 0.98, 0.94), core * 0.45);
            gl_FragColor = vec4(col, alpha);
          }
        `,
        transparent: true,
        depthWrite: false,
        vertexColors: true,
      });
      gGroup.add(new THREE.Points(starGeo, starShaderMat));
      sceneObjectsRef.current.galaxyShaderMat = starShaderMat;
      disposables.push(starGeo, starShaderMat);

      // Restrained natural central galactic bulge (soft density, not over-bright)
      const coreGlowTex = createSoftGlowTexture('rgba(255,244,218,0.85)', 'rgba(225,182,126,0.28)');
      const coreSpriteMat = new THREE.SpriteMaterial({
        map: coreGlowTex,
        color: new THREE.Color(effSpec.coreColor || '#fff2d2'),
        transparent: true,
        opacity: 0.42,
        depthWrite: false,
      });
      const coreSprite = new THREE.Sprite(coreSpriteMat);
      coreSprite.scale.set(effSpec.variant === 'milky_way' ? 2.7 : 2.1, 1.6, 1);
      gGroup.add(coreSprite);

      const barSpriteMat = new THREE.SpriteMaterial({
        map: coreGlowTex,
        color: new THREE.Color('#deb37a'),
        transparent: true,
        opacity: 0.14,
        depthWrite: false,
      });
      const barSprite = new THREE.Sprite(barSpriteMat);
      barSprite.scale.set(effSpec.variant === 'milky_way' ? 3.8 : 2.9, 2.3, 1);
      gGroup.add(barSprite);
      disposables.push(coreGlowTex, coreSpriteMat, barSpriteMat);

      // Orion Spur / Solar System subtle marker ring on Milky Way
      if (effSpec.variant === 'milky_way' && effSpec.showSolarMarker !== false) {
        const sunR = effSpec.radius * 0.56;
        const ringGeo = new THREE.RingGeometry(0.11, 0.145, 32);
        const ringMat = new THREE.MeshBasicMaterial({
          color: 0x38bdf8,
          side: THREE.DoubleSide,
          transparent: true,
          opacity: 0.65,
        });
        const sunRing = new THREE.Mesh(ringGeo, ringMat);
        sunRing.rotation.x = -Math.PI / 2;
        sunRing.position.set(sunR * 0.72, 0.08, sunR * 0.55);
        gGroup.add(sunRing);
        disposables.push(ringGeo, ringMat);
      }

      controls.maxDistance = 32;
      camera.position.set(0.8, 5.4, 9.6);
      controls.target.set(0, 0, 0);
      controls.update();
    } else if (initialSpec.category === 'universe_3d') {
      // Cosmic Web & Hubble Expansion with procedural spiral-disc galaxy instances & redshift tint
      const uSpec = initialSpec.universe3d ?? {
        galaxyCount: 340,
        clusterCount: 9,
        expansionScale: 1.0,
        cosmicAgeGyr: 13.8,
        showFilaments: true,
        showBackgroundStars: true,
        accentColor: '#60a5fa',
      };
      const effUSpec = {
        ...uSpec,
        galaxyCount: isSoftwareGl ? Math.min(uSpec.galaxyCount, 200) : Math.min(uSpec.galaxyCount, 420),
        showFilaments: true,
      };
      const data = generateUniverseCosmicWebData(effUSpec, 108);
      sceneObjectsRef.current.universeBaseData = data;

      // Deep background starfield
      if (data.bgStarPositions.length > 0) {
        const bgGeo = new THREE.BufferGeometry();
        bgGeo.setAttribute('position', new THREE.BufferAttribute(data.bgStarPositions, 3));
        bgGeo.setAttribute('color', new THREE.BufferAttribute(data.bgStarColors, 3));
        const bgTex = createSoftGlowTexture('rgba(255,255,255,0.88)', 'rgba(195,212,235,0.14)');
        const bgMat = new THREE.PointsMaterial({
          size: 0.12,
          map: bgTex,
          vertexColors: true,
          transparent: true,
          opacity: 0.52,
          depthWrite: false,
        });
        modelGroup.add(new THREE.Points(bgGeo, bgMat));
        disposables.push(bgGeo, bgMat, bgTex);
      }

      // Curved cosmic web filament bridges (clean, restrained)
      if (data.filamentSegments.length > 0) {
        const filGeo = new THREE.BufferGeometry();
        filGeo.setAttribute('position', new THREE.BufferAttribute(data.filamentSegments, 3));
        filGeo.setAttribute('color', new THREE.BufferAttribute(data.filamentColors, 3));
        const filMat = new THREE.LineBasicMaterial({
          vertexColors: true,
          transparent: true,
          opacity: 0.24,
          depthWrite: false,
        });
        const filLines = new THREE.LineSegments(filGeo, filMat);
        filLines.visible = stateRefs.current.universeShowFilaments;
        modelGroup.add(filLines);
        sceneObjectsRef.current.universeFilaments = filLines;
        disposables.push(filGeo, filMat);
      }

      // Supercluster soft density halos (no bright glow blobs)
      const clusterGroup = new THREE.Group();
      const clusterTex = createSoftGlowTexture('rgba(240,238,225,0.6)', 'rgba(130,165,220,0.14)');
      data.clusters.forEach((c) => {
        const cMat = new THREE.SpriteMaterial({
          map: clusterTex,
          color: new THREE.Color(c.color),
          transparent: true,
          opacity: 0.16,
          depthWrite: false,
        });
        const sp = new THREE.Sprite(cMat);
        sp.position.set(c.x, c.y, c.z);
        sp.scale.set(c.radius * 1.45, c.radius * 1.45, 1);
        clusterGroup.add(sp);
        disposables.push(cMat);
      });
      modelGroup.add(clusterGroup);
      sceneObjectsRef.current.universeClustersGroup = clusterGroup;
      disposables.push(clusterTex);

      // Instanced spiral galaxy discs textured procedurally (crisp, non-blown-out)
      const discTex = createSpiralGalaxySpriteTexture();
      const discGeo = new THREE.PlaneGeometry(0.42, 0.42);
      const discMat = new THREE.MeshBasicMaterial({
        map: discTex,
        transparent: true,
        opacity: 0.72,
        side: THREE.DoubleSide,
        depthWrite: false,
      });
      const inst = new THREE.InstancedMesh(discGeo, discMat, data.galaxies.length);
      const dummy = new THREE.Object3D();
      const baseColors = new Float32Array(data.galaxies.length * 3);
      const col = new THREE.Color();
      data.galaxies.forEach((g, idx) => {
        dummy.position.set(g.x, g.y, g.z);
        dummy.rotation.set(g.rotX, g.rotY, g.rotZ);
        dummy.scale.setScalar(g.scale);
        dummy.updateMatrix();
        inst.setMatrixAt(idx, dummy.matrix);
        col.set(g.color);
        baseColors[idx * 3] = col.r;
        baseColors[idx * 3 + 1] = col.g;
        baseColors[idx * 3 + 2] = col.b;
        inst.setColorAt(idx, col);
      });
      inst.instanceMatrix.needsUpdate = true;
      if (inst.instanceColor) inst.instanceColor.needsUpdate = true;
      modelGroup.add(inst);
      sceneObjectsRef.current.universeGalaxiesMesh = inst;
      sceneObjectsRef.current.universeBaseColors = baseColors;
      disposables.push(discGeo, discMat, discTex);

      controls.maxDistance = 36;
      camera.position.set(0.6, 5.2, 11.4);
      controls.target.set(0, 0, 0);
      controls.update();
    } else if (initialSpec.category === 'nation_3d') {
      // Photorealistic Nation Simulation: PBR Orbital Globe OR Coastal Biome Diorama
      const preset = getNationPresetData(nationKey, initialSpec.nation3d?.countryName);
      const nationMats: THREE.MeshStandardMaterial[] = [];
      const pulseList: Array<{ mesh: THREE.Mesh; curve: THREE.QuadraticBezierCurve3; speed: number; phase: number }> = [];
      sceneObjectsRef.current.nationWireframeMats = nationMats;
      sceneObjectsRef.current.flightPulses = pulseList;

      if (nationViewStyle === 'globe') {
        const radius = 2.15;
        const maps = createRealisticEarthMaps(preset.capitalLatLon, preset.primaryColor, isSoftwareGl);
        const globeGeo = new THREE.SphereGeometry(radius, isSoftwareGl ? 40 : 64, isSoftwareGl ? 28 : 48);
        const globeMat = new THREE.MeshStandardMaterial({
          map: maps.colorMap,
          roughnessMap: maps.roughnessMap,
          roughness: 1.0,
          metalness: 0.12,
          emissive: new THREE.Color('#ffc975'),
          emissiveMap: maps.emissiveMap,
          emissiveIntensity: 0.3,
        });
        const globeMesh = new THREE.Mesh(globeGeo, globeMat);
        modelGroup.add(globeMesh);
        nationMats.push(globeMat);
        disposables.push(globeGeo, globeMat, maps.colorMap, maps.roughnessMap, maps.emissiveMap);

        // Drifting translucent cloud sphere
        const cloudGeo = new THREE.SphereGeometry(radius * 1.018, isSoftwareGl ? 32 : 48, isSoftwareGl ? 22 : 36);
        const cloudMat = new THREE.MeshStandardMaterial({
          map: maps.cloudsMap,
          transparent: true,
          opacity: 0.78,
          roughness: 0.95,
          metalness: 0.0,
          depthWrite: false,
        });
        const cloudMesh = new THREE.Mesh(cloudGeo, cloudMat);
        modelGroup.add(cloudMesh);
        sceneObjectsRef.current.globeCloudsMesh = cloudMesh;
        disposables.push(cloudGeo, cloudMat, maps.cloudsMap);

        // Thin natural Rayleigh atmosphere limb
        const atmoGeo = new THREE.SphereGeometry(radius * 1.075, 40, 32);
        const atmoMat = new THREE.ShaderMaterial({
          uniforms: { uColor: { value: new THREE.Color('#6fa8dc') } },
          vertexShader: `
            varying vec3 vNormal;
            varying vec3 vViewDir;
            void main() {
              vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
              vNormal = normalize(normalMatrix * normal);
              vViewDir = normalize(-mvPos.xyz);
              gl_Position = projectionMatrix * mvPos;
            }
          `,
          fragmentShader: `
            uniform vec3 uColor;
            varying vec3 vNormal;
            varying vec3 vViewDir;
            void main() {
              float rim = pow(max(0.0, 0.68 - dot(vNormal, vViewDir)), 4.0);
              gl_FragColor = vec4(uColor, rim * 0.36);
            }
          `,
          side: THREE.BackSide,
          transparent: true,
          depthWrite: false,
        });
        modelGroup.add(new THREE.Mesh(atmoGeo, atmoMat));
        disposables.push(atmoGeo, atmoMat);

        // Capital glowing beacon pin
        const capPos = latLonToSphereVec(preset.capitalLatLon[0], preset.capitalLatLon[1], radius * 1.01, new THREE.Vector3());
        const pinGeo = new THREE.SphereGeometry(0.055, 16, 16);
        const pinMat = new THREE.MeshBasicMaterial({ color: preset.primaryColor || '#f59e0b' });
        const pin = new THREE.Mesh(pinGeo, pinMat);
        pin.position.copy(capPos);
        modelGroup.add(pin);
        disposables.push(pinGeo, pinMat);

        // Orbital great-circle flight arcs + animated luminous pulse spheres
        if (nationShowRoutes) {
          const hubs: Array<[number, number]> = [
            [35.7, 139.7], [48.8, 2.3], [40.7, -74.0], [1.3, 103.8], [-33.9, 151.2],
          ];
          const pulseGeo = new THREE.SphereGeometry(0.036, 12, 12);
          const pulseMat = new THREE.MeshBasicMaterial({ color: '#fde68a' });
          disposables.push(pulseGeo, pulseMat);

          hubs.forEach((hub, i) => {
            const p0 = capPos.clone();
            const p1 = latLonToSphereVec(hub[0], hub[1], radius * 1.01, new THREE.Vector3());
            if (p0.distanceTo(p1) < 0.35) return;
            const mid = p0.clone().add(p1).multiplyScalar(0.5).normalize().multiplyScalar(radius * (1.22 + i * 0.035));
            const curve = new THREE.QuadraticBezierCurve3(p0, mid, p1);
            const tubeGeo = new THREE.TubeGeometry(curve, 32, 0.0085, 6, false);
            const tubeMat = new THREE.MeshBasicMaterial({
              color: i % 2 === 0 ? '#7dd3fc' : '#fcd34d',
              transparent: true,
              opacity: 0.45,
            });
            modelGroup.add(new THREE.Mesh(tubeGeo, tubeMat));
            disposables.push(tubeGeo, tubeMat);

            const pulse = new THREE.Mesh(pulseGeo, pulseMat);
            modelGroup.add(pulse);
            pulseList.push({ mesh: pulse, curve, speed: 0.22 + (i % 3) * 0.06, phase: i * 0.27 });
          });
        }

        // Rotate globe smoothly toward highlighted nation
        modelGroup.rotation.y = ((preset.capitalLatLon[1] + 90) * Math.PI) / 180;
        camera.position.set(0.5, 2.2, 5.8);
        controls.target.set(0, 0, 0);
        controls.update();
      } else {
        // Coastal Biome Diorama Mode
        const terrainTex = createTerrainBiomeTextures(preset.terrainColor);
        const oceanBump = createOceanRippleBumpTexture();
        const winTex = createWindowGridTexture();
        sceneObjectsRef.current.oceanBumpTex = oceanBump;
        disposables.push(terrainTex.map, terrainTex.bumpMap, oceanBump, winTex);

        // Animated glossy ocean disc
        const oceanGeo = new THREE.CylinderGeometry(4.65, 4.72, 0.22, 64);
        const oceanMat = new THREE.MeshStandardMaterial({
          color: new THREE.Color(preset.oceanColor || '#0c4a6e'),
          roughness: 0.18,
          metalness: 0.24,
          bumpMap: oceanBump,
          bumpScale: 0.03,
        });
        const oceanMesh = new THREE.Mesh(oceanGeo, oceanMat);
        oceanMesh.position.y = -0.14;
        oceanMesh.receiveShadow = true;
        modelGroup.add(oceanMesh);
        nationMats.push(oceanMat);
        disposables.push(oceanGeo, oceanMat);

        // Planar UV helper so biome textures map seamlessly across extruded nation polygon & islands
        const applyPlanarUVs = (geo: THREE.BufferGeometry, uvScale = 0.28) => {
          const pos = geo.getAttribute('position');
          const uvArr = new Float32Array(pos.count * 2);
          for (let i = 0; i < pos.count; i++) {
            uvArr[i * 2] = pos.getX(i) * uvScale + 0.5;
            uvArr[i * 2 + 1] = pos.getY(i) * uvScale + 0.5;
          }
          geo.setAttribute('uv', new THREE.BufferAttribute(uvArr, 2));
        };

        const landMat = new THREE.MeshStandardMaterial({
          map: terrainTex.map,
          bumpMap: terrainTex.bumpMap,
          bumpScale: 0.06,
          roughness: 0.78,
          metalness: 0.04,
        });
        const shelfMat = new THREE.MeshStandardMaterial({
          color: '#14b8a6',
          transparent: true,
          opacity: 0.34,
          roughness: 0.25,
          metalness: 0.05,
        });
        nationMats.push(landMat);
        disposables.push(landMat, shelfMat);

        const buildLandMass = (pts: [number, number][], depth: number) => {
          if (pts.length < 3) return;
          const shape = new THREE.Shape();
          shape.moveTo(pts[0][0], -pts[0][1]);
          for (let i = 1; i < pts.length; i++) shape.lineTo(pts[i][0], -pts[i][1]);
          shape.closePath();

          // Turquoise shallow coastal shelf
          const shelfGeo = new THREE.ExtrudeGeometry(shape, {
            depth: 0.05,
            bevelEnabled: true,
            bevelThickness: 0.02,
            bevelSize: 0.14,
            bevelSegments: 2,
          });
          const shelf = new THREE.Mesh(shelfGeo, shelfMat);
          shelf.rotation.x = -Math.PI / 2;
          shelf.position.y = -0.05;
          modelGroup.add(shelf);
          disposables.push(shelfGeo);

          // Main beveled terrain extrusion
          const landGeo = new THREE.ExtrudeGeometry(shape, {
            depth,
            bevelEnabled: true,
            bevelThickness: 0.05,
            bevelSize: 0.05,
            bevelSegments: 2,
          });
          applyPlanarUVs(landGeo, 0.26);
          const mesh = new THREE.Mesh(landGeo, landMat);
          mesh.rotation.x = -Math.PI / 2;
          mesh.position.y = 0.0;
          mesh.castShadow = true;
          mesh.receiveShadow = true;
          modelGroup.add(mesh);
          disposables.push(landGeo);
        };

        const landH = 0.24 * Math.max(0.6, Math.min(1.6, nationElevation));
        buildLandMass(preset.outline, landH);
        preset.islands.forEach((isl) => buildLandMass(isl, landH * 0.72));

        // Multi-ridge mountain clusters with snow caps
        const rockMat = new THREE.MeshStandardMaterial({ color: '#6b7280', roughness: 0.92, metalness: 0.03 });
        const snowMat = new THREE.MeshStandardMaterial({ color: '#f1f5f9', roughness: 0.78, metalness: 0.02 });
        nationMats.push(rockMat, snowMat);
        disposables.push(rockMat, snowMat);

        preset.mountains.forEach((m, mi) => {
          const h = Math.max(0.18, m.height * nationElevation);
          const r = Math.max(0.14, m.radius);
          for (let sub = 0; sub < 3; sub++) {
            const subH = sub === 0 ? h : h * (0.62 - sub * 0.12);
            const subR = sub === 0 ? r : r * (0.7 - sub * 0.1);
            const ox = sub === 0 ? 0 : Math.cos(mi * 2.1 + sub * 2.3) * r * 0.58;
            const oz = sub === 0 ? 0 : Math.sin(mi * 2.1 + sub * 2.3) * r * 0.58;
            const mGeo = new THREE.ConeGeometry(subR, subH, 7);
            const mMesh = new THREE.Mesh(mGeo, rockMat);
            mMesh.position.set(m.x + ox, landH + subH * 0.5 - 0.02, m.z + oz);
            mMesh.castShadow = true;
            modelGroup.add(mMesh);
            disposables.push(mGeo);

            if ((m.snowCap || subH > 0.52) && sub === 0) {
              const capGeo = new THREE.ConeGeometry(subR * 0.38, subH * 0.36, 7);
              const capMesh = new THREE.Mesh(capGeo, snowMat);
              capMesh.position.set(m.x + ox, landH + subH * 0.82 - 0.02, m.z + oz);
              modelGroup.add(capMesh);
              disposables.push(capGeo);
            }
          }
        });

        // Lit glass skyscraper InstancedMesh towers
        const towerEntries: Array<{ x: number; z: number; h: number; w: number }> = [];
        const perCity = Math.max(2, Math.round(5 * Math.max(0.4, Math.min(2.0, nationCityDensity))));
        preset.cities.forEach((city, ci) => {
          for (let t = 0; t < perCity; t++) {
            const ang = (t / perCity) * Math.PI * 2 + ci * 0.7;
            const dist = t === 0 ? 0 : 0.08 + (t % 3) * 0.048;
            const h = (t === 0 ? 0.42 : 0.14 + ((ci * 7 + t * 13) % 10) * 0.024) * city.heightFactor;
            towerEntries.push({
              x: city.x + Math.cos(ang) * dist,
              z: city.z + Math.sin(ang) * dist,
              h: Math.max(0.09, h),
              w: t === 0 ? 0.075 : 0.048,
            });
          }

          if (city.isCapital) {
            const ringGeo = new THREE.RingGeometry(0.14, 0.18, 28);
            const ringMat = new THREE.MeshBasicMaterial({
              color: preset.primaryColor || '#f59e0b',
              side: THREE.DoubleSide,
              transparent: true,
              opacity: 0.72,
            });
            const ring = new THREE.Mesh(ringGeo, ringMat);
            ring.rotation.x = -Math.PI / 2;
            ring.position.set(city.x, landH + 0.06, city.z);
            modelGroup.add(ring);

            const spireGeo = new THREE.CylinderGeometry(0.008, 0.02, 0.62, 8);
            const spireMat = new THREE.MeshBasicMaterial({ color: preset.primaryColor || '#f59e0b' });
            const spire = new THREE.Mesh(spireGeo, spireMat);
            spire.position.set(city.x, landH + 0.34, city.z);
            modelGroup.add(spire);
            disposables.push(ringGeo, ringMat, spireGeo, spireMat);
          }
        });

        if (towerEntries.length > 0) {
          const boxGeo = new THREE.BoxGeometry(1, 1, 1);
          const towerMat = new THREE.MeshStandardMaterial({
            map: winTex,
            emissive: new THREE.Color('#dbeafe'),
            emissiveMap: winTex,
            emissiveIntensity: 0.16,
            roughness: 0.38,
            metalness: 0.58,
          });
          const inst = new THREE.InstancedMesh(boxGeo, towerMat, towerEntries.length);
          const dummy = new THREE.Object3D();
          towerEntries.forEach((te, idx) => {
            dummy.position.set(te.x, landH + te.h * 0.5, te.z);
            dummy.scale.set(te.w, te.h, te.w);
            dummy.rotation.set(0, (idx % 4) * 0.4, 0);
            dummy.updateMatrix();
            inst.setMatrixAt(idx, dummy.matrix);
          });
          inst.instanceMatrix.needsUpdate = true;
          inst.castShadow = true;
          modelGroup.add(inst);
          nationMats.push(towerMat);
          disposables.push(boxGeo, towerMat);
        }

        // Curved flight/trade arcs + animated luminous pulse tracers
        if (nationShowRoutes) {
          const pulseGeo = new THREE.SphereGeometry(0.042, 12, 12);
          const pulseMat = new THREE.MeshBasicMaterial({ color: '#fde68a' });
          disposables.push(pulseGeo, pulseMat);

          preset.routes.forEach(([ia, ib], rIdx) => {
            const ca = preset.cities[ia];
            const cb = preset.cities[ib];
            if (!ca || !cb) return;
            const p0 = new THREE.Vector3(ca.x, landH + 0.14, ca.z);
            const p1 = new THREE.Vector3(cb.x, landH + 0.14, cb.z);
            const dist = p0.distanceTo(p1);
            const mid = p0.clone().add(p1).multiplyScalar(0.5);
            mid.y += Math.max(0.5, dist * 0.42);
            const curve = new THREE.QuadraticBezierCurve3(p0, mid, p1);
            const tubeGeo = new THREE.TubeGeometry(curve, 28, 0.014, 6, false);
            const tubeMat = new THREE.MeshBasicMaterial({
              color: rIdx % 2 === 0 ? '#38bdf8' : '#fbbf24',
              transparent: true,
              opacity: 0.48,
            });
            modelGroup.add(new THREE.Mesh(tubeGeo, tubeMat));
            disposables.push(tubeGeo, tubeMat);

            const pulse = new THREE.Mesh(pulseGeo, pulseMat);
            modelGroup.add(pulse);
            pulseList.push({ mesh: pulse, curve, speed: 0.28 + (rIdx % 3) * 0.07, phase: rIdx * 0.31 });
          });
        }

        camera.position.set(3.2, 4.4, 5.8);
        controls.target.set(0, 0.2, 0);
        controls.update();
      }
    } else {
      // Composite 3D Object / Design / Architecture
      initialSpec.parts.forEach((part, idx) => {
        const geo = buildThreeGeometry(part, isSoftwareGl, isPixelTheme);
        const effOpacity = matState.useOverride ? matState.opacity : part.opacity;
        const activePreset: Model3DMaterialPreset =
          stateRefs.current.materialPreset !== 'auto'
            ? stateRefs.current.materialPreset
            : part.material ?? 'auto';
        const presetCfg = MODEL_MATERIAL_PRESETS.find((p) => p.id === activePreset);
        const texBundle = materialRegistry.getBundle(activePreset);
        const matColor =
          texBundle && !presetCfg?.preservePartColor ? '#ffffff' : part.color || '#94a3b8';

        const mat = new THREE.MeshStandardMaterial({
          color: new THREE.Color(matColor),
          map: texBundle?.map ?? null,
          bumpMap: texBundle?.bumpMap ?? null,
          bumpScale: texBundle && presetCfg ? presetCfg.bumpScale : 0,
          roughnessMap: texBundle?.roughnessMap ?? null,
          flatShading: isPixelTheme,
          metalness: matState.useOverride
            ? matState.metalness
            : texBundle && presetCfg
            ? presetCfg.metalness
            : part.metalness,
          roughness: matState.useOverride
            ? matState.roughness
            : texBundle && presetCfg
            ? presetCfg.roughness
            : part.roughness,
          emissive: new THREE.Color(
            part.emissive && part.emissive !== '#000000'
              ? part.emissive
              : matState.useOverride && matState.emissiveIntensity > 0
              ? part.color
              : '#000000'
          ),
          emissiveIntensity: matState.useOverride ? matState.emissiveIntensity : part.emissiveIntensity,
          transparent: effOpacity < 0.99,
          opacity: effOpacity,
          wireframe: stateRefs.current.wireframe,
        });

        const mesh = new THREE.Mesh(geo, mat);
        mesh.position.set(part.position[0], part.position[1], part.position[2]);
        mesh.rotation.set(part.rotation[0], part.rotation[1], part.rotation[2]);
        mesh.scale.set(part.scale[0], part.scale[1], part.scale[2]);
        mesh.castShadow = true;
        mesh.receiveShadow = true;
        modelGroup.add(mesh);
        disposables.push(geo, mat);

        const defaultColorHex = idx === 0 ? 0x22d3ee : 0x34d399;
        const partBox = new THREE.Box3().setFromObject(mesh);
        const partBoxHelper = new THREE.Box3Helper(partBox, defaultColorHex);
        physicsGroup.add(partBoxHelper);
        disposables.push(partBoxHelper);

        const v = new THREE.Vector3(part.velocity[0], part.velocity[1], part.velocity[2]);
        const speed = v.length();
        const arrowDir = speed > 0.01 ? v.clone().normalize() : new THREE.Vector3(0, 1, 0);
        const arrowLen = speed > 0.01 ? Math.min(2.2, Math.max(0.55, speed * 0.9)) : 0.65;
        const arrowHelper = new THREE.ArrowHelper(
          arrowDir,
          mesh.position.clone(),
          arrowLen,
          speed > 0.01 ? 0xf59e0b : 0x64748b,
          0.16,
          0.09
        );
        physicsGroup.add(arrowHelper);
        disposables.push(arrowHelper);

        const halfExtents = new THREE.Vector3();
        partBox.getSize(halfExtents).multiplyScalar(0.5);

        const cannonShape = buildCannonShapeForPart(part, halfExtents);
        const cannonBody = new CANNON.Body({
          mass: Math.max(0.25, part.mass ?? 1),
          material: cannonMat,
          shape: cannonShape,
          linearDamping: 0.08,
          angularDamping: 0.14,
        });
        cannonBody.position.set(mesh.position.x, mesh.position.y, mesh.position.z);
        cannonBody.quaternion.set(mesh.quaternion.x, mesh.quaternion.y, mesh.quaternion.z, mesh.quaternion.w);
        cannonBody.velocity.set(part.velocity[0], part.velocity[1], part.velocity[2]);
        physicsWorld.addBody(cannonBody);

        meshRecords.push({
          mesh,
          part,
          material: mat,
          basePos: mesh.position.clone(),
          baseQuat: mesh.quaternion.clone(),
          simPos: mesh.position.clone(),
          simVel: v.clone(),
          halfExtents,
          boxHelper: partBoxHelper,
          arrowHelper,
          cannonBody,
          defaultColorHex,
        });
      });

      const overallBox = new THREE.Box3().setFromObject(modelGroup);
      if (!overallBox.isEmpty()) {
        const center = new THREE.Vector3();
        const size = new THREE.Vector3();
        overallBox.getCenter(center);
        overallBox.getSize(size);
        const maxDim = Math.max(size.x, size.y, size.z, 1.5);
        camera.position.set(center.x + maxDim * 1.45, center.y + maxDim * 0.95, center.z + maxDim * 1.65);
        controls.target.copy(center);
        controls.update();

        const overallHelper = new THREE.Box3Helper(overallBox, 0xfbbf24);
        physicsGroup.add(overallHelper);
        sceneObjectsRef.current.overallBoxHelper = overallHelper;
        disposables.push(overallHelper);
      }
    }

    const resizeObserver = new ResizeObserver((entries) => {
      for (const entry of entries) {
        const w = Math.max(100, entry.contentRect.width);
        const h = Math.max(100, entry.contentRect.height);
        camera.aspect = w / h;
        camera.updateProjectionMatrix();
        renderer.setSize(w, h);
      }
    });
    resizeObserver.observe(container);

    let rafId = 0;
    let prevTs = performance.now();
    let lastTelemetryTs = 0;
    const dummy4d = new THREE.Object3D();
    const tmpDummy = new THREE.Object3D();
    const tmpVec = new THREE.Vector3();
    const tmpColor = new THREE.Color();
    let curExpansion = stateRefs.current.universeExpansion;
    let lastAppliedExpansion = -999;

    const animate = (ts: number) => {
      rafId = requestAnimationFrame(animate);
      const dt = Math.min(0.05, Math.max(0.001, (ts - prevTs) / 1000));
      prevTs = ts;

      // Galaxy GLSL scintillation + smooth rotation
      if (initialSpec.category === 'galaxy_3d') {
        if (sceneObjectsRef.current.galaxyShaderMat) {
          sceneObjectsRef.current.galaxyShaderMat.uniforms.uTime.value = ts * 0.001;
        }
        if (stateRefs.current.autoRotate && sceneObjectsRef.current.galaxyGroup) {
          sceneObjectsRef.current.galaxyGroup.rotation.y += dt * stateRefs.current.galaxySpinSpeed;
        }
      }

      // Universe smooth Hubble expansion + live cosmological redshift color tint
      if (initialSpec.category === 'universe_3d') {
        const targetExp = stateRefs.current.universeExpansion;
        curExpansion = THREE.MathUtils.damp(curExpansion, targetExp, 5.0, dt);
        const uData = sceneObjectsRef.current.universeBaseData;
        const uMesh = sceneObjectsRef.current.universeGalaxiesMesh;
        const uColors = sceneObjectsRef.current.universeBaseColors;
        if (sceneObjectsRef.current.universeFilaments) {
          sceneObjectsRef.current.universeFilaments.visible = stateRefs.current.universeShowFilaments;
          sceneObjectsRef.current.universeFilaments.scale.setScalar(curExpansion);
        }
        if (sceneObjectsRef.current.universeClustersGroup) {
          sceneObjectsRef.current.universeClustersGroup.scale.setScalar(curExpansion);
        }
        if (uData && uMesh && Math.abs(curExpansion - lastAppliedExpansion) > 0.005) {
          lastAppliedExpansion = curExpansion;
          const zShift = Math.max(-0.35, Math.min(0.55, (curExpansion - 1.0) * 0.45));
          for (let i = 0; i < uData.galaxies.length; i++) {
            const g = uData.galaxies[i];
            tmpDummy.position.set(g.x * curExpansion, g.y * curExpansion, g.z * curExpansion);
            tmpDummy.rotation.set(g.rotX, g.rotY, g.rotZ);
            tmpDummy.scale.setScalar(g.scale);
            tmpDummy.updateMatrix();
            uMesh.setMatrixAt(i, tmpDummy.matrix);
            if (uColors) {
              const r = uColors[i * 3];
              const gg = uColors[i * 3 + 1];
              const b = uColors[i * 3 + 2];
              if (zShift >= 0) {
                tmpColor.setRGB(
                  Math.min(1, r + zShift * 0.42),
                  Math.max(0.15, gg - zShift * 0.14),
                  Math.max(0.12, b - zShift * 0.36)
                );
              } else {
                const bs = -zShift;
                tmpColor.setRGB(
                  Math.max(0.15, r - bs * 0.25),
                  Math.min(1, gg + bs * 0.12),
                  Math.min(1, b + bs * 0.42)
                );
              }
              uMesh.setColorAt(i, tmpColor);
            }
          }
          uMesh.instanceMatrix.needsUpdate = true;
          if (uMesh.instanceColor) uMesh.instanceColor.needsUpdate = true;
        }
      }

      // Globe drifting clouds, animated ocean ripples, and flight route pulse tracers
      if (initialSpec.category === 'nation_3d') {
        if (sceneObjectsRef.current.globeCloudsMesh) {
          sceneObjectsRef.current.globeCloudsMesh.rotation.y += dt * 0.045;
        }
        if (sceneObjectsRef.current.oceanBumpTex) {
          sceneObjectsRef.current.oceanBumpTex.offset.x = (ts * 0.00004) % 1;
          sceneObjectsRef.current.oceanBumpTex.offset.y = (ts * 0.000028) % 1;
        }
        const pulses = sceneObjectsRef.current.flightPulses;
        if (pulses && pulses.length > 0) {
          const tSec = ts * 0.001;
          for (let i = 0; i < pulses.length; i++) {
            const p = pulses[i];
            const t = (tSec * p.speed + p.phase) % 1;
            p.curve.getPointAt(t, tmpVec);
            p.mesh.position.copy(tmpVec);
          }
        }
      }

      if (stateRefs.current.autoRotate) {
        if (
          (initialSpec.category === 'shape_4d' || initialSpec.category === 'shape_5d') &&
          sceneObjectsRef.current.polytopeLines
        ) {
          const tSec = ts * 0.00072;
          const frame =
            initialSpec.category === 'shape_5d' && initialSpec.model5d
              ? generate5DPolytopeFrame(
                  {
                    ...initialSpec.model5d,
                    distance5d: stateRefs.current.dist5d,
                    distance4d: stateRefs.current.dist4d,
                  },
                  {
                    xw: stateRefs.current.xwAngle + tSec,
                    yw: stateRefs.current.ywAngle + tSec * 0.55,
                    xv: stateRefs.current.xvAngle + tSec * 0.8,
                    wv: stateRefs.current.wvAngle + tSec * 0.45,
                  }
                )
              : generate4DPolytopeFrame(
                  { ...initialSpec.model4d!, distance4d: stateRefs.current.dist4d },
                  {
                    xw: stateRefs.current.xwAngle + tSec,
                    yw: stateRefs.current.ywAngle + tSec * 0.6,
                    zw: stateRefs.current.zwAngle + tSec * 0.4,
                  }
                );

          const posAttr = sceneObjectsRef.current.polytopeLines.geometry.getAttribute('position') as THREE.BufferAttribute;
          const arr = posAttr.array as Float32Array;
          frame.edges.forEach(([a, b], idx) => {
            const va = frame.vertices[a];
            const vb = frame.vertices[b];
            arr[idx * 6] = va[0];
            arr[idx * 6 + 1] = va[1];
            arr[idx * 6 + 2] = va[2];
            arr[idx * 6 + 3] = vb[0];
            arr[idx * 6 + 4] = vb[1];
            arr[idx * 6 + 5] = vb[2];
          });
          posAttr.needsUpdate = true;

          if (sceneObjectsRef.current.polytopeSurface && frame.faces.length > 0) {
            const fAttr = sceneObjectsRef.current.polytopeSurface.geometry.getAttribute('position') as THREE.BufferAttribute;
            const farr = fAttr.array as Float32Array;
            frame.faces.forEach(([ia, ib, ic], fIdx) => {
              const va = frame.vertices[ia];
              const vb = frame.vertices[ib];
              const vc = frame.vertices[ic];
              farr[fIdx * 9] = va[0];
              farr[fIdx * 9 + 1] = va[1];
              farr[fIdx * 9 + 2] = va[2];
              farr[fIdx * 9 + 3] = vb[0];
              farr[fIdx * 9 + 4] = vb[1];
              farr[fIdx * 9 + 5] = vb[2];
              farr[fIdx * 9 + 6] = vc[0];
              farr[fIdx * 9 + 7] = vc[1];
              farr[fIdx * 9 + 8] = vc[2];
            });
            fAttr.needsUpdate = true;
            sceneObjectsRef.current.polytopeSurface.geometry.computeVertexNormals();
          }

          if (sceneObjectsRef.current.polytopeVerts) {
            frame.vertices.forEach((v, idx) => {
              dummy4d.position.set(v[0], v[1], v[2]);
              dummy4d.updateMatrix();
              sceneObjectsRef.current.polytopeVerts!.setMatrixAt(idx, dummy4d.matrix);
            });
            sceneObjectsRef.current.polytopeVerts.instanceMatrix.needsUpdate = true;
          }
        } else if (initialSpec.category === 'galaxy_3d') {
          // Handled above via galaxyGroup & galaxySpinSpeed
        } else if (initialSpec.category === 'universe_3d') {
          modelGroup.rotation.y += dt * 0.055;
        } else if (initialSpec.category === 'nation_3d') {
          modelGroup.rotation.y += dt * (nationViewStyle === 'globe' ? 0.14 : 0.18);
        } else if (!stateRefs.current.physicsSimRunning) {
          modelGroup.rotation.y += dt * 0.5;
        }
      }

      // Smooth zero-gravity levitation when not running drop physics (disabled for cosmic/nation)
      if (!stateRefs.current.physicsSimRunning && !isCosmicOrNation) {
        if (stateRefs.current.isFloating) {
          modelGroup.position.y = Math.sin(ts * 0.0017) * 0.14;
          modelGroup.rotation.z = Math.sin(ts * 0.0011) * 0.022;
        } else {
          modelGroup.position.y = 0;
          modelGroup.rotation.z = 0;
        }
      }

      // Cannon.js Rigid-Body Physics Step + Object-to-Object Collisions
      if (stateRefs.current.physicsSimRunning && meshRecords.length > 0) {
        modelGroup.position.y = 0;
        modelGroup.rotation.set(0, 0, 0);
        physicsWorld.step(1 / 60, dt, 4);

        const collidingIds = new Set<number>();
        let pairCollisions = 0;
        for (const eq of physicsWorld.contacts) {
          if (eq.bi.id !== groundBody.id && eq.bj.id !== groundBody.id) {
            collidingIds.add(eq.bi.id);
            collidingIds.add(eq.bj.id);
            pairCollisions++;
          }
        }

        const overallBox = new THREE.Box3();
        let maxSpeed = 0;
        for (const rec of meshRecords) {
          const body = rec.cannonBody;
          if (!body) continue;

          // Keep objects softly bounded inside the studio pedestal
          const studioBound = 3.8;
          if (Math.abs(body.position.x) > studioBound) {
            body.position.x = Math.sign(body.position.x) * studioBound;
            body.velocity.x *= -0.7;
          }
          if (Math.abs(body.position.z) > studioBound) {
            body.position.z = Math.sign(body.position.z) * studioBound;
            body.velocity.z *= -0.7;
          }

          rec.mesh.position.set(body.position.x, body.position.y, body.position.z);
          rec.mesh.quaternion.set(body.quaternion.x, body.quaternion.y, body.quaternion.z, body.quaternion.w);
          rec.simPos.copy(rec.mesh.position);
          rec.simVel.set(body.velocity.x, body.velocity.y, body.velocity.z);

          const speed = rec.simVel.length();
          if (speed > maxSpeed) maxSpeed = speed;

          const b = new THREE.Box3().setFromObject(rec.mesh);
          if (rec.boxHelper) {
            rec.boxHelper.box.copy(b);
            const mat = rec.boxHelper.material as THREE.LineBasicMaterial;
            if (mat && mat.color) {
              mat.color.setHex(collidingIds.has(body.id) ? 0xef4444 : rec.defaultColorHex);
            }
          }
          overallBox.union(b);
          if (rec.arrowHelper) {
            rec.arrowHelper.position.copy(rec.mesh.position);
            if (speed > 0.04) {
              const len = Math.min(2.2, Math.max(0.4, speed * 0.55));
              rec.arrowHelper.setDirection(rec.simVel.clone().normalize());
              rec.arrowHelper.setLength(len, 0.16, 0.09);
            } else {
              rec.arrowHelper.setDirection(new THREE.Vector3(0, -1, 0));
              rec.arrowHelper.setLength(0.25, 0.1, 0.06);
            }
          }
        }
        sceneObjectsRef.current.overallBoxHelper?.box.copy(overallBox);

        if (ts - lastTelemetryTs > 140) {
          lastTelemetryTs = ts;
          setLiveCollisionCount(pairCollisions);
          setLiveMaxSpeed(Number(maxSpeed.toFixed(2)));
        }
      }

      controls.update();
      renderer.render(scene, camera);
    };

    rafId = requestAnimationFrame(animate);

    return () => {
      cancelAnimationFrame(rafId);
      resizeObserver.disconnect();
      controls.dispose();
      disposables.forEach((d) => {
        try {
          d.dispose();
        } catch {
          // ignore
        }
      });
      if (floorMesh) {
        floorMesh.geometry.dispose();
        (floorMesh.material as THREE.Material).dispose();
      }
      if (contactShadowMesh) {
        contactShadowMesh.geometry.dispose();
        (contactShadowMesh.material as THREE.Material).dispose();
      }
      if (contactShadowTex) {
        contactShadowTex.dispose();
      }
      materialRegistry.dispose();
      envRT.dispose();
      pmremGenerator.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, [
    initialSpec,
    extractedRelief,
    isShowingImage3D,
    sourceCanvasEl,
    isLight,
    isFullscreen,
    isPixelTheme,
    isCosmicOrNation,
    galaxyVariant,
    galaxyArms,
    nationKey,
    nationViewStyle,
    nationElevation,
    nationCityDensity,
    nationShowRoutes,
  ]);

  // Real-time update of 4D & 5D angles when sliders move (and auto-rotate is paused)
  useEffect(() => {
    if (initialSpec.category !== 'shape_4d' && initialSpec.category !== 'shape_5d') return;
    const { polytopeLines, polytopeVerts, polytopeSurface, overallBoxHelper } = sceneObjectsRef.current;
    if (!polytopeLines) return;
    const frame =
      initialSpec.category === 'shape_5d' && initialSpec.model5d
        ? generate5DPolytopeFrame(
            { ...initialSpec.model5d, distance5d: dist5d, distance4d: dist4d },
            { xw: xwAngle, yw: ywAngle, xv: xvAngle, wv: wvAngle }
          )
        : initialSpec.model4d
        ? generate4DPolytopeFrame(
            { ...initialSpec.model4d, distance4d: dist4d },
            { xw: xwAngle, yw: ywAngle, zw: zwAngle }
          )
        : null;
    if (!frame) return;

    const posAttr = polytopeLines.geometry.getAttribute('position') as THREE.BufferAttribute;
    const arr = posAttr.array as Float32Array;
    frame.edges.forEach(([a, b], idx) => {
      const va = frame.vertices[a];
      const vb = frame.vertices[b];
      arr[idx * 6] = va[0];
      arr[idx * 6 + 1] = va[1];
      arr[idx * 6 + 2] = va[2];
      arr[idx * 6 + 3] = vb[0];
      arr[idx * 6 + 4] = vb[1];
      arr[idx * 6 + 5] = vb[2];
    });
    posAttr.needsUpdate = true;
    polytopeLines.geometry.computeBoundingBox();

    if (polytopeSurface && frame.faces.length > 0) {
      const fAttr = polytopeSurface.geometry.getAttribute('position') as THREE.BufferAttribute;
      const farr = fAttr.array as Float32Array;
      frame.faces.forEach(([ia, ib, ic], fIdx) => {
        const va = frame.vertices[ia];
        const vb = frame.vertices[ib];
        const vc = frame.vertices[ic];
        farr[fIdx * 9] = va[0];
        farr[fIdx * 9 + 1] = va[1];
        farr[fIdx * 9 + 2] = va[2];
        farr[fIdx * 9 + 3] = vb[0];
        farr[fIdx * 9 + 4] = vb[1];
        farr[fIdx * 9 + 5] = vb[2];
        farr[fIdx * 9 + 6] = vc[0];
        farr[fIdx * 9 + 7] = vc[1];
        farr[fIdx * 9 + 8] = vc[2];
      });
      fAttr.needsUpdate = true;
      polytopeSurface.geometry.computeVertexNormals();
    }

    if (polytopeVerts) {
      const dummy = new THREE.Object3D();
      frame.vertices.forEach((v, idx) => {
        dummy.position.set(v[0], v[1], v[2]);
        dummy.updateMatrix();
        polytopeVerts.setMatrixAt(idx, dummy.matrix);
      });
      polytopeVerts.instanceMatrix.needsUpdate = true;
    }

    if (overallBoxHelper && polytopeLines.geometry.boundingBox) {
      overallBoxHelper.box.copy(polytopeLines.geometry.boundingBox);
    }
  }, [xwAngle, ywAngle, zwAngle, xvAngle, wvAngle, dist4d, dist5d, initialSpec]);

  // Real-time update of Physics Inspector visibility
  useEffect(() => {
    const { physicsGroup } = sceneObjectsRef.current;
    if (physicsGroup) {
      physicsGroup.visible = showPhysicsInspector;
    }
  }, [showPhysicsInspector]);

  // Real-time update of Wireframe, PBR Material Presets (Brick, Stone, Wood, Marble...), and Sliders (no scene rebuild!)
  useEffect(() => {
    const { meshes, reliefMat, photoTexture, polytopeSurface, polytopeSurfaceMat, materialRegistry, nationWireframeMats } = sceneObjectsRef.current;
    if (nationWireframeMats) {
      for (const nm of nationWireframeMats) {
        nm.wireframe = wireframe;
        nm.needsUpdate = true;
      }
    }
    if (polytopeSurface) {
      polytopeSurface.visible = !wireframe;
    }
    if (polytopeSurfaceMat && matState.useOverride) {
      polytopeSurfaceMat.metalness = matState.metalness;
      polytopeSurfaceMat.roughness = matState.roughness;
      polytopeSurfaceMat.emissiveIntensity = matState.emissiveIntensity;
      polytopeSurfaceMat.opacity = Math.min(0.65, matState.opacity * 0.28);
      polytopeSurfaceMat.needsUpdate = true;
    }
    if (reliefMat) {
      reliefMat.wireframe = wireframe;
      reliefMat.flatShading = isPixelTheme;
      const reliefPreset = materialPreset !== 'auto' ? materialPreset : 'auto';
      const reliefCfg = MODEL_MATERIAL_PRESETS.find((p) => p.id === reliefPreset);
      const reliefBundle = reliefPreset !== 'auto' ? materialRegistry?.getBundle(reliefPreset) ?? null : null;
      const usePhotoMap = Boolean(photoTexture) && reliefPreset === 'auto';
      reliefMat.vertexColors = !usePhotoMap && !reliefBundle;
      reliefMat.map = usePhotoMap ? photoTexture! : reliefBundle?.map ?? null;
      reliefMat.bumpMap = reliefBundle?.bumpMap ?? null;
      reliefMat.bumpScale = reliefBundle && reliefCfg ? reliefCfg.bumpScale : 0;
      reliefMat.roughnessMap = reliefBundle?.roughnessMap ?? null;
      reliefMat.color.set('#ffffff');
      if (matState.useOverride) {
        reliefMat.metalness = matState.metalness;
        reliefMat.roughness = matState.roughness;
        reliefMat.emissiveIntensity = matState.emissiveIntensity;
        reliefMat.opacity = matState.opacity;
        reliefMat.transparent = matState.opacity < 0.99;
      } else if (reliefBundle && reliefCfg) {
        reliefMat.metalness = reliefCfg.metalness;
        reliefMat.roughness = reliefCfg.roughness;
        reliefMat.opacity = 1;
        reliefMat.transparent = false;
      } else {
        reliefMat.metalness = 0.14;
        reliefMat.roughness = 0.48;
        reliefMat.opacity = 1;
        reliefMat.transparent = false;
      }
      reliefMat.needsUpdate = true;
    }
    for (const rec of meshes) {
      rec.material.wireframe = wireframe;
      rec.material.flatShading = isPixelTheme;
      const activePreset: Model3DMaterialPreset =
        materialPreset !== 'auto' ? materialPreset : rec.part.material ?? 'auto';
      const presetCfg = MODEL_MATERIAL_PRESETS.find((p) => p.id === activePreset);
      const texBundle = materialRegistry?.getBundle(activePreset) ?? null;

      rec.material.map = texBundle?.map ?? null;
      rec.material.bumpMap = texBundle?.bumpMap ?? null;
      rec.material.bumpScale = texBundle && presetCfg ? presetCfg.bumpScale : 0;
      rec.material.roughnessMap = texBundle?.roughnessMap ?? null;
      rec.material.color.set(
        texBundle && !presetCfg?.preservePartColor ? '#ffffff' : rec.part.color || '#94a3b8'
      );

      if (matState.useOverride) {
        rec.material.metalness = matState.metalness;
        rec.material.roughness = matState.roughness;
        rec.material.emissive.set(
          rec.part.emissive && rec.part.emissive !== '#000000'
            ? rec.part.emissive
            : matState.emissiveIntensity > 0
            ? rec.part.color
            : '#000000'
        );
        rec.material.emissiveIntensity = matState.emissiveIntensity;
        rec.material.opacity = matState.opacity;
        rec.material.transparent = matState.opacity < 0.99;
      } else if (texBundle && presetCfg) {
        rec.material.metalness = presetCfg.metalness;
        rec.material.roughness = presetCfg.roughness;
        rec.material.emissiveIntensity = rec.part.emissiveIntensity;
        rec.material.opacity = rec.part.opacity;
        rec.material.transparent = rec.part.opacity < 0.99;
      } else {
        rec.material.metalness = rec.part.metalness;
        rec.material.roughness = rec.part.roughness;
        rec.material.emissiveIntensity = rec.part.emissiveIntensity;
        rec.material.opacity = rec.part.opacity;
        rec.material.transparent = rec.part.opacity < 0.99;
      }
      rec.material.needsUpdate = true;
    }
  }, [wireframe, matState, materialPreset, isPixelTheme]);

  // Real-time update of Dynamic Studio Lighting (Point, Directional, Ambient Occlusion) without rebuilding scene
  useEffect(() => {
    const { scene, pointLight, keyLight, rimLight, hemiLight, contactShadowMat } = sceneObjectsRef.current;
    if (pointLight) {
      pointLight.visible = lightingState.pointEnabled;
      pointLight.intensity = lightingState.pointEnabled ? lightingState.pointIntensity : 0;
    }
    if (keyLight) {
      keyLight.visible = lightingState.dirEnabled;
      keyLight.intensity = lightingState.dirEnabled ? lightingState.dirIntensity : 0;
    }
    if (rimLight) {
      rimLight.visible = lightingState.dirEnabled;
      rimLight.intensity = lightingState.dirEnabled ? lightingState.dirIntensity * 0.42 : 0;
    }
    if (hemiLight) {
      const keepFallbackHemi = !lightingState.dirEnabled && !lightingState.pointEnabled;
      hemiLight.visible = lightingState.aoEnabled || keepFallbackHemi;
      hemiLight.intensity = lightingState.aoEnabled ? lightingState.aoIntensity * 0.85 : 0.08;
    }
    if (scene) {
      scene.environmentIntensity = lightingState.aoEnabled
        ? Math.min(1.6, 0.35 + lightingState.aoIntensity * 0.7)
        : 0.12;
    }
    if (contactShadowMat) {
      contactShadowMat.opacity = lightingState.aoEnabled
        ? Math.min(0.75, lightingState.aoIntensity * 0.42)
        : 0;
      contactShadowMat.needsUpdate = true;
    }
  }, [lightingState]);

  const handleTriggerDropCollision = useCallback(() => {
    const { meshes } = sceneObjectsRef.current;
    if (meshes.length === 0) return;
    meshes.forEach((rec, idx) => {
      const body = rec.cannonBody;
      if (!body) return;
      body.wakeUp();
      // Lift parts slightly so gravity + inter-object impacts visibly interact
      body.position.y = Math.max(body.position.y + 1.15 + idx * 0.35, rec.halfExtents.y + 0.8);
      const side = idx % 2 === 0 ? -1 : 1;
      body.velocity.set(
        rec.part.velocity[0] !== 0 ? rec.part.velocity[0] : side * 0.65,
        rec.part.velocity[1] !== 0 ? rec.part.velocity[1] : 0.9,
        rec.part.velocity[2] !== 0 ? rec.part.velocity[2] : (idx % 3 === 0 ? 0.45 : -0.45)
      );
      body.angularVelocity.set(side * 0.6, 0.35, -side * 0.5);
    });
    setShowPhysicsInspector(true);
    setPhysicsSimRunning(true);
  }, []);

  const handleResetViewAndPhysics = useCallback(() => {
    setPhysicsSimRunning(false);
    setLiveCollisionCount(0);
    setLiveMaxSpeed(0);
    setMatState(defaultBaseMat);
    setMaterialPreset(initialSpec.material ?? 'auto');
    setIsFloating(initialSpec.float !== false);
    setWireframe(Boolean(initialSpec.wireframe));
    const { modelGroup, meshes, camera, controls } = sceneObjectsRef.current;
    if (modelGroup) {
      modelGroup.position.set(0, 0, 0);
      modelGroup.rotation.set(0, 0, 0);
    }
    const overallBox = new THREE.Box3();
    for (const rec of meshes) {
      rec.simPos.copy(rec.basePos);
      rec.simVel.set(rec.part.velocity[0], rec.part.velocity[1], rec.part.velocity[2]);
      rec.mesh.position.copy(rec.basePos);
      rec.mesh.quaternion.copy(rec.baseQuat);
      if (rec.cannonBody) {
        rec.cannonBody.position.set(rec.basePos.x, rec.basePos.y, rec.basePos.z);
        rec.cannonBody.quaternion.set(rec.baseQuat.x, rec.baseQuat.y, rec.baseQuat.z, rec.baseQuat.w);
        rec.cannonBody.velocity.set(rec.part.velocity[0], rec.part.velocity[1], rec.part.velocity[2]);
        rec.cannonBody.angularVelocity.set(0, 0, 0);
        rec.cannonBody.wakeUp();
      }
      const b = new THREE.Box3().setFromObject(rec.mesh);
      if (rec.boxHelper) {
        rec.boxHelper.box.copy(b);
        const hMat = rec.boxHelper.material as THREE.LineBasicMaterial;
        if (hMat && hMat.color) hMat.color.setHex(rec.defaultColorHex);
      }
      if (rec.arrowHelper) {
        rec.arrowHelper.position.copy(rec.basePos);
        const speed = rec.simVel.length();
        const dir = speed > 0.01 ? rec.simVel.clone().normalize() : new THREE.Vector3(0, 1, 0);
        rec.arrowHelper.setDirection(dir);
        rec.arrowHelper.setLength(speed > 0.01 ? Math.min(2.2, Math.max(0.55, speed * 0.9)) : 0.65, 0.16, 0.09);
      }
      overallBox.union(b);
    }
    if (!overallBox.isEmpty()) {
      sceneObjectsRef.current.overallBoxHelper?.box.copy(overallBox);
      if (camera && controls) {
        const center = new THREE.Vector3();
        overallBox.getCenter(center);
        camera.position.set(center.x + 4.2, center.y + 3.0, center.z + 5.0);
        controls.target.copy(center);
        controls.update();
      }
    }
  }, [defaultBaseMat, initialSpec.wireframe, initialSpec.float, initialSpec.material]);

  const handleExportGlb = useCallback(() => {
    const targetGroup = sceneObjectsRef.current.modelGroup;
    if (!targetGroup || isExportingGlb) return;
    setIsExportingGlb(true);
    try {
      const exporter = new GLTFExporter();
      exporter.parse(
        targetGroup,
        (result) => {
          setIsExportingGlb(false);
          if (result instanceof ArrayBuffer) {
            const blob = new Blob([result], { type: 'model/gltf-binary' });
            const url = URL.createObjectURL(blob);
            const slug = (initialSpec.title || 'model-3d')
              .toLowerCase()
              .replace(/[^a-z0-9]+/g, '-')
              .replace(/^-+|-+$/g, '') || 'model-3d';
            const a = document.createElement('a');
            a.href = url;
            a.download = `${slug}.glb`;
            document.body.appendChild(a);
            a.click();
            document.body.removeChild(a);
            setTimeout(() => URL.revokeObjectURL(url), 1000);
          }
        },
        () => {
          setIsExportingGlb(false);
        },
        { binary: true }
      );
    } catch {
      setIsExportingGlb(false);
    }
  }, [initialSpec.title, isExportingGlb]);

  const handleExportObj = useCallback(() => {
    const targetGroup = sceneObjectsRef.current.modelGroup;
    if (!targetGroup) return;
    try {
      const exporter = new OBJExporter();
      const objStr = exporter.parse(targetGroup);
      const blob = new Blob([objStr], { type: 'text/plain;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const slug = (initialSpec.title || 'model-3d')
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-+|-+$/g, '') || 'model-3d';
      const a = document.createElement('a');
      a.href = url;
      a.download = `${slug}.obj`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch {
      // Ignore export error
    }
  }, [initialSpec.title]);

  const containerCls = isPixelTheme
    ? 'bg-[#0f0f1b] border-2 border-[#4ade80] text-[#4ade80] shadow-[6px_6px_0_#000]'
    : isLight
    ? 'bg-white border-gray-200 text-gray-900'
    : 'bg-zinc-950 border-zinc-800 text-zinc-100';

  const btnCls = (active = false) =>
    `inline-flex items-center gap-1.5 px-2.5 py-1 ${
      isPixelTheme ? 'rounded-none border-2' : 'rounded-md border'
    } text-[11px] transition-colors ${
      isPixelTheme
        ? active
          ? 'bg-[#4ade80] text-[#0f0f1b] border-[#4ade80] font-bold'
          : 'border-[#4ade80]/60 bg-[#1e1e2e] text-[#4ade80] hover:border-[#facc15] hover:text-[#facc15]'
        : active
        ? isLight
          ? 'bg-zinc-900 text-white border-zinc-900'
          : 'bg-zinc-100 text-zinc-950 border-zinc-100 font-medium'
        : isLight
        ? 'border-gray-200 text-gray-600 hover:bg-gray-100 hover:text-gray-900'
        : 'border-zinc-800 text-zinc-400 hover:bg-zinc-900 hover:text-zinc-100'
    }`;

  const panelNode = (
    <div
      className={`${
        isFullscreen
          ? 'fixed inset-0 z-[9990] m-0 w-screen h-[100dvh] rounded-none border-0 flex flex-col'
          : `my-3 ${isPixelTheme ? 'rounded-none' : 'rounded-xl'} border overflow-hidden`
      } ${containerCls}`}
    >
      {/* Minimalist Top Bar */}
      <div className="px-3.5 py-2.5 border-b border-border-color/70 flex flex-wrap items-center justify-between gap-2 shrink-0">
        <div className="flex items-center gap-2 min-w-0">
          {initialSpec.category === 'galaxy_3d' ? null : initialSpec.category === 'universe_3d' ? (
            <Orbit size={15} className="text-text-secondary shrink-0" />
          ) : initialSpec.category === 'nation_3d' ? (
            <Globe size={15} className="text-text-secondary shrink-0" />
          ) : initialSpec.category === 'shape_5d' ? (
            <Box size={15} className="text-violet-400 shrink-0" />
          ) : initialSpec.category === 'shape_4d' ? (
            <Box size={15} className="text-sky-400 shrink-0" />
          ) : (
            <Box size={15} className="text-blue-400 shrink-0" />
          )}
          <div className="min-w-0">
            <div className="text-xs font-semibold truncate">{initialSpec.title}</div>
            {initialSpec.subtitle && (
              <div className="text-[11px] text-text-secondary truncate">{initialSpec.subtitle}</div>
            )}
          </div>
          <span className="px-1.5 py-0.5 rounded border border-border-color text-[10px] font-mono text-text-secondary">
            {isShowingImage3D
              ? 'Image→3D'
              : initialSpec.category === 'galaxy_3d'
              ? 'Ngân hà'
              : initialSpec.category === 'universe_3d'
              ? 'Vũ trụ'
              : initialSpec.category === 'nation_3d'
              ? 'Quốc gia'
              : initialSpec.category === 'shape_5d'
              ? '5D'
              : initialSpec.category === 'shape_4d'
              ? '4D'
              : '3D'}
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            role="switch"
            aria-checked={wireframe}
            aria-label="Wireframe Toggle"
            onClick={() => setWireframe((v) => !v)}
            className={btnCls(wireframe)}
            title={m3d.wireframeToggle}
          >
            <span>{m3d.wireframe}</span>
            <span
              aria-hidden="true"
              className={`relative inline-flex h-3.5 w-6 shrink-0 items-center ${isPixelTheme ? 'rounded-none' : 'rounded-full'} transition-colors ${
                wireframe
                  ? isPixelTheme
                    ? 'bg-[#0f0f1b]'
                    : isLight
                    ? 'bg-zinc-900'
                    : 'bg-zinc-100'
                  : isPixelTheme
                  ? 'bg-[#2a2a42]'
                  : isLight
                  ? 'bg-gray-300'
                  : 'bg-zinc-700'
              }`}
            >
              <span
                className={`inline-block h-2.5 w-2.5 ${isPixelTheme ? 'rounded-none' : 'rounded-full'} transition-transform ${
                  wireframe ? 'translate-x-3' : 'translate-x-0.5'
                } ${isPixelTheme ? 'bg-[#4ade80]' : wireframe && !isLight ? 'bg-zinc-950' : 'bg-white'}`}
              />
            </span>
          </button>

          <button
            type="button"
            onClick={() => setAutoRotate((v) => !v)}
            className={btnCls(autoRotate)}
            title={m3d.autoRotateTooltip}
          >
            {autoRotate ? <Pause size={12} /> : <Play size={12} />}
            <span>{m3d.rotateBtn}</span>
          </button>

          {!isCosmicOrNation && (
            <>
              <button
                type="button"
                onClick={() => setIsFloating((v) => !v)}
                className={btnCls(isFloating)}
                title={m3d.floatTooltip}
              >
                <span>{m3d.floatingLabel}</span>
              </button>

              <button
                type="button"
                onClick={() => setShowMaterialsDrawer((v) => !v)}
                className={btnCls(showMaterialsDrawer)}
                title={m3d.materialTooltip}
              >
                <Sliders size={12} />
                <span>{m3d.materialLabel}</span>
              </button>

              <button
                type="button"
                onClick={() => setShowLightingDrawer((v) => !v)}
                className={btnCls(showLightingDrawer)}
                title={m3d.lightingTooltip}
              >
                <Sun size={12} />
                <span>{m3d.lightingLabel}</span>
              </button>

              <button
                type="button"
                onClick={() => setShowPhysicsInspector((v) => !v)}
                className={btnCls(showPhysicsInspector)}
                title={m3d.physicsTooltip}
              >
                <Eye size={12} />
                <span>Physics</span>
              </button>
            </>
          )}

          <button
            type="button"
            onClick={handleExportGlb}
            disabled={isExportingGlb}
            className={btnCls(false)}
            title={m3d.exportGlbTooltip}
          >
            <Download size={12} />
            <span>{m3d.exportGlbBtn}</span>
          </button>

          <button
            type="button"
            onClick={handleExportObj}
            className={btnCls(false)}
            title={m3d.exportObjTooltip}
          >
            <Download size={12} />
            <span>{m3d.exportObjBtn}</span>
          </button>

          <button
            type="button"
            onClick={handleResetViewAndPhysics}
            className={btnCls(false)}
            title={m3d.resetTooltip}
          >
            <RotateCcw size={12} />
          </button>

          <button
            type="button"
            onClick={() => setIsFullscreen((v) => !v)}
            className={btnCls(isFullscreen)}
            title={isFullscreen ? m3d.fullscreenExit : m3d.fullscreenEnter}
            aria-label={isFullscreen ? m3d.fullscreenExit : m3d.fullscreenEnter}
          >
            {isFullscreen ? <Minimize2 size={12} /> : <Maximize2 size={12} />}
          </button>
        </div>
      </div>

      {/* Viewport Wrapper: mountRef stays strictly empty inside */}
      <div className={`relative w-full ${isFullscreen ? 'flex-1 min-h-0' : 'h-[360px] sm:h-[400px]'}`}>
        <div ref={mountRef} className="w-full h-full cursor-grab active:cursor-grabbing" />

        {webglError && (
          <div className="absolute inset-0 flex items-center justify-center p-4 text-xs text-rose-400 bg-zinc-950">
            {webglError}
          </div>
        )}

        {extractError && (
          <div
            className="absolute top-2.5 left-2.5 right-2.5 px-3 py-2 rounded-lg border border-amber-500/40 text-[11px] text-amber-300"
            style={{ backgroundColor: 'rgba(15, 23, 42, 0.92)' }}
          >
            {extractError}
          </div>
        )}

        {/* Solid HUD for Physics Inspector (no backdrop-blur over WebGL) */}
        {showPhysicsInspector && (
          <div
            className="absolute top-2.5 left-2.5 max-w-[295px] rounded-lg border border-zinc-700/80 px-3 py-2.5 text-[11px] font-mono tabular-nums text-zinc-100 space-y-1.5"
            style={{ backgroundColor: 'rgba(9, 12, 18, 0.90)' }}
          >
            <div className="flex items-center justify-between gap-2 pb-1 border-b border-zinc-800">
              <span className="font-semibold text-cyan-400">Physics · Cannon.js</span>
              {initialSpec.parts.length > 0 && !isShowingImage3D && (
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => setPhysicsSimRunning((v) => !v)}
                    className="px-1.5 py-0.5 rounded border border-zinc-700 text-[10px] hover:bg-zinc-800"
                  >
                    {physicsSimRunning ? m3d.stepPause : m3d.stepRun}
                  </button>
                  <button
                    type="button"
                    onClick={handleTriggerDropCollision}
                    className="px-1.5 py-0.5 rounded border border-zinc-700 text-[10px] text-amber-300 hover:bg-zinc-800"
                    title={m3d.dropTooltip}
                  >
                    {m3d.dropLabel}
                  </button>
                </div>
              )}
            </div>
            <div className="flex justify-between gap-3">
              <span className="text-zinc-400">{m3d.massLabel}</span>
              <span>{physicsSummary.totalMassKg} kg</span>
            </div>
            <div className="flex justify-between gap-3">
              <span className="text-zinc-400">{m3d.gravityLabel}</span>
              <span>9.82 m/s²</span>
            </div>
            <div className="flex justify-between gap-3">
              <span className="text-zinc-400">{m3d.collisionLabel}</span>
              <span className={liveCollisionCount > 0 ? 'text-rose-400 font-semibold' : ''}>
                {liveCollisionCount} · {liveMaxSpeed} m/s
              </span>
            </div>
            <div className="flex justify-between gap-3">
              <span className="text-zinc-400">{m3d.sizeLabel}</span>
              <span>
                {physicsSummary.dimensions[0]}×{physicsSummary.dimensions[1]}×{physicsSummary.dimensions[2]}
              </span>
            </div>
            <div className="flex justify-between gap-3">
              <span className="text-zinc-400">{m3d.centroidLabel}</span>
              <span>
                ({physicsSummary.centerOfMass[0]}, {physicsSummary.centerOfMass[1]}, {physicsSummary.centerOfMass[2]})
              </span>
            </div>
            <div className="flex justify-between gap-3">
              <span className="text-zinc-400">{m3d.inertiaLabel}</span>
              <span>
                [{physicsSummary.momentOfInertia[0]}, {physicsSummary.momentOfInertia[1]}, {physicsSummary.momentOfInertia[2]}]
              </span>
            </div>
            {physicsSummary.parts.length > 0 && (
              <div className="pt-1 border-t border-zinc-800 max-h-24 overflow-y-auto space-y-0.5 text-[10px]">
                {physicsSummary.parts.map((p) => (
                  <div key={p.id} className="flex justify-between gap-2 text-zinc-300">
                    <span className="truncate">{p.label}</span>
                    <span className="shrink-0 text-amber-300">
                      {p.mass}kg · {p.speed}m/s
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* Optional 2D Reference Thumbnail Card (solid background, no backdrop-blur) */}
        {customImageUrl && showRefPreview && (
          <div
            className="absolute bottom-2.5 left-2.5 p-1 rounded-lg border border-zinc-700/80 shadow-md max-w-[116px]"
            style={{ backgroundColor: isLight ? 'rgba(255,255,255,0.94)' : 'rgba(9,12,18,0.92)' }}
          >
            <img
              src={customImageUrl}
              alt={m3d.refImageToggle}
              className="w-24 h-24 object-contain rounded"
            />
          </div>
        )}

        {/* Solid bottom-right hint */}
        <div
          className="absolute bottom-2.5 right-2.5 px-2 py-1 rounded text-[10px] font-mono text-zinc-400 pointer-events-none"
          style={{ backgroundColor: isLight ? 'rgba(255,255,255,0.88)' : 'rgba(9,12,18,0.82)' }}
        >
          {m3d.dragHint}
        </div>
      </div>

      {/* Surface Materials Presets + Real-Time PBR Sliders Drawer */}
      {showMaterialsDrawer && (
        <div className="px-3.5 py-2.5 border-t border-border-color/70 space-y-2.5 text-[11px]">
          <div className="flex flex-wrap items-center gap-1.5">
            {MODEL_MATERIAL_PRESETS.map((preset) => {
              const active = materialPreset === preset.id;
              return (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => {
                    setMaterialPreset(preset.id);
                    setMatState((s) => ({
                      ...s,
                      metalness: preset.metalness,
                      roughness: preset.roughness,
                      useOverride: false,
                    }));
                  }}
                  className={btnCls(active)}
                >
                  {m3d.presetLabels?.[preset.id] || preset.label}
                </button>
              );
            })}
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <label className="space-y-1">
              <div className="flex justify-between font-mono tabular-nums">
                <span className="text-text-secondary">Metalness</span>
                <span>{matState.metalness.toFixed(2)}</span>
              </div>
            <input
              type="range"
              min="0"
              max="1"
              step="0.02"
              value={matState.metalness}
              onChange={(e) =>
                setMatState((s) => ({ ...s, metalness: Number(e.target.value), useOverride: true }))
              }
              className="w-full accent-blue-500"
            />
          </label>

          <label className="space-y-1">
            <div className="flex justify-between font-mono tabular-nums">
              <span className="text-text-secondary">Roughness</span>
              <span>{matState.roughness.toFixed(2)}</span>
            </div>
            <input
              type="range"
              min="0"
              max="1"
              step="0.02"
              value={matState.roughness}
              onChange={(e) =>
                setMatState((s) => ({ ...s, roughness: Number(e.target.value), useOverride: true }))
              }
              className="w-full accent-blue-500"
            />
          </label>

          <label className="space-y-1">
            <div className="flex justify-between font-mono tabular-nums">
              <span className="text-text-secondary">Emission</span>
              <span>{matState.emissiveIntensity.toFixed(2)}</span>
            </div>
            <input
              type="range"
              min="0"
              max="2"
              step="0.05"
              value={matState.emissiveIntensity}
              onChange={(e) =>
                setMatState((s) => ({ ...s, emissiveIntensity: Number(e.target.value), useOverride: true }))
              }
              className="w-full accent-blue-500"
            />
          </label>

          <label className="space-y-1">
            <div className="flex justify-between font-mono tabular-nums">
              <span className="text-text-secondary">Opacity</span>
              <span>{matState.opacity.toFixed(2)}</span>
            </div>
            <input
              type="range"
              min="0.05"
              max="1"
              step="0.05"
              value={matState.opacity}
              onChange={(e) =>
                setMatState((s) => ({ ...s, opacity: Number(e.target.value), useOverride: true }))
              }
              className="w-full accent-blue-500"
            />
          </label>
          </div>
        </div>
      )}

      {/* Dynamic Lighting Control Panel (Point Light, Directional Light, Ambient Occlusion) */}
      {showLightingDrawer && (
        <div className="px-3.5 py-2.5 border-t border-border-color/70 grid grid-cols-1 sm:grid-cols-3 gap-3 text-[11px]">
          <div className="space-y-1.5">
            <div className="flex items-center justify-between gap-2">
              <button
                type="button"
                role="switch"
                aria-checked={lightingState.pointEnabled}
                onClick={() => setLightingState((s) => ({ ...s, pointEnabled: !s.pointEnabled }))}
                className="flex items-center gap-2 font-medium text-text-primary hover:opacity-85"
              >
                <span>Point Light</span>
                <span className="font-mono text-[10px] px-1.5 py-0.5 rounded border border-border-color text-text-secondary">
                  {lightingState.pointEnabled ? 'ON' : 'OFF'}
                </span>
              </button>
              <span className="font-mono tabular-nums text-text-secondary">
                {lightingState.pointEnabled ? lightingState.pointIntensity.toFixed(2) : m3d.offLabel}
              </span>
            </div>
            <input
              type="range"
              min="0"
              max="6"
              step="0.1"
              disabled={!lightingState.pointEnabled}
              value={lightingState.pointIntensity}
              onChange={(e) =>
                setLightingState((s) => ({ ...s, pointIntensity: Number(e.target.value) }))
              }
              className="w-full accent-amber-400 disabled:opacity-40"
            />
          </div>

          <div className="space-y-1.5">
            <div className="flex items-center justify-between gap-2">
              <button
                type="button"
                role="switch"
                aria-checked={lightingState.dirEnabled}
                onClick={() => setLightingState((s) => ({ ...s, dirEnabled: !s.dirEnabled }))}
                className="flex items-center gap-2 font-medium text-text-primary hover:opacity-85"
              >
                <span>Directional Light</span>
                <span className="font-mono text-[10px] px-1.5 py-0.5 rounded border border-border-color text-text-secondary">
                  {lightingState.dirEnabled ? 'ON' : 'OFF'}
                </span>
              </button>
              <span className="font-mono tabular-nums text-text-secondary">
                {lightingState.dirEnabled ? lightingState.dirIntensity.toFixed(2) : m3d.offLabel}
              </span>
            </div>
            <input
              type="range"
              min="0"
              max="5"
              step="0.1"
              disabled={!lightingState.dirEnabled}
              value={lightingState.dirIntensity}
              onChange={(e) =>
                setLightingState((s) => ({ ...s, dirIntensity: Number(e.target.value) }))
              }
              className="w-full accent-sky-400 disabled:opacity-40"
            />
          </div>

          <div className="space-y-1.5">
            <div className="flex items-center justify-between gap-2">
              <button
                type="button"
                role="switch"
                aria-checked={lightingState.aoEnabled}
                onClick={() => setLightingState((s) => ({ ...s, aoEnabled: !s.aoEnabled }))}
                className="flex items-center gap-2 font-medium text-text-primary hover:opacity-85"
              >
                <span>Ambient Occlusion</span>
                <span className="font-mono text-[10px] px-1.5 py-0.5 rounded border border-border-color text-text-secondary">
                  {lightingState.aoEnabled ? 'ON' : 'OFF'}
                </span>
              </button>
              <span className="font-mono tabular-nums text-text-secondary">
                {lightingState.aoEnabled ? lightingState.aoIntensity.toFixed(2) : m3d.offLabel}
              </span>
            </div>
            <input
              type="range"
              min="0"
              max="2"
              step="0.05"
              disabled={!lightingState.aoEnabled}
              value={lightingState.aoIntensity}
              onChange={(e) =>
                setLightingState((s) => ({ ...s, aoIntensity: Number(e.target.value) }))
              }
              className="w-full accent-emerald-400 disabled:opacity-40"
            />
          </div>
        </div>
      )}

      {/* 4D / 5D Projection Angles Bar */}
      {initialSpec.category === 'shape_4d' && !isShowingImage3D && (
        <div className="px-3.5 py-2 border-t border-border-color/70 grid grid-cols-2 sm:grid-cols-4 gap-3 text-[11px]">
          <label className="space-y-1">
            <div className="flex justify-between font-mono tabular-nums">
              <span className="text-text-secondary">{m3d.rotXW}</span>
              <span>{xwAngle.toFixed(2)}</span>
            </div>
            <input
              type="range"
              min="0"
              max="6.28"
              step="0.05"
              value={xwAngle}
              onChange={(e) => setXwAngle(Number(e.target.value))}
              className="w-full accent-sky-400"
            />
          </label>
          <label className="space-y-1">
            <div className="flex justify-between font-mono tabular-nums">
              <span className="text-text-secondary">{m3d.rotYW}</span>
              <span>{ywAngle.toFixed(2)}</span>
            </div>
            <input
              type="range"
              min="0"
              max="6.28"
              step="0.05"
              value={ywAngle}
              onChange={(e) => setYwAngle(Number(e.target.value))}
              className="w-full accent-sky-400"
            />
          </label>
          <label className="space-y-1">
            <div className="flex justify-between font-mono tabular-nums">
              <span className="text-text-secondary">{m3d.rotZW}</span>
              <span>{zwAngle.toFixed(2)}</span>
            </div>
            <input
              type="range"
              min="0"
              max="6.28"
              step="0.05"
              value={zwAngle}
              onChange={(e) => setZwAngle(Number(e.target.value))}
              className="w-full accent-sky-400"
            />
          </label>
          <label className="space-y-1">
            <div className="flex justify-between font-mono tabular-nums">
              <span className="text-text-secondary">{m3d.dist4d}</span>
              <span>{dist4d.toFixed(2)}</span>
            </div>
            <input
              type="range"
              min="1.8"
              max="5.5"
              step="0.1"
              value={dist4d}
              onChange={(e) => setDist4d(Number(e.target.value))}
              className="w-full accent-sky-400"
            />
          </label>
        </div>
      )}

      {initialSpec.category === 'shape_5d' && !isShowingImage3D && (
        <div className="px-3.5 py-2 border-t border-border-color/70 grid grid-cols-2 sm:grid-cols-5 gap-3 text-[11px]">
          <label className="space-y-1">
            <div className="flex justify-between font-mono tabular-nums">
              <span className="text-text-secondary">{m3d.rotXW}</span>
              <span>{xwAngle.toFixed(2)}</span>
            </div>
            <input
              type="range"
              min="0"
              max="6.28"
              step="0.05"
              value={xwAngle}
              onChange={(e) => setXwAngle(Number(e.target.value))}
              className="w-full accent-violet-400"
            />
          </label>
          <label className="space-y-1">
            <div className="flex justify-between font-mono tabular-nums">
              <span className="text-text-secondary">{m3d.rotYW}</span>
              <span>{ywAngle.toFixed(2)}</span>
            </div>
            <input
              type="range"
              min="0"
              max="6.28"
              step="0.05"
              value={ywAngle}
              onChange={(e) => setYwAngle(Number(e.target.value))}
              className="w-full accent-violet-400"
            />
          </label>
          <label className="space-y-1">
            <div className="flex justify-between font-mono tabular-nums">
              <span className="text-text-secondary">{m3d.rotXV}</span>
              <span>{xvAngle.toFixed(2)}</span>
            </div>
            <input
              type="range"
              min="0"
              max="6.28"
              step="0.05"
              value={xvAngle}
              onChange={(e) => setXvAngle(Number(e.target.value))}
              className="w-full accent-violet-400"
            />
          </label>
          <label className="space-y-1">
            <div className="flex justify-between font-mono tabular-nums">
              <span className="text-text-secondary">{m3d.rotWV}</span>
              <span>{wvAngle.toFixed(2)}</span>
            </div>
            <input
              type="range"
              min="0"
              max="6.28"
              step="0.05"
              value={wvAngle}
              onChange={(e) => setWvAngle(Number(e.target.value))}
              className="w-full accent-violet-400"
            />
          </label>
          <label className="space-y-1">
            <div className="flex justify-between font-mono tabular-nums">
              <span className="text-text-secondary">{m3d.dist5d}</span>
              <span>{dist5d.toFixed(2)}</span>
            </div>
            <input
              type="range"
              min="2.0"
              max="6.0"
              step="0.1"
              value={dist5d}
              onChange={(e) => setDist5d(Number(e.target.value))}
              className="w-full accent-violet-400"
            />
          </label>
        </div>
      )}

      {isCosmicOrNation && (
        <div className="border-t border-border-color/70 text-[11px] shrink-0">
          <button
            type="button"
            onClick={() => setDockCollapsed((v) => !v)}
            className="w-full px-3.5 py-1.5 flex items-center justify-between text-text-secondary hover:text-text-primary transition-colors"
            aria-expanded={!dockCollapsed}
          >
            <span className="font-medium">
              {initialSpec.category === 'galaxy_3d'
                ? 'Điều khiển ngân hà'
                : initialSpec.category === 'universe_3d'
                ? 'Điều khiển vũ trụ'
                : 'Điều khiển quốc gia'}
            </span>
            {dockCollapsed ? <ChevronUp size={13} /> : <ChevronDown size={13} />}
          </button>

          {!dockCollapsed && (
            <div className="px-3.5 pb-2.5 flex flex-wrap items-center gap-3">
              {initialSpec.category === 'galaxy_3d' && (
                <>
                  <div className="flex flex-wrap items-center gap-1">
                    {(
                      [
                        { id: 'milky_way', label: 'Ngân Hà' },
                        { id: 'andromeda', label: 'Andromeda' },
                        { id: 'ring', label: 'Vành' },
                        { id: 'elliptical', label: 'Elip' },
                      ] as const
                    ).map((opt) => (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => setGalaxyVariant(opt.id)}
                        className={btnCls(galaxyVariant === opt.id)}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                  <label className="flex items-center gap-2 font-mono tabular-nums">
                    <span className="text-text-secondary">Nhánh</span>
                    <input
                      type="range"
                      min="2"
                      max="6"
                      step="1"
                      value={galaxyArms}
                      onChange={(e) => setGalaxyArms(Number(e.target.value))}
                      className="w-20 accent-sky-400"
                    />
                    <span>{galaxyArms}</span>
                  </label>
                  <label className="flex items-center gap-2 font-mono tabular-nums">
                    <span className="text-text-secondary">Xoay</span>
                    <input
                      type="range"
                      min="0"
                      max="0.8"
                      step="0.02"
                      value={galaxySpinSpeed}
                      onChange={(e) => setGalaxySpinSpeed(Number(e.target.value))}
                      className="w-20 accent-sky-400"
                    />
                    <span>{galaxySpinSpeed.toFixed(2)}</span>
                  </label>
                </>
              )}

              {initialSpec.category === 'universe_3d' && (
                <>
                  <label className="flex items-center gap-2 font-mono tabular-nums">
                    <span className="text-text-secondary">Giãn nở a(t)</span>
                    <input
                      type="range"
                      min="0.5"
                      max="2.2"
                      step="0.05"
                      value={universeExpansion}
                      onChange={(e) => setUniverseExpansion(Number(e.target.value))}
                      className="w-28 accent-indigo-400"
                    />
                    <span>{universeExpansion.toFixed(2)}x</span>
                  </label>
                  <button
                    type="button"
                    onClick={() => setUniverseShowFilaments((v) => !v)}
                    className={btnCls(universeShowFilaments)}
                  >
                    Mạng vũ trụ
                  </button>
                </>
              )}

              {initialSpec.category === 'nation_3d' && (
                <>
                  <div className="flex flex-wrap items-center gap-1">
                    <button
                      type="button"
                      onClick={() => setNationViewStyle('diorama')}
                      className={btnCls(nationViewStyle === 'diorama')}
                    >
                      Sa bàn
                    </button>
                    <button
                      type="button"
                      onClick={() => setNationViewStyle('globe')}
                      className={btnCls(nationViewStyle === 'globe')}
                    >
                      Địa cầu
                    </button>
                  </div>
                  <select
                    value={nationKey}
                    onChange={(e) => setNationKey(e.target.value as NationPresetKey)}
                    className="px-2 py-1 rounded border border-border-color bg-transparent text-[11px]"
                    aria-label="Chọn quốc gia"
                  >
                    <option value="vietnam">Việt Nam</option>
                    <option value="japan">Nhật Bản</option>
                    <option value="usa">Hoa Kỳ</option>
                    <option value="france">Pháp</option>
                    <option value="korea">Hàn Quốc</option>
                    <option value="china">Trung Quốc</option>
                    <option value="world">Thế giới</option>
                  </select>
                  {nationViewStyle === 'diorama' && (
                    <>
                      <label className="flex items-center gap-2 font-mono tabular-nums">
                        <span className="text-text-secondary">Địa hình</span>
                        <input
                          type="range"
                          min="0.6"
                          max="1.6"
                          step="0.05"
                          value={nationElevation}
                          onChange={(e) => setNationElevation(Number(e.target.value))}
                          className="w-20 accent-emerald-400"
                        />
                        <span>{nationElevation.toFixed(2)}</span>
                      </label>
                      <label className="flex items-center gap-2 font-mono tabular-nums">
                        <span className="text-text-secondary">Đô thị</span>
                        <input
                          type="range"
                          min="0.4"
                          max="1.8"
                          step="0.1"
                          value={nationCityDensity}
                          onChange={(e) => setNationCityDensity(Number(e.target.value))}
                          className="w-20 accent-emerald-400"
                        />
                        <span>{nationCityDensity.toFixed(1)}</span>
                      </label>
                    </>
                  )}
                  <button
                    type="button"
                    onClick={() => setNationShowRoutes((v) => !v)}
                    className={btnCls(nationShowRoutes)}
                  >
                    Đường bay
                  </button>
                </>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );

  return isFullscreen && typeof document !== 'undefined'
    ? createPortal(panelNode, document.body)
    : panelNode;
};

export default Model3DPanel;
