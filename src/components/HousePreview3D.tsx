import React, { useCallback, useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import {
  DoorOpening,
  FloorMaterialType,
  FloorRoom,
  FurniturePlacement,
  HardwareFinish,
  HousePlan,
  KitchenCabinetFinish,
  KitchenCountertop,
  WindowOpening,
} from '../types';
import {
  CameraPresetId,
  DockTabId,
  PinComment,
  Studio3DControls,
  StudioPhotoItem,
} from './Studio3DControls';

export type View3DCamera = 'outside' | 'cutaway' | 'inside';

// Module-scope scratch objects to avoid GC pressure in the render loop
const _camTargetPos = new THREE.Vector3();
const _camTargetLook = new THREE.Vector3();
const _skyColor = new THREE.Color();
const _fogColor = new THREE.Color();
const _sunColor = new THREE.Color();
const _hemiSkyColor = new THREE.Color();
const _hemiGroundColor = new THREE.Color();
const _pinUp = new THREE.Vector3(0, 1, 0);
const _pinNormal = new THREE.Vector3();
const _pinQuat = new THREE.Quaternion();

interface SunKeyframe {
  hour: number;
  sky: number;
  fog: number;
  sun: number;
  sunInt: number;
  hemiSky: number;
  hemiGround: number;
  hemiInt: number;
  rimInt: number;
  exposure: number;
  eveningFactor: number;
}

const SUN_KEYFRAMES: SunKeyframe[] = [
  { hour: 6.0, sky: 0xf4c29f, fog: 0xf2c8a8, sun: 0xffa66b, sunInt: 1.05, hemiSky: 0xffd7ba, hemiGround: 0x6b5d54, hemiInt: 0.72, rimInt: 0.45, exposure: 1.0, eveningFactor: 0.35 },
  { hour: 7.5, sky: 0xf7dfc8, fog: 0xf3e2d2, sun: 0xffd8a8, sunInt: 1.55, hemiSky: 0xfff0df, hemiGround: 0x8a7d71, hemiInt: 0.88, rimInt: 0.55, exposure: 1.05, eveningFactor: 0.08 },
  { hour: 10.0, sky: 0xdce6f0, fog: 0xdce6f0, sun: 0xfff2d8, sunInt: 1.95, hemiSky: 0xeef6ff, hemiGround: 0x9c8e7c, hemiInt: 0.96, rimInt: 0.62, exposure: 1.08, eveningFactor: 0.0 },
  { hour: 13.0, sky: 0xd1e2f2, fog: 0xd6e5f2, sun: 0xfffaf0, sunInt: 2.15, hemiSky: 0xf0f8ff, hemiGround: 0xa69b8d, hemiInt: 1.02, rimInt: 0.58, exposure: 1.06, eveningFactor: 0.0 },
  { hour: 16.5, sky: 0xf2d3b1, fog: 0xebd1b5, sun: 0xffbe76, sunInt: 1.65, hemiSky: 0xffe4c4, hemiGround: 0x857463, hemiInt: 0.85, rimInt: 0.52, exposure: 1.04, eveningFactor: 0.15 },
  { hour: 18.0, sky: 0xd99b7a, fog: 0xc28c74, sun: 0xff8a4c, sunInt: 1.1, hemiSky: 0xe0a899, hemiGround: 0x5c4c47, hemiInt: 0.62, rimInt: 0.42, exposure: 0.98, eveningFactor: 0.6 },
  { hour: 19.2, sky: 0x1a263a, fog: 0x1a263a, sun: 0x93c5fd, sunInt: 0.72, hemiSky: 0x3b4d6b, hemiGround: 0x262930, hemiInt: 0.48, rimInt: 0.34, exposure: 0.96, eveningFactor: 1.0 },
  { hour: 20.0, sky: 0x111927, fog: 0x111927, sun: 0x7cb3f5, sunInt: 0.58, hemiSky: 0x2a3b55, hemiGround: 0x1d2026, hemiInt: 0.42, rimInt: 0.28, exposure: 0.95, eveningFactor: 1.0 },
];

function sampleSunState(hour: number) {
  const h = Math.max(6, Math.min(20, hour));
  let a = SUN_KEYFRAMES[0];
  let b = SUN_KEYFRAMES[SUN_KEYFRAMES.length - 1];
  for (let i = 0; i < SUN_KEYFRAMES.length - 1; i++) {
    if (h >= SUN_KEYFRAMES[i].hour && h <= SUN_KEYFRAMES[i + 1].hour) {
      a = SUN_KEYFRAMES[i];
      b = SUN_KEYFRAMES[i + 1];
      break;
    }
  }
  const t = b.hour === a.hour ? 0 : (h - a.hour) / (b.hour - a.hour);
  _skyColor.setHex(a.sky).lerp(new THREE.Color(b.sky), t);
  _fogColor.setHex(a.fog).lerp(new THREE.Color(b.fog), t);
  _sunColor.setHex(a.sun).lerp(new THREE.Color(b.sun), t);
  _hemiSkyColor.setHex(a.hemiSky).lerp(new THREE.Color(b.hemiSky), t);
  _hemiGroundColor.setHex(a.hemiGround).lerp(new THREE.Color(b.hemiGround), t);
  return {
    sunInt: THREE.MathUtils.lerp(a.sunInt, b.sunInt, t),
    hemiInt: THREE.MathUtils.lerp(a.hemiInt, b.hemiInt, t),
    rimInt: THREE.MathUtils.lerp(a.rimInt, b.rimInt, t),
    exposure: THREE.MathUtils.lerp(a.exposure, b.exposure, t),
    eveningFactor: THREE.MathUtils.lerp(a.eveningFactor, b.eveningFactor, t),
  };
}

interface HousePreview3DProps {
  plan: HousePlan;
  cameraMode: View3DCamera;
  eveningMode: boolean;
  selectedRoomId: string | null;
  focusRoomId?: string | null;
  activeFloor?: 0 | 1;
  lang?: 'en' | 'hi';
  isAssetDragging?: boolean;
  heightClassName?: string;
  onDropAssetAt?: (xFt: number, yFt: number, rawData: string) => void;
  onSelectRoom: (id: string | null) => void;
  onCameraPreset?: (mode: View3DCamera, roomId?: string) => void;
  onToggleEvening?: () => void;
}

const CABINET_HEX: Record<KitchenCabinetFinish, number> = {
  'Sage Matte': 0x52796f,
  'Walnut Teak': 0x7a4e2d,
  'Ivory Gloss': 0xf2eee5,
  'Navy Charcoal': 0x1e293b,
};

const COUNTER_HEX: Record<KitchenCountertop, number> = {
  'White Quartz': 0xf8fafc,
  'Black Galaxy Granite': 0x18181b,
  'Beige Marble': 0xeae0cc,
};

function createItalianMarbleTexture(anisotropy: number): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext('2d')!;
  const grad = ctx.createLinearGradient(0, 0, 512, 512);
  grad.addColorStop(0, '#faf8f4');
  grad.addColorStop(0.5, '#f3efe6');
  grad.addColorStop(1, '#f9f7f2');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 512, 512);

  // Organic layered marble veins
  for (let i = 0; i < 22; i++) {
    ctx.beginPath();
    ctx.strokeStyle = i % 3 === 0 ? 'rgba(180, 158, 122, 0.24)' : 'rgba(120, 130, 145, 0.22)';
    ctx.lineWidth = (i % 4) * 0.7 + 0.6;
    const x0 = (i * 53) % 512;
    ctx.moveTo(x0, 0);
    ctx.bezierCurveTo(
      (x0 + 130) % 512,
      170,
      (x0 + 310) % 512,
      340,
      (x0 + 70) % 512,
      512
    );
    ctx.stroke();
  }
  // Subtle large slab grout lines
  ctx.strokeStyle = 'rgba(160, 155, 145, 0.16)';
  ctx.lineWidth = 1.5;
  ctx.strokeRect(1, 1, 254, 254);
  ctx.strokeRect(256, 256, 254, 254);

  const t = new THREE.CanvasTexture(c);
  t.wrapS = THREE.RepeatWrapping;
  t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(3, 3);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = anisotropy;
  return t;
}

function createRichTeakTexture(anisotropy: number): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#9a6338';
  ctx.fillRect(0, 0, 512, 512);

  for (let y = 0; y < 512; y += 64) {
    const shade = y % 128 === 0 ? '#a86e40' : '#8c5730';
    ctx.fillStyle = shade;
    ctx.fillRect(0, y, 512, 62);
    // Fine wood grain streaks
    for (let g = 0; g < 18; g++) {
      ctx.fillStyle = g % 2 === 0 ? 'rgba(65, 34, 14, 0.16)' : 'rgba(210, 155, 100, 0.12)';
      ctx.fillRect(0, y + (g * 3.4) % 60, 512, 1.5);
    }
    ctx.fillStyle = 'rgba(42, 20, 8, 0.28)';
    ctx.fillRect(0, y + 62, 512, 2);
  }
  const t = new THREE.CanvasTexture(c);
  t.wrapS = THREE.RepeatWrapping;
  t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(3, 3);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = anisotropy;
  return t;
}

function createTileTexture(anisotropy: number, baseHex: string): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, 512, 512);
  // Soft stone micro variation
  for (let i = 0; i < 160; i++) {
    ctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.08)' : 'rgba(100,116,139,0.05)';
    ctx.fillRect((i * 73) % 512, (i * 137) % 512, 18, 18);
  }
  ctx.strokeStyle = 'rgba(100, 116, 139, 0.22)';
  ctx.lineWidth = 2;
  for (let i = 0; i <= 512; i += 128) {
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i, 512);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(0, i);
    ctx.lineTo(512, i);
    ctx.stroke();
  }
  const t = new THREE.CanvasTexture(c);
  t.wrapS = THREE.RepeatWrapping;
  t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(2.5, 2.5);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = anisotropy;
  return t;
}

function createBacksplashTexture(anisotropy: number): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#ede8de';
  ctx.fillRect(0, 0, 256, 256);
  for (let x = 0; x < 256; x += 64) {
    for (let y = 0; y < 256; y += 64) {
      ctx.strokeStyle = 'rgba(100, 116, 139, 0.28)';
      ctx.strokeRect(x + 1, y + 1, 62, 62);
      ctx.strokeStyle = 'rgba(148, 124, 92, 0.32)';
      ctx.beginPath();
      ctx.arc(x + 32, y + 32, 18, 0, Math.PI * 2);
      ctx.stroke();
    }
  }
  const t = new THREE.CanvasTexture(c);
  t.wrapS = THREE.RepeatWrapping;
  t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(3, 1);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = anisotropy;
  return t;
}

function createFabricWeaveTexture(anisotropy: number, hex: string): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = hex;
  ctx.fillRect(0, 0, 256, 256);
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.1)';
  ctx.lineWidth = 1;
  for (let i = 0; i < 256; i += 6) {
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i, 256);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(0, i);
    ctx.lineTo(256, i);
    ctx.stroke();
  }
  const t = new THREE.CanvasTexture(c);
  t.wrapS = THREE.RepeatWrapping;
  t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(4, 4);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = anisotropy;
  return t;
}

function createStuccoBumpTexture(anisotropy: number): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#808080';
  ctx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 600; i++) {
    const v = 115 + ((i * 29) % 30);
    ctx.fillStyle = `rgb(${v},${v},${v})`;
    ctx.fillRect((i * 47) % 256, (i * 83) % 256, 3, 3);
  }
  const t = new THREE.CanvasTexture(c);
  t.wrapS = THREE.RepeatWrapping;
  t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(4, 4);
  t.anisotropy = anisotropy;
  return t;
}

function createGrassTexture(anisotropy: number): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#bdd3b2';
  ctx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 450; i++) {
    ctx.fillStyle = i % 2 === 0 ? 'rgba(65, 110, 62, 0.16)' : 'rgba(215, 232, 200, 0.14)';
    ctx.fillRect((i * 53) % 256, (i * 97) % 256, 4, 4);
  }
  const t = new THREE.CanvasTexture(c);
  t.wrapS = THREE.RepeatWrapping;
  t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(22, 22);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = anisotropy;
  return t;
}

function createPaverTexture(anisotropy: number): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#475569';
  ctx.fillRect(0, 0, 256, 256);
  ctx.strokeStyle = 'rgba(15, 23, 42, 0.35)';
  ctx.lineWidth = 2;
  for (let y = 0; y < 256; y += 32) {
    const off = (y / 32) % 2 === 0 ? 0 : 24;
    for (let x = -24; x < 256; x += 48) {
      ctx.fillStyle = (x + y) % 96 === 0 ? '#526073' : '#435063';
      ctx.fillRect(x + off + 1, y + 1, 46, 30);
    }
  }
  const t = new THREE.CanvasTexture(c);
  t.wrapS = THREE.RepeatWrapping;
  t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(6, 2);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = anisotropy;
  return t;
}

function createBrickTexture(anisotropy: number): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext('2d')!;
  // Cement mortar base
  ctx.fillStyle = '#9b968e';
  ctx.fillRect(0, 0, 512, 512);
  const rows = 16;
  const cols = 8;
  const rh = 512 / rows;
  const cw = 512 / cols;
  const tones = ['#a84a32', '#9c422c', '#b4563b', '#8f3c28', '#a54f38'];
  for (let r = 0; r < rows; r++) {
    const off = r % 2 === 0 ? 0 : cw / 2;
    for (let col = -1; col <= cols; col++) {
      const shade = tones[(r * 7 + col * 3 + 16) % tones.length];
      ctx.fillStyle = shade;
      ctx.fillRect(col * cw + off + 2, r * rh + 2, cw - 4, rh - 4);
      ctx.fillStyle = 'rgba(0,0,0,0.08)';
      ctx.fillRect(col * cw + off + 2, r * rh + rh - 6, cw - 4, 4);
    }
  }
  const t = new THREE.CanvasTexture(c);
  t.wrapS = THREE.RepeatWrapping;
  t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(3, 2);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = anisotropy;
  return t;
}

function createAsphaltTexture(anisotropy: number): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#383d46';
  ctx.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 4200; i++) {
    const x = (i * 73) % 512;
    const y = (i * 197 + Math.floor(i / 7) * 13) % 512;
    const v = 46 + (i % 24);
    ctx.fillStyle = `rgb(${v},${v + 2},${v + 6})`;
    ctx.fillRect(x, y, 2, 2);
  }
  // Subtle road lane dashes
  ctx.fillStyle = 'rgba(241, 245, 249, 0.55)';
  for (let x = 24; x < 512; x += 96) {
    ctx.fillRect(x, 250, 52, 8);
  }
  const t = new THREE.CanvasTexture(c);
  t.wrapS = THREE.RepeatWrapping;
  t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(8, 1);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = anisotropy;
  return t;
}

function makeBeveledBox(w: number, h: number, d: number, bevel = 0.03): THREE.ExtrudeGeometry {
  const shape = new THREE.Shape();
  const hw = Math.max(0.05, w / 2 - bevel);
  const hd = Math.max(0.05, d / 2 - bevel);
  shape.moveTo(-hw, -hd);
  shape.lineTo(hw, -hd);
  shape.lineTo(hw, hd);
  shape.lineTo(-hw, hd);
  shape.closePath();
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: Math.max(0.02, h - bevel * 2),
    bevelEnabled: true,
    bevelThickness: bevel,
    bevelSize: bevel,
    bevelSegments: 2,
  });
  geo.center();
  geo.rotateX(Math.PI / 2);
  return geo;
}

interface WallInterval {
  start: number;
  end: number;
  kind: 'door' | 'window';
  isMainEntry?: boolean;
}

export const HousePreview3D: React.FC<HousePreview3DProps> = ({
  plan,
  cameraMode,
  eveningMode,
  selectedRoomId,
  focusRoomId,
  activeFloor = 0,
  lang = 'en',
  isAssetDragging = false,
  heightClassName = 'h-[560px]',
  onDropAssetAt,
  onSelectRoom,
  onCameraPreset,
  onToggleEvening,
}) => {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const [dockCollapsed, setDockCollapsed] = useState(true);
  const [activeTab, setActiveTab] = useState<DockTabId>('cameras');
  const [cutawayLayer, setCutawayLayer] = useState<0 | 1 | 'all'>(activeFloor);
  const [webglLost, setWebglLost] = useState(false);
  const [dragOver3D, setDragOver3D] = useState(false);
  const [hoverInfo, setHoverInfo] = useState<{ title: string; sub?: string } | null>(null);

  // Courtyard-grade studio states
  const [activePreset, setActivePreset] = useState<CameraPresetId>(
    cameraMode === 'inside' ? 'inside' : cameraMode === 'cutaway' ? 'cutaway' : 'hero'
  );
  const [sunHour, setSunHour] = useState<number>(eveningMode ? 19.2 : 10.0);
  const [showStreet, setShowStreet] = useState<boolean>(true);
  const [gateClosed, setGateClosed] = useState<boolean>(true);
  const [showConstruction, setShowConstruction] = useState<boolean>(false);
  const [showGreenery, setShowGreenery] = useState<boolean>(true);
  const [pinMode, setPinMode] = useState<boolean>(false);
  const [copiedToast, setCopiedToast] = useState<boolean>(false);
  const [draftPin, setDraftPin] = useState<{
    position: [number, number, number];
    normal: [number, number, number];
    surfaceLabel: string;
  } | null>(null);
  const [pins, setPins] = useState<PinComment[]>(() => {
    try {
      const raw = localStorage.getItem(`gharsutra_pins_${plan.id}`);
      return raw ? (JSON.parse(raw) as PinComment[]) : [];
    } catch {
      return [];
    }
  });
  const [photos, setPhotos] = useState<StudioPhotoItem[]>(() => {
    try {
      const raw = localStorage.getItem(`gharsutra_photos_${plan.id}`);
      return raw ? (JSON.parse(raw) as StudioPhotoItem[]) : [];
    } catch {
      return [];
    }
  });

  const langRef = useRef(lang);
  langRef.current = lang;

  useEffect(() => {
    try {
      const raw = localStorage.getItem(`gharsutra_pins_${plan.id}`);
      setPins(raw ? (JSON.parse(raw) as PinComment[]) : []);
    } catch {
      setPins([]);
    }
    try {
      const raw = localStorage.getItem(`gharsutra_photos_${plan.id}`);
      setPhotos(raw ? (JSON.parse(raw) as StudioPhotoItem[]) : []);
    } catch {
      setPhotos([]);
    }
    setDraftPin(null);
  }, [plan.id]);

  const persistPins = useCallback(
    (next: PinComment[]) => {
      setPins(next);
      try {
        localStorage.setItem(`gharsutra_pins_${plan.id}`, JSON.stringify(next));
      } catch {
        // Ignore storage quota issues
      }
    },
    [plan.id]
  );

  const persistPhotos = useCallback(
    (next: StudioPhotoItem[]) => {
      setPhotos(next);
      try {
        localStorage.setItem(`gharsutra_photos_${plan.id}`, JSON.stringify(next));
      } catch {
        // Gracefully keep photos in memory if quota exceeded
      }
    },
    [plan.id]
  );

  const slidingGateLeafRef = useRef<THREE.Group | null>(null);
  const slidingGateOpenOffsetRef = useRef<number>(-2.4);
  const emissiveLightsRef = useRef<{ mat: THREE.MeshStandardMaterial; day: number; night: number }[]>([]);
  const warmGlowLightRef = useRef<THREE.PointLight | null>(null);

  const stateRef = useRef<{
    plan: HousePlan;
    cameraMode: View3DCamera;
    camPreset: CameraPresetId;
    eveningMode: boolean;
    sunHour: number;
    selectedRoomId: string | null;
    focusRoomId: string | null;
    cutawayLayer: 0 | 1 | 'all';
    showStreet: boolean;
    gateClosed: boolean;
    showConstruction: boolean;
    showGreenery: boolean;
    pinMode: boolean;
    pins: PinComment[];
    draftPin: {
      position: [number, number, number];
      normal: [number, number, number];
      surfaceLabel: string;
    } | null;
    pinFocusTarget: {
      pos: [number, number, number];
      look: [number, number, number];
      fov: number;
    } | null;
    transitionActive: boolean;
    rebuild?: () => void;
    rebuildPins?: () => void;
    applyLighting?: () => void;
    requestRender?: () => void;
    raycastDrop?: (clientX: number, clientY: number) => { xFt: number; yFt: number };
  }>({
    plan,
    cameraMode,
    camPreset: cameraMode === 'inside' ? 'inside' : cameraMode === 'cutaway' ? 'cutaway' : 'hero',
    eveningMode,
    sunHour: eveningMode ? 19.2 : 10.0,
    selectedRoomId,
    focusRoomId: focusRoomId ?? null,
    cutawayLayer: activeFloor,
    showStreet: true,
    gateClosed: true,
    showConstruction: false,
    showGreenery: true,
    pinMode: false,
    pins: [],
    draftPin: null,
    pinFocusTarget: null,
    transitionActive: false,
  });

  const onSelectRoomRef = useRef(onSelectRoom);
  onSelectRoomRef.current = onSelectRoom;

  useEffect(() => {
    const s = stateRef.current;
    s.plan = plan;
    s.selectedRoomId = selectedRoomId;
    s.rebuild?.();
    s.requestRender?.();
  }, [plan, selectedRoomId]);

  useEffect(() => {
    const s = stateRef.current;
    s.cameraMode = cameraMode;
    s.focusRoomId = focusRoomId ?? null;
    s.pinFocusTarget = null;
    if (cameraMode === 'inside') {
      s.camPreset = 'inside';
      setActivePreset('inside');
    } else if (cameraMode === 'cutaway') {
      s.camPreset = 'cutaway';
      setActivePreset('cutaway');
    } else if (s.camPreset === 'inside' || s.camPreset === 'cutaway') {
      s.camPreset = 'hero';
      setActivePreset('hero');
    }
    s.transitionActive = true;
    s.rebuild?.();
    s.applyLighting?.();
    s.requestRender?.();
  }, [cameraMode, focusRoomId]);

  useEffect(() => {
    const s = stateRef.current;
    s.cutawayLayer = cutawayLayer;
    s.rebuild?.();
    s.requestRender?.();
  }, [cutawayLayer]);

  useEffect(() => {
    setCutawayLayer(activeFloor);
  }, [activeFloor]);

  const sliderDrivenEveningRef = useRef(false);

  useEffect(() => {
    if (sliderDrivenEveningRef.current) {
      sliderDrivenEveningRef.current = false;
      return;
    }
    const targetHour = eveningMode ? 19.2 : 10.0;
    setSunHour(targetHour);
    const s = stateRef.current;
    s.eveningMode = eveningMode;
    s.sunHour = targetHour;
    s.applyLighting?.();
    s.requestRender?.();
  }, [eveningMode]);

  useEffect(() => {
    const s = stateRef.current;
    s.sunHour = sunHour;
    s.eveningMode = sunHour >= 18.25;
    s.applyLighting?.();
    s.requestRender?.();
  }, [sunHour]);

  useEffect(() => {
    const s = stateRef.current;
    s.showStreet = showStreet;
    s.showConstruction = showConstruction;
    s.showGreenery = showGreenery;
    s.rebuild?.();
    s.requestRender?.();
  }, [showStreet, showConstruction, showGreenery]);

  useEffect(() => {
    stateRef.current.gateClosed = gateClosed;
    stateRef.current.requestRender?.();
  }, [gateClosed]);

  useEffect(() => {
    stateRef.current.pinMode = pinMode;
  }, [pinMode]);

  useEffect(() => {
    stateRef.current.pins = pins;
    stateRef.current.draftPin = draftPin;
    stateRef.current.rebuildPins?.();
    stateRef.current.requestRender?.();
  }, [pins, draftPin]);

  const handleSelectPreset = useCallback(
    (preset: CameraPresetId, roomId?: string) => {
      const s = stateRef.current;
      s.pinFocusTarget = null;
      s.camPreset = preset;
      setActivePreset(preset);
      const nextMode: View3DCamera =
        preset === 'inside' ? 'inside' : preset === 'cutaway' ? 'cutaway' : 'outside';
      if (onCameraPreset && (nextMode !== cameraMode || (preset === 'inside' && roomId !== focusRoomId))) {
        onCameraPreset(nextMode, roomId);
      } else {
        s.cameraMode = nextMode;
        if (roomId) s.focusRoomId = roomId;
        s.transitionActive = true;
        s.rebuild?.();
        s.applyLighting?.();
        s.requestRender?.();
      }
    },
    [cameraMode, focusRoomId, onCameraPreset]
  );

  const handleFocusPin = useCallback((pin: PinComment) => {
    const s = stateRef.current;
    const dist = 5.2;
    const nx = pin.normal[0];
    const ny = pin.normal[1];
    const nz = pin.normal[2];
    const px = pin.position[0] + nx * dist + 1.1;
    const py = Math.max(1.2, pin.position[1] + Math.max(0.35, ny) * 2.2);
    const pz = pin.position[2] + nz * dist + (Math.abs(nz) < 0.2 ? -1.4 : 0);
    s.pinFocusTarget = {
      pos: [px, py, pz],
      look: [pin.position[0], pin.position[1], pin.position[2]],
      fov: 40,
    };
    s.transitionActive = true;
    s.requestRender?.();
  }, []);

  const handleSaveDraftPin = useCallback(
    (text: string) => {
      if (!draftPin) return;
      const newPin: PinComment = {
        id: `pin_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        position: draftPin.position,
        normal: draftPin.normal,
        surfaceLabel: draftPin.surfaceLabel,
        text,
        createdAt: Date.now(),
      };
      persistPins([...pins, newPin]);
      setDraftPin(null);
      setPinMode(false);
    },
    [draftPin, pins, persistPins]
  );

  const handleCopyComments = useCallback(() => {
    if (pins.length === 0) return;
    const lines = pins.map(
      (p, i) => `${i + 1}. [${p.surfaceLabel}] ${p.text}`
    );
    const header = `GharSutra 3D Notes — ${plan.projectTitle || 'My House'}`;
    const full = `${header}\n${lines.join('\n')}`;
    navigator.clipboard?.writeText(full).catch(() => {});
    setCopiedToast(true);
    window.setTimeout(() => setCopiedToast(false), 1800);
  }, [pins, plan.projectTitle]);

  const handleUploadPhotos = useCallback(
    (kind: 'reference' | 'site', files: FileList | null) => {
      if (!files || files.length === 0) return;
      Array.from(files).forEach((file) => {
        if (!file.type.startsWith('image/')) return;
        const reader = new FileReader();
        reader.onload = () => {
          const rawUrl = typeof reader.result === 'string' ? reader.result : '';
          if (!rawUrl) return;
          // Downscale large photos via offscreen canvas so localStorage stays healthy
          const img = new Image();
          img.onload = () => {
            const maxDim = 900;
            const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
            const canvas = document.createElement('canvas');
            canvas.width = Math.round(img.width * scale);
            canvas.height = Math.round(img.height * scale);
            const ctx = canvas.getContext('2d');
            if (ctx) {
              ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
              const compactUrl = canvas.toDataURL('image/jpeg', 0.8);
              const item: StudioPhotoItem = {
                id: `ph_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
                kind,
                name: file.name,
                dataUrl: compactUrl,
                createdAt: Date.now(),
              };
              setPhotos((prev) => {
                const next = [...prev, item];
                try {
                  localStorage.setItem(`gharsutra_photos_${plan.id}`, JSON.stringify(next));
                } catch {
                  // keep in state only
                }
                return next;
              });
            }
          };
          img.src = rawUrl;
        };
        reader.readAsDataURL(file);
      });
    },
    [plan.id]
  );

  const handleDeletePhoto = useCallback(
    (id: string) => {
      persistPhotos(photos.filter((p) => p.id !== id));
    },
    [photos, persistPhotos]
  );

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const isSoftwareGl = (() => {
      const gl = document.createElement('canvas').getContext('webgl2');
      if (!gl) return true;
      const ext = gl.getExtension('WEBGL_debug_renderer_info');
      const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
      const gpu = String(gl.getParameter(param));
      gl.getExtension('WEBGL_lose_context')?.loseContext();
      return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
    })();

    const width = container.clientWidth || 720;
    const height = container.clientHeight || 560;

    const renderer = new THREE.WebGLRenderer({
      antialias: !isSoftwareGl,
      powerPreference: 'high-performance',
    });
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.08;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    renderer.setSize(width, height);
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    const handleContextLost = (e: Event) => {
      e.preventDefault();
      setWebglLost(true);
    };
    const handleContextRestored = () => {
      setWebglLost(false);
      stateRef.current.rebuild?.();
      stateRef.current.requestRender?.();
    };
    renderer.domElement.addEventListener('webglcontextlost', handleContextLost);
    renderer.domElement.addEventListener('webglcontextrestored', handleContextRestored);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0xdce6f0);
    scene.fog = new THREE.Fog(0xdce6f0, 58, 150);

    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    const envTex = pmremGenerator.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environment = envTex;
    pmremGenerator.dispose();

    const camera = new THREE.PerspectiveCamera(45, width / height, 0.15, 240);
    camera.position.set(-14.5, 10.5, -16.5);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = !isSoftwareGl;
    controls.dampingFactor = 0.06;
    controls.maxPolarAngle = Math.PI / 2 - 0.02;
    controls.minDistance = 1.5;
    controls.maxDistance = 75;
    controls.target.set(0, 1.2, 0);

    const hemiLight = new THREE.HemisphereLight(0xeef6ff, 0x9c8e7c, 0.95);
    scene.add(hemiLight);

    const keyLight = new THREE.DirectionalLight(0xfff1d6, 1.9);
    keyLight.position.set(22, 34, 19);
    keyLight.castShadow = !isSoftwareGl;
    keyLight.shadow.mapSize.set(1024, 1024);
    keyLight.shadow.camera.left = -26;
    keyLight.shadow.camera.right = 26;
    keyLight.shadow.camera.top = 26;
    keyLight.shadow.camera.bottom = -26;
    keyLight.shadow.bias = -0.0004;
    keyLight.shadow.normalBias = 0.02;
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0xc7dcf7, 0.62);
    rimLight.position.set(-20, 14, -18);
    scene.add(rimLight);

    const maxAniso = renderer.capabilities.getMaxAnisotropy();
    const marbleTex = createItalianMarbleTexture(maxAniso);
    const woodTex = createRichTeakTexture(maxAniso);
    const vitrifiedTex = createTileTexture(maxAniso, '#f1f3f5');
    const ceramicTex = createTileTexture(maxAniso, '#dde4ec');
    const kotaTex = createTileTexture(maxAniso, '#8d9ba8');
    const backsplashTex = createBacksplashTexture(maxAniso);
    const sofaFabricTex = createFabricWeaveTexture(maxAniso, '#e8e2d8');
    const rugFabricTex = createFabricWeaveTexture(maxAniso, '#d4cdc2');
    const stuccoBumpTex = createStuccoBumpTexture(maxAniso);
    const grassTex = createGrassTexture(maxAniso);
    const paverTex = createPaverTexture(maxAniso);
    const brickTex = createBrickTexture(maxAniso);
    const asphaltTex = createAsphaltTexture(maxAniso);

    const groundPlane = new THREE.Mesh(
      new THREE.PlaneGeometry(240, 240),
      new THREE.MeshStandardMaterial({ map: grassTex, roughness: 0.94 })
    );
    groundPlane.rotation.x = -Math.PI / 2;
    groundPlane.position.y = -0.02;
    groundPlane.receiveShadow = true;
    scene.add(groundPlane);

    const houseGroup = new THREE.Group();
    scene.add(houseGroup);
    const pinGroup = new THREE.Group();
    scene.add(pinGroup);
    const clickables: THREE.Object3D[] = [];
    const hoverables: THREE.Object3D[] = [];
    const FT = 0.3048;

    const applyLighting = () => {
      const hour = stateRef.current.sunHour;
      const sun = sampleSunState(hour);
      scene.background = _skyColor.clone();
      if (scene.fog) {
        (scene.fog as THREE.Fog).color.copy(_fogColor);
      }
      // Compute realistic solar arc from East (+X) through zenith to West (-X)
      const dayProg = Math.max(0, Math.min(1, (hour - 6) / 13.0));
      const az = Math.PI * 0.15 + dayProg * Math.PI * 0.85;
      const el = Math.max(0.18, Math.sin(dayProg * Math.PI) * 1.15);
      const radius = 42;
      keyLight.position.set(
        Math.cos(az) * Math.cos(el) * radius,
        Math.sin(el) * radius + 4,
        -Math.sin(az) * Math.cos(el) * radius * 0.65 - 12
      );
      keyLight.color.copy(_sunColor);
      keyLight.intensity = sun.sunInt;
      hemiLight.color.copy(_hemiSkyColor);
      hemiLight.groundColor.copy(_hemiGroundColor);
      hemiLight.intensity = sun.hemiInt;
      rimLight.intensity = sun.rimInt;
      renderer.toneMappingExposure = sun.exposure;

      // Update gate lanterns & stair LEDs in-place (no rebuild flicker!)
      emissiveLightsRef.current.forEach(({ mat, day, night }) => {
        mat.emissiveIntensity = THREE.MathUtils.lerp(day, night, sun.eveningFactor);
      });
      if (warmGlowLightRef.current) {
        const insideBoost = stateRef.current.cameraMode === 'inside' ? 4.8 : 0;
        warmGlowLightRef.current.intensity = Math.max(insideBoost, sun.eveningFactor * 7.2);
      }
    };
    stateRef.current.applyLighting = applyLighting;

    const disposeGroupChildren = (grp: THREE.Group) => {
      grp.traverse((obj) => {
        if ((obj as THREE.Mesh).isMesh) {
          const m = obj as THREE.Mesh;
          m.geometry.dispose();
          if (Array.isArray(m.material)) {
            m.material.forEach((mat) => mat.dispose());
          } else {
            m.material.dispose();
          }
        }
      });
      while (grp.children.length > 0) grp.remove(grp.children[0]);
      clickables.length = 0;
      hoverables.length = 0;
    };

    const getFloorTexture = (mat: FloorMaterialType) => {
      if (mat === 'Italian Marble') return marbleTex;
      if (mat === 'Teak Wood') return woodTex;
      if (mat === 'Anti-Skid Ceramic') return ceramicTex;
      if (mat === 'Kota Stone') return kotaTex;
      return vitrifiedTex;
    };

    const buildSegmentedWall = (
      parent: THREE.Group,
      wallLengthM: number,
      wallHeightM: number,
      wallThickM: number,
      isHorizontal: boolean,
      posX: number,
      posZ: number,
      intervals: WallInterval[],
      wallMat: THREE.Material,
      roomId: string,
      teakMat: THREE.Material,
      darkMetalMat: THREE.Material,
      glassMat: THREE.Material,
      brassMat: THREE.Material,
      showCurtains: boolean
    ) => {
      const sorted = [...intervals]
        .filter((iv) => iv.end > 0.15 && iv.start < wallLengthM - 0.15)
        .map((iv) => ({
          ...iv,
          start: Math.max(0.1, iv.start),
          end: Math.min(wallLengthM - 0.1, iv.end),
        }))
        .sort((a, b) => a.start - b.start);

      const addBox = (
        segStart: number,
        segEnd: number,
        yBottom: number,
        yTop: number,
        mat: THREE.Material,
        clickable = true,
        thickScale = 1
      ) => {
        const len = segEnd - segStart;
        const h = yTop - yBottom;
        if (len <= 0.04 || h <= 0.04) return;
        const centerOffset = segStart + len / 2 - wallLengthM / 2;
        const mesh = new THREE.Mesh(
          isHorizontal
            ? new THREE.BoxGeometry(len, h, wallThickM * thickScale)
            : new THREE.BoxGeometry(wallThickM * thickScale, h, len),
          mat
        );
        mesh.position.set(
          isHorizontal ? posX + centerOffset : posX,
          yBottom + h / 2 + 0.08,
          isHorizontal ? posZ : posZ + centerOffset
        );
        mesh.castShadow = true;
        mesh.receiveShadow = true;
        if (clickable) {
          mesh.userData.roomId = roomId;
          clickables.push(mesh);
        }
        parent.add(mesh);
      };

      // Architectural skirting baseboard along interior floor edge
      addBox(0, wallLengthM, 0, 0.09, teakMat, false, 1.06);

      let cursor = 0;
      sorted.forEach((iv) => {
        if (iv.start > cursor) {
          addBox(cursor, iv.start, 0, wallHeightM, wallMat);
        }

        if (iv.kind === 'door') {
          const doorH = Math.min(wallHeightM - 0.05, 2.15);
          if (wallHeightM > doorH + 0.05) {
            addBox(iv.start, iv.end, doorH, wallHeightM, wallMat);
          }
          const jMat = iv.isMainEntry ? teakMat : darkMetalMat;
          addBox(iv.start, iv.start + 0.06, 0, doorH, jMat, false, 1.25);
          addBox(iv.end - 0.06, iv.end, 0, doorH, jMat, false, 1.25);
          addBox(iv.start, iv.end, doorH - 0.06, doorH, jMat, false, 1.25);

          const leafLen = Math.max(0.4, iv.end - iv.start - 0.12);
          const leafPivot = new THREE.Group();
          const hingeOffset = iv.start + 0.06 - wallLengthM / 2;
          leafPivot.position.set(
            isHorizontal ? posX + hingeOffset : posX,
            0.08,
            isHorizontal ? posZ : posZ + hingeOffset
          );
          leafPivot.rotation.y = iv.isMainEntry ? -0.45 : -0.7;
          const leaf = new THREE.Mesh(
            isHorizontal
              ? new THREE.BoxGeometry(leafLen, doorH - 0.08, 0.045)
              : new THREE.BoxGeometry(0.045, doorH - 0.08, leafLen),
            teakMat
          );
          leaf.position.set(
            isHorizontal ? leafLen / 2 : 0,
            (doorH - 0.08) / 2,
            isHorizontal ? 0 : leafLen / 2
          );
          leaf.castShadow = true;

          // Brass door handle bar
          const handle = new THREE.Mesh(
            isHorizontal
              ? new THREE.BoxGeometry(0.03, 0.36, 0.08)
              : new THREE.BoxGeometry(0.08, 0.36, 0.03),
            brassMat
          );
          handle.position.set(
            isHorizontal ? leafLen * 0.85 : 0,
            1.02,
            isHorizontal ? 0 : leafLen * 0.85
          );
          leafPivot.add(leaf, handle);
          parent.add(leafPivot);
        } else {
          const sillH = Math.min(wallHeightM * 0.38, 0.78);
          const winTop = Math.min(wallHeightM - 0.12, 2.15);
          addBox(iv.start, iv.end, 0, sillH, wallMat);
          if (wallHeightM > winTop) {
            addBox(iv.start, iv.end, winTop, wallHeightM, wallMat);
          }
          if (winTop - sillH > 0.25) {
            addBox(iv.start, iv.end, sillH, winTop, glassMat, false, 0.35);
            addBox(iv.start, iv.start + 0.05, sillH, winTop, darkMetalMat, false, 1.18);
            addBox(iv.end - 0.05, iv.end, sillH, winTop, darkMetalMat, false, 1.18);
            // Center vertical mullion
            const mid = (iv.start + iv.end) / 2;
            addBox(mid - 0.02, mid + 0.02, sillH, winTop, darkMetalMat, false, 0.9);
            addBox(iv.start, iv.end, sillH, sillH + 0.05, darkMetalMat, false, 1.28);
            addBox(iv.start, iv.end, winTop - 0.05, winTop, darkMetalMat, false, 1.28);

            // Chhajja sunshade overhang
            const len = iv.end - iv.start + 0.22;
            const centerOff = (iv.start + iv.end) / 2 - wallLengthM / 2;
            const chhajja = new THREE.Mesh(
              isHorizontal
                ? new THREE.BoxGeometry(len, 0.06, 0.36)
                : new THREE.BoxGeometry(0.36, 0.06, len),
              wallMat
            );
            chhajja.position.set(
              isHorizontal ? posX + centerOff : posX,
              winTop + 0.11,
              isHorizontal ? posZ : posZ + centerOff
            );
            chhajja.castShadow = true;
            parent.add(chhajja);

            // Draped linen side curtains in Room Tour mode
            if (showCurtains && winTop > 1.8) {
              const curtainMat = new THREE.MeshPhysicalMaterial({
                color: 0xf5f2eb,
                roughness: 0.9,
                sheen: 0.5,
                transparent: true,
                opacity: 0.88,
              });
              const curtH = winTop - 0.08;
              [iv.start + 0.14, iv.end - 0.14].forEach((cxOff) => {
                const off = cxOff - wallLengthM / 2;
                const drape = new THREE.Mesh(
                  new THREE.CylinderGeometry(0.09, 0.11, curtH, 10),
                  curtainMat
                );
                drape.position.set(
                  isHorizontal ? posX + off : posX,
                  curtH / 2 + 0.08,
                  isHorizontal ? posZ : posZ + off
                );
                parent.add(drape);
              });
            }
          }
        }

        cursor = Math.max(cursor, iv.end);
      });

      if (cursor < wallLengthM - 0.04) {
        addBox(cursor, wallLengthM, 0, wallHeightM, wallMat);
      }
    };

    const buildFurnitureMesh = (
      f: FurniturePlacement,
      cx: number,
      baseY: number,
      cz: number,
      teakMat: THREE.Material,
      darkMetalMat: THREE.Material,
      glassMat: THREE.Material,
      brassMat: THREE.Material,
      fixtureMat: THREE.Material,
      p: HousePlan,
      isEvening: boolean
    ) => {
      const grp = new THREE.Group();
      grp.position.set(cx, baseY + 0.08, cz);
      grp.rotation.y = -THREE.MathUtils.degToRad(f.rotationDeg);

      const fw = f.widthFt * FT;
      const fd = f.depthFt * FT;
      const customTint = f.accentHex ? new THREE.Color(f.accentHex).getHex() : null;

      if (f.kind === 'sofa_l') {
        const fabricMat = new THREE.MeshPhysicalMaterial({
          map: sofaFabricTex,
          color: customTint ?? 0xf4efe6,
          roughness: 0.88,
          sheen: 0.72,
          sheenRoughness: 0.68,
        });
        const terracottaMat = new THREE.MeshPhysicalMaterial({
          color: 0xb4532a,
          roughness: 0.82,
          sheen: 0.6,
        });
        const oliveMat = new THREE.MeshPhysicalMaterial({
          color: 0x4d6b57,
          roughness: 0.82,
          sheen: 0.6,
        });

        // Textured area rug grounded cleanly
        const rug = new THREE.Mesh(
          new THREE.BoxGeometry(fw * 1.24, 0.018, fd * 1.65),
          new THREE.MeshStandardMaterial({ map: rugFabricTex, roughness: 0.96 })
        );
        rug.position.set(0, 0.01, -fd * 0.24);
        rug.receiveShadow = true;

        // Teakwood platform plinth + 6 tapered brass-ferrule legs
        const woodPlinth = new THREE.Mesh(makeBeveledBox(fw, 0.075, fd * 0.68, 0.01), teakMat);
        woodPlinth.position.set(0, 0.14, fd * 0.04);
        woodPlinth.castShadow = true;

        // True L-shaped chaise extension plinth on left side
        const chaiseW = Math.min(fw * 0.38, 0.95);
        const chaisePlinth = new THREE.Mesh(
          makeBeveledBox(chaiseW, 0.075, fd * 0.56, 0.01),
          teakMat
        );
        chaisePlinth.position.set(-fw / 2 + chaiseW / 2, 0.14, -fd * 0.48);
        chaisePlinth.castShadow = true;

        [-fw / 2 + 0.1, 0, fw / 2 - 0.1].forEach((lx) => {
          [-fd * 0.24, fd * 0.32].forEach((lz) => {
            const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.014, 0.11, 10), brassMat);
            leg.position.set(lx, 0.055, lz);
            grp.add(leg);
          });
        });

        // Plush beveled seat cushions (3 main bays + extended chaise cushion)
        const seatGeo = makeBeveledBox(fw * 0.315, 0.16, fd * 0.6, 0.032);
        [-fw * 0.325, 0, fw * 0.325].forEach((sx) => {
          const seat = new THREE.Mesh(seatGeo, fabricMat);
          seat.position.set(sx, 0.255, fd * 0.02);
          seat.castShadow = true;
          grp.add(seat);
        });
        const chaiseCushion = new THREE.Mesh(
          makeBeveledBox(chaiseW - 0.04, 0.16, fd * 0.56, 0.032),
          fabricMat
        );
        chaiseCushion.position.set(-fw / 2 + chaiseW / 2, 0.255, -fd * 0.46);
        chaiseCushion.castShadow = true;

        // Sculpted backrests + bolster cushions + walnut-capped armrests
        const back = new THREE.Mesh(makeBeveledBox(fw, 0.46, 0.19, 0.035), fabricMat);
        back.position.set(0, 0.45, fd * 0.34);
        back.castShadow = true;

        [-fw * 0.32, 0, fw * 0.32].forEach((bx) => {
          const backCushion = new THREE.Mesh(
            makeBeveledBox(fw * 0.29, 0.32, 0.13, 0.03),
            fabricMat
          );
          backCushion.position.set(bx, 0.46, fd * 0.21);
          backCushion.rotation.x = -0.14;
          grp.add(backCushion);
        });

        const armL = new THREE.Mesh(makeBeveledBox(0.16, 0.36, fd * 0.72, 0.028), fabricMat);
        armL.position.set(-fw / 2 + 0.08, 0.35, fd * 0.02);
        const armR = new THREE.Mesh(makeBeveledBox(0.16, 0.36, fd * 0.72, 0.028), fabricMat);
        armR.position.set(fw / 2 - 0.08, 0.35, fd * 0.02);
        const armCapR = new THREE.Mesh(makeBeveledBox(0.17, 0.03, fd * 0.68, 0.008), teakMat);
        armCapR.position.set(fw / 2 - 0.08, 0.54, fd * 0.02);
        const brassTrim = new THREE.Mesh(new THREE.BoxGeometry(0.018, 0.024, fd * 0.68), brassMat);
        brassTrim.position.set(fw / 2 + 0.004, 0.16, fd * 0.02);

        // Angled throw pillows
        const pGeo = makeBeveledBox(0.32, 0.27, 0.11, 0.028);
        const pillow1 = new THREE.Mesh(pGeo, terracottaMat);
        pillow1.position.set(-fw * 0.34, 0.45, fd * 0.14);
        pillow1.rotation.set(-0.18, 0.22, 0.16);
        const pillow2 = new THREE.Mesh(pGeo, oliveMat);
        pillow2.position.set(fw * 0.32, 0.45, fd * 0.14);
        pillow2.rotation.set(-0.18, -0.22, -0.16);

        // Dual Nested Round Marble & Brass Coffee Table with Decor Bowl + Art Book
        const marbleTopMat = new THREE.MeshPhysicalMaterial({
          map: marbleTex,
          color: 0xffffff,
          roughness: 0.12,
          clearcoat: 0.55,
        });
        const tableRad = Math.min(fw * 0.22, 0.46);
        const bigTop = new THREE.Mesh(new THREE.CylinderGeometry(tableRad, tableRad, 0.035, 24), marbleTopMat);
        bigTop.position.set(fw * 0.14, 0.36, -fd * 0.52);
        bigTop.castShadow = true;
        const bigRing = new THREE.Mesh(new THREE.CylinderGeometry(tableRad * 0.96, tableRad * 0.96, 0.022, 24), brassMat);
        bigRing.position.set(fw * 0.14, 0.335, -fd * 0.52);
        const bigBase = new THREE.Mesh(new THREE.CylinderGeometry(tableRad * 0.45, tableRad * 0.62, 0.32, 20), teakMat);
        bigBase.position.set(fw * 0.14, 0.17, -fd * 0.52);

        const smallTop = new THREE.Mesh(
          new THREE.CylinderGeometry(tableRad * 0.68, tableRad * 0.68, 0.032, 20),
          teakMat
        );
        smallTop.position.set(fw * 0.36, 0.27, -fd * 0.38);
        const smallLeg = new THREE.Mesh(
          new THREE.CylinderGeometry(tableRad * 0.35, tableRad * 0.48, 0.25, 16),
          darkMetalMat
        );
        smallLeg.position.set(fw * 0.36, 0.13, -fd * 0.38);

        const bowl = new THREE.Mesh(
          new THREE.CylinderGeometry(0.12, 0.06, 0.07, 16),
          new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.18 })
        );
        bowl.position.set(fw * 0.09, 0.41, -fd * 0.54);
        const artBook = new THREE.Mesh(
          new THREE.BoxGeometry(0.24, 0.032, 0.18),
          new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.5 })
        );
        artBook.position.set(fw * 0.21, 0.39, -fd * 0.46);
        artBook.rotation.y = 0.28;

        grp.add(
          rug,
          woodPlinth,
          chaisePlinth,
          chaiseCushion,
          back,
          armL,
          armR,
          armCapR,
          brassTrim,
          pillow1,
          pillow2,
          bigTop,
          bigRing,
          bigBase,
          smallTop,
          smallLeg,
          bowl,
          artBook
        );
      } else if (f.kind === 'bed_double') {
        const bedRug = new THREE.Mesh(
          new THREE.BoxGeometry(fw * 1.45, 0.016, fd * 1.08),
          new THREE.MeshStandardMaterial({ map: rugFabricTex, roughness: 0.96 })
        );
        bedRug.position.set(0, 0.008, 0.06);
        bedRug.receiveShadow = true;

        const bedFrame = new THREE.Mesh(makeBeveledBox(fw, 0.2, fd, 0.025), teakMat);
        bedFrame.position.set(0, 0.15, 0);
        bedFrame.castShadow = true;

        // Fluted upholstered headboard + brass border trim
        const hbMat = new THREE.MeshPhysicalMaterial({
          map: sofaFabricTex,
          color: customTint ?? 0xd6cfc2,
          roughness: 0.85,
          sheen: 0.55,
        });
        const hbFrame = new THREE.Mesh(new THREE.BoxGeometry(fw + 0.34, 1.08, 0.08), teakMat);
        hbFrame.position.set(0, 0.56, -fd / 2 + 0.04);
        for (let i = -5; i <= 5; i++) {
          const flute = new THREE.Mesh(
            new THREE.CylinderGeometry(0.068, 0.068, 0.94, 12),
            hbMat
          );
          flute.position.set(i * (fw * 0.09), 0.56, -fd / 2 + 0.08);
          grp.add(flute);
        }

        // Plush mattress + layered duvet + folded navy throw + upholstered bench at foot
        const mattress = new THREE.Mesh(
          makeBeveledBox(fw - 0.1, 0.23, fd - 0.14, 0.04),
          new THREE.MeshStandardMaterial({ color: 0xfafafa, roughness: 0.88 })
        );
        mattress.position.set(0, 0.35, 0.04);
        const throwBlanket = new THREE.Mesh(
          makeBeveledBox(fw - 0.04, 0.06, fd * 0.44, 0.025),
          new THREE.MeshPhysicalMaterial({ color: 0x334155, roughness: 0.82, sheen: 0.62 })
        );
        throwBlanket.position.set(0, 0.47, fd * 0.21);

        // Foot-of-bed upholstered bench
        const benchPad = new THREE.Mesh(makeBeveledBox(fw * 0.72, 0.12, 0.38, 0.03), hbMat);
        benchPad.position.set(0, 0.38, fd / 2 + 0.26);
        [-fw * 0.3, fw * 0.3].forEach((bx) => {
          const bLeg = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.014, 0.32, 8), brassMat);
          bLeg.position.set(bx, 0.16, fd / 2 + 0.26);
          grp.add(bLeg);
        });

        // Plump beveled pillows + bolster
        const pMat = new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.78 });
        const pGeo = makeBeveledBox(fw * 0.35, 0.13, 0.36, 0.032);
        const p1 = new THREE.Mesh(pGeo, pMat);
        p1.position.set(-fw * 0.22, 0.52, -fd / 2 + 0.34);
        p1.rotation.x = 0.24;
        const p2 = new THREE.Mesh(pGeo, pMat);
        p2.position.set(fw * 0.22, 0.52, -fd / 2 + 0.34);
        p2.rotation.x = 0.24;

        const artFrame = new THREE.Mesh(new THREE.BoxGeometry(fw * 0.54, 0.58, 0.03), brassMat);
        artFrame.position.set(0, 1.56, -fd / 2 + 0.02);
        const artCanvas = new THREE.Mesh(
          new THREE.BoxGeometry(fw * 0.49, 0.52, 0.035),
          new THREE.MeshStandardMaterial({ color: 0xd97706, roughness: 0.7 })
        );
        artCanvas.position.set(0, 1.56, -fd / 2 + 0.022);

        [-fw / 2 - 0.3, fw / 2 + 0.3].forEach((sx) => {
          const st = new THREE.Mesh(makeBeveledBox(0.42, 0.44, 0.38, 0.015), teakMat);
          st.position.set(sx, 0.22, -fd / 2 + 0.24);
          st.castShadow = true;
          const base = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.07, 0.16, 12), brassMat);
          base.position.set(sx, 0.52, -fd / 2 + 0.24);
          const shade = new THREE.Mesh(
            new THREE.CylinderGeometry(0.11, 0.15, 0.2, 16),
            new THREE.MeshStandardMaterial({
              color: 0xfef3c7,
              emissive: 0xf59e0b,
              emissiveIntensity: isEvening ? 1.45 : 0.45,
              roughness: 0.7,
            })
          );
          shade.position.set(sx, 0.68, -fd / 2 + 0.24);
          grp.add(st, base, shade);
        });

        grp.add(bedRug, bedFrame, hbFrame, mattress, throwBlanket, benchPad, p1, p2, artFrame, artCanvas);
      } else if (f.kind === 'kitchen_l') {
        const cabColor = CABINET_HEX[p.kitchenConfig?.cabinetFinish ?? 'Sage Matte'];
        const topColor = COUNTER_HEX[p.kitchenConfig?.countertop ?? 'White Quartz'];
        const cabMat = new THREE.MeshPhysicalMaterial({
          color: cabColor,
          roughness: 0.32,
          clearcoat: 0.28,
        });
        const upperOakMat = new THREE.MeshStandardMaterial({
          map: woodTex,
          color: 0xd6b899,
          roughness: 0.45,
        });
        const topMat = new THREE.MeshPhysicalMaterial({
          map: p.kitchenConfig?.countertop === 'White Quartz' ? marbleTex : null,
          color: topColor,
          roughness: 0.12,
          clearcoat: 0.58,
        });
        const steelMat = new THREE.MeshStandardMaterial({
          color: 0xd4d4d8,
          metalness: 0.88,
          roughness: 0.2,
        });

        // Main counter run + recessed toe-kick + drawer reveal seams + marble countertop
        const toeKick = new THREE.Mesh(new THREE.BoxGeometry(fw - 0.04, 0.1, 0.54), darkMetalMat);
        toeKick.position.set(0, 0.05, -fd / 2 + 0.28);
        const c1 = new THREE.Mesh(new THREE.BoxGeometry(fw, 0.73, 0.62), cabMat);
        c1.position.set(0, 0.465, -fd / 2 + 0.31);
        c1.castShadow = true;

        // Drawer reveal panel lines & handles matched to selected hardware
        [-fw * 0.3, -fw * 0.08, fw * 0.14].forEach((hx) => {
          const seam = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.7, 0.015), darkMetalMat);
          seam.position.set(hx + 0.11, 0.465, -fd / 2 + 0.62);
          const topHandle = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.016, 0.025), fixtureMat);
          topHandle.position.set(hx, 0.74, -fd / 2 + 0.635);
          const midHandle = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.016, 0.025), fixtureMat);
          midHandle.position.set(hx, 0.45, -fd / 2 + 0.635);
          grp.add(seam, topHandle, midHandle);
        });

        const s1 = new THREE.Mesh(makeBeveledBox(fw + 0.04, 0.052, 0.66, 0.012), topMat);
        s1.position.set(0, 0.855, -fd / 2 + 0.31);
        const backsplash = new THREE.Mesh(
          new THREE.BoxGeometry(fw, 0.64, 0.022),
          new THREE.MeshStandardMaterial({ map: backsplashTex, roughness: 0.32 })
        );
        backsplash.position.set(0, 1.19, -fd / 2 + 0.02);

        // Glass-top 4-Burner Hob + Cast-Iron Ring Grates
        const hob = new THREE.Mesh(makeBeveledBox(0.76, 0.028, 0.46, 0.008), darkMetalMat);
        hob.position.set(-fw * 0.05, 0.895, -fd / 2 + 0.32);
        [
          [-0.18, -0.1],
          [0.14, -0.1],
          [-0.18, 0.1],
          [0.14, 0.1],
        ].forEach(([bx, bz]) => {
          const grate = new THREE.Mesh(
            new THREE.TorusGeometry(0.068, 0.009, 8, 16),
            darkMetalMat
          );
          grate.rotation.x = Math.PI / 2;
          grate.position.set(-fw * 0.05 + bx, 0.916, -fd / 2 + 0.32 + bz);
          const burner = new THREE.Mesh(
            new THREE.CylinderGeometry(0.034, 0.036, 0.012, 12),
            brassMat
          );
          burner.position.set(-fw * 0.05 + bx, 0.914, -fd / 2 + 0.32 + bz);
          grp.add(grate, burner);
        });

        // Double Stainless Sink + Curved Pull-Out Mixer Faucet
        const sink = new THREE.Mesh(new THREE.BoxGeometry(0.58, 0.022, 0.42), steelMat);
        sink.position.set(-fw * 0.33, 0.885, -fd / 2 + 0.32);
        const sinkDivider = new THREE.Mesh(new THREE.BoxGeometry(0.024, 0.024, 0.38), steelMat);
        sinkDivider.position.set(-fw * 0.33, 0.892, -fd / 2 + 0.32);
        const faucetCurve = new THREE.CatmullRomCurve3([
          new THREE.Vector3(-fw * 0.33, 0.89, -fd / 2 + 0.13),
          new THREE.Vector3(-fw * 0.33, 1.16, -fd / 2 + 0.13),
          new THREE.Vector3(-fw * 0.33, 1.22, -fd / 2 + 0.26),
          new THREE.Vector3(-fw * 0.33, 1.08, -fd / 2 + 0.3),
        ]);
        const faucet = new THREE.Mesh(
          new THREE.TubeGeometry(faucetCurve, 14, 0.015, 8, false),
          fixtureMat
        );

        // Countertop Espresso / Kettle & Ceramic Canister Trio
        const coffeeBody = new THREE.Mesh(makeBeveledBox(0.18, 0.24, 0.22, 0.012), darkMetalMat);
        coffeeBody.position.set(fw * 0.18, 1.0, -fd / 2 + 0.24);
        const kettle = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.07, 0.15, 14), steelMat);
        kettle.position.set(fw * 0.08, 0.96, -fd / 2 + 0.4);

        // Upper Oak Cabinets + Warm LED Strip + Designer Angled Chimney Hood
        const upperL = new THREE.Mesh(new THREE.BoxGeometry(fw * 0.32, 0.64, 0.35), upperOakMat);
        upperL.position.set(-fw * 0.33, 1.84, -fd / 2 + 0.18);
        const upperR = new THREE.Mesh(new THREE.BoxGeometry(fw * 0.24, 0.64, 0.35), upperOakMat);
        upperR.position.set(fw * 0.2, 1.84, -fd / 2 + 0.18);
        const ledStrip = new THREE.Mesh(
          new THREE.BoxGeometry(fw * 0.72, 0.02, 0.03),
          new THREE.MeshStandardMaterial({
            color: 0xfef3c7,
            emissive: 0xfbbf24,
            emissiveIntensity: 1.5,
          })
        );
        ledStrip.position.set(-fw * 0.06, 1.51, -fd / 2 + 0.08);

        const hoodBase = new THREE.Mesh(makeBeveledBox(0.82, 0.08, 0.48, 0.012), darkMetalMat);
        hoodBase.position.set(-fw * 0.05, 1.58, -fd / 2 + 0.24);
        hoodBase.rotation.x = 0.28;
        const hoodGlass = new THREE.Mesh(new THREE.BoxGeometry(0.84, 0.025, 0.48), glassMat);
        hoodGlass.position.set(-fw * 0.05, 1.55, -fd / 2 + 0.26);
        hoodGlass.rotation.x = 0.28;
        const hoodFlue = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.68, 0.24), darkMetalMat);
        hoodFlue.position.set(-fw * 0.05, 1.94, -fd / 2 + 0.14);

        // Tall Stainless Side-by-Side Refrigerator with Vertical Handles + Water Dispenser
        const fridge = new THREE.Mesh(makeBeveledBox(0.7, 1.82, 0.62, 0.022), steelMat);
        fridge.position.set(fw / 2 - 0.35, 0.91, -fd / 2 + 0.32);
        fridge.castShadow = true;
        const fridgeSplit = new THREE.Mesh(new THREE.BoxGeometry(0.014, 1.74, 0.02), darkMetalMat);
        fridgeSplit.position.set(fw / 2 - 0.35, 0.91, -fd / 2 + 0.635);
        [-0.08, 0.08].forEach((fx) => {
          const fBar = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.92, 8), brassMat);
          fBar.position.set(fw / 2 - 0.35 + fx, 1.08, -fd / 2 + 0.655);
          grp.add(fBar);
        });
        const dispenser = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.26, 0.025), darkMetalMat);
        dispenser.position.set(fw / 2 - 0.5, 1.16, -fd / 2 + 0.63);

        grp.add(
          toeKick,
          c1,
          s1,
          backsplash,
          hob,
          sink,
          sinkDivider,
          faucet,
          coffeeBody,
          kettle,
          upperL,
          upperR,
          ledStrip,
          hoodBase,
          hoodGlass,
          hoodFlue,
          fridge,
          fridgeSplit,
          dispenser
        );

        if (p.kitchenConfig?.layout === 'Island Open') {
          const island = new THREE.Mesh(makeBeveledBox(fw * 0.66, 0.84, 0.76, 0.016), cabMat);
          island.position.set(0, 0.42, fd * 0.24);
          island.castShadow = true;
          const islandTop = new THREE.Mesh(makeBeveledBox(fw * 0.72, 0.055, 0.86, 0.014), topMat);
          islandTop.position.set(0, 0.87, fd * 0.24);
          [-fw * 0.18, fw * 0.18].forEach((bx) => {
            const stoolLeg = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.14, 0.62, 12), darkMetalMat);
            stoolLeg.position.set(bx, 0.31, fd * 0.55);
            const stoolSeat = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.16, 0.06, 16), teakMat);
            stoolSeat.position.set(bx, 0.64, fd * 0.55);
            grp.add(stoolLeg, stoolSeat);
          });
          grp.add(island, islandTop);
        } else if (p.kitchenConfig?.layout === 'Parallel') {
          const c2 = new THREE.Mesh(new THREE.BoxGeometry(fw * 0.82, 0.82, 0.56), cabMat);
          c2.position.set(-fw * 0.06, 0.41, fd / 2 - 0.28);
          const s2 = new THREE.Mesh(makeBeveledBox(fw * 0.84, 0.055, 0.6, 0.012), topMat);
          s2.position.set(-fw * 0.06, 0.85, fd / 2 - 0.28);
          grp.add(c2, s2);
        } else {
          const c2 = new THREE.Mesh(new THREE.BoxGeometry(0.58, 0.82, fd - 0.62), cabMat);
          c2.position.set(-fw / 2 + 0.29, 0.41, 0.31);
          const s2 = new THREE.Mesh(makeBeveledBox(0.62, 0.055, fd - 0.6, 0.012), topMat);
          s2.position.set(-fw / 2 + 0.29, 0.85, 0.31);
          grp.add(c2, s2);
        }
      } else if (f.kind === 'dining_set') {
        const marbleTopMat = new THREE.MeshPhysicalMaterial({
          map: marbleTex,
          color: customTint ?? 0xffffff,
          roughness: 0.12,
          clearcoat: 0.55,
        });
        const tableTop = new THREE.Mesh(makeBeveledBox(fw * 0.82, 0.055, fd * 0.62, 0.018), marbleTopMat);
        tableTop.position.set(0, 0.75, 0);
        tableTop.castShadow = true;
        const rimTrim = new THREE.Mesh(new THREE.BoxGeometry(fw * 0.78, 0.025, fd * 0.58), brassMat);
        rimTrim.position.set(0, 0.72, 0);

        [-fw * 0.22, fw * 0.22].forEach((px) => {
          const ped = new THREE.Mesh(new THREE.CylinderGeometry(0.095, 0.16, 0.7, 16), teakMat);
          ped.position.set(px, 0.35, 0);
          const baseRing = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.18, 0.03, 16), brassMat);
          baseRing.position.set(px, 0.015, 0);
          grp.add(ped, baseRing);
        });

        // Sculpted centerpiece vase + ceramic plates
        const centerVase = new THREE.Mesh(
          new THREE.CylinderGeometry(0.06, 0.09, 0.22, 16),
          new THREE.MeshPhysicalMaterial({ color: 0xb4532a, roughness: 0.25, clearcoat: 0.4 })
        );
        centerVase.position.set(0, 0.89, 0);
        const ceramicMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.15 });
        const chairMat = new THREE.MeshPhysicalMaterial({
          map: sofaFabricTex,
          color: 0xd6cfc2,
          roughness: 0.82,
          sheen: 0.52,
        });

        [-fw * 0.24, 0, fw * 0.24].forEach((cxOff) => {
          [-fd * 0.41, fd * 0.41].forEach((czOff) => {
            const seat = new THREE.Mesh(makeBeveledBox(0.39, 0.065, 0.39, 0.018), chairMat);
            seat.position.set(cxOff, 0.45, czOff);
            seat.castShadow = true;
            const back = new THREE.Mesh(makeBeveledBox(0.39, 0.4, 0.065, 0.018), chairMat);
            back.position.set(cxOff, 0.68, czOff + (czOff > 0 ? 0.165 : -0.165));
            back.castShadow = true;
            [-0.14, 0.14].forEach((lx) => {
              [-0.14, 0.14].forEach((lz) => {
                const cLeg = new THREE.Mesh(
                  new THREE.CylinderGeometry(0.016, 0.011, 0.43, 8),
                  teakMat
                );
                cLeg.position.set(cxOff + lx, 0.215, czOff + lz);
                grp.add(cLeg);
              });
            });
            const plate = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.09, 0.014, 16), ceramicMat);
            plate.position.set(cxOff, 0.785, czOff > 0 ? fd * 0.19 : -fd * 0.19);
            grp.add(seat, back, plate);
          });
        });
        grp.add(tableTop, rimTrim, centerVase);
      } else if (f.kind === 'wardrobe') {
        const carcass = new THREE.Mesh(
          new THREE.BoxGeometry(fw, 2.2, fd),
          new THREE.MeshStandardMaterial({ color: customTint ?? 0x3f2e21, roughness: 0.42 })
        );
        carcass.position.set(0, 1.1, 0);
        carcass.castShadow = true;

        // Twin Smoked-Glass Boutique Doors with Warm Vertical LED Cove + Brass Frames
        const smokedGlassMat = new THREE.MeshPhysicalMaterial({
          color: 0x1f2937,
          roughness: 0.08,
          metalness: 0.2,
          transparent: true,
          opacity: 0.72,
          clearcoat: 1.0,
        });
        const innerGlow = new THREE.Mesh(
          new THREE.BoxGeometry(fw * 0.86, 1.55, 0.02),
          new THREE.MeshStandardMaterial({
            color: 0xfef3c7,
            emissive: 0xfbbf24,
            emissiveIntensity: isEvening ? 1.1 : 0.45,
          })
        );
        innerGlow.position.set(0, 1.25, fd / 2 - 0.04);

        [-fw * 0.24, fw * 0.24].forEach((dx) => {
          const glassDoor = new THREE.Mesh(
            new THREE.BoxGeometry(fw * 0.46, 1.68, 0.03),
            smokedGlassMat
          );
          glassDoor.position.set(dx, 1.32, fd / 2 + 0.01);
          const trimTop = new THREE.Mesh(new THREE.BoxGeometry(fw * 0.47, 0.022, 0.038), brassMat);
          trimTop.position.set(dx, 2.16, fd / 2 + 0.012);
          const handle = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.78, 0.04), brassMat);
          handle.position.set(dx > 0 ? dx - fw * 0.18 : dx + fw * 0.18, 1.28, fd / 2 + 0.028);
          grp.add(glassDoor, trimTop, handle);
        });

        // Bottom 2 Drawers with Brass Pulls
        const drawerLine = new THREE.Mesh(new THREE.BoxGeometry(fw * 0.96, 0.016, 0.02), darkMetalMat);
        drawerLine.position.set(0, 0.46, fd / 2 + 0.01);
        [-fw * 0.24, fw * 0.24].forEach((px) => {
          const pull = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.018, 0.03), brassMat);
          pull.position.set(px, 0.34, fd / 2 + 0.022);
          grp.add(pull);
        });
        grp.add(carcass, innerGlow, drawerLine);
      } else if (f.kind === 'tv_unit') {
        // Luxury Architectural Media Wall: Fluted Walnut Louvers + Veined Marble Backdrop + Floating Console + Soundbar + 65" OLED
        const marbleSlab = new THREE.Mesh(
          new THREE.BoxGeometry(fw * 0.88, 2.35, 0.06),
          new THREE.MeshPhysicalMaterial({ map: marbleTex, roughness: 0.16, clearcoat: 0.45 })
        );
        marbleSlab.position.set(0, 1.2, -fd * 0.36);

        // 3D Vertical Fluted Walnut Louver Fins flanking the marble panel
        const slatCount = 12;
        for (let s = 0; s < slatCount; s++) {
          const sx =
            s < 6
              ? -fw * 0.62 + s * 0.07
              : fw * 0.62 - (slatCount - 1 - s) * 0.07;
          const fin = new THREE.Mesh(new THREE.BoxGeometry(0.032, 2.35, 0.075), teakMat);
          fin.position.set(sx, 1.2, -fd * 0.35);
          fin.castShadow = true;
          grp.add(fin);
        }

        // Floating Console Credenza with Fluted Front Bays + Brass Top Edge
        const consoleBox = new THREE.Mesh(makeBeveledBox(fw * 1.28, 0.36, fd * 0.86, 0.016), teakMat);
        consoleBox.position.set(0, 0.28, -fd * 0.04);
        consoleBox.castShadow = true;
        const consoleTrim = new THREE.Mesh(
          new THREE.BoxGeometry(fw * 1.28, 0.022, fd * 0.87),
          brassMat
        );
        consoleTrim.position.set(0, 0.465, -fd * 0.04);

        // Sleek 65" 4K OLED Frame + Gloss Screen + Warm Backlit LED Halo
        const backlit = new THREE.Mesh(
          new THREE.BoxGeometry(fw * 0.84, 0.9, 0.02),
          new THREE.MeshStandardMaterial({
            color: 0xfef3c7,
            emissive: 0xfbbf24,
            emissiveIntensity: isEvening ? 1.55 : 0.72,
          })
        );
        backlit.position.set(0, 1.18, -fd * 0.31);
        const bezel = new THREE.Mesh(new THREE.BoxGeometry(fw * 0.8, 0.84, 0.035), darkMetalMat);
        bezel.position.set(0, 1.18, -fd * 0.28);
        const screen = new THREE.Mesh(
          new THREE.BoxGeometry(fw * 0.76, 0.79, 0.04),
          new THREE.MeshPhysicalMaterial({
            color: 0x0f172a,
            roughness: 0.08,
            metalness: 0.35,
            clearcoat: 1.0,
            emissive: 0x1e3a8a,
            emissiveIntensity: isEvening ? 0.42 : 0.24,
          })
        );
        screen.position.set(0, 1.18, -fd * 0.275);

        // Acoustic Soundbar + Ceramic Vase + Stacked Decor Books on Console
        const soundbar = new THREE.Mesh(makeBeveledBox(fw * 0.56, 0.065, 0.1, 0.01), darkMetalMat);
        soundbar.position.set(0, 0.51, -fd * 0.08);
        const tvVase = new THREE.Mesh(
          new THREE.CylinderGeometry(0.055, 0.08, 0.22, 16),
          new THREE.MeshPhysicalMaterial({ color: 0xf8fafc, roughness: 0.15, clearcoat: 0.5 })
        );
        tvVase.position.set(-fw * 0.48, 0.58, -fd * 0.02);

        grp.add(marbleSlab, consoleBox, consoleTrim, backlit, bezel, screen, soundbar, tvVase);
      } else if (f.kind === 'wc_bath') {
        const ceramicMat = new THREE.MeshPhysicalMaterial({
          color: 0xffffff,
          roughness: 0.1,
          clearcoat: 0.85,
        });
        const safeW = Math.max(1.0, fw);
        const safeD = Math.max(1.0, fd);
        const vanityW = Math.min(0.62, safeW * 0.38);
        const wc = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.13, 0.4, 16), ceramicMat);
        wc.position.set(-safeW * 0.28, 0.25, -safeD * 0.16);
        const tank = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.34, 0.14), ceramicMat);
        tank.position.set(-safeW * 0.28, 0.48, -safeD * 0.32);

        const vanity = new THREE.Mesh(makeBeveledBox(vanityW, 0.48, 0.38, 0.015), teakMat);
        vanity.position.set(safeW * 0.24, 0.46, -safeD * 0.26);
        const basin = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.13, 0.11, 16), ceramicMat);
        basin.position.set(safeW * 0.24, 0.76, -safeD * 0.26);

        const tapStem = new THREE.Mesh(new THREE.CylinderGeometry(0.013, 0.015, 0.17, 10), fixtureMat);
        tapStem.position.set(safeW * 0.24, 0.84, -safeD * 0.38);
        const tapSpout = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.018, 0.1), fixtureMat);
        tapSpout.position.set(safeW * 0.24, 0.91, -safeD * 0.33);

        const showerPipe = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 1.15, 10), fixtureMat);
        showerPipe.position.set(-safeW * 0.22, 1.55, safeD * 0.3);
        const showerArm = new THREE.Mesh(new THREE.BoxGeometry(0.024, 0.024, 0.24), fixtureMat);
        showerArm.position.set(-safeW * 0.22, 2.12, safeD * 0.18);
        const rainHead = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.13, 0.024, 18), fixtureMat);
        rainHead.position.set(-safeW * 0.22, 2.1, safeD * 0.08);
        const diverter = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.17, 0.028), fixtureMat);
        diverter.position.set(-safeW * 0.22, 1.02, safeD * 0.3);

        const mirror = new THREE.Mesh(
          new THREE.CylinderGeometry(0.28, 0.28, 0.028, 24),
          new THREE.MeshStandardMaterial({
            color: 0xdbeafe,
            metalness: 0.9,
            roughness: 0.05,
            emissive: 0xfef3c7,
            emissiveIntensity: 0.42,
          })
        );
        mirror.rotation.x = Math.PI / 2;
        mirror.position.set(safeW * 0.24, 1.32, -safeD * 0.42);
        const glassScreen = new THREE.Mesh(
          new THREE.BoxGeometry(0.025, 1.9, Math.max(0.45, safeD * 0.46)),
          glassMat
        );
        glassScreen.position.set(0.02, 0.95, safeD * 0.2);
        grp.add(
          wc,
          tank,
          vanity,
          basin,
          tapStem,
          tapSpout,
          showerPipe,
          showerArm,
          rainHead,
          diverter,
          mirror,
          glassScreen
        );
      } else if (f.kind === 'car') {
        // Realistic Sculpted Automotive SUV / Sedan Profile using ExtrudeGeometry + Alloy Wheels + LED Optics
        const carLen = fd * 0.94;
        const carWid = fw * 0.84;
        const halfL = carLen / 2;
        const bodyMat = new THREE.MeshPhysicalMaterial({
          color: customTint ?? 0xe2e8f0,
          metalness: 0.74,
          roughness: 0.16,
          clearcoat: 1.0,
          clearcoatRoughness: 0.08,
        });
        const trimBlackMat = new THREE.MeshStandardMaterial({
          color: 0x111827,
          roughness: 0.65,
          metalness: 0.25,
        });
        const alloyMat = new THREE.MeshStandardMaterial({
          color: 0xe5e7eb,
          metalness: 0.92,
          roughness: 0.16,
        });
        const carGlassMat = new THREE.MeshPhysicalMaterial({
          color: 0x0f172a,
          roughness: 0.04,
          metalness: 0.2,
          clearcoat: 1.0,
          transparent: true,
          opacity: 0.86,
        });

        // Sculpted Side-Silhouette Body (front = -Z toward road, rear = +Z toward home)
        const carProfile = new THREE.Shape();
        carProfile.moveTo(-halfL, 0.24);
        carProfile.lineTo(-halfL + 0.06, 0.54); // front bumper & grille
        carProfile.lineTo(-halfL * 0.48, 0.64); // sculpted hood slope
        carProfile.lineTo(-halfL * 0.16, 1.06); // sloped windshield
        carProfile.lineTo(halfL * 0.56, 1.06); // flat SUV roof
        carProfile.lineTo(halfL * 0.92, 0.7); // sloped rear tailgate
        carProfile.lineTo(halfL, 0.24); // rear bumper
        carProfile.closePath();

        const hullGeo = new THREE.ExtrudeGeometry(carProfile, {
          depth: carWid - 0.12,
          bevelEnabled: true,
          bevelThickness: 0.06,
          bevelSize: 0.05,
          bevelSegments: 3,
        });
        hullGeo.center();
        // Extrude lies in XY extruded along Z; rotateY(PI/2) aligns X(length) along Z
        hullGeo.rotateY(Math.PI / 2);
        const hull = new THREE.Mesh(hullGeo, bodyMat);
        hull.position.set(0, 0.64, 0);
        hull.castShadow = true;

        // Tinted Greenhouse Cabin Glass Wrap + Panoramic Roof
        const greenhouse = new THREE.Mesh(
          makeBeveledBox(carWid * 0.86, 0.34, carLen * 0.52, 0.03),
          carGlassMat
        );
        greenhouse.position.set(0, 0.86, carLen * 0.08);
        const sunroof = new THREE.Mesh(
          new THREE.BoxGeometry(carWid * 0.64, 0.02, carLen * 0.28),
          carGlassMat
        );
        sunroof.position.set(0, 1.08, carLen * 0.09);

        // Twin Silver Roof Rails + Side Wing Mirrors
        [-carWid * 0.36, carWid * 0.36].forEach((rx) => {
          const rail = new THREE.Mesh(new THREE.BoxGeometry(0.032, 0.035, carLen * 0.44), alloyMat);
          rail.position.set(rx, 1.09, carLen * 0.09);
          const mirror = new THREE.Mesh(
            makeBeveledBox(0.12, 0.075, 0.09, 0.015),
            bodyMat
          );
          mirror.position.set(rx > 0 ? carWid * 0.52 : -carWid * 0.52, 0.72, -carLen * 0.14);
          grp.add(rail, mirror);
        });

        // Front Honeycomb Grille + Chrome Bar + Crystal LED Headlights + Rear Taillight Strip
        const grille = new THREE.Mesh(
          new THREE.BoxGeometry(carWid * 0.52, 0.2, 0.04),
          trimBlackMat
        );
        grille.position.set(0, 0.44, -halfL - 0.02);
        const grilleBar = new THREE.Mesh(
          new THREE.BoxGeometry(carWid * 0.48, 0.025, 0.05),
          alloyMat
        );
        grilleBar.position.set(0, 0.47, -halfL - 0.022);

        const headMat = new THREE.MeshStandardMaterial({
          color: 0xffffff,
          emissive: 0xe0f2fe,
          emissiveIntensity: isEvening ? 2.4 : 0.85,
        });
        const tailMat = new THREE.MeshStandardMaterial({
          color: 0xef4444,
          emissive: 0xdc2626,
          emissiveIntensity: isEvening ? 1.9 : 0.65,
        });
        [-carWid * 0.36, carWid * 0.36].forEach((lx) => {
          const hLight = new THREE.Mesh(new THREE.BoxGeometry(0.19, 0.07, 0.05), headMat);
          hLight.position.set(lx, 0.52, -halfL - 0.01);
          const tLight = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.065, 0.05), tailMat);
          tLight.position.set(lx, 0.64, halfL + 0.01);
          grp.add(hLight, tLight);
        });
        const tailBar = new THREE.Mesh(new THREE.BoxGeometry(carWid * 0.72, 0.024, 0.04), tailMat);
        tailBar.position.set(0, 0.64, halfL + 0.012);

        // Front & Rear Underbody Bumpers + License Plate
        const fBumper = new THREE.Mesh(new THREE.BoxGeometry(carWid * 0.94, 0.12, 0.08), trimBlackMat);
        fBumper.position.set(0, 0.26, -halfL + 0.02);
        const rBumper = new THREE.Mesh(new THREE.BoxGeometry(carWid * 0.94, 0.12, 0.08), trimBlackMat);
        rBumper.position.set(0, 0.26, halfL - 0.02);

        // 4 Layered Rubber Tires + 5-Spoke Alloy Rims + Center Hubs
        [-carWid * 0.46, carWid * 0.46].forEach((wx) => {
          [-carLen * 0.3, carLen * 0.3].forEach((wz) => {
            const tire = new THREE.Mesh(
              new THREE.CylinderGeometry(0.255, 0.255, 0.15, 20),
              trimBlackMat
            );
            tire.rotation.z = Math.PI / 2;
            tire.position.set(wx, 0.255, wz);
            tire.castShadow = true;

            const rim = new THREE.Mesh(
              new THREE.CylinderGeometry(0.165, 0.165, 0.162, 16),
              alloyMat
            );
            rim.rotation.z = Math.PI / 2;
            rim.position.set(wx, 0.255, wz);

            const hub = new THREE.Mesh(
              new THREE.CylinderGeometry(0.045, 0.045, 0.172, 12),
              trimBlackMat
            );
            hub.rotation.z = Math.PI / 2;
            hub.position.set(wx, 0.255, wz);

            grp.add(tire, rim, hub);
          });
        });

        grp.add(hull, greenhouse, sunroof, grille, grilleBar, tailBar, fBumper, rBumper);
      } else if (f.kind === 'pooja_mandap') {
        const mandir = new THREE.Mesh(makeBeveledBox(fw, 1.45, fd, 0.02), teakMat);
        mandir.position.set(0, 0.72, 0);
        const diya = new THREE.Mesh(
          new THREE.SphereGeometry(0.07, 12, 12),
          new THREE.MeshStandardMaterial({ color: 0xf59e0b, emissive: 0xf59e0b, emissiveIntensity: 2.0 })
        );
        diya.position.set(0, 0.92, 0.14);
        grp.add(mandir, diya);
      } else if (f.kind === 'plant') {
        const pot = new THREE.Mesh(
          new THREE.CylinderGeometry(0.2, 0.15, 0.34, 16),
          new THREE.MeshStandardMaterial({ color: 0xb45309, roughness: 0.65 })
        );
        pot.position.set(0, 0.17, 0);
        const rim = new THREE.Mesh(new THREE.CylinderGeometry(0.21, 0.21, 0.04, 16), brassMat);
        rim.position.set(0, 0.33, 0);
        const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.035, 0.8, 8), teakMat);
        stem.position.set(0, 0.65, 0);
        const leafMat = new THREE.MeshStandardMaterial({ color: 0x2f6f3e, roughness: 0.7 });
        [
          [0, 1.1, 0, 0.24],
          [-0.14, 0.96, 0.1, 0.19],
          [0.15, 0.92, -0.08, 0.19],
          [0.06, 1.02, 0.14, 0.18],
        ].forEach(([lx, ly, lz, r]) => {
          const lf = new THREE.Mesh(new THREE.DodecahedronGeometry(r), leafMat);
          lf.position.set(lx, ly, lz);
          lf.castShadow = true;
          grp.add(lf);
        });
        grp.add(pot, rim, stem);
      } else if (f.kind === 'study_desk') {
        const deskMat = new THREE.MeshStandardMaterial({
          color: customTint ?? 0xc69c6d,
          roughness: 0.42,
        });
        const top = new THREE.Mesh(makeBeveledBox(fw, 0.05, fd * 0.65, 0.01), deskMat);
        top.position.set(0, 0.74, -fd * 0.15);
        top.castShadow = true;
        [-fw * 0.44, fw * 0.44].forEach((lx) => {
          const leg = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.73, fd * 0.56), darkMetalMat);
          leg.position.set(lx, 0.365, -fd * 0.15);
          grp.add(leg);
        });
        const monitor = new THREE.Mesh(
          new THREE.BoxGeometry(Math.min(0.82, fw * 0.55), 0.36, 0.03),
          darkMetalMat
        );
        monitor.position.set(0, 1.02, -fd * 0.32);
        const stand = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.14, 0.06), darkMetalMat);
        stand.position.set(0, 0.82, -fd * 0.32);
        const chairSeat = new THREE.Mesh(
          makeBeveledBox(0.46, 0.07, 0.44, 0.02),
          new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.7 })
        );
        chairSeat.position.set(0, 0.46, fd * 0.28);
        const chairBack = new THREE.Mesh(
          makeBeveledBox(0.42, 0.44, 0.06, 0.02),
          new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.7 })
        );
        chairBack.position.set(0, 0.72, fd * 0.48);
        const chairBase = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.2, 0.44, 12), darkMetalMat);
        chairBase.position.set(0, 0.22, fd * 0.28);
        grp.add(top, monitor, stand, chairSeat, chairBack, chairBase);
      } else if (f.kind === 'center_table') {
        const topMat = new THREE.MeshPhysicalMaterial({
          map: marbleTex,
          color: customTint ?? 0xf5f2eb,
          roughness: 0.18,
          clearcoat: 0.5,
        });
        const r = Math.min(fw, fd) * 0.46;
        const drum = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.68, r * 0.72, 0.36, 20), teakMat);
        drum.position.set(0, 0.18, 0);
        drum.castShadow = true;
        const top = new THREE.Mesh(new THREE.CylinderGeometry(r, r, 0.045, 24), topMat);
        top.position.set(0, 0.38, 0);
        top.castShadow = true;
        const tray = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.12, 0.04, 14), brassMat);
        tray.position.set(0, 0.42, 0);
        grp.add(drum, top, tray);
      } else if (f.kind === 'swing_jhula') {
        const jhulaMat = new THREE.MeshStandardMaterial({
          color: customTint ?? 0x854d27,
          roughness: 0.5,
        });
        [-fw * 0.46, fw * 0.46].forEach((px) => {
          const post = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.045, 2.05, 10), teakMat);
          post.position.set(px, 1.02, 0);
          grp.add(post);
          const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 1.4, 8), brassMat);
          rod.position.set(px * 0.78, 1.32, 0);
          grp.add(rod);
        });
        const topBar = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, fw * 0.96, 10), teakMat);
        topBar.rotation.z = Math.PI / 2;
        topBar.position.set(0, 2.04, 0);
        const seat = new THREE.Mesh(makeBeveledBox(fw * 0.76, 0.12, fd * 0.66, 0.025), jhulaMat);
        seat.position.set(0, 0.56, 0);
        seat.castShadow = true;
        const cushion = new THREE.Mesh(
          makeBeveledBox(fw * 0.7, 0.1, fd * 0.58, 0.025),
          new THREE.MeshStandardMaterial({ color: 0xfaf5eb, roughness: 0.85 })
        );
        cushion.position.set(0, 0.66, 0);
        grp.add(topBar, seat, cushion);
      } else if (f.kind === 'bar_counter') {
        const counterMat = new THREE.MeshPhysicalMaterial({
          color: customTint ?? 0xf2eee5,
          roughness: 0.25,
          clearcoat: 0.35,
        });
        const base = new THREE.Mesh(makeBeveledBox(fw, 0.96, fd * 0.48, 0.015), counterMat);
        base.position.set(0, 0.48, -fd * 0.22);
        base.castShadow = true;
        const slab = new THREE.Mesh(
          makeBeveledBox(fw + 0.08, 0.06, fd * 0.58, 0.012),
          new THREE.MeshPhysicalMaterial({ map: marbleTex, roughness: 0.14, clearcoat: 0.5 })
        );
        slab.position.set(0, 0.99, -fd * 0.18);
        [-fw * 0.26, fw * 0.26].forEach((sx) => {
          const stoolPost = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.16, 0.68, 12), darkMetalMat);
          stoolPost.position.set(sx, 0.34, fd * 0.26);
          const stoolTop = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.18, 0.07, 16), teakMat);
          stoolTop.position.set(sx, 0.7, fd * 0.26);
          grp.add(stoolPost, stoolTop);
        });
        grp.add(base, slab);
      } else if (f.kind === 'bathtub_spa') {
        const tubMat = new THREE.MeshPhysicalMaterial({
          color: customTint ?? 0xf8fafc,
          roughness: 0.12,
          clearcoat: 0.85,
        });
        const outer = new THREE.Mesh(makeBeveledBox(fw * 0.94, 0.56, fd * 0.88, 0.14), tubMat);
        outer.position.set(0, 0.28, 0);
        outer.castShadow = true;
        const water = new THREE.Mesh(
          new THREE.BoxGeometry(fw * 0.78, 0.04, fd * 0.68),
          new THREE.MeshPhysicalMaterial({ color: 0xbae6fd, roughness: 0.08, transmission: 0.35 })
        );
        water.position.set(0, 0.52, 0);
        const mixer = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.028, 0.88, 10), fixtureMat);
        mixer.position.set(-fw * 0.34, 0.44, -fd * 0.42);
        const caddy = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.03, fd * 0.82), teakMat);
        caddy.position.set(0.1, 0.57, 0);
        grp.add(outer, water, mixer, caddy);
      } else if (f.kind === 'outdoor_seating') {
        const seatMat = new THREE.MeshStandardMaterial({
          color: customTint ?? 0xa67c52,
          roughness: 0.68,
        });
        [-fw * 0.34, fw * 0.34].forEach((cxOff) => {
          const ch = new THREE.Mesh(makeBeveledBox(0.56, 0.42, 0.56, 0.04), seatMat);
          ch.position.set(cxOff, 0.24, 0);
          ch.castShadow = true;
          const back = new THREE.Mesh(makeBeveledBox(0.52, 0.38, 0.08, 0.03), seatMat);
          back.position.set(cxOff, 0.52, cxOff > 0 ? 0.22 : -0.22);
          grp.add(ch, back);
        });
        const teaTable = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.24, 0.45, 16), teakMat);
        teaTable.position.set(0, 0.225, 0);
        grp.add(teaTable);
      }

      return grp;
    };

    const rebuild = () => {
      disposeGroupChildren(houseGroup);
      const {
        plan: p,
        cameraMode: mode,
        selectedRoomId: selId,
        eveningMode: isEvening,
        cutawayLayer: cutLayer,
      } = stateRef.current;

      const plotW = p.plotWidthFt * FT;
      const plotD = p.plotDepthFt * FT;
      const halfW = plotW / 2;
      const halfD = plotD / 2;

      // Front Approach Road + Paver Driveway positioned at -halfD (matching 2D yFt = 0 front edge!)
      const road = new THREE.Mesh(
        new THREE.BoxGeometry(plotW + 10, 0.06, 4.4),
        new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.9 })
      );
      road.position.set(0, 0.02, -halfD - 2.5);
      road.receiveShadow = true;
      houseGroup.add(road);

      const parkRoom = p.rooms.find((r) => r.type === 'parking' && r.floor === 0);
      const gateCenterX = parkRoom
        ? (parkRoom.xFt + parkRoom.widthFt / 2) * FT - halfW
        : -plotW * 0.22;
      const gateWidth = parkRoom ? Math.max(2.6, parkRoom.widthFt * FT * 0.9) : plotW * 0.42;

      const driveway = new THREE.Mesh(
        new THREE.BoxGeometry(gateWidth, 0.04, 2.2),
        new THREE.MeshStandardMaterial({ map: paverTex, roughness: 0.82 })
      );
      driveway.position.set(gateCenterX, 0.05, -halfD - 0.9);
      driveway.receiveShadow = true;
      houseGroup.add(driveway);

      const plinth = new THREE.Mesh(
        new THREE.BoxGeometry(plotW + 0.35, 0.28, plotD + 0.35),
        new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.85 })
      );
      plinth.position.set(0, 0.14, 0);
      plinth.receiveShadow = true;
      plinth.castShadow = true;
      houseGroup.add(plinth);

      const compoundMat = new THREE.MeshStandardMaterial({
        color: 0xe9e6df,
        bumpMap: stuccoBumpTex,
        bumpScale: 0.015,
        roughness: 0.78,
      });
      const teakMat = new THREE.MeshStandardMaterial({
        map: woodTex,
        roughness: 0.42,
        metalness: 0.05,
      });
      const darkMetalMat = new THREE.MeshStandardMaterial({
        color: 0x1e293b,
        roughness: 0.35,
        metalness: 0.78,
      });
      const brassMat = new THREE.MeshStandardMaterial({
        color: 0xd4af37,
        roughness: 0.25,
        metalness: 0.88,
      });
      const hwFinish: HardwareFinish = p.hardwareFinish ?? 'chrome';
      const fixtureMat = new THREE.MeshStandardMaterial(
        hwFinish === 'matte_black'
          ? { color: 0x18181b, metalness: 0.45, roughness: 0.52 }
          : hwFinish === 'brushed_gold'
          ? { color: 0xd4af37, metalness: 0.88, roughness: 0.22 }
          : { color: 0xe5e7eb, metalness: 0.94, roughness: 0.12 }
      );
      const concreteMat = new THREE.MeshStandardMaterial({
        color: 0x949a9e,
        bumpMap: stuccoBumpTex,
        bumpScale: 0.025,
        roughness: 0.86,
      });
      const glassMat = new THREE.MeshPhysicalMaterial({
        color: 0xbfe3ff,
        roughness: 0.05,
        metalness: 0.1,
        transparent: true,
        opacity: isSoftwareGl ? 0.38 : 0.42,
        clearcoat: 1.0,
      });

      // Compound Walls + Luxury Teak & Charcoal MS Sliding Entry Gate on Front (-halfD)
      const wallCapMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.72 });
      const leftBound = new THREE.Mesh(new THREE.BoxGeometry(0.18, 1.05, plotD), compoundMat);
      leftBound.position.set(-halfW, 0.8, 0);
      leftBound.castShadow = true;
      leftBound.receiveShadow = true;
      const rightBound = new THREE.Mesh(new THREE.BoxGeometry(0.18, 1.05, plotD), compoundMat);
      rightBound.position.set(halfW, 0.8, 0);
      rightBound.castShadow = true;
      rightBound.receiveShadow = true;
      const backBound = new THREE.Mesh(new THREE.BoxGeometry(plotW, 1.05, 0.18), compoundMat);
      backBound.position.set(0, 0.8, halfD);
      backBound.castShadow = true;
      backBound.receiveShadow = true;
      houseGroup.add(leftBound, rightBound, backBound);

      // Front compound wall segments flanking the main gate opening
      const gateHalf = gateWidth / 2;
      const gateLeftEdge = gateCenterX - gateHalf;
      const gateRightEdge = gateCenterX + gateHalf;
      const leftFrontLen = gateLeftEdge - -halfW - 0.36;
      if (leftFrontLen > 0.25) {
        const lfWall = new THREE.Mesh(new THREE.BoxGeometry(leftFrontLen, 1.05, 0.18), compoundMat);
        lfWall.position.set(-halfW + leftFrontLen / 2, 0.8, -halfD);
        lfWall.castShadow = true;
        const lfCap = new THREE.Mesh(new THREE.BoxGeometry(leftFrontLen + 0.04, 0.06, 0.24), wallCapMat);
        lfCap.position.set(-halfW + leftFrontLen / 2, 1.35, -halfD);
        houseGroup.add(lfWall, lfCap);
      }
      const rightFrontLen = halfW - gateRightEdge - 0.36;
      if (rightFrontLen > 0.25) {
        const rfWall = new THREE.Mesh(new THREE.BoxGeometry(rightFrontLen, 1.05, 0.18), compoundMat);
        rfWall.position.set(halfW - rightFrontLen / 2, 0.8, -halfD);
        rfWall.castShadow = true;
        const rfCap = new THREE.Mesh(new THREE.BoxGeometry(rightFrontLen + 0.04, 0.06, 0.24), wallCapMat);
        rfCap.position.set(halfW - rightFrontLen / 2, 1.35, -halfD);
        houseGroup.add(rfWall, rfCap);
      }

      // Architectural Main Entry Gate Assembly (Stone Gate Piers + Lanterns + Sliding Leaf + Wicket Door)
      const gateGroup = new THREE.Group();
      gateGroup.position.set(gateCenterX, 0, -halfD - 0.02);

      const pierMat = new THREE.MeshStandardMaterial({
        color: 0x64748b,
        bumpMap: stuccoBumpTex,
        bumpScale: 0.025,
        roughness: 0.78,
      });
      const lanternGlowMat = new THREE.MeshStandardMaterial({
        color: 0xfef3c7,
        emissive: 0xfbbf24,
        emissiveIntensity: isEvening ? 2.4 : 0.35,
        roughness: 0.2,
      });
      emissiveLightsRef.current = [{ mat: lanternGlowMat, day: 0.35, night: 2.4 }];
      [-gateHalf - 0.18, gateHalf + 0.18].forEach((px, pIdx) => {
        const pier = new THREE.Mesh(makeBeveledBox(0.36, 1.42, 0.36, 0.02), pierMat);
        pier.position.set(px, 0.74, 0);
        pier.castShadow = true;
        pier.receiveShadow = true;
        const pierCap = new THREE.Mesh(makeBeveledBox(0.44, 0.07, 0.44, 0.015), wallCapMat);
        pierCap.position.set(px, 1.48, 0);
        const lanternFrame = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.22, 0.16), darkMetalMat);
        lanternFrame.position.set(px, 1.62, 0);
        const lanternCore = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.17, 0.11), lanternGlowMat);
        lanternCore.position.set(px, 1.62, 0);
        const lanternCap = new THREE.Mesh(new THREE.BoxGeometry(0.21, 0.035, 0.21), darkMetalMat);
        lanternCap.position.set(px, 1.74, 0);
        gateGroup.add(pier, pierCap, lanternFrame, lanternCore, lanternCap);

        // Brushed-brass address / villa nameplate on right gate pier
        if (pIdx === 1) {
          const plaqueBack = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.14, 0.025), darkMetalMat);
          plaqueBack.position.set(px, 1.12, -0.19);
          const plaqueTrim = new THREE.Mesh(new THREE.BoxGeometry(0.19, 0.1, 0.012), brassMat);
          plaqueTrim.position.set(px, 1.12, -0.205);
          gateGroup.add(plaqueBack, plaqueTrim);
        }
      });

      // Brushed-steel bottom sliding track rail
      const trackRail = new THREE.Mesh(new THREE.BoxGeometry(gateWidth + 0.2, 0.03, 0.08), fixtureMat);
      trackRail.position.set(0, 0.09, -0.02);
      gateGroup.add(trackRail);

      // Helper to build a framed MS + vertical slat/CNC gate leaf matching selected company design
      const gateVariant = p.gateStyle?.variant ?? 'teak_ms';
      const gateFrameMat = gateVariant === 'cnc_brass' ? brassMat : darkMetalMat;
      const gateSlatMat =
        gateVariant === 'slate_steel'
          ? new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.42, metalness: 0.55 })
          : gateVariant === 'cnc_brass'
          ? new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.32, metalness: 0.72 })
          : teakMat;

      const buildGateLeaf = (leafCx: number, leafW: number, leafH: number, isSliding: boolean): THREE.Group => {
        const leafGrp = new THREE.Group();
        const frameT = 0.055;
        const topRail = new THREE.Mesh(new THREE.BoxGeometry(leafW, frameT, 0.065), gateFrameMat);
        topRail.position.set(leafCx, 0.12 + leafH - frameT / 2, 0);
        const midRail = new THREE.Mesh(new THREE.BoxGeometry(leafW, 0.04, 0.06), gateFrameMat);
        midRail.position.set(leafCx, 0.12 + leafH * 0.44, 0);
        const botRail = new THREE.Mesh(new THREE.BoxGeometry(leafW, frameT * 1.2, 0.065), gateFrameMat);
        botRail.position.set(leafCx, 0.12 + frameT * 0.6, 0);
        const lStile = new THREE.Mesh(new THREE.BoxGeometry(frameT, leafH, 0.065), gateFrameMat);
        lStile.position.set(leafCx - leafW / 2 + frameT / 2, 0.12 + leafH / 2, 0);
        const rStile = new THREE.Mesh(new THREE.BoxGeometry(frameT, leafH, 0.065), gateFrameMat);
        rStile.position.set(leafCx + leafW / 2 - frameT / 2, 0.12 + leafH / 2, 0);
        leafGrp.add(topRail, midRail, botRail, lStile, rStile);

        const innerW = Math.max(0.4, leafW - frameT * 2.2);
        const slatCount = Math.max(4, Math.floor(innerW / 0.125));
        const slatH = leafH - frameT * 2.4;
        for (let s = 0; s < slatCount; s++) {
          const sx = leafCx - innerW / 2 + ((s + 0.5) / slatCount) * innerW;
          const slat = new THREE.Mesh(
            makeBeveledBox(Math.min(0.085, (innerW / slatCount) * 0.72), slatH, 0.036, 0.006),
            gateSlatMat
          );
          slat.position.set(sx, 0.12 + leafH / 2, 0);
          slat.castShadow = true;
          leafGrp.add(slat);
        }

        // Brushed-brass handle pull
        const handleX = isSliding ? leafCx + leafW / 2 - 0.12 : leafCx - leafW / 2 + 0.11;
        const pull = new THREE.Mesh(
          new THREE.CylinderGeometry(0.012, 0.012, isSliding ? 0.42 : 0.24, 10),
          brassMat
        );
        pull.position.set(handleX, 0.12 + leafH * 0.55, -0.055);
        leafGrp.add(pull);
        return leafGrp;
      };

      const mainLeafW = gateWidth * 0.7;
      const wicketLeafW = gateWidth * 0.26;
      const dividerX = -gateHalf + mainLeafW + gateWidth * 0.02;
      const dividerPost = new THREE.Mesh(new THREE.BoxGeometry(0.075, 1.32, 0.09), gateFrameMat);
      dividerPost.position.set(dividerX, 0.76, 0);
      gateGroup.add(dividerPost);

      const slidingLeaf = buildGateLeaf(-gateHalf + mainLeafW / 2, mainLeafW - 0.03, 1.18, true);
      slidingGateOpenOffsetRef.current = -mainLeafW * 0.88;
      slidingLeaf.position.x = stateRef.current.gateClosed ? 0 : slidingGateOpenOffsetRef.current;
      slidingGateLeafRef.current = slidingLeaf;
      gateGroup.add(slidingLeaf);
      gateGroup.add(buildGateLeaf(gateHalf - wicketLeafW / 2, wicketLeafW - 0.03, 1.16, false));

      const gateLabel = langRef.current === 'hi' ? 'मुख्य गेट (Main Gate)' : 'Architectural Main Gate';
      const gateSub = `${p.gateStyle ? `${p.gateStyle.brand} · ` : ''}${Math.round(gateWidth / FT)}' Wide`;
      gateGroup.traverse((child) => {
        if ((child as THREE.Mesh).isMesh) {
          child.userData.hoverTitle = gateLabel;
          child.userData.hoverSub = gateSub;
          hoverables.push(child);
        }
      });
      houseGroup.add(gateGroup);

      // Multi-Canopy Ornamental Front Trees near -halfD front lawn
      [-halfW + 0.45, halfW - 0.45].forEach((tx) => {
        const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.12, 1.5, 10), teakMat);
        trunk.position.set(tx, 0.95, -halfD + 0.5);
        const foliageMat = new THREE.MeshStandardMaterial({ color: 0x2f6f3e, roughness: 0.82 });
        [
          [0, 1.85, 0, 0.56],
          [-0.25, 1.65, 0.18, 0.42],
          [0.24, 1.68, -0.15, 0.4],
        ].forEach(([ox, oy, oz, rad]) => {
          const leafSphere = new THREE.Mesh(new THREE.DodecahedronGeometry(rad), foliageMat);
          leafSphere.position.set(tx + ox, oy, -halfD + 0.5 + oz);
          leafSphere.castShadow = true;
          houseGroup.add(leafSphere);
        });
        houseGroup.add(trunk);
      });

      const isOutside = mode === 'outside';
      const isInside = mode === 'inside';
      const isCutaway = mode === 'cutaway';
      const wallHeight = isOutside ? 3.1 : isInside ? 3.0 : 1.75;
      const floorStep = 3.25;

      // Persistent Warm Interior PointLight modulated smoothly by IST Sun & Inside Mode
      const focusRoom = p.rooms.find((r) => r.id === stateRef.current.focusRoomId);
      const warmGlow = new THREE.PointLight(0xffcb8c, 0, 26, 1.3);
      if (focusRoom && isInside) {
        const rcx = (focusRoom.xFt + focusRoom.widthFt / 2) * FT - halfW;
        const rcz = (focusRoom.yFt + focusRoom.depthFt / 2) * FT - halfD;
        warmGlow.position.set(rcx, 0.28 + focusRoom.floor * floorStep + 2.4, rcz);
      } else {
        warmGlow.position.set(0, 2.5, 0);
      }
      warmGlowLightRef.current = warmGlow;
      houseGroup.add(warmGlow);
      applyLighting();

      // Filter floors in Cutaway mode when user picks Ground or First floor cleanly
      const visibleRooms = p.rooms.filter((room) => {
        if (isCutaway && cutLayer !== 'all') {
          return room.floor === cutLayer;
        }
        return true;
      });

      // Render Each Room (with TRUE wall & floor material colors preserved when selected!)
      visibleRooms.forEach((room: FloorRoom) => {
        const rw = room.widthFt * FT;
        const rd = room.depthFt * FT;
        const cx = room.xFt * FT + rw / 2 - halfW;
        const cz = room.yFt * FT + rd / 2 - halfD;
        const renderFloor = isCutaway && cutLayer === 1 ? 0 : room.floor;
        const baseY = 0.28 + renderFloor * floorStep;

        const roomGroup = new THREE.Group();
        roomGroup.position.set(cx, baseY, cz);

        const isSelected = room.id === selId;
        const floorMesh = new THREE.Mesh(
          new THREE.BoxGeometry(rw - 0.02, 0.08, rd - 0.02),
          new THREE.MeshPhysicalMaterial({
            map: getFloorTexture(room.floorMaterial),
            color: 0xffffff,
            roughness: room.floorMaterial === 'Italian Marble' ? 0.14 : 0.48,
            clearcoat: room.floorMaterial === 'Italian Marble' ? 0.38 : 0.1,
          })
        );
        floorMesh.position.y = 0.04;
        floorMesh.receiveShadow = true;
        floorMesh.userData.roomId = room.id;
        floorMesh.userData.hoverTitle = langRef.current === 'hi' ? room.nameHi : room.name;
        floorMesh.userData.hoverSub = `${room.widthFt}'×${room.depthFt}' · ${room.floorMaterial}`;
        clickables.push(floorMesh);
        hoverables.push(floorMesh);
        roomGroup.add(floorMesh);

        // Crisp subtle brass floor-trim highlight around selected room (NO blue color wash!)
        if (isSelected) {
          const trimMat = new THREE.MeshStandardMaterial({
            color: 0xd4af6a,
            emissive: 0xb68d40,
            emissiveIntensity: 0.45,
          });
          const fBar = new THREE.Mesh(new THREE.BoxGeometry(rw - 0.14, 0.025, 0.05), trimMat);
          fBar.position.set(0, 0.095, -rd / 2 + 0.14);
          const bBar = new THREE.Mesh(new THREE.BoxGeometry(rw - 0.14, 0.025, 0.05), trimMat);
          bBar.position.set(0, 0.095, rd / 2 - 0.14);
          const lBar = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.025, rd - 0.28), trimMat);
          lBar.position.set(-rw / 2 + 0.14, 0.095, 0);
          const rBar = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.025, rd - 0.28), trimMat);
          rBar.position.set(rw / 2 - 0.14, 0.095, 0);
          roomGroup.add(fBar, bBar, lBar, rBar);
        }

        if (room.type === 'balcony') {
          const frontRail = new THREE.Mesh(new THREE.BoxGeometry(rw, 0.98, 0.045), glassMat);
          frontRail.position.set(0, 0.56, -rd / 2 + 0.04);
          const cap = new THREE.Mesh(new THREE.BoxGeometry(rw, 0.045, 0.075), darkMetalMat);
          cap.position.set(0, 1.07, -rd / 2 + 0.04);
          roomGroup.add(frontRail, cap);
        } else {
          const isRawBuild = stateRef.current.showConstruction;
          const wallMat = isRawBuild
            ? new THREE.MeshStandardMaterial({
                map: brickTex,
                bumpMap: stuccoBumpTex,
                bumpScale: 0.04,
                roughness: 0.9,
              })
            : new THREE.MeshStandardMaterial({
                color: new THREE.Color(room.wallColor || '#F8FAFC'),
                bumpMap: stuccoBumpTex,
                bumpScale: 0.012,
                roughness: 0.76,
              });
          const wt = 0.11;
          const eps = 0.28;

          // Visible RCC corner structural columns in Construction Mode
          if (isRawBuild) {
            const colGeo = new THREE.BoxGeometry(0.24, wallHeight + 0.16, 0.24);
            [
              [-rw / 2 + 0.1, -rd / 2 + 0.1],
              [rw / 2 - 0.1, -rd / 2 + 0.1],
              [-rw / 2 + 0.1, rd / 2 - 0.1],
              [rw / 2 - 0.1, rd / 2 - 0.1],
            ].forEach(([cxOff, czOff]) => {
              const col = new THREE.Mesh(colGeo, concreteMat);
              col.position.set(cxOff, wallHeight / 2 + 0.08, czOff);
              col.castShadow = true;
              col.receiveShadow = true;
              roomGroup.add(col);
            });
          }

          const collectEdgeIntervals = (
            orientation: 'h' | 'v',
            coordFt: number,
            spanStartFt: number,
            spanEndFt: number
          ): WallInterval[] => {
            const list: WallInterval[] = [];
            (p.doors ?? []).forEach((d: DoorOpening) => {
              if (d.floor !== room.floor || d.orientation !== orientation) return;
              const dc = orientation === 'h' ? d.yFt : d.xFt;
              if (Math.abs(dc - coordFt) > eps) return;
              const ds = orientation === 'h' ? d.xFt : d.yFt;
              const de = ds + d.widthFt;
              if (de > spanStartFt && ds < spanEndFt) {
                list.push({
                  start: (ds - spanStartFt) * FT,
                  end: (de - spanStartFt) * FT,
                  kind: 'door',
                  isMainEntry: d.isMainEntry,
                });
              }
            });
            (p.windows ?? []).forEach((w: WindowOpening) => {
              if (w.floor !== room.floor || w.orientation !== orientation) return;
              const wc = orientation === 'h' ? w.yFt : w.xFt;
              if (Math.abs(wc - coordFt) > eps) return;
              const ws = orientation === 'h' ? w.xFt : w.yFt;
              const we = ws + w.widthFt;
              if (we > spanStartFt && ws < spanEndFt) {
                list.push({
                  start: (ws - spanStartFt) * FT,
                  end: (we - spanStartFt) * FT,
                  kind: 'window',
                });
              }
            });
            return list;
          };

          buildSegmentedWall(
            roomGroup,
            rw,
            wallHeight,
            wt,
            true,
            0,
            -rd / 2 + wt / 2,
            collectEdgeIntervals('h', room.yFt, room.xFt, room.xFt + room.widthFt),
            wallMat,
            room.id,
            teakMat,
            darkMetalMat,
            glassMat,
            brassMat,
            isInside
          );
          buildSegmentedWall(
            roomGroup,
            rw,
            wallHeight,
            wt,
            true,
            0,
            rd / 2 - wt / 2,
            collectEdgeIntervals('h', room.yFt + room.depthFt, room.xFt, room.xFt + room.widthFt),
            wallMat,
            room.id,
            teakMat,
            darkMetalMat,
            glassMat,
            brassMat,
            isInside
          );
          buildSegmentedWall(
            roomGroup,
            rd,
            wallHeight,
            wt,
            false,
            -rw / 2 + wt / 2,
            0,
            collectEdgeIntervals('v', room.xFt, room.yFt, room.yFt + room.depthFt),
            wallMat,
            room.id,
            teakMat,
            darkMetalMat,
            glassMat,
            brassMat,
            isInside
          );
          buildSegmentedWall(
            roomGroup,
            rd,
            wallHeight,
            wt,
            false,
            rw / 2 - wt / 2,
            0,
            collectEdgeIntervals('v', room.xFt + room.widthFt, room.yFt, room.yFt + room.depthFt),
            wallMat,
            room.id,
            teakMat,
            darkMetalMat,
            glassMat,
            brassMat,
            isInside
          );

          if (room.accentWall === 'fluted_wood') {
            const count = Math.max(8, Math.floor((rw * 0.65) / 0.12));
            for (let s = 0; s < count; s++) {
              const slat = new THREE.Mesh(
                new THREE.BoxGeometry(0.045, wallHeight * 0.92, 0.04),
                teakMat
              );
              slat.position.set(
                -rw * 0.32 + (s / Math.max(1, count - 1)) * (rw * 0.64),
                (wallHeight * 0.92) / 2 + 0.08,
                -rd / 2 + wt + 0.02
              );
              roomGroup.add(slat);
            }
          } else if (room.accentWall === 'stone_texture') {
            const panel = new THREE.Mesh(
              new THREE.BoxGeometry(rw * 0.72, wallHeight * 0.92, 0.05),
              concreteMat
            );
            panel.position.set(0, (wallHeight * 0.92) / 2 + 0.08, -rd / 2 + wt + 0.02);
            roomGroup.add(panel);
          }

          if (isInside && room.type !== 'parking') {
            const ceil = new THREE.Mesh(
              new THREE.BoxGeometry(rw - 0.1, 0.08, rd - 0.1),
              new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.75 })
            );
            ceil.position.set(0, wallHeight + 0.08, 0);
            roomGroup.add(ceil);

            if (room.ceilingStyle === 'cove_led') {
              const coveGlow = new THREE.Mesh(
                new THREE.BoxGeometry(rw * 0.68, 0.04, rd * 0.68),
                new THREE.MeshStandardMaterial({
                  color: 0xfef3c7,
                  emissive: 0xfde68a,
                  emissiveIntensity: 0.95,
                })
              );
              coveGlow.position.set(0, wallHeight + 0.03, 0);
              roomGroup.add(coveGlow);
            } else if (room.ceilingStyle === 'wooden_beams') {
              for (let b = -1; b <= 1; b++) {
                const beam = new THREE.Mesh(new THREE.BoxGeometry(rw * 0.9, 0.12, 0.12), teakMat);
                beam.position.set(0, wallHeight + 0.02, b * (rd * 0.25));
                roomGroup.add(beam);
              }
            }

            // Brass Globe Chandelier in Living / Dining
            if (room.type === 'living' || room.type === 'dining') {
              const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 0.45, 8), brassMat);
              stem.position.set(0, wallHeight - 0.2, 0);
              roomGroup.add(stem);
              [-0.18, 0, 0.18].forEach((gx) => {
                const globe = new THREE.Mesh(
                  new THREE.SphereGeometry(0.075, 12, 12),
                  new THREE.MeshStandardMaterial({
                    color: 0xfef9c3,
                    emissive: 0xfde047,
                    emissiveIntensity: 1.2,
                  })
                );
                globe.position.set(gx, wallHeight - 0.46, gx * 0.4);
                roomGroup.add(globe);
              });
            }
          }
        }

        if (room.type === 'parking') {
          for (let i = -3; i <= 3; i++) {
            const slat = new THREE.Mesh(new THREE.BoxGeometry(rw * 0.88, 0.08, 0.12), teakMat);
            slat.position.set(0, wallHeight + 0.18, i * (rd * 0.12));
            slat.castShadow = true;
            roomGroup.add(slat);
          }
        }

        houseGroup.add(roomGroup);
      });

      if (p.staircase && !(isCutaway && cutLayer === 1)) {
        const st = p.staircase;
        const sw = st.widthFt * FT;
        const sd = st.depthFt * FT;
        const sx = st.xFt * FT + sw / 2 - halfW;
        const sz = st.yFt * FT + sd / 2 - halfD;
        const totalRise = floorStep - 0.18;
        const numSteps = 11;
        const stepRun = sd / numSteps;

        const stairGroup = new THREE.Group();
        stairGroup.position.set(sx, 0.28, sz);

        // Central matte-charcoal mono-stringer steel spine beam
        const spineHoriz = sd - stepRun;
        const spineVert = totalRise - totalRise / numSteps;
        const spineLen = Math.hypot(spineHoriz, spineVert);
        const pitchAngle = Math.atan2(spineVert, spineHoriz);
        const spine = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.16, spineLen), darkMetalMat);
        spine.position.set(0, 0.08 + spineVert / 2, 0);
        spine.rotation.x = pitchAngle;
        spine.castShadow = true;
        stairGroup.add(spine);

        // Floor anchor base plate at bottom of stringer
        const anchorPlate = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.03, 0.26), darkMetalMat);
        anchorPlate.position.set(0, 0.05, sd / 2 - stepRun * 0.5);
        stairGroup.add(anchorPlate);

        const stepLedMat = new THREE.MeshStandardMaterial({
          color: 0xfef3c7,
          emissive: 0xf59e0b,
          emissiveIntensity: isEvening ? 1.5 : 0.15,
          roughness: 0.35,
        });
        emissiveLightsRef.current.push({ mat: stepLedMat, day: 0.15, night: 1.5 });

        const stairVariant = p.stairStyle?.variant ?? 'mono_glass';
        const treadMat =
          stairVariant === 'floating_marble'
            ? new THREE.MeshPhysicalMaterial({ map: marbleTex, roughness: 0.16, clearcoat: 0.45 })
            : stairVariant === 'steel_teak'
            ? new THREE.MeshStandardMaterial({ color: 0x5c3a21, roughness: 0.48 })
            : teakMat;
        const railMetalMat =
          stairVariant === 'floating_marble'
            ? brassMat
            : stairVariant === 'steel_teak'
            ? darkMetalMat
            : fixtureMat;

        for (let i = 0; i < numSteps; i++) {
          const stepY = ((i + 1) / numSteps) * totalRise;
          const stepZ = sd / 2 - (i + 0.5) * stepRun;

          // Steel saddle riser bracket joining spine to tread
          const bracket = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.12, 0.12), darkMetalMat);
          bracket.position.set(0, stepY - 0.08, stepZ);
          stairGroup.add(bracket);

          // Beveled solid teak or Italian marble tread
          const tread = new THREE.Mesh(
            makeBeveledBox(sw * 0.9, 0.062, stepRun * 1.06, 0.01),
            treadMat
          );
          tread.position.set(0, stepY, stepZ);
          tread.castShadow = true;
          tread.receiveShadow = true;
          stairGroup.add(tread);

          // Brushed brass anti-slip nosing / warm evening step accent
          const nosing = new THREE.Mesh(
            new THREE.BoxGeometry(sw * 0.86, 0.014, 0.022),
            isEvening ? stepLedMat : brassMat
          );
          nosing.position.set(0, stepY + 0.028, stepZ + stepRun * 0.48);
          stairGroup.add(nosing);
        }

        // Sloped Tempered Glass Balustrade + Stanchions + Handrail
        const railOffsetX = sw * 0.43;
        const glassH = 0.84;
        const startZ = sd / 2 - stepRun * 0.35;
        const endZ = -sd / 2 + stepRun * 0.35;
        const startY = totalRise / numSteps + 0.03;
        const endY = totalRise + 0.03;

        const glassShape = new THREE.Shape();
        glassShape.moveTo(startZ, startY);
        glassShape.lineTo(endZ, endY);
        glassShape.lineTo(endZ, endY + glassH);
        glassShape.lineTo(startZ, startY + glassH);
        glassShape.closePath();

        const glassGeo = new THREE.ExtrudeGeometry(glassShape, {
          depth: 0.024,
          bevelEnabled: false,
        });
        // ExtrudeGeometry uses XY; rotate -90 deg around Y so local +X maps to +Z (front-to-back)
        glassGeo.rotateY(-Math.PI / 2);
        const glassPanel = new THREE.Mesh(glassGeo, glassMat);
        glassPanel.position.set(railOffsetX + 0.012, 0, 0);
        stairGroup.add(glassPanel);

        // 4 Railing stanchions along the slope
        [0, 0.33, 0.67, 1].forEach((t) => {
          const postZ = startZ + (endZ - startZ) * t;
          const postBaseY = startY + (endY - startY) * t;
          const post = new THREE.Mesh(
            new THREE.CylinderGeometry(0.016, 0.018, glassH + 0.06, 10),
            railMetalMat
          );
          post.position.set(railOffsetX, postBaseY + (glassH + 0.06) / 2, postZ);
          const clamp = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.04, 0.05), darkMetalMat);
          clamp.position.set(railOffsetX, postBaseY + 0.02, postZ);
          stairGroup.add(post, clamp);
        });

        // Continuous sloped handrail capping the balustrade
        const railSpanZ = Math.abs(endZ - startZ);
        const railRiseY = endY - startY;
        const railLen = Math.hypot(railSpanZ, railRiseY) + 0.12;
        const handrail = new THREE.Mesh(
          makeBeveledBox(0.056, 0.044, railLen, 0.01),
          stairVariant === 'steel_teak' ? darkMetalMat : stairVariant === 'floating_marble' ? brassMat : teakMat
        );
        handrail.position.set(
          railOffsetX,
          (startY + endY) / 2 + glassH + 0.05,
          (startZ + endZ) / 2
        );
        handrail.rotation.x = Math.atan2(railRiseY, railSpanZ);
        handrail.castShadow = true;
        stairGroup.add(handrail);

        const stairTitle =
          langRef.current === 'hi' ? 'सीढ़ी (Staircase)' : 'Timber & Glass Staircase';
        const stairSub = `${p.stairStyle ? `${p.stairStyle.brand} · ` : ''}${st.widthFt}'×${st.depthFt}'`;
        stairGroup.traverse((child) => {
          if ((child as THREE.Mesh).isMesh) {
            child.userData.hoverTitle = stairTitle;
            child.userData.hoverSub = stairSub;
            hoverables.push(child);
          }
        });
        houseGroup.add(stairGroup);
      }

      (p.furniture ?? []).forEach((f) => {
        if (isCutaway && cutLayer !== 'all' && f.floor !== cutLayer) return;
        const fw = f.widthFt * FT;
        const fd = f.depthFt * FT;
        const cx = f.xFt * FT + fw / 2 - halfW;
        const cz = f.yFt * FT + fd / 2 - halfD;
        const renderFloor = isCutaway && cutLayer === 1 ? 0 : f.floor;
        const baseY = 0.28 + renderFloor * floorStep;
        const furnGroup = buildFurnitureMesh(
          f,
          cx,
          baseY,
          cz,
          teakMat,
          darkMetalMat,
          glassMat,
          brassMat,
          fixtureMat,
          p,
          isEvening
        );
        const furnSub = `${f.brand ? `${f.brand} · ` : ''}${f.widthFt}'×${f.depthFt}'${
          f.patternLabel ? ` · ${f.patternLabel}` : ''
        }`;
        furnGroup.traverse((child) => {
          if ((child as THREE.Mesh).isMesh) {
            child.userData.hoverTitle = f.label;
            child.userData.hoverSub = furnSub;
            hoverables.unshift(child);
          }
        });
        houseGroup.add(furnGroup);
      });

      // Architectural Exterior Villa Elevation aligned to actual built footprint & Front (-halfD) facade
      if (isOutside) {
        const topFloor = p.floors === 2 ? 1 : 0;
        const topRooms = p.rooms.filter((r) => r.floor === topFloor && r.type !== 'balcony');
        const minXFt = topRooms.length ? Math.min(...topRooms.map((r) => r.xFt)) : 1;
        const maxXFt = topRooms.length ? Math.max(...topRooms.map((r) => r.xFt + r.widthFt)) : p.plotWidthFt - 1;
        const minYFt = topRooms.length ? Math.min(...topRooms.map((r) => r.yFt)) : 2;
        const maxYFt = topRooms.length ? Math.max(...topRooms.map((r) => r.yFt + r.depthFt)) : p.plotDepthFt - 1;

        const roofW = Math.max(2, (maxXFt - minXFt) * FT + 0.3);
        const roofD = Math.max(2, (maxYFt - minYFt) * FT + 0.3);
        const roofCx = ((minXFt + maxXFt) / 2) * FT - halfW;
        const roofCz = ((minYFt + maxYFt) / 2) * FT - halfD;
        const roofY = 0.28 + topFloor * floorStep + wallHeight + 0.14;

        const roofSlab = new THREE.Mesh(
          new THREE.BoxGeometry(roofW, 0.22, roofD),
          stateRef.current.showConstruction
            ? concreteMat
            : new THREE.MeshStandardMaterial({ color: 0xf4f2ed, roughness: 0.7 })
        );
        roofSlab.position.set(roofCx, roofY, roofCz);
        roofSlab.castShadow = true;
        roofSlab.receiveShadow = true;
        roofSlab.userData.hoverTitle = langRef.current === 'hi' ? 'छत / टेरेस (Terrace)' : 'Terrace Roof Slab';
        hoverables.push(roofSlab);
        houseGroup.add(roofSlab);

        // Glass Terrace Balustrade facing Front Road (-Z edge of roof)
        if (!stateRef.current.showConstruction) {
          const terrGlass = new THREE.Mesh(
            new THREE.BoxGeometry(roofW - 0.1, 0.72, 0.04),
            glassMat
          );
          terrGlass.position.set(roofCx, roofY + 0.46, roofCz - roofD / 2 + 0.05);
          const terrCap = new THREE.Mesh(
            new THREE.BoxGeometry(roofW - 0.06, 0.04, 0.06),
            darkMetalMat
          );
          terrCap.position.set(roofCx, roofY + 0.84, roofCz - roofD / 2 + 0.05);
          houseGroup.add(terrGlass, terrCap);
        } else {
          // Raw brick parapet wall in Construction Mode
          const parapet = new THREE.Mesh(
            new THREE.BoxGeometry(roofW, 0.78, 0.16),
            new THREE.MeshStandardMaterial({ map: brickTex, roughness: 0.9 })
          );
          parapet.position.set(roofCx, roofY + 0.48, roofCz - roofD / 2 + 0.08);
          parapet.castShadow = true;
          houseGroup.add(parapet);
        }

        // Cascading Bougainvillea Vines & Terrace Planters (Courtyard Signature Feel)
        if (stateRef.current.showGreenery && !stateRef.current.showConstruction) {
          const potMat = new THREE.MeshStandardMaterial({ color: 0xb45309, roughness: 0.82 });
          const bushMat = new THREE.MeshStandardMaterial({ color: 0x2d6a3e, roughness: 0.84 });
          const planterCount = Math.max(3, Math.floor(roofW / 2.6));
          for (let pi = 0; pi < planterCount; pi++) {
            const px = roofCx - roofW * 0.42 + (pi / Math.max(1, planterCount - 1)) * (roofW * 0.84);
            const pz = roofCz - roofD / 2 + 0.36;
            const pot = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.18, 0.34, 10), potMat);
            pot.position.set(px, roofY + 0.28, pz);
            pot.castShadow = true;
            houseGroup.add(pot);

            const greenA = new THREE.Mesh(new THREE.DodecahedronGeometry(0.28, 1), bushMat);
            greenA.scale.set(1.15, 0.78, 1.05);
            greenA.position.set(px, roofY + 0.52, pz);
            greenA.castShadow = true;
            houseGroup.add(greenA);

            const greenB = new THREE.Mesh(new THREE.DodecahedronGeometry(0.18, 1), bushMat);
            greenB.position.set(px + 0.14, roofY + 0.62, pz - 0.08);
            houseGroup.add(greenB);
          }
        }

        // Sleek Recessed Architectural Parapet Cornice + Vertical Teak Louvers on Front (-halfD) Facade
        if (!stateRef.current.showConstruction) {
          if (p.exteriorStyle === 'Modern Villa' || p.exteriorStyle === 'Glass & Concrete') {
            const cornice = new THREE.Mesh(
              new THREE.BoxGeometry(plotW * 0.88, 0.24, 0.45),
              concreteMat
            );
            cornice.position.set(0, 0.32 + topFloor * floorStep + wallHeight + 0.12, -halfD + 0.12);
            cornice.castShadow = true;
            houseGroup.add(cornice);
          }

          if (p.exteriorStyle === 'Modern Villa' || p.exteriorStyle === 'Tropical Courtyard') {
            for (let i = 0; i < 8; i++) {
              const louver = new THREE.Mesh(
                new THREE.BoxGeometry(0.075, wallHeight + 0.35, 0.22),
                teakMat
              );
              louver.position.set(
                plotW * 0.14 + i * 0.16,
                0.32 + topFloor * floorStep + wallHeight / 2,
                -halfD + 0.58
              );
              louver.castShadow = true;
              houseGroup.add(louver);
            }
          }
        }
      }

      // Indian Neighborhood Street, Curb & Flanking Neighbor Residences
      if (stateRef.current.showStreet && mode !== 'inside') {
        const roadWidth = 6.2;
        const roadLen = Math.max(66, plotW * 6.5);
        const roadZ = -halfD - roadWidth / 2 - 1.15;
        const roadMesh = new THREE.Mesh(
          new THREE.PlaneGeometry(roadLen, roadWidth),
          new THREE.MeshStandardMaterial({ map: asphaltTex, roughness: 0.92 })
        );
        roadMesh.rotation.x = -Math.PI / 2;
        roadMesh.position.set(0, 0.01, roadZ);
        roadMesh.receiveShadow = true;
        houseGroup.add(roadMesh);

        // Raised concrete footpath / curb flanking front wall
        const curbMat = new THREE.MeshStandardMaterial({ color: 0xb0b5bc, roughness: 0.85 });
        const curbFront = new THREE.Mesh(new THREE.BoxGeometry(roadLen, 0.14, 1.1), curbMat);
        curbFront.position.set(0, 0.06, -halfD - 0.58);
        curbFront.receiveShadow = true;
        houseGroup.add(curbFront);

        const curbFar = new THREE.Mesh(new THREE.BoxGeometry(roadLen, 0.14, 0.9), curbMat);
        curbFar.position.set(0, 0.06, roadZ - roadWidth / 2 - 0.45);
        curbFar.receiveShadow = true;
        houseGroup.add(curbFar);

        // Subtle Left & Right Neighboring Indian Homes for believable context
        const neighborSpecs = [
          { side: -1, w: plotW * 0.92, h: p.floors === 2 ? 6.4 : 4.2, color: 0xe6dfd3, accent: 0x9c8b78 },
          { side: 1, w: plotW * 0.88, h: p.floors === 2 ? 7.1 : 5.4, color: 0xdce1e5, accent: 0x64748b },
        ];
        neighborSpecs.forEach((nb) => {
          const gap = 1.6;
          const nx = nb.side * (halfW + gap + nb.w / 2);
          const nBodyMat = new THREE.MeshStandardMaterial({ color: nb.color, roughness: 0.88 });
          const nAccentMat = new THREE.MeshStandardMaterial({ color: nb.accent, roughness: 0.78 });
          const nWinMat = new THREE.MeshStandardMaterial({ color: 0x2d3748, roughness: 0.45, metalness: 0.25 });

          const nBody = new THREE.Mesh(new THREE.BoxGeometry(nb.w, nb.h, plotD * 0.82), nBodyMat);
          nBody.position.set(nx, nb.h / 2, 0.4);
          nBody.castShadow = true;
          nBody.receiveShadow = true;
          nBody.userData.hoverTitle = langRef.current === 'hi' ? 'पड़ोसी मकान' : 'Neighbor Residence';
          hoverables.push(nBody);
          houseGroup.add(nBody);

          const parapet = new THREE.Mesh(new THREE.BoxGeometry(nb.w + 0.18, 0.36, plotD * 0.82 + 0.18), nAccentMat);
          parapet.position.set(nx, nb.h + 0.16, 0.4);
          houseGroup.add(parapet);

          // Recessed front windows & simple balcony ledge on neighbor house
          const winRows = nb.h > 5.5 ? [2.1, 5.1] : [2.1];
          winRows.forEach((wy) => {
            [-nb.w * 0.24, nb.w * 0.24].forEach((wxOff) => {
              const win = new THREE.Mesh(new THREE.BoxGeometry(1.3, 1.15, 0.08), nWinMat);
              win.position.set(nx + wxOff, wy, 0.4 - (plotD * 0.82) / 2 - 0.02);
              houseGroup.add(win);
            });
            const ledge = new THREE.Mesh(new THREE.BoxGeometry(nb.w * 0.76, 0.12, 0.55), nAccentMat);
            ledge.position.set(nx, wy - 0.72, 0.4 - (plotD * 0.82) / 2 - 0.25);
            houseGroup.add(ledge);
          });
        });
      }
    };

    const rebuildPins = () => {
      disposeGroupChildren(pinGroup);
      const list: Array<{ position: [number, number, number]; normal: [number, number, number]; isDraft?: boolean }> =
        stateRef.current.pins.map((p) => ({ position: p.position, normal: p.normal }));
      if (stateRef.current.draftPin) {
        list.push({ position: stateRef.current.draftPin.position, normal: stateRef.current.draftPin.normal, isDraft: true });
      }
      list.forEach((item) => {
        const marker = new THREE.Group();
        marker.position.set(item.position[0], item.position[1], item.position[2]);
        _pinNormal.set(item.normal[0], item.normal[1], item.normal[2]).normalize();
        if (_pinNormal.lengthSq() > 0.01) {
          _pinQuat.setFromUnitVectors(_pinUp, _pinNormal);
          marker.quaternion.copy(_pinQuat);
        }
        const pinColor = item.isDraft ? 0xf43f5e : 0xd4af6a;
        const stem = new THREE.Mesh(
          new THREE.CylinderGeometry(0.03, 0.015, 0.52, 8),
          new THREE.MeshStandardMaterial({ color: 0x1e293b, metalness: 0.7, roughness: 0.3 })
        );
        stem.position.y = 0.26;
        const head = new THREE.Mesh(
          new THREE.SphereGeometry(0.16, 14, 14),
          new THREE.MeshStandardMaterial({
            color: pinColor,
            emissive: pinColor,
            emissiveIntensity: 0.45,
            roughness: 0.25,
          })
        );
        head.position.y = 0.56;
        marker.add(stem, head);
        pinGroup.add(marker);
      });
    };

    stateRef.current.rebuild = rebuild;
    stateRef.current.rebuildPins = rebuildPins;
    applyLighting();
    rebuild();
    rebuildPins();

    const raycaster = new THREE.Raycaster();
    const mouse = new THREE.Vector2();
    const floorPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), -0.32);
    const dropHitVec = new THREE.Vector3();

    stateRef.current.raycastDrop = (clientX: number, clientY: number) => {
      const p = stateRef.current.plan;
      const plotW = p.plotWidthFt * FT;
      const plotD = p.plotDepthFt * FT;
      const activeFl = stateRef.current.cutawayLayer === 1 ? 1 : 0;
      floorPlane.constant = -(0.32 + activeFl * 3.25);

      const rect = renderer.domElement.getBoundingClientRect();
      mouse.x = ((clientX - rect.left) / rect.width) * 2 - 1;
      mouse.y = -((clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(mouse, camera);
      const hit = raycaster.ray.intersectPlane(floorPlane, dropHitVec);
      if (hit) {
        return {
          xFt: Math.round(((hit.x + plotW / 2) / FT) * 2) / 2,
          yFt: Math.round(((hit.z + plotD / 2) / FT) * 2) / 2,
        };
      }
      return { xFt: p.plotWidthFt / 2, yFt: p.plotDepthFt / 2 };
    };

    let pointerDownPos = { x: 0, y: 0 };
    let lastHoverCheck = 0;

    const onDown = (e: PointerEvent) => {
      pointerDownPos = { x: e.clientX, y: e.clientY };
    };
    const onMove = (e: PointerEvent) => {
      const now = performance.now();
      if (now - lastHoverCheck < 55) return;
      lastHoverCheck = now;
      if (e.buttons !== 0) return;
      const rect = renderer.domElement.getBoundingClientRect();
      mouse.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      mouse.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(mouse, camera);
      const hits = raycaster.intersectObjects(hoverables, false);
      if (stateRef.current.pinMode) {
        renderer.domElement.style.cursor = 'crosshair';
      } else if (hits.length > 0 && hits[0].object.userData.hoverTitle) {
        const title = String(hits[0].object.userData.hoverTitle);
        const sub = hits[0].object.userData.hoverSub
          ? String(hits[0].object.userData.hoverSub)
          : undefined;
        renderer.domElement.style.cursor = 'pointer';
        setHoverInfo((prev) =>
          prev?.title === title && prev?.sub === sub ? prev : { title, sub }
        );
      } else {
        renderer.domElement.style.cursor = 'grab';
        setHoverInfo((prev) => (prev === null ? null : null));
      }
    };
    const onLeave = () => {
      renderer.domElement.style.cursor = stateRef.current.pinMode ? 'crosshair' : 'grab';
      setHoverInfo(null);
    };
    const onUp = (e: PointerEvent) => {
      if (Math.hypot(e.clientX - pointerDownPos.x, e.clientY - pointerDownPos.y) > 6) return;
      const rect = renderer.domElement.getBoundingClientRect();
      mouse.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      mouse.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(mouse, camera);

      if (stateRef.current.pinMode) {
        const pinHits = raycaster.intersectObjects(hoverables, false);
        if (pinHits.length > 0) {
          const hit = pinHits[0];
          const n = hit.face ? hit.face.normal.clone().transformDirection(hit.object.matrixWorld) : new THREE.Vector3(0, 1, 0);
          const surfaceLabel = String(
            hit.object.userData.hoverTitle ||
              (langRef.current === 'hi' ? 'घर की सतह' : 'Exterior Surface')
          );
          setDraftPin({
            position: [hit.point.x, hit.point.y, hit.point.z],
            normal: [n.x, n.y, n.z],
            surfaceLabel,
          });
          setActiveTab('pins');
          setDockCollapsed(false);
        }
        return;
      }

      const hits = raycaster.intersectObjects(clickables, false);
      if (hits.length > 0 && hits[0].object.userData.roomId) {
        onSelectRoomRef.current(String(hits[0].object.userData.roomId));
      }
    };
    renderer.domElement.addEventListener('pointerdown', onDown);
    renderer.domElement.addEventListener('pointermove', onMove);
    renderer.domElement.addEventListener('pointerleave', onLeave);
    renderer.domElement.addEventListener('pointerup', onUp);

    let frameId = 0;
    let renderBusy = false;
    let renderDirty = false;
    let prevTime = performance.now();

    const getCameraTargets = () => {
      if (stateRef.current.pinFocusTarget) {
        return stateRef.current.pinFocusTarget;
      }
      const p = stateRef.current.plan;
      const plotW = p.plotWidthFt * FT;
      const plotD = p.plotDepthFt * FT;
      const halfW = plotW / 2;
      const halfD = plotD / 2;
      const preset = stateRef.current.camPreset;
      const topY = p.floors === 2 ? 2.5 : 1.45;

      if (preset === 'front') {
        return {
          pos: [0, p.floors === 2 ? 3.9 : 2.8, -halfD - 14.2] as const,
          look: [0, topY, 0] as const,
          fov: 40,
        };
      }

      if (preset === 'street') {
        return {
          pos: [-halfW - 5.2, 2.05, -halfD - 7.8] as const,
          look: [0.6, topY + 0.3, 0] as const,
          fov: 46,
        };
      }

      if (preset === 'terrace') {
        return {
          pos: [halfW + 6.5, p.floors === 2 ? 12.6 : 9.4, -halfD - 7.5] as const,
          look: [0, p.floors === 2 ? 3.8 : 2.1, 0] as const,
          fov: 44,
        };
      }

      if (preset === 'hero') {
        return {
          pos: [-halfW - 11.4, p.floors === 2 ? 9.4 : 7.2, -halfD - 15.2] as const,
          look: [0, topY * 0.9, 0] as const,
          fov: 42,
        };
      }

      if (preset === 'inside') {
        const targetRoom =
          p.rooms.find((r) => r.id === stateRef.current.focusRoomId) ??
          p.rooms.find((r) => r.type === 'living') ??
          p.rooms[0];
        if (targetRoom) {
          const rw = targetRoom.widthFt * FT;
          const rd = targetRoom.depthFt * FT;
          const cx = targetRoom.xFt * FT + rw / 2 - halfW;
          const cz = targetRoom.yFt * FT + rd / 2 - halfD;
          const baseY = 0.36 + targetRoom.floor * 3.25;
          if (targetRoom.type === 'bathroom' || rw < 2.2 || rd < 2.2) {
            return {
              pos: [cx + rw * 0.28, baseY + 2.35, cz + rd * 0.38] as const,
              look: [cx - rw * 0.1, baseY + 0.85, cz - rd * 0.22] as const,
              fov: 62,
            };
          }
          return {
            pos: [cx + rw * 0.22, baseY + 1.5, cz + rd * 0.34] as const,
            look: [cx - rw * 0.1, baseY + 1.0, cz - rd * 0.32] as const,
            fov: 58,
          };
        }
      }

      const cutFloor = stateRef.current.cutawayLayer;
      const twoFloorVisible = p.floors === 2 && cutFloor === 'all';
      return {
        pos: [-halfW - 9.0, twoFloorVisible ? 14.2 : 11.0, -halfD - 11.6] as const,
        look: [0, twoFloorVisible ? 1.8 : 0.8, 0] as const,
        fov: 44,
      };
    };

    function afterDraw(cb: () => void) {
      const gl = renderer.getContext() as WebGL2RenderingContext;
      const sync = gl.fenceSync ? gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0) : null;
      if (!sync) {
        frameId = window.setTimeout(cb, 80);
        return;
      }
      gl.flush();
      const poll = () => {
        const state = gl.getSyncParameter(sync, gl.SYNC_STATUS);
        if (state === gl.UNSIGNALED) frameId = window.setTimeout(poll, 5);
        else {
          gl.deleteSync(sync);
          frameId = window.setTimeout(cb, 80);
        }
      };
      frameId = window.setTimeout(poll, 5);
    }

    function requestRender() {
      if (renderBusy) {
        renderDirty = true;
        return;
      }
      renderBusy = true;
      frameId = requestAnimationFrame((now) => {
        renderDirty = false;
        const delta = Math.min(0.1, (now - prevTime) / 1000);
        prevTime = now;

        // Silky frame-rate-independent camera damping (position, target, FOV & Orbit limits)
        if (stateRef.current.transitionActive) {
          const coords = getCameraTargets();
          const isInsideTarget = stateRef.current.camPreset === 'inside';
          controls.minDistance = isInsideTarget ? 0.6 : 2.2;
          controls.maxDistance = isInsideTarget ? 12 : 85;
          controls.maxPolarAngle = isInsideTarget ? Math.PI - 0.15 : Math.PI / 2 - 0.02;

          _camTargetPos.set(coords.pos[0], coords.pos[1], coords.pos[2]);
          _camTargetLook.set(coords.look[0], coords.look[1], coords.look[2]);
          const lambda = 5.4;
          camera.position.x = THREE.MathUtils.damp(camera.position.x, _camTargetPos.x, lambda, delta);
          camera.position.y = THREE.MathUtils.damp(camera.position.y, _camTargetPos.y, lambda, delta);
          camera.position.z = THREE.MathUtils.damp(camera.position.z, _camTargetPos.z, lambda, delta);
          controls.target.x = THREE.MathUtils.damp(controls.target.x, _camTargetLook.x, lambda, delta);
          controls.target.y = THREE.MathUtils.damp(controls.target.y, _camTargetLook.y, lambda, delta);
          controls.target.z = THREE.MathUtils.damp(controls.target.z, _camTargetLook.z, lambda, delta);
          if (Math.abs(camera.fov - coords.fov) > 0.12) {
            camera.fov = THREE.MathUtils.damp(camera.fov, coords.fov, lambda, delta);
            camera.updateProjectionMatrix();
          }
          if (
            camera.position.distanceTo(_camTargetPos) < 0.05 &&
            controls.target.distanceTo(_camTargetLook) < 0.05 &&
            Math.abs(camera.fov - coords.fov) <= 0.12
          ) {
            stateRef.current.transitionActive = false;
          } else {
            renderDirty = true;
          }
        }

        // Smooth sliding main gate animation without rebuilding the scene
        if (slidingGateLeafRef.current) {
          const gateTargetX = stateRef.current.gateClosed ? 0 : slidingGateOpenOffsetRef.current;
          if (Math.abs(slidingGateLeafRef.current.position.x - gateTargetX) > 0.01) {
            slidingGateLeafRef.current.position.x = THREE.MathUtils.damp(
              slidingGateLeafRef.current.position.x,
              gateTargetX,
              6.5,
              delta
            );
            renderDirty = true;
          }
        }

        if (controls.update()) renderDirty = true;
        renderer.render(scene, camera);

        const done = () => {
          renderBusy = false;
          if (renderDirty) requestRender();
        };
        if (isSoftwareGl) afterDraw(done);
        else done();
      });
    }

    stateRef.current.requestRender = requestRender;
    controls.addEventListener('start', () => {
      stateRef.current.transitionActive = false;
      stateRef.current.pinFocusTarget = null;
    });
    controls.addEventListener('change', requestRender);

    const handleResize = () => {
      if (!container) return;
      const w = container.clientWidth || 720;
      const h = container.clientHeight || 560;
      if (w < 20 || h < 20) return;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
      requestRender();
    };
    window.addEventListener('resize', handleResize);
    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(handleResize) : null;
    ro?.observe(container);
    requestRender();

    return () => {
      window.removeEventListener('resize', handleResize);
      ro?.disconnect();
      renderer.domElement.removeEventListener('pointerdown', onDown);
      renderer.domElement.removeEventListener('pointermove', onMove);
      renderer.domElement.removeEventListener('pointerleave', onLeave);
      renderer.domElement.removeEventListener('pointerup', onUp);
      renderer.domElement.removeEventListener('webglcontextlost', handleContextLost);
      renderer.domElement.removeEventListener('webglcontextrestored', handleContextRestored);
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      controls.dispose();
      disposeGroupChildren(houseGroup);
      disposeGroupChildren(pinGroup);
      envTex.dispose();
      [
        marbleTex,
        woodTex,
        vitrifiedTex,
        ceramicTex,
        kotaTex,
        backsplashTex,
        sofaFabricTex,
        rugFabricTex,
        stuccoBumpTex,
        grassTex,
        paverTex,
        brickTex,
        asphaltTex,
      ].forEach((tx) => tx.dispose());
      renderer.dispose();
    };
  }, []);

  const tourRooms = plan.rooms.filter(
    (r) =>
      r.type === 'living' ||
      r.type === 'kitchen' ||
      r.type === 'bedroom' ||
      r.type === 'bathroom'
  );

  return (
    <div
      onDragOver={(e) => {
        e.preventDefault();
        e.dataTransfer.dropEffect = 'copy';
        if (!dragOver3D) setDragOver3D(true);
      }}
      onDragLeave={() => setDragOver3D(false)}
      onDrop={(e) => {
        e.preventDefault();
        setDragOver3D(false);
        if (!onDropAssetAt) return;
        const coords = stateRef.current.raycastDrop
          ? stateRef.current.raycastDrop(e.clientX, e.clientY)
          : { xFt: plan.plotWidthFt / 2, yFt: plan.plotDepthFt / 2 };
        const rawData =
          e.dataTransfer.getData('application/gharsutra-asset') ||
          e.dataTransfer.getData('text/plain') ||
          '';
        onDropAssetAt(coords.xFt, coords.yFt, rawData);
      }}
      className={`relative ${heightClassName} w-full overflow-hidden rounded-2xl border bg-[#121316] transition-all ${
        dragOver3D
          ? 'border-2 border-[#D4AF6A] ring-2 ring-[#D4AF6A]/40'
          : isAssetDragging
          ? 'border-dashed border-2 border-[#D4AF6A]/80'
          : 'border-[#2A2C32]'
      }`}
    >
      <div ref={mountRef} className="h-full w-full" />

      {(isAssetDragging || dragOver3D) && (
        <div className="pointer-events-none absolute top-14 left-1/2 z-20 -translate-x-1/2 rounded-lg border border-[#D4AF6A] bg-[#121316]/95 px-4 py-1.5 text-xs font-semibold text-[#D4AF6A] shadow-xl">
          {lang === 'hi'
            ? 'यहाँ 3D घर पर छोड़ें — तुरंत जगह पर सेट हो जाएगा'
            : 'Drop anywhere on the 3D house to place model here'}
        </div>
      )}

      {webglLost && (
        <div className="absolute inset-0 flex items-center justify-center bg-[#121316]/90 p-6 text-center text-sm text-[#E5DFD3]">
          {lang === 'hi'
            ? '3D ग्राफ़िक्स रीलोड हो रहा है — कृपया 2D नक्शा देखें या रीफ़्रेश करें।'
            : '3D graphics paused — switch to 2D Plan or refresh the view.'}
        </div>
      )}

      {/* Live 3D Hover Inspection Badge (only shown on active hover) */}
      {hoverInfo && (
        <div className="pointer-events-none absolute top-3 left-3 z-10 rounded-lg border border-[#D4AF6A]/60 bg-[#121316]/95 px-3 py-1.5 shadow-lg">
          <div className="text-xs font-semibold text-white">{hoverInfo.title}</div>
          {hoverInfo.sub && (
            <div className="font-mono text-[10px] tabular-nums text-[#D4AF6A]">
              {hoverInfo.sub}
            </div>
          )}
        </div>
      )}

      {/* Modular Courtyard-style HUD & Collapsible Bottom Dock */}
      <Studio3DControls
        lang={lang}
        activePreset={activePreset}
        cameraMode={cameraMode}
        hasTwoFloors={plan.floors === 2}
        cutawayLayer={cutawayLayer}
        tourRooms={tourRooms}
        focusRoomId={focusRoomId ?? null}
        sunHour={sunHour}
        showStreet={showStreet}
        gateClosed={gateClosed}
        showConstruction={showConstruction}
        showGreenery={showGreenery}
        pinMode={pinMode}
        pins={pins}
        draftPin={draftPin}
        photos={photos}
        dockCollapsed={dockCollapsed}
        activeTab={activeTab}
        onSetDockCollapsed={setDockCollapsed}
        onSetActiveTab={setActiveTab}
        onSelectPreset={handleSelectPreset}
        onSetCutawayLayer={setCutawayLayer}
        onChangeSunHour={(h) => {
          setSunHour(h);
          if (onToggleEvening && (h >= 18.25) !== eveningMode) {
            sliderDrivenEveningRef.current = true;
            onToggleEvening();
          }
        }}
        onToggleStreet={() => setShowStreet((v) => !v)}
        onToggleGate={() => setGateClosed((v) => !v)}
        onToggleConstruction={() => setShowConstruction((v) => !v)}
        onToggleGreenery={() => setShowGreenery((v) => !v)}
        onTogglePinMode={() => setPinMode((v) => !v)}
        onSaveDraftPin={handleSaveDraftPin}
        onCancelDraftPin={() => setDraftPin(null)}
        onFocusPin={handleFocusPin}
        onDeletePin={(id) => persistPins(pins.filter((p) => p.id !== id))}
        onCopyComments={handleCopyComments}
        copiedToast={copiedToast}
        onUploadPhotos={handleUploadPhotos}
        onDeletePhoto={handleDeletePhoto}
        onResetCamera={() => handleSelectPreset(cameraMode === 'cutaway' ? 'cutaway' : 'hero')}
      />
    </div>
  );
};
