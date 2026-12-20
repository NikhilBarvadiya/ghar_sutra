import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeftRight,
  Check,
  Compass,
  Copy,
  DoorOpen,
  Download,
  FileText,
  FlipHorizontal,
  FlipVertical2,
  Hand,
  ImagePlus,
  Magnet,
  Maximize2,
  MousePointer2,
  Pencil,
  RotateCw,
  Ruler,
  Share2,
  Square,
  SquareSplitHorizontal,
  Trash2,
  X,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { BlueprintPrintSheet } from './BlueprintPrintSheet';
import { getRegionInfo } from '../data/suratCatalog';
import { detectPlanIssues, PlotSetback, ZERO_SETBACK } from '../utils/planDiagnostics';
import {
  DoorOpening,
  FloorRoom,
  FurniturePlacement,
  HousePlan,
  Language,
  RoomType,
  WindowOpening,
} from '../types';

export type OpeningSelection =
  | { kind: 'door'; id: string }
  | { kind: 'window'; id: string }
  | null;

type EditorTool = 'select' | 'draw_room' | 'door' | 'window' | 'measure' | 'pan';
type UnitMode = 'ft' | 'm';

interface FloorPlan2DProps {
  plan: HousePlan;
  lang: Language;
  activeFloor: 0 | 1;
  selectedRoomId: string | null;
  selectedFurnitureId: string | null;
  selectedOpening: OpeningSelection;
  isAssetDragging?: boolean;
  setback?: PlotSetback;
  onAutoFixPlan?: () => void;
  onShareWhatsApp?: () => void;
  onDropAssetAt?: (xFt: number, yFt: number, rawData: string) => void;
  onSelectRoom: (id: string | null) => void;
  onSelectFurniture: (id: string | null) => void;
  onSelectOpening: (sel: OpeningSelection) => void;
  onBeginDragGesture?: () => void;
  onUpdateRoom: (room: FloorRoom) => void;
  onCreateRoomAt?: (box: { xFt: number; yFt: number; widthFt: number; depthFt: number; type: RoomType; name: string; nameHi: string }) => void;
  onDeleteRoom?: (id: string) => void;
  onUpdateFurniture: (item: FurniturePlacement) => void;
  onDuplicateFurniture?: (item: FurniturePlacement) => void;
  onDeleteFurniture: (id: string) => void;
  onCreateDoorAt?: (door: Omit<DoorOpening, 'id'>) => void;
  onUpdateDoor: (door: DoorOpening) => void;
  onDeleteDoor: (id: string) => void;
  onCreateWindowAt?: (win: Omit<WindowOpening, 'id'>) => void;
  onUpdateWindow: (win: WindowOpening) => void;
  onDeleteWindow: (id: string) => void;
}

const PX_PER_FT = 19;

const DRAW_ROOM_PRESETS: { type: RoomType; name: string; nameHi: string }[] = [
  { type: 'bedroom', name: 'Bedroom', nameHi: 'बेडरूम' },
  { type: 'living', name: 'Living Room', nameHi: 'लिविंग रूम' },
  { type: 'kitchen', name: 'Kitchen', nameHi: 'किचन' },
  { type: 'bathroom', name: 'Bathroom', nameHi: 'बाथरूम' },
  { type: 'dining', name: 'Dining', nameHi: 'डाइनिंग' },
  { type: 'pooja', name: 'Pooja Room', nameHi: 'पूजा रूम' },
  { type: 'balcony', name: 'Balcony', nameHi: 'बालकनी' },
  { type: 'utility', name: 'Utility / Store', nameHi: 'स्टोर / यूटिलिटी' },
  { type: 'parking', name: 'Parking', nameHi: 'पार्किंग' },
];

function formatLength(ft: number, unit: UnitMode): string {
  if (unit === 'm') {
    return `${(ft * 0.3048).toFixed(2)} m`;
  }
  const roundedTotalIn = Math.round(ft * 12);
  const sign = roundedTotalIn < 0 ? '-' : '';
  const absIn = Math.abs(roundedTotalIn);
  const wholeFt = Math.floor(absIn / 12);
  const remIn = absIn % 12;
  return `${sign}${wholeFt}'-${remIn}"`;
}

function formatLengthCompact(ft: number, unit: UnitMode): string {
  if (unit === 'm') return `${(ft * 0.3048).toFixed(1)}m`;
  const rounded = Math.round(ft * 10) / 10;
  return `${rounded}'`;
}

type DragAction =
  | {
      kind: 'furniture';
      mode: 'move' | 'e' | 's' | 'se' | 'rotate';
      item: FurniturePlacement;
      startClientX: number;
      startClientY: number;
    }
  | {
      kind: 'room';
      mode: 'move' | 'n' | 's' | 'e' | 'w' | 'se';
      room: FloorRoom;
      startClientX: number;
      startClientY: number;
    }
  | { kind: 'door'; door: DoorOpening; startClientX: number; startClientY: number }
  | { kind: 'window'; win: WindowOpening; startClientX: number; startClientY: number };

function getNorthRotationDeg(facing: HousePlan['facingDirection']): number {
  // Entry road is at TOP of the drawing sheet
  if (facing === 'North') return 0;
  if (facing === 'East') return -90; // Top = East => North is Left
  if (facing === 'South') return 180; // Top = South => North is Down
  return 90; // West => Top = West => North is Right
}

function getEdgeCardinalLabels(facing: HousePlan['facingDirection']) {
  if (facing === 'East') return { top: 'E', right: 'S', bottom: 'W', left: 'N' };
  if (facing === 'South') return { top: 'S', right: 'W', bottom: 'N', left: 'E' };
  if (facing === 'West') return { top: 'W', right: 'N', bottom: 'E', left: 'S' };
  return { top: 'N', right: 'E', bottom: 'S', left: 'W' };
}

function getVastuQuadrantLabels(facing: HousePlan['facingDirection'], isHi: boolean) {
  // Returns { tl, tr, bl, br } Vastu corners relative to top=entry
  if (facing === 'East') {
    return {
      tl: isHi ? 'ईशान (NE) · पूजा/प्रवेश' : 'NE · Ishan (Entry/Pooja)',
      tr: isHi ? 'आग्नेय (SE) · रसोई' : 'SE · Agni (Kitchen)',
      bl: isHi ? 'वायव्य (NW) · गेस्ट/वायु' : 'NW · Vayavya (Air)',
      br: isHi ? 'नैऋत्य (SW) · मास्टर बेड' : 'SW · Nairutya (Master)',
    };
  }
  if (facing === 'North') {
    return {
      tl: isHi ? 'वायव्य (NW) · पार्किंग/वायु' : 'NW · Vayavya (Parking)',
      tr: isHi ? 'ईशान (NE) · पूजा/प्रवेश' : 'NE · Ishan (Entry/Pooja)',
      bl: isHi ? 'नैऋत्य (SW) · मास्टर बेड' : 'SW · Nairutya (Master)',
      br: isHi ? 'आग्नेय (SE) · रसोई' : 'SE · Agni (Kitchen)',
    };
  }
  if (facing === 'West') {
    return {
      tl: isHi ? 'नैऋत्य (SW) · मास्टर बेड' : 'SW · Nairutya (Master)',
      tr: isHi ? 'वायव्य (NW) · लिविंग' : 'NW · Vayavya (Living)',
      bl: isHi ? 'आग्नेय (SE) · रसोई' : 'SE · Agni (Kitchen)',
      br: isHi ? 'ईशान (NE) · पूजा/जल' : 'NE · Ishan (Pooja)',
    };
  }
  return {
    tl: isHi ? 'आग्नेय (SE) · रसोई' : 'SE · Agni (Kitchen)',
    tr: isHi ? 'नैऋत्य (SW) · मास्टर बेड' : 'SW · Nairutya (Master)',
    bl: isHi ? 'ईशान (NE) · पूजा/जल' : 'NE · Ishan (Pooja)',
    br: isHi ? 'वायव्य (NW) · गेस्ट/स्टोर' : 'NW · Vayavya (Air)',
  };
}

export const FloorPlan2D: React.FC<FloorPlan2DProps> = ({
  plan,
  lang,
  activeFloor,
  selectedRoomId,
  selectedFurnitureId,
  selectedOpening,
  isAssetDragging = false,
  setback = ZERO_SETBACK,
  onAutoFixPlan,
  onShareWhatsApp,
  onDropAssetAt,
  onSelectRoom,
  onSelectFurniture,
  onSelectOpening,
  onBeginDragGesture,
  onUpdateRoom,
  onCreateRoomAt,
  onDeleteRoom,
  onUpdateFurniture,
  onDuplicateFurniture,
  onDeleteFurniture,
  onCreateDoorAt,
  onUpdateDoor,
  onDeleteDoor,
  onCreateWindowAt,
  onUpdateWindow,
  onDeleteWindow,
}) => {
  const svgRef = useRef<SVGSVGElement | null>(null);
  const viewportRef = useRef<HTMLDivElement | null>(null);
  const traceInputRef = useRef<HTMLInputElement | null>(null);
  const panDragRef = useRef<{ startX: number; startY: number; origX: number; origY: number } | null>(null);

  const [tool, setTool] = useState<EditorTool>('select');
  const [unit, setUnit] = useState<UnitMode>('ft');
  const [snapEnabled, setSnapEnabled] = useState(true);
  const [spacePressed, setSpacePressed] = useState(false);

  const [showFurniture, setShowFurniture] = useState(true);
  const [showDimensions, setShowDimensions] = useState(true);
  const [showVastu, setShowVastu] = useState(false);
  const [showBlueprintSheet, setShowBlueprintSheet] = useState(false);
  const [showIssuesPanel, setShowIssuesPanel] = useState(false);
  const [shareCopied, setShareCopied] = useState(false);

  const [zoomPct, setZoomPct] = useState(100);
  const [panOffset, setPanOffset] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const [isPanning, setIsPanning] = useState(false);
  const [cursorWorld, setCursorWorld] = useState<{ x: number; y: number } | null>(null);

  const [dragOverCanvas, setDragOverCanvas] = useState(false);
  const [dragAction, setDragAction] = useState<DragAction | null>(null);
  const [snapGuideLines, setSnapGuideLines] = useState<{ x?: number; y?: number }>({});

  const [drawDraft, setDrawDraft] = useState<{ x1: number; y1: number; x2: number; y2: number } | null>(null);
  const [pendingRoomBox, setPendingRoomBox] = useState<{
    xFt: number;
    yFt: number;
    widthFt: number;
    depthFt: number;
  } | null>(null);

  const [wallPreview, setWallPreview] = useState<{
    xFt: number;
    yFt: number;
    orientation: 'h' | 'v';
    kind: 'door' | 'window';
  } | null>(null);

  const [measureA, setMeasureA] = useState<{ xFt: number; yFt: number } | null>(null);
  const [measureB, setMeasureB] = useState<{ xFt: number; yFt: number } | null>(null);

  const [traceImageUrl, setTraceImageUrl] = useState<string | null>(null);
  const [traceOpacity, setTraceOpacity] = useState(0.45);
  const [editingSize, setEditingSize] = useState(false);
  const [editW, setEditW] = useState('');
  const [editD, setEditD] = useState('');
  const [editingRoomName, setEditingRoomName] = useState(false);
  const [editNameVal, setEditNameVal] = useState('');

  const diagnostics = useMemo(
    () => detectPlanIssues(plan, activeFloor, setback),
    [plan, activeFloor, setback]
  );
  const hasSetback =
    setback.front > 0 || setback.rear > 0 || setback.left > 0 || setback.right > 0;
  const [hoveredItem, setHoveredItem] = useState<{
    kind: 'furniture' | 'room' | 'door' | 'window';
    id: string;
    label: string;
    sub: string;
    cx?: number;
    topY?: number;
  } | null>(null);

  useEffect(() => {
    return () => {
      if (traceImageUrl) URL.revokeObjectURL(traceImageUrl);
    };
  }, [traceImageUrl]);

  useEffect(() => {
    setEditingSize(false);
    setEditingRoomName(false);
  }, [selectedRoomId, selectedFurnitureId, activeFloor]);

  // Clear ephemeral previews on tool switch
  useEffect(() => {
    setDrawDraft(null);
    setPendingRoomBox(null);
    setWallPreview(null);
    if (tool !== 'measure') {
      setMeasureA(null);
      setMeasureB(null);
    }
  }, [tool]);

  // Smooth cursor-centered wheel zoom directly over viewport
  useEffect(() => {
    const el = viewportRef.current;
    if (!el) return;
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      const rect = el.getBoundingClientRect();
      const mx = e.clientX - (rect.left + rect.width / 2);
      const my = e.clientY - (rect.top + rect.height / 2);
      const factor = e.deltaY < 0 ? 1.12 : 1 / 1.12;
      setZoomPct((prevZoom) => {
        const nextZoom = Math.max(50, Math.min(300, Math.round(prevZoom * factor)));
        const ratio = nextZoom / prevZoom;
        if (ratio !== 1) {
          setPanOffset((prev) => ({
            x: Math.round(mx - (mx - prev.x) * ratio),
            y: Math.round(my - (my - prev.y) * ratio),
          }));
        }
        return nextZoom;
      });
    };
    el.addEventListener('wheel', onWheel, { passive: false });
    return () => el.removeEventListener('wheel', onWheel);
  }, []);

  const padX = 68;
  const padTop = 68;
  const padBottom = 84;
  const plotPxW = plan.plotWidthFt * PX_PER_FT;
  const plotPxD = plan.plotDepthFt * PX_PER_FT;
  const svgWidth = plotPxW + padX * 2;
  const svgHeight = plotPxD + padTop + padBottom;

  const floorRooms = plan.rooms.filter((r) => r.floor === activeFloor);
  const floorDoors = (plan.doors ?? []).filter((d) => d.floor === activeFloor);
  const floorWindows = (plan.windows ?? []).filter((w) => w.floor === activeFloor);
  const floorFurniture = (plan.furniture ?? []).filter((f) => f.floor === activeFloor);

  const selectedFurn = floorFurniture.find((f) => f.id === selectedFurnitureId) ?? null;
  const selectedDoor =
    selectedOpening?.kind === 'door'
      ? floorDoors.find((d) => d.id === selectedOpening.id) ?? null
      : null;
  const selectedWin =
    selectedOpening?.kind === 'window'
      ? floorWindows.find((w) => w.id === selectedOpening.id) ?? null
      : null;

  const snapHalf = useCallback((val: number) => Math.round(val * 2) / 2, []);
  const snapQuarter = useCallback((val: number) => Math.round(val * 4) / 4, []);
  const region = getRegionInfo(plan.city);
  const plotSqFt = plan.plotWidthFt * plan.plotDepthFt;
  const plotVaar = Math.round(plotSqFt / 9);
  const northDeg = getNorthRotationDeg(plan.facingDirection);
  const edges = getEdgeCardinalLabels(plan.facingDirection);
  const vastuQuads = getVastuQuadrantLabels(plan.facingDirection, lang === 'hi');
  const selectedRoomObj = floorRooms.find((r) => r.id === selectedRoomId) ?? null;

  const effectivePanMode = tool === 'pan' || spacePressed;

  const resetView = useCallback(() => {
    setZoomPct(100);
    setPanOffset({ x: 0, y: 0 });
  }, []);

  // Full SmartDraw / Planner 5D keyboard shortcuts
  useEffect(() => {
    const isTyping = (target: EventTarget | null) => {
      if (!(target instanceof HTMLElement)) return false;
      const tag = target.tagName;
      return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || target.isContentEditable;
    };

    const onKeyDown = (e: KeyboardEvent) => {
      if (isTyping(e.target)) return;

      if (e.code === 'Space') {
        e.preventDefault();
        setSpacePressed(true);
        return;
      }

      const lower = e.key.toLowerCase();
      if ((e.metaKey || e.ctrlKey) && lower === 'd' && selectedFurn && onDuplicateFurniture) {
        e.preventDefault();
        onBeginDragGesture?.();
        onDuplicateFurniture(selectedFurn);
        return;
      }

      if (e.key === 'Escape') {
        setDrawDraft(null);
        setPendingRoomBox(null);
        setMeasureA(null);
        setMeasureB(null);
        if (tool !== 'select') {
          setTool('select');
        } else {
          onSelectRoom(null);
          onSelectFurniture(null);
          onSelectOpening(null);
        }
        return;
      }

      if (e.key === 'Delete' || e.key === 'Backspace') {
        if (selectedFurn) {
          e.preventDefault();
          onBeginDragGesture?.();
          onDeleteFurniture(selectedFurn.id);
          onSelectFurniture(null);
        } else if (selectedDoor) {
          e.preventDefault();
          onBeginDragGesture?.();
          onDeleteDoor(selectedDoor.id);
          onSelectOpening(null);
        } else if (selectedWin) {
          e.preventDefault();
          onBeginDragGesture?.();
          onDeleteWindow(selectedWin.id);
          onSelectOpening(null);
        } else if (selectedRoomObj && onDeleteRoom && plan.rooms.length > 1) {
          e.preventDefault();
          onDeleteRoom(selectedRoomObj.id);
        }
        return;
      }

      if (lower === 'r' && !e.metaKey && !e.ctrlKey) {
        if (selectedFurn && tool === 'select') {
          onBeginDragGesture?.();
          onUpdateFurniture({ ...selectedFurn, rotationDeg: (selectedFurn.rotationDeg + 90) % 360 });
        } else {
          setTool('draw_room');
        }
        return;
      }
      if (!e.metaKey && !e.ctrlKey) {
        if (lower === 'v') { setTool('select'); return; }
        if (lower === 'd') { setTool('door'); return; }
        if (lower === 'w') { setTool('window'); return; }
        if (lower === 'm') { setTool('measure'); return; }
        if (lower === 'h') { setTool('pan'); return; }
        if (lower === 'f') { resetView(); return; }
      }

      // Arrow-key precision nudge (0.5 ft, Shift = 1.0 ft)
      if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(e.key)) {
        const step = e.shiftKey ? 1 : 0.5;
        const dx = e.key === 'ArrowLeft' ? -step : e.key === 'ArrowRight' ? step : 0;
        const dy = e.key === 'ArrowUp' ? -step : e.key === 'ArrowDown' ? step : 0;
        if (selectedFurn) {
          e.preventDefault();
          onBeginDragGesture?.();
          onUpdateFurniture({
            ...selectedFurn,
            xFt: Math.max(0.25, Math.min(plan.plotWidthFt - selectedFurn.widthFt - 0.25, selectedFurn.xFt + dx)),
            yFt: Math.max(0.25, Math.min(plan.plotDepthFt - selectedFurn.depthFt - 0.25, selectedFurn.yFt + dy)),
          });
        } else if (selectedRoomObj) {
          e.preventDefault();
          onBeginDragGesture?.();
          onUpdateRoom({
            ...selectedRoomObj,
            xFt: Math.max(0, Math.min(plan.plotWidthFt - selectedRoomObj.widthFt, selectedRoomObj.xFt + dx)),
            yFt: Math.max(0, Math.min(plan.plotDepthFt - selectedRoomObj.depthFt, selectedRoomObj.yFt + dy)),
          });
        } else if (selectedDoor) {
          e.preventDefault();
          onBeginDragGesture?.();
          onUpdateDoor({
            ...selectedDoor,
            xFt: Math.max(0, Math.min(plan.plotWidthFt - 1, selectedDoor.xFt + dx)),
            yFt: Math.max(0, Math.min(plan.plotDepthFt - 1, selectedDoor.yFt + dy)),
          });
        } else if (selectedWin) {
          e.preventDefault();
          onBeginDragGesture?.();
          onUpdateWindow({
            ...selectedWin,
            xFt: Math.max(0, Math.min(plan.plotWidthFt - 1, selectedWin.xFt + dx)),
            yFt: Math.max(0, Math.min(plan.plotDepthFt - 1, selectedWin.yFt + dy)),
          });
        }
      }
    };

    const onKeyUp = (e: KeyboardEvent) => {
      if (e.code === 'Space') setSpacePressed(false);
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
    };
  }, [
    tool,
    selectedFurn,
    selectedDoor,
    selectedWin,
    selectedRoomObj,
    plan.rooms.length,
    plan.plotWidthFt,
    plan.plotDepthFt,
    onBeginDragGesture,
    onDeleteDoor,
    onDeleteFurniture,
    onDeleteRoom,
    onDeleteWindow,
    onDuplicateFurniture,
    onSelectFurniture,
    onSelectOpening,
    onSelectRoom,
    onUpdateDoor,
    onUpdateFurniture,
    onUpdateRoom,
    onUpdateWindow,
    resetView,
  ]);

  const beginDrag = (e: React.PointerEvent, action: DragAction) => {
    if (effectivePanMode || tool !== 'select') return;
    e.stopPropagation();
    (e.currentTarget as Element).setPointerCapture(e.pointerId);
    onBeginDragGesture?.();
    setDragAction(action);
  };

  const clientToWorldFt = (clientX: number, clientY: number) => {
    if (!svgRef.current) return { xFt: 0, yFt: 0 };
    const rect = svgRef.current.getBoundingClientRect();
    const svgX = ((clientX - rect.left) / rect.width) * svgWidth;
    const svgY = ((clientY - rect.top) / rect.height) * svgHeight;
    return {
      xFt: (svgX - padX) / PX_PER_FT,
      yFt: (svgY - padTop) / PX_PER_FT,
    };
  };

  // Magnetic snap of door / window onto nearest room wall or plot perimeter
  const snapOpeningToWall = (
    rawX: number,
    rawY: number,
    widthFt: number,
    maxDist = 2.0
  ): { xFt: number; yFt: number; orientation: 'h' | 'v' } | null => {
    type WallSeg = { orientation: 'h' | 'v'; coord: number; min: number; max: number };
    const segs: WallSeg[] = [
      { orientation: 'h', coord: 0, min: 0, max: plan.plotWidthFt },
      { orientation: 'h', coord: plan.plotDepthFt, min: 0, max: plan.plotWidthFt },
      { orientation: 'v', coord: 0, min: 0, max: plan.plotDepthFt },
      { orientation: 'v', coord: plan.plotWidthFt, min: 0, max: plan.plotDepthFt },
    ];
    floorRooms.forEach((rm) => {
      segs.push({ orientation: 'h', coord: rm.yFt, min: rm.xFt, max: rm.xFt + rm.widthFt });
      segs.push({ orientation: 'h', coord: rm.yFt + rm.depthFt, min: rm.xFt, max: rm.xFt + rm.widthFt });
      segs.push({ orientation: 'v', coord: rm.xFt, min: rm.yFt, max: rm.yFt + rm.depthFt });
      segs.push({ orientation: 'v', coord: rm.xFt + rm.widthFt, min: rm.yFt, max: rm.yFt + rm.depthFt });
    });

    let best: { xFt: number; yFt: number; orientation: 'h' | 'v'; dist: number } | null = null;
    for (const s of segs) {
      if (s.orientation === 'h') {
        if (rawX < s.min - 0.5 || rawX > s.max + 0.5) continue;
        const dist = Math.abs(rawY - s.coord);
        if (dist <= maxDist && (!best || dist < best.dist)) {
          const clampedX = Math.max(s.min, Math.min(s.max - widthFt, rawX - widthFt / 2));
          best = { xFt: snapEnabled ? snapHalf(clampedX) : +clampedX.toFixed(2), yFt: s.coord, orientation: 'h', dist };
        }
      } else {
        if (rawY < s.min - 0.5 || rawY > s.max + 0.5) continue;
        const dist = Math.abs(rawX - s.coord);
        if (dist <= maxDist && (!best || dist < best.dist)) {
          const clampedY = Math.max(s.min, Math.min(s.max - widthFt, rawY - widthFt / 2));
          best = { xFt: s.coord, yFt: snapEnabled ? snapHalf(clampedY) : +clampedY.toFixed(2), orientation: 'v', dist };
        }
      }
    }
    return best ? { xFt: best.xFt, yFt: best.yFt, orientation: best.orientation } : null;
  };

  const snapToTargets = (val: number, targets: number[], threshold: number): number | null => {
    if (!snapEnabled) return null;
    let best: number | null = null;
    let bestDist = threshold;
    for (const t of targets) {
      const dist = Math.abs(val - t);
      if (dist <= bestDist) {
        bestDist = dist;
        best = t;
      }
    }
    return best;
  };

  const handleTraceUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (traceImageUrl) URL.revokeObjectURL(traceImageUrl);
    const url = URL.createObjectURL(file);
    setTraceImageUrl(url);
    e.target.value = '';
  };

  const clearTraceImage = () => {
    if (traceImageUrl) URL.revokeObjectURL(traceImageUrl);
    setTraceImageUrl(null);
  };

  const openSizeEditor = (w: number, d: number) => {
    setEditW(String(w));
    setEditD(String(d));
    setEditingSize(true);
  };

  const applyExactSize = () => {
    const wNum = parseFloat(editW);
    const dNum = parseFloat(editD);
    if (!Number.isFinite(wNum) || !Number.isFinite(dNum)) {
      setEditingSize(false);
      return;
    }
    if (selectedFurn) {
      const nextW = snapQuarter(Math.max(1.2, Math.min(plan.plotWidthFt - selectedFurn.xFt, wNum)));
      const nextD = snapQuarter(Math.max(1.2, Math.min(plan.plotDepthFt - selectedFurn.yFt, dNum)));
      onBeginDragGesture?.();
      onUpdateFurniture({ ...selectedFurn, widthFt: nextW, depthFt: nextD });
    } else if (selectedRoomObj) {
      const nextW = snapHalf(Math.max(4, Math.min(plan.plotWidthFt - selectedRoomObj.xFt, wNum)));
      const nextD = snapHalf(Math.max(4, Math.min(plan.plotDepthFt - selectedRoomObj.yFt, dNum)));
      onBeginDragGesture?.();
      onUpdateRoom({ ...selectedRoomObj, widthFt: nextW, depthFt: nextD });
    }
    setEditingSize(false);
  };

  const handlePointerMove = (e: React.PointerEvent) => {
    if (panDragRef.current) {
      setPanOffset({
        x: panDragRef.current.origX + (e.clientX - panDragRef.current.startX),
        y: panDragRef.current.origY + (e.clientY - panDragRef.current.startY),
      });
      return;
    }

    const world = clientToWorldFt(e.clientX, e.clientY);
    const clampedX = Math.max(0, Math.min(plan.plotWidthFt, world.xFt));
    const clampedY = Math.max(0, Math.min(plan.plotDepthFt, world.yFt));
    setCursorWorld({
      x: snapEnabled ? snapHalf(clampedX) : +clampedX.toFixed(1),
      y: snapEnabled ? snapHalf(clampedY) : +clampedY.toFixed(1),
    });

    if (tool === 'draw_room' && drawDraft) {
      const targetX = snapEnabled ? snapHalf(clampedX) : +clampedX.toFixed(1);
      const targetY = snapEnabled ? snapHalf(clampedY) : +clampedY.toFixed(1);
      setDrawDraft((cur) => (cur ? { ...cur, x2: targetX, y2: targetY } : null));
      return;
    }

    if ((tool === 'door' || tool === 'window') && !dragAction) {
      const widthFt = tool === 'door' ? 3.0 : 4.0;
      const snapped = snapOpeningToWall(world.xFt, world.yFt, widthFt, 2.2);
      setWallPreview(snapped ? { ...snapped, kind: tool } : null);
      return;
    }

    if (tool === 'measure' && measureA && !measureB) {
      setCursorWorld({
        x: snapEnabled ? snapHalf(clampedX) : +clampedX.toFixed(1),
        y: snapEnabled ? snapHalf(clampedY) : +clampedY.toFixed(1),
      });
    }

    if (!dragAction || !svgRef.current) return;
    const rect = svgRef.current.getBoundingClientRect();
    const scaleX = svgWidth / rect.width;
    const scaleY = svgHeight / rect.height;
    const rawDxPx = (e.clientX - dragAction.startClientX) * scaleX;
    const rawDyPx = (e.clientY - dragAction.startClientY) * scaleY;
    const dxFt = snapEnabled ? snapHalf(rawDxPx / PX_PER_FT) : +(rawDxPx / PX_PER_FT).toFixed(2);
    const dyFt = snapEnabled ? snapHalf(rawDyPx / PX_PER_FT) : +(rawDyPx / PX_PER_FT).toFixed(2);

    if (dragAction.kind === 'furniture') {
      const base = dragAction.item;
      if (dragAction.mode === 'move') {
        const rawX = Math.max(0.25, Math.min(plan.plotWidthFt - base.widthFt - 0.25, base.xFt + rawDxPx / PX_PER_FT));
        const rawY = Math.max(0.25, Math.min(plan.plotDepthFt - base.depthFt - 0.25, base.yFt + rawDyPx / PX_PER_FT));
        const snapXs = [0, plan.plotWidthFt];
        const snapYs = [0, plan.plotDepthFt];
        floorRooms.forEach((rm) => {
          snapXs.push(rm.xFt, rm.xFt + rm.widthFt);
          snapYs.push(rm.yFt, rm.yFt + rm.depthFt);
        });
        const snapLeft = snapToTargets(rawX, snapXs, 0.45);
        const snapRight = snapToTargets(rawX + base.widthFt, snapXs, 0.45);
        const snapTop = snapToTargets(rawY, snapYs, 0.45);
        const snapBottom = snapToTargets(rawY + base.depthFt, snapYs, 0.45);
        const nextX =
          snapLeft !== null
            ? snapLeft
            : snapRight !== null
            ? snapRight - base.widthFt
            : snapEnabled
            ? snapQuarter(rawX)
            : +rawX.toFixed(2);
        const nextY =
          snapTop !== null
            ? snapTop
            : snapBottom !== null
            ? snapBottom - base.depthFt
            : snapEnabled
            ? snapQuarter(rawY)
            : +rawY.toFixed(2);
        setSnapGuideLines({
          x: snapLeft ?? snapRight ?? undefined,
          y: snapTop ?? snapBottom ?? undefined,
        });
        onUpdateFurniture({
          ...base,
          xFt: Math.max(0.25, Math.min(plan.plotWidthFt - base.widthFt - 0.25, nextX)),
          yFt: Math.max(0.25, Math.min(plan.plotDepthFt - base.depthFt - 0.25, nextY)),
        });
        return;
      }

      if (dragAction.mode === 'rotate') {
        const ptrSvgX = (e.clientX - rect.left) * scaleX;
        const ptrSvgY = (e.clientY - rect.top) * scaleY;
        const cx = padX + (base.xFt + base.widthFt / 2) * PX_PER_FT;
        const cy = padTop + (base.yFt + base.depthFt / 2) * PX_PER_FT;
        const degRaw = (Math.atan2(ptrSvgY - cy, ptrSvgX - cx) * 180) / Math.PI + 90;
        const snapped = ((Math.round(degRaw / 5) * 5) % 360 + 360) % 360;
        onUpdateFurniture({ ...base, rotationDeg: snapped });
        return;
      }

      const rad = (base.rotationDeg * Math.PI) / 180;
      const cosA = Math.cos(rad);
      const sinA = Math.sin(rad);
      const localDxFt = (rawDxPx * cosA + rawDyPx * sinA) / PX_PER_FT;
      const localDyFt = (-rawDxPx * sinA + rawDyPx * cosA) / PX_PER_FT;
      const minFurn = 1.2;

      const nextW =
        dragAction.mode === 'e' || dragAction.mode === 'se'
          ? snapQuarter(Math.max(minFurn, Math.min(22, base.widthFt + localDxFt)))
          : base.widthFt;
      const nextD =
        dragAction.mode === 's' || dragAction.mode === 'se'
          ? snapQuarter(Math.max(minFurn, Math.min(22, base.depthFt + localDyFt)))
          : base.depthFt;

      onUpdateFurniture({
        ...base,
        widthFt: nextW,
        depthFt: nextD,
      });
      return;
    }

    if (dragAction.kind === 'door') {
      const d = dragAction.door;
      const rawX = Math.max(0, Math.min(plan.plotWidthFt, d.xFt + rawDxPx / PX_PER_FT));
      const rawY = Math.max(0, Math.min(plan.plotDepthFt, d.yFt + rawDyPx / PX_PER_FT));
      const snapped = snapOpeningToWall(rawX, rawY, d.widthFt, 1.8);
      if (snapped) {
        onUpdateDoor({ ...d, xFt: snapped.xFt, yFt: snapped.yFt, orientation: snapped.orientation });
      } else {
        onUpdateDoor({
          ...d,
          xFt: Math.max(0.5, Math.min(plan.plotWidthFt - 1, d.xFt + dxFt)),
          yFt: Math.max(0.5, Math.min(plan.plotDepthFt - 1, d.yFt + dyFt)),
        });
      }
      return;
    }

    if (dragAction.kind === 'window') {
      const w = dragAction.win;
      const rawX = Math.max(0, Math.min(plan.plotWidthFt, w.xFt + rawDxPx / PX_PER_FT));
      const rawY = Math.max(0, Math.min(plan.plotDepthFt, w.yFt + rawDyPx / PX_PER_FT));
      const snapped = snapOpeningToWall(rawX, rawY, w.widthFt, 1.8);
      if (snapped) {
        onUpdateWindow({ ...w, xFt: snapped.xFt, yFt: snapped.yFt, orientation: snapped.orientation });
      } else {
        onUpdateWindow({
          ...w,
          xFt: Math.max(0.5, Math.min(plan.plotWidthFt - 1, w.xFt + dxFt)),
          yFt: Math.max(0.5, Math.min(plan.plotDepthFt - 1, w.yFt + dyFt)),
        });
      }
      return;
    }

    if (dragAction.kind === 'room') {
      const r = dragAction.room;
      const minDim = 4;
      const otherRooms = floorRooms.filter((o) => o.id !== r.id);
      const snapXs = [0, plan.plotWidthFt];
      const snapYs = [0, plan.plotDepthFt];
      otherRooms.forEach((o) => {
        snapXs.push(o.xFt, o.xFt + o.widthFt);
        snapYs.push(o.yFt, o.yFt + o.depthFt);
      });
      const SNAP = 0.6;

      let nextX = r.xFt;
      let nextY = r.yFt;
      let nextW = r.widthFt;
      let nextD = r.depthFt;
      let guideX: number | undefined;
      let guideY: number | undefined;

      if (dragAction.mode === 'move') {
        const rawX = Math.max(0, Math.min(plan.plotWidthFt - r.widthFt, r.xFt + rawDxPx / PX_PER_FT));
        const rawY = Math.max(0, Math.min(plan.plotDepthFt - r.depthFt, r.yFt + rawDyPx / PX_PER_FT));
        const sL = snapToTargets(rawX, snapXs, SNAP);
        const sR = snapToTargets(rawX + r.widthFt, snapXs, SNAP);
        const sT = snapToTargets(rawY, snapYs, SNAP);
        const sB = snapToTargets(rawY + r.depthFt, snapYs, SNAP);
        guideX = sL ?? sR ?? undefined;
        guideY = sT ?? sB ?? undefined;
        nextX = sL !== null ? sL : sR !== null ? sR - r.widthFt : snapEnabled ? snapHalf(rawX) : +rawX.toFixed(1);
        nextY = sT !== null ? sT : sB !== null ? sB - r.depthFt : snapEnabled ? snapHalf(rawY) : +rawY.toFixed(1);
        nextX = Math.max(0, Math.min(plan.plotWidthFt - r.widthFt, nextX));
        nextY = Math.max(0, Math.min(plan.plotDepthFt - r.depthFt, nextY));
      } else {
        if (dragAction.mode === 'e' || dragAction.mode === 'se') {
          const rawRight = Math.min(plan.plotWidthFt, Math.max(r.xFt + minDim, r.xFt + r.widthFt + rawDxPx / PX_PER_FT));
          const sR = snapToTargets(rawRight, snapXs, SNAP);
          if (sR !== null) guideX = sR;
          nextW = Math.max(minDim, Math.min(plan.plotWidthFt - r.xFt, (sR !== null ? sR : snapEnabled ? snapHalf(rawRight) : +rawRight.toFixed(1)) - r.xFt));
        }
        if (dragAction.mode === 's' || dragAction.mode === 'se') {
          const rawBottom = Math.min(plan.plotDepthFt, Math.max(r.yFt + minDim, r.yFt + r.depthFt + rawDyPx / PX_PER_FT));
          const sB = snapToTargets(rawBottom, snapYs, SNAP);
          if (sB !== null) guideY = sB;
          nextD = Math.max(minDim, Math.min(plan.plotDepthFt - r.yFt, (sB !== null ? sB : snapEnabled ? snapHalf(rawBottom) : +rawBottom.toFixed(1)) - r.yFt));
        }
        if (dragAction.mode === 'w') {
          const rawLeft = Math.max(0, Math.min(r.xFt + r.widthFt - minDim, r.xFt + rawDxPx / PX_PER_FT));
          const sL = snapToTargets(rawLeft, snapXs, SNAP);
          if (sL !== null) guideX = sL;
          nextX = sL !== null ? sL : snapEnabled ? snapHalf(rawLeft) : +rawLeft.toFixed(1);
          nextW = Math.max(minDim, r.xFt + r.widthFt - nextX);
        }
        if (dragAction.mode === 'n') {
          const rawTop = Math.max(0, Math.min(r.yFt + r.depthFt - minDim, r.yFt + rawDyPx / PX_PER_FT));
          const sT = snapToTargets(rawTop, snapYs, SNAP);
          if (sT !== null) guideY = sT;
          nextY = sT !== null ? sT : snapEnabled ? snapHalf(rawTop) : +rawTop.toFixed(1);
          nextD = Math.max(minDim, r.yFt + r.depthFt - nextY);
        }
      }

      setSnapGuideLines({ x: guideX, y: guideY });
      onUpdateRoom({
        ...r,
        xFt: nextX,
        yFt: nextY,
        widthFt: nextW,
        depthFt: nextD,
      });
    }
  };

  const handlePointerUp = () => {
    if (panDragRef.current) {
      panDragRef.current = null;
      setIsPanning(false);
    }
    if (drawDraft) {
      const xFt = Math.min(drawDraft.x1, drawDraft.x2);
      const yFt = Math.min(drawDraft.y1, drawDraft.y2);
      const widthFt = Math.abs(drawDraft.x2 - drawDraft.x1);
      const depthFt = Math.abs(drawDraft.y2 - drawDraft.y1);
      setDrawDraft(null);
      if (widthFt >= 3 && depthFt >= 3) {
        setPendingRoomBox({
          xFt: snapHalf(xFt),
          yFt: snapHalf(yFt),
          widthFt: Math.max(4, snapHalf(widthFt)),
          depthFt: Math.max(4, snapHalf(depthFt)),
        });
      }
    }
    setDragAction(null);
    setSnapGuideLines({});
  };

  const handleCanvasPointerDown = (e: React.PointerEvent<HTMLElement>) => {
    // Middle mouse OR Pan tool OR Space+drag starts smooth canvas panning from anywhere in viewport
    if (e.button === 1 || effectivePanMode) {
      e.preventDefault();
      try {
        (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
      } catch {
        // ignore if already captured
      }
      panDragRef.current = {
        startX: e.clientX,
        startY: e.clientY,
        origX: panOffset.x,
        origY: panOffset.y,
      };
      setIsPanning(true);
      return;
    }

    const world = clientToWorldFt(e.clientX, e.clientY);
    const cx = Math.max(0, Math.min(plan.plotWidthFt, snapEnabled ? snapHalf(world.xFt) : +world.xFt.toFixed(1)));
    const cy = Math.max(0, Math.min(plan.plotDepthFt, snapEnabled ? snapHalf(world.yFt) : +world.yFt.toFixed(1)));

    if (tool === 'draw_room') {
      e.stopPropagation();
      try {
        (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
      } catch {
        // ignore
      }
      setPendingRoomBox(null);
      setDrawDraft({ x1: cx, y1: cy, x2: cx, y2: cy });
      return;
    }

    if (tool === 'door' && onCreateDoorAt) {
      e.stopPropagation();
      const snapped = snapOpeningToWall(world.xFt, world.yFt, 3.0, 2.5);
      if (snapped) {
        onCreateDoorAt({
          floor: activeFloor,
          xFt: snapped.xFt,
          yFt: snapped.yFt,
          orientation: snapped.orientation,
          widthFt: 3.0,
          swingSide: 1,
          hingeEnd: 'start',
        });
      }
      return;
    }

    if (tool === 'window' && onCreateWindowAt) {
      e.stopPropagation();
      const snapped = snapOpeningToWall(world.xFt, world.yFt, 4.0, 2.5);
      if (snapped) {
        onCreateWindowAt({
          floor: activeFloor,
          xFt: snapped.xFt,
          yFt: snapped.yFt,
          orientation: snapped.orientation,
          widthFt: 4.0,
        });
      }
      return;
    }

    if (tool === 'measure') {
      e.stopPropagation();
      if (!measureA || (measureA && measureB)) {
        setMeasureA({ xFt: cx, yFt: cy });
        setMeasureB(null);
      } else {
        setMeasureB({ xFt: cx, yFt: cy });
      }
    }
  };

  const getRoomPattern = (room: FloorRoom) => {
    if (room.floorMaterial === 'Teak Wood') return 'url(#pat-wood)';
    if (room.floorMaterial === 'Italian Marble') return 'url(#pat-marble)';
    if (room.floorMaterial === 'Anti-Skid Ceramic') return 'url(#pat-bath)';
    if (room.floorMaterial === 'Kota Stone') return 'url(#pat-stone)';
    return 'url(#pat-tile)';
  };

  const handleExportSvg = () => {
    if (!svgRef.current) return;
    const source = new XMLSerializer().serializeToString(svgRef.current);
    const blob = new Blob([source], { type: 'image/svg+xml;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${plan.projectTitle.toLowerCase().replace(/\s+/g, '-')}-cad.svg`;
    a.click();
    URL.revokeObjectURL(url);
  };

  // Structural RCC columns at room corners
  const columnPoints = (() => {
    const pts = new Map<string, { x: number; y: number }>();
    floorRooms.forEach((r) => {
      if (r.type === 'balcony') return;
      [
        [r.xFt, r.yFt],
        [r.xFt + r.widthFt, r.yFt],
        [r.xFt, r.yFt + r.depthFt],
        [r.xFt + r.widthFt, r.yFt + r.depthFt],
      ].forEach(([cx, cy]) => {
        const key = `${cx.toFixed(1)},${cy.toFixed(1)}`;
        if (!pts.has(key)) pts.set(key, { x: cx, y: cy });
      });
    });
    return Array.from(pts.values());
  })();

  const renderDoor = (d: DoorOpening) => {
    const x = padX + d.xFt * PX_PER_FT;
    const y = padTop + d.yFt * PX_PER_FT;
    const len = d.widthFt * PX_PER_FT;
    const arcR = len * 0.88;
    const isSel = selectedOpening?.kind === 'door' && selectedOpening.id === d.id;
    const swingSide = d.swingSide ?? 1;
    const hingeEnd = d.hingeEnd ?? 'start';

    if (d.orientation === 'h') {
      const hingeX = hingeEnd === 'start' ? x : x + len;
      const openEndX = hingeEnd === 'start' ? x + arcR : x + len - arcR;
      const leafEndY = y + swingSide * arcR;
      const sweep = (hingeEnd === 'start') === (swingSide === 1) ? 0 : 1;
      return (
        <g
          key={d.id}
          className={tool === 'select' ? 'cursor-move' : ''}
          onMouseEnter={() =>
            setHoveredItem({
              kind: 'door',
              id: d.id,
              label: d.isMainEntry
                ? lang === 'hi'
                  ? 'मुख्य दरवाज़ा'
                  : 'Main Entry Door'
                : lang === 'hi'
                ? 'दरवाज़ा'
                : 'Door',
              sub: `${formatLength(d.widthFt, unit)} wide`,
              cx: x + len / 2,
              topY: y - 10,
            })
          }
          onMouseLeave={() => setHoveredItem((cur) => (cur?.id === d.id ? null : cur))}
          onPointerDown={(e) => {
            if (tool !== 'select' || effectivePanMode) return;
            onSelectRoom(null);
            onSelectFurniture(null);
            onSelectOpening({ kind: 'door', id: d.id });
            beginDrag(e, { kind: 'door', door: { ...d }, startClientX: e.clientX, startClientY: e.clientY });
          }}
          onClick={(e) => {
            if (tool !== 'select') return;
            e.stopPropagation();
            onSelectRoom(null);
            onSelectFurniture(null);
            onSelectOpening({ kind: 'door', id: d.id });
          }}
        >
          <rect x={x - 3} y={y - 10} width={len + 6} height={24} fill="transparent" />
          <rect
            x={x}
            y={y - 5}
            width={len}
            height={10}
            fill={isSel ? '#FEF3C7' : '#FFFFFF'}
            stroke={isSel ? '#B68D40' : 'none'}
            strokeWidth={isSel ? 1.5 : 0}
          />
          <rect x={x - 2} y={y - 5} width={3} height={10} fill="#141518" />
          <rect x={x + len - 1} y={y - 5} width={3} height={10} fill="#141518" />
          <line
            x1={hingeX}
            y1={y}
            x2={hingeX}
            y2={leafEndY}
            stroke={isSel ? '#B68D40' : d.isMainEntry ? '#8A6826' : '#1E293B'}
            strokeWidth={d.isMainEntry || isSel ? 3.2 : 2.2}
          />
          <path
            d={`M ${hingeX} ${leafEndY} A ${arcR} ${arcR} 0 0 ${sweep} ${openEndX} ${y}`}
            fill={isSel ? 'rgba(182,141,64,0.12)' : 'rgba(59,130,246,0.04)'}
            stroke={isSel ? '#9E7B3B' : '#64748B'}
            strokeWidth={1}
            strokeDasharray="3 2.5"
          />
        </g>
      );
    }

    const hingeY = hingeEnd === 'start' ? y : y + len;
    const openEndY = hingeEnd === 'start' ? y + arcR : y + len - arcR;
    const leafEndX = x + swingSide * arcR;
    const sweep = (hingeEnd === 'start') === (swingSide === 1) ? 1 : 0;
    return (
      <g
        key={d.id}
        className={tool === 'select' ? 'cursor-move' : ''}
        onMouseEnter={() =>
          setHoveredItem({
            kind: 'door',
            id: d.id,
            label: lang === 'hi' ? 'दरवाज़ा' : 'Door',
            sub: `${formatLength(d.widthFt, unit)} wide`,
            cx: x,
            topY: y - 8,
          })
        }
        onMouseLeave={() => setHoveredItem((cur) => (cur?.id === d.id ? null : cur))}
        onPointerDown={(e) => {
          if (tool !== 'select' || effectivePanMode) return;
          onSelectRoom(null);
          onSelectFurniture(null);
          onSelectOpening({ kind: 'door', id: d.id });
          beginDrag(e, { kind: 'door', door: { ...d }, startClientX: e.clientX, startClientY: e.clientY });
        }}
        onClick={(e) => {
          if (tool !== 'select') return;
          e.stopPropagation();
          onSelectRoom(null);
          onSelectFurniture(null);
          onSelectOpening({ kind: 'door', id: d.id });
        }}
      >
        <rect x={x - 10} y={y - 3} width={24} height={len + 6} fill="transparent" />
        <rect
          x={x - 5}
          y={y}
          width={10}
          height={len}
          fill={isSel ? '#FEF3C7' : '#FFFFFF'}
          stroke={isSel ? '#B68D40' : 'none'}
          strokeWidth={isSel ? 1.5 : 0}
        />
        <rect x={x - 5} y={y - 2} width={10} height={3} fill="#141518" />
        <rect x={x - 5} y={y + len - 1} width={10} height={3} fill="#141518" />
        <line
          x1={x}
          y1={hingeY}
          x2={leafEndX}
          y2={hingeY}
          stroke={isSel ? '#B68D40' : '#1E293B'}
          strokeWidth={isSel ? 3 : 2.2}
        />
        <path
          d={`M ${leafEndX} ${hingeY} A ${arcR} ${arcR} 0 0 ${sweep} ${x} ${openEndY}`}
          fill={isSel ? 'rgba(182,141,64,0.12)' : 'rgba(59,130,246,0.04)'}
          stroke={isSel ? '#9E7B3B' : '#64748B'}
          strokeWidth={1}
          strokeDasharray="3 2.5"
        />
      </g>
    );
  };

  const renderWindow = (w: WindowOpening) => {
    const x = padX + w.xFt * PX_PER_FT;
    const y = padTop + w.yFt * PX_PER_FT;
    const len = w.widthFt * PX_PER_FT;
    const isSel = selectedOpening?.kind === 'window' && selectedOpening.id === w.id;

    if (w.orientation === 'h') {
      return (
        <g
          key={w.id}
          className="cursor-move"
          onMouseEnter={() =>
            setHoveredItem({
              kind: 'window',
              id: w.id,
              label: lang === 'hi' ? 'खिड़की' : 'Window',
              sub: `${w.widthFt}' wide`,
              cx: x + len / 2,
              topY: y - 10,
            })
          }
          onMouseLeave={() => setHoveredItem((cur) => (cur?.id === w.id ? null : cur))}
          onPointerDown={(e) => {
            if (tool !== 'select' || effectivePanMode) return;
            onSelectRoom(null);
            onSelectFurniture(null);
            onSelectOpening({ kind: 'window', id: w.id });
            beginDrag(e, { kind: 'window', win: { ...w }, startClientX: e.clientX, startClientY: e.clientY });
          }}
          onClick={(e) => {
            if (tool !== 'select') return;
            e.stopPropagation();
            onSelectRoom(null);
            onSelectFurniture(null);
            onSelectOpening({ kind: 'window', id: w.id });
          }}
        >
          <rect x={x - 2} y={y - 9} width={len + 4} height={18} fill="transparent" />
          <rect
            x={x}
            y={y - 4.5}
            width={len}
            height={9}
            fill={isSel ? '#FEF3C7' : '#FFFFFF'}
            stroke={isSel ? '#B68D40' : '#0F172A'}
            strokeWidth={isSel ? 2 : 1.2}
          />
          <line x1={x} y1={y - 1.5} x2={x + len} y2={y - 1.5} stroke="#2563EB" strokeWidth={1.1} />
          <line x1={x} y1={y + 1.5} x2={x + len} y2={y + 1.5} stroke="#2563EB" strokeWidth={1.1} />
          <line x1={x + len / 2} y1={y - 4.5} x2={x + len / 2} y2={y + 4.5} stroke="#0F172A" strokeWidth={1} />
        </g>
      );
    }
    return (
      <g
        key={w.id}
        className="cursor-move"
        onMouseEnter={() =>
          setHoveredItem({
            kind: 'window',
            id: w.id,
            label: lang === 'hi' ? 'खिड़की' : 'Window',
            sub: `${w.widthFt}' wide`,
            cx: x,
            topY: y - 8,
          })
        }
        onMouseLeave={() => setHoveredItem((cur) => (cur?.id === w.id ? null : cur))}
        onPointerDown={(e) => {
          if (tool !== 'select' || effectivePanMode) return;
          onSelectRoom(null);
          onSelectFurniture(null);
          onSelectOpening({ kind: 'window', id: w.id });
          beginDrag(e, { kind: 'window', win: { ...w }, startClientX: e.clientX, startClientY: e.clientY });
        }}
        onClick={(e) => {
          if (tool !== 'select') return;
          e.stopPropagation();
          onSelectRoom(null);
          onSelectFurniture(null);
          onSelectOpening({ kind: 'window', id: w.id });
        }}
      >
        <rect x={x - 9} y={y - 2} width={18} height={len + 4} fill="transparent" />
        <rect
          x={x - 4.5}
          y={y}
          width={9}
          height={len}
          fill={isSel ? '#FEF3C7' : '#FFFFFF'}
          stroke={isSel ? '#B68D40' : '#0F172A'}
          strokeWidth={isSel ? 2 : 1.2}
        />
        <line x1={x - 1.5} y1={y} x2={x - 1.5} y2={y + len} stroke="#2563EB" strokeWidth={1.1} />
        <line x1={x + 1.5} y1={y} x2={x + 1.5} y2={y + len} stroke="#2563EB" strokeWidth={1.1} />
        <line x1={x - 4.5} y1={y + len / 2} x2={x + 4.5} y2={y + len / 2} stroke="#0F172A" strokeWidth={1} />
      </g>
    );
  };

  const renderFurniture = (item: FurniturePlacement) => {
    const x = padX + item.xFt * PX_PER_FT;
    const y = padTop + item.yFt * PX_PER_FT;
    const w = item.widthFt * PX_PER_FT;
    const d = item.depthFt * PX_PER_FT;
    const cx = x + w / 2;
    const cy = y + d / 2;
    const isSel = item.id === selectedFurnitureId;
    const stroke = isSel ? '#9E7B3B' : '#334155';
    const isHov = hoveredItem?.kind === 'furniture' && hoveredItem.id === item.id;
    const itemFill = item.accentHex || undefined;

    return (
      <g
        key={item.id}
        transform={`rotate(${item.rotationDeg} ${cx} ${cy})`}
        onMouseEnter={() =>
          setHoveredItem({
            kind: 'furniture',
            id: item.id,
            label: item.brand ? `${item.brand} · ${item.label}` : item.label,
            sub: `${item.widthFt}'×${item.depthFt}' · ${Math.round(item.rotationDeg)}°${
              item.patternLabel ? ` · ${item.patternLabel}` : ''
            }`,
            cx,
            topY: y,
          })
        }
        onMouseLeave={() => setHoveredItem((cur) => (cur?.id === item.id ? null : cur))}
        onPointerDown={(e) => {
          if (tool !== 'select' || effectivePanMode) return;
          onSelectRoom(null);
          onSelectOpening(null);
          onSelectFurniture(item.id);
          beginDrag(e, {
            kind: 'furniture',
            mode: 'move',
            item: { ...item },
            startClientX: e.clientX,
            startClientY: e.clientY,
          });
        }}
        onClick={(e) => {
          if (tool !== 'select') return;
          e.stopPropagation();
          onSelectRoom(null);
          onSelectOpening(null);
          onSelectFurniture(item.id);
        }}
        className="cursor-move"
      >
        {isHov && !isSel && (
          <rect
            x={x - 3}
            y={y - 3}
            width={w + 6}
            height={d + 6}
            rx={3}
            fill="rgba(182,141,64,0.1)"
            stroke="#9E7B3B"
            strokeWidth={1.1}
            strokeDasharray="3 2"
            pointerEvents="none"
          />
        )}
        {isSel && (
          <g>
            <rect
              x={x - 4}
              y={y - 4}
              width={w + 8}
              height={d + 8}
              rx={4}
              fill="rgba(182,141,64,0.12)"
              stroke="#9E7B3B"
              strokeWidth={1.6}
              strokeDasharray="4 2"
            />
            {/* Top Rotation Stem + Knob */}
            <line
              x1={cx}
              y1={y - 4}
              x2={cx}
              y2={y - 20}
              stroke="#9E7B3B"
              strokeWidth={1.4}
            />
            <circle
              cx={cx}
              cy={y - 22}
              r={5.5}
              fill="#FFFFFF"
              stroke="#9E7B3B"
              strokeWidth={2}
              className="cursor-grab"
              onPointerDown={(e) =>
                beginDrag(e, {
                  kind: 'furniture',
                  mode: 'rotate',
                  item: { ...item },
                  startClientX: e.clientX,
                  startClientY: e.clientY,
                })
              }
            />
            {/* East Width Resize Handle */}
            <rect
              x={x + w + 1}
              y={cy - 7}
              width={6}
              height={14}
              rx={2}
              fill="#B68D40"
              stroke="#FFFFFF"
              strokeWidth={1.2}
              className="cursor-ew-resize"
              onPointerDown={(e) =>
                beginDrag(e, {
                  kind: 'furniture',
                  mode: 'e',
                  item: { ...item },
                  startClientX: e.clientX,
                  startClientY: e.clientY,
                })
              }
            />
            {/* South Depth Resize Handle */}
            <rect
              x={cx - 7}
              y={y + d + 1}
              width={14}
              height={6}
              rx={2}
              fill="#B68D40"
              stroke="#FFFFFF"
              strokeWidth={1.2}
              className="cursor-ns-resize"
              onPointerDown={(e) =>
                beginDrag(e, {
                  kind: 'furniture',
                  mode: 's',
                  item: { ...item },
                  startClientX: e.clientX,
                  startClientY: e.clientY,
                })
              }
            />
            {/* Corner SE Uniform/Free Resize Handle */}
            <circle
              cx={x + w + 4}
              cy={y + d + 4}
              r={5}
              fill="#141518"
              stroke="#D4AF6A"
              strokeWidth={1.8}
              className="cursor-nwse-resize"
              onPointerDown={(e) =>
                beginDrag(e, {
                  kind: 'furniture',
                  mode: 'se',
                  item: { ...item },
                  startClientX: e.clientX,
                  startClientY: e.clientY,
                })
              }
            />
          </g>
        )}

        {item.kind === 'sofa_l' && (
          <g>
            <rect
              x={x + w * 0.08}
              y={y - d * 0.52}
              width={w * 0.84}
              height={d * 0.7}
              rx={2}
              fill="#FAF5EB"
              fillOpacity={0.55}
              stroke="#D4AF6A"
              strokeWidth={0.8}
              strokeDasharray="2 2"
            />
            <rect
              x={x + w * 0.24}
              y={y - d * 0.34}
              width={w * 0.52}
              height={d * 0.28}
              rx={2}
              fill="#D6B58E"
              stroke={stroke}
              strokeWidth={0.9}
            />
            <rect x={x} y={y} width={w} height={d} rx={4} fill={itemFill ?? '#E2E8F0'} stroke={stroke} strokeWidth={1.2} />
            <rect x={x} y={y} width={7} height={d} rx={2} fill="#CBD5E1" stroke={stroke} strokeWidth={0.8} />
            <rect x={x + w - 7} y={y} width={7} height={d} rx={2} fill="#CBD5E1" stroke={stroke} strokeWidth={0.8} />
            <rect x={x + 7} y={y + d - 11} width={w - 14} height={9} rx={2} fill="#CBD5E1" stroke={stroke} strokeWidth={0.8} />
            {[0, 1, 2].map((idx) => (
              <rect
                key={idx}
                x={x + 8 + idx * ((w - 18) / 3 + 1)}
                y={y + 3}
                width={(w - 18) / 3}
                height={d - 16}
                rx={2}
                fill="#F8FAFC"
                stroke={stroke}
                strokeWidth={0.75}
              />
            ))}
          </g>
        )}

        {item.kind === 'bed_double' && (
          <g>
            <rect x={x - 14} y={y + 3} width={11} height={11} rx={1.5} fill="#D6B58E" stroke={stroke} strokeWidth={0.8} />
            <rect x={x + w + 3} y={y + 3} width={11} height={11} rx={1.5} fill="#D6B58E" stroke={stroke} strokeWidth={0.8} />
            <rect x={x} y={y} width={w} height={d} rx={3} fill="#FFFFFF" stroke={stroke} strokeWidth={1.3} />
            <rect x={x} y={y} width={w} height={8} rx={1.5} fill="#78350F" fillOpacity={0.75} stroke={stroke} strokeWidth={0.9} />
            <rect x={x + 7} y={y + 12} width={w / 2 - 10} height={15} rx={3} fill="#F1F5F9" stroke={stroke} strokeWidth={0.85} />
            <rect x={x + w / 2 + 3} y={y + 12} width={w / 2 - 10} height={15} rx={3} fill="#F1F5F9" stroke={stroke} strokeWidth={0.85} />
            <rect x={x + 2} y={y + d * 0.44} width={w - 4} height={d * 0.54} rx={2} fill="#E2E8F0" fillOpacity={0.65} stroke={stroke} strokeWidth={0.8} />
            <line x1={x + 2} y1={y + d * 0.44} x2={x + w - 2} y2={y + d * 0.44} stroke={stroke} strokeWidth={1} />
          </g>
        )}

        {item.kind === 'kitchen_l' && (
          <g>
            {plan.kitchenConfig?.layout === 'Parallel' ? (
              <>
                <rect x={x} y={y} width={w} height={24} fill="#CCFBF1" stroke={stroke} strokeWidth={1.2} />
                <rect x={x} y={y + d - 22} width={w} height={22} fill="#CCFBF1" stroke={stroke} strokeWidth={1.2} />
              </>
            ) : plan.kitchenConfig?.layout === 'Island Open' ? (
              <>
                <rect x={x} y={y} width={w} height={22} fill="#CCFBF1" stroke={stroke} strokeWidth={1.2} />
                <rect x={x + w * 0.16} y={y + d * 0.48} width={w * 0.68} height={24} rx={2} fill="#99F6E4" stroke={stroke} strokeWidth={1.2} />
              </>
            ) : (
              <path
                d={`M ${x} ${y} H ${x + w} V ${y + 24} H ${x + 26} V ${y + d} H ${x} Z`}
                fill="#CCFBF1"
                stroke={stroke}
                strokeWidth={1.2}
              />
            )}
            <rect x={x + w * 0.42} y={y + 4} width={28} height={16} rx={2} fill="#0F172A" />
            <circle cx={x + w * 0.42 + 8} cy={y + 8.5} r={2.5} fill="#94A3B8" />
            <circle cx={x + w * 0.42 + 20} cy={y + 8.5} r={2.5} fill="#94A3B8" />
            <circle cx={x + w * 0.42 + 8} cy={y + 15.5} r={2.2} fill="#94A3B8" />
            <circle cx={x + w * 0.42 + 20} cy={y + 15.5} r={2.2} fill="#94A3B8" />
            <rect x={x + 4} y={y + 4} width={22} height={16} rx={2} fill="#FFFFFF" stroke={stroke} strokeWidth={0.9} />
            <line x1={x + 15} y1={y + 5} x2={x + 15} y2={y + 19} stroke={stroke} strokeWidth={0.8} />
            <rect x={x + w - 24} y={y + 2} width={22} height={20} rx={2} fill="#E2E8F0" stroke={stroke} strokeWidth={1} />
          </g>
        )}

        {item.kind === 'dining_set' && (
          <g>
            <rect x={x + 8} y={y + 8} width={w - 16} height={d - 16} rx={4} fill="#FDE68A" fillOpacity={0.65} stroke={stroke} strokeWidth={1.2} />
            {[0.22, 0.5, 0.78].map((pos) => (
              <React.Fragment key={pos}>
                <rect x={x + w * pos - 6} y={y} width={12} height={7} rx={1.5} fill="#CBD5E1" stroke={stroke} strokeWidth={0.8} />
                <rect x={x + w * pos - 6} y={y + d - 7} width={12} height={7} rx={1.5} fill="#CBD5E1" stroke={stroke} strokeWidth={0.8} />
              </React.Fragment>
            ))}
          </g>
        )}

        {item.kind === 'wardrobe' && (
          <g>
            <rect x={x} y={y} width={w} height={d} fill="#D6D3D1" stroke={stroke} strokeWidth={1.2} />
            <line x1={x} y1={y} x2={x + w} y2={y + d} stroke={stroke} strokeWidth={0.65} opacity={0.45} />
            <line x1={x + w} y1={y} x2={x} y2={y + d} stroke={stroke} strokeWidth={0.65} opacity={0.45} />
          </g>
        )}

        {item.kind === 'tv_unit' && (
          <g>
            <rect x={x} y={y} width={w} height={d} rx={2} fill="#D6B58E" stroke={stroke} strokeWidth={1.1} />
            <rect x={x + w * 0.14} y={y + 3} width={w * 0.72} height={5} rx={1} fill="#0F172A" />
          </g>
        )}

        {item.kind === 'wc_bath' && (
          <g>
            <rect x={x + 2} y={y + 2} width={w * 0.42} height={d * 0.48} rx={2} fill="#DBEAFE" fillOpacity={0.6} stroke={stroke} strokeWidth={0.9} />
            <line x1={x + 2} y1={y + 2} x2={x + 2 + w * 0.42} y2={y + 2 + d * 0.48} stroke={stroke} strokeWidth={0.6} opacity={0.5} />
            <rect x={x + w - 18} y={y + 2} width={16} height={8} rx={1.5} fill="#FFFFFF" stroke={stroke} strokeWidth={0.9} />
            <ellipse cx={x + w - 10} cy={y + 17} rx={6.5} ry={8} fill="#FFFFFF" stroke={stroke} strokeWidth={0.9} />
            <rect x={x + 2} y={y + d - 16} width={22} height={14} rx={2} fill="#FFFFFF" stroke={stroke} strokeWidth={0.9} />
            <ellipse cx={x + 13} cy={y + d - 9} rx={6} ry={4} fill="#EFF6FF" stroke={stroke} strokeWidth={0.7} />
          </g>
        )}

        {item.kind === 'car' && (
          <g>
            <rect x={x} y={y} width={w} height={d} rx={10} fill="#E2E8F0" stroke={stroke} strokeWidth={1.3} />
            <rect x={x + 7} y={y + d * 0.24} width={w - 14} height={d * 0.44} rx={5} fill="#94A3B8" fillOpacity={0.55} stroke={stroke} strokeWidth={0.9} />
            <rect x={x - 3} y={y + d * 0.28} width={3} height={7} rx={1} fill={stroke} />
            <rect x={x + w} y={y + d * 0.28} width={3} height={7} rx={1} fill={stroke} />
          </g>
        )}

        {item.kind === 'pooja_mandap' && (
          <g>
            <rect x={x} y={y} width={w} height={d} rx={2} fill="#FEF3C7" stroke="#B45309" strokeWidth={1.2} />
            <circle cx={cx} cy={cy} r={Math.min(w, d) * 0.25} fill="#F59E0B" fillOpacity={0.7} />
          </g>
        )}

        {item.kind === 'plant' && (
          <g>
            <circle cx={cx} cy={cy} r={Math.min(w, d) * 0.42} fill="#BBF7D0" stroke="#15803D" strokeWidth={1.1} />
            <circle cx={cx} cy={cy} r={Math.min(w, d) * 0.16} fill={itemFill ?? '#15803D'} />
          </g>
        )}

        {item.kind === 'study_desk' && (
          <g>
            <rect x={x} y={y} width={w} height={d * 0.62} rx={2} fill={itemFill ?? '#D6B58E'} stroke={stroke} strokeWidth={1.1} />
            <rect x={x + w * 0.3} y={y + 4} width={w * 0.4} height={4} rx={1} fill="#0F172A" />
            <circle cx={cx} cy={y + d * 0.8} r={Math.min(w, d) * 0.22} fill="#E2E8F0" stroke={stroke} strokeWidth={0.9} />
          </g>
        )}

        {item.kind === 'center_table' && (
          <g>
            <rect x={x + 2} y={y + 2} width={w - 4} height={d - 4} rx={Math.min(w, d) * 0.35} fill={itemFill ?? '#F5F2EB'} stroke={stroke} strokeWidth={1.1} />
            <circle cx={cx} cy={cy} r={Math.min(w, d) * 0.18} fill="#D4AF6A" fillOpacity={0.65} />
          </g>
        )}

        {item.kind === 'swing_jhula' && (
          <g>
            <rect x={x + 2} y={y + 2} width={w - 4} height={d - 4} rx={6} fill={itemFill ?? '#EADBC8'} stroke="#9E7B3B" strokeWidth={1.2} />
            <line x1={x + 6} y1={y + 4} x2={x + 6} y2={y + d - 4} stroke="#8A6826" strokeWidth={1.1} />
            <line x1={x + w - 6} y1={y + 4} x2={x + w - 6} y2={y + d - 4} stroke="#8A6826" strokeWidth={1.1} />
          </g>
        )}

        {item.kind === 'bar_counter' && (
          <g>
            <rect x={x} y={y} width={w} height={d * 0.56} rx={2} fill={itemFill ?? '#F2EEE5'} stroke={stroke} strokeWidth={1.2} />
            {[0.28, 0.72].map((pos) => (
              <circle
                key={pos}
                cx={x + w * pos}
                cy={y + d * 0.82}
                r={Math.min(w, d) * 0.16}
                fill="#1E293B"
                stroke={stroke}
                strokeWidth={0.8}
              />
            ))}
          </g>
        )}

        {item.kind === 'bathtub_spa' && (
          <g>
            <rect x={x} y={y} width={w} height={d} rx={12} fill={itemFill ?? '#F8FAFC'} stroke={stroke} strokeWidth={1.2} />
            <rect x={x + 5} y={y + 5} width={w - 10} height={d - 10} rx={9} fill="#DBEAFE" fillOpacity={0.55} stroke="#60A5FA" strokeWidth={0.9} />
          </g>
        )}

        {item.kind === 'outdoor_seating' && (
          <g>
            <rect x={x} y={y + d * 0.25} width={w * 0.3} height={d * 0.5} rx={3} fill={itemFill ?? '#D6B58E'} stroke={stroke} strokeWidth={1} />
            <circle cx={cx} cy={cy} r={Math.min(w, d) * 0.2} fill="#FAF8F3" stroke={stroke} strokeWidth={1} />
            <rect x={x + w * 0.7} y={y + d * 0.25} width={w * 0.3} height={d * 0.5} rx={3} fill={itemFill ?? '#D6B58E'} stroke={stroke} strokeWidth={1} />
          </g>
        )}
      </g>
    );
  };

  return (
    <div className="flex h-full min-h-0 flex-col bg-[#F5F4F0]">
      {/* Hidden blueprint / hand-sketch upload input */}
      <input
        ref={traceInputRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={handleTraceUpload}
      />

      {/* SmartDraw-Style Single-Row CAD Top Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E4DFD4] bg-white px-2.5 py-1.5">
        <div className="flex items-center gap-1 text-xs text-[#4A4842] shrink-0">
          <button
            type="button"
            onClick={() => setShowDimensions((v) => !v)}
            className={`rounded-md border px-2 py-1 text-[11px] font-medium transition-colors ${
              showDimensions
                ? 'border-[#141518] bg-[#141518] text-white'
                : 'border-[#D8D2C5] bg-white text-[#4A4842] hover:border-[#9E7B3B]'
            }`}
          >
            {lang === 'hi' ? 'माप' : 'Dims'}
          </button>
          <button
            type="button"
            onClick={() => setShowFurniture((v) => !v)}
            className={`rounded-md border px-2 py-1 text-[11px] font-medium transition-colors ${
              showFurniture
                ? 'border-[#D8D2C5] bg-[#F3EFE6] text-[#141518]'
                : 'border-[#D8D2C5] bg-white text-[#64625B] hover:border-[#9E7B3B]'
            }`}
          >
            {lang === 'hi' ? 'फर्नीचर' : 'Items'}
          </button>
          <button
            type="button"
            onClick={() => setShowVastu((v) => !v)}
            className={`inline-flex items-center gap-1 rounded-md border px-2 py-1 text-[11px] font-medium transition-colors ${
              showVastu
                ? 'border-[#9E7B3B] bg-[#FAF5EB] text-[#141518]'
                : 'border-[#D8D2C5] bg-white text-[#4A4842] hover:border-[#9E7B3B]'
            }`}
          >
            <Compass className="h-3 w-3 text-[#8A6826]" />
            <span>{lang === 'hi' ? 'वास्तु' : 'Vastu'}</span>
          </button>

          <button
            type="button"
            onClick={() => setSnapEnabled((v) => !v)}
            title={lang === 'hi' ? 'ग्रिड और दीवार स्नैप चालू/बंद' : 'Toggle Grid & Wall Snap'}
            className={`inline-flex items-center gap-1 rounded-md border px-2 py-1 text-[11px] font-medium transition-colors ${
              snapEnabled
                ? 'border-[#2563EB]/40 bg-[#EFF6FF] text-[#1D4ED8]'
                : 'border-[#D8D2C5] bg-white text-[#64625B] hover:border-[#9E7B3B]'
            }`}
          >
            <Magnet className="h-3 w-3" />
            <span className="hidden sm:inline">{lang === 'hi' ? 'स्नैप' : 'Snap'}</span>
          </button>

          <button
            type="button"
            onClick={() => setUnit((u) => (u === 'ft' ? 'm' : 'ft'))}
            title="Switch units between Feet/Inches and Meters"
            className="rounded-md border border-[#D8D2C5] bg-white px-2 py-1 font-mono text-[10.5px] font-semibold text-[#141518] hover:border-[#9E7B3B]"
          >
            {unit === 'ft' ? "ft' in\"" : 'm'}
          </button>

          {!traceImageUrl ? (
            <button
              type="button"
              onClick={() => traceInputRef.current?.click()}
              title={lang === 'hi' ? 'पुराना नक्शा या स्केच अपलोड करके ट्रेस करें' : 'Upload blueprint or hand-sketch to trace underneath'}
              className="inline-flex items-center gap-1 rounded-md border border-[#D8D2C5] bg-white px-2 py-1 text-[11px] font-medium text-[#141518] hover:border-[#9E7B3B]"
            >
              <ImagePlus className="h-3 w-3 text-[#8A6826]" />
              <span className="hidden md:inline">{lang === 'hi' ? 'ट्रेस' : 'Trace'}</span>
            </button>
          ) : (
            <div className="inline-flex items-center gap-1.5 rounded-md border border-[#2563EB]/40 bg-[#EFF6FF] px-2 py-1 text-[11px] font-medium text-[#1E3A8A]">
              <input
                type="range"
                min={0.15}
                max={0.85}
                step={0.05}
                value={traceOpacity}
                onChange={(e) => setTraceOpacity(Number(e.target.value))}
                aria-label="Trace opacity"
                className="h-1.5 w-14 accent-[#2563EB]"
              />
              <span className="font-mono text-[10px] tabular-nums">{Math.round(traceOpacity * 100)}%</span>
              <button
                type="button"
                onClick={clearTraceImage}
                title={lang === 'hi' ? 'ट्रेस हटाएं' : 'Clear trace'}
                className="rounded p-0.5 hover:bg-blue-200/70"
              >
                <X className="h-3 w-3" />
              </button>
            </div>
          )}

          {diagnostics.issues.length > 0 && (
            <div className="relative">
              <button
                type="button"
                onClick={() => setShowIssuesPanel((v) => !v)}
                className={`inline-flex items-center gap-1 rounded-md border px-2 py-1 text-[11px] font-semibold transition-colors ${
                  diagnostics.overlaps.length > 0
                    ? 'border-rose-300 bg-rose-50 text-rose-700 hover:bg-rose-100'
                    : 'border-amber-300 bg-amber-50 text-amber-800 hover:bg-amber-100'
                }`}
              >
                <AlertTriangle className="h-3 w-3" />
                <span>
                  {diagnostics.issues.length} {lang === 'hi' ? 'गलती' : diagnostics.issues.length === 1 ? 'issue' : 'issues'}
                </span>
              </button>
              {showIssuesPanel && (
                <div className="absolute left-0 top-8 z-30 w-72 rounded-xl border border-[#E4DFD4] bg-white p-3 shadow-xl space-y-2">
                  <div className="flex items-center justify-between text-[11px] font-bold text-[#141518]">
                    <span>{lang === 'hi' ? 'नक्शे की जांच (Mistake Check)' : 'Plan Check'}</span>
                    <button
                      type="button"
                      onClick={() => setShowIssuesPanel(false)}
                      className="text-[#64625B] hover:text-[#141518]"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  </div>
                  <ul className="space-y-1.5 text-[11px]">
                    {diagnostics.issues.slice(0, 6).map((iss) => (
                      <li
                        key={iss.id}
                        className={`rounded-md px-2 py-1 ${
                          iss.severity === 'error'
                            ? 'bg-rose-50 text-rose-800'
                            : 'bg-amber-50 text-amber-800'
                        }`}
                      >
                        {lang === 'hi' ? iss.labelHi : iss.labelEn}
                      </li>
                    ))}
                  </ul>
                  {onAutoFixPlan && (
                    <button
                      type="button"
                      onClick={() => {
                        onAutoFixPlan();
                        setShowIssuesPanel(false);
                      }}
                      className="w-full rounded-lg bg-[#141518] py-1.5 text-[11px] font-semibold text-white hover:bg-[#9E7B3B]"
                    >
                      {lang === 'hi' ? '1-क्लिक में सही लेआउट बनाएं' : 'Auto-Fix Layout'}
                    </button>
                  )}
                </div>
              )}
            </div>
          )}
        </div>

        <div className="flex items-center gap-1.5">
          <div className="inline-flex items-center rounded-md border border-[#D8D2C5] bg-white">
            <button
              type="button"
              onClick={() => setZoomPct((z) => Math.max(50, z - 15))}
              className="px-1.5 py-1 text-[#4A4842] hover:text-[#141518]"
              title="Zoom out"
            >
              <ZoomOut className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={resetView}
              className="px-1.5 font-mono text-[10px] tabular-nums text-[#141518] hover:text-[#9E7B3B]"
              title="Reset zoom & pan (F)"
            >
              {zoomPct}%
            </button>
            <button
              type="button"
              onClick={() => setZoomPct((z) => Math.min(300, z + 15))}
              className="px-1.5 py-1 text-[#4A4842] hover:text-[#141518]"
              title="Zoom in"
            >
              <ZoomIn className="h-3.5 w-3.5" />
            </button>
          </div>

          <button
            type="button"
            onClick={resetView}
            title={lang === 'hi' ? 'स्क्रीन पर फिट करें (F)' : 'Fit to Screen (F)'}
            className="inline-flex items-center rounded-md border border-[#D8D2C5] bg-white p-1.5 text-[#141518] hover:border-[#9E7B3B]"
          >
            <Maximize2 className="h-3.5 w-3.5" />
          </button>

          {onShareWhatsApp && (
            <button
              type="button"
              onClick={() => {
                onShareWhatsApp();
                setShareCopied(true);
                window.setTimeout(() => setShareCopied(false), 2000);
              }}
              title={lang === 'hi' ? 'WhatsApp समरी कॉपी करें' : 'Copy plan brief for WhatsApp'}
              className="inline-flex items-center gap-1 rounded-md border border-[#D8D2C5] bg-white px-2 py-1 text-[11px] font-medium text-[#141518] hover:border-[#9E7B3B]"
            >
              {shareCopied ? (
                <Check className="h-3.5 w-3.5 text-emerald-600" />
              ) : (
                <Share2 className="h-3.5 w-3.5 text-[#8A6826]" />
              )}
              <span className="hidden sm:inline">
                {shareCopied ? (lang === 'hi' ? 'कॉपी!' : 'Copied') : lang === 'hi' ? 'शेयर' : 'Share'}
              </span>
            </button>
          )}

          <button
            type="button"
            onClick={() => setShowBlueprintSheet(true)}
            className="inline-flex items-center gap-1 rounded-md bg-[#141518] px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-[#9E7B3B] transition-colors"
          >
            <FileText className="h-3.5 w-3.5" />
            <span>{lang === 'hi' ? 'प्रिंट शीट' : 'Print Sheet'}</span>
          </button>

          <button
            type="button"
            onClick={handleExportSvg}
            title={lang === 'hi' ? 'SVG डाउनलोड करें' : 'Export SVG'}
            className="inline-flex items-center rounded-md border border-[#D8D2C5] bg-white p-1.5 text-[#141518] hover:bg-[#FAF8F3]"
          >
            <Download className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      {/* Contextual Selection Bar — Shown ONLY when something is selected */}
      {(selectedFurn || selectedRoomObj || selectedDoor || selectedWin) && (
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#D4AF6A]/60 bg-[#FAF5EB] px-3 py-1.5 text-[11px]">
          <div className="flex flex-wrap items-center gap-2">
            {selectedRoomObj && editingRoomName ? (
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  const trimmed = editNameVal.trim();
                  if (trimmed) {
                    onBeginDragGesture?.();
                    onUpdateRoom({
                      ...selectedRoomObj,
                      name: lang === 'hi' ? selectedRoomObj.name : trimmed,
                      nameHi: lang === 'hi' ? trimmed : selectedRoomObj.nameHi,
                    });
                  }
                  setEditingRoomName(false);
                }}
                className="inline-flex items-center gap-1"
              >
                <input
                  type="text"
                  autoFocus
                  value={editNameVal}
                  onChange={(e) => setEditNameVal(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Escape') setEditingRoomName(false);
                  }}
                  className="w-32 rounded border border-[#9E7B3B] bg-white px-1.5 py-0.5 text-[11px] font-semibold text-[#141518]"
                />
                <button
                  type="submit"
                  className="rounded bg-[#141518] px-1.5 py-0.5 text-[10px] font-semibold text-white"
                >
                  OK
                </button>
              </form>
            ) : (
              <button
                type="button"
                disabled={!selectedRoomObj}
                onClick={() => {
                  if (!selectedRoomObj) return;
                  setEditNameVal(lang === 'hi' ? selectedRoomObj.nameHi : selectedRoomObj.name);
                  setEditingRoomName(true);
                }}
                title={selectedRoomObj ? 'Click to rename room' : undefined}
                className={`font-semibold text-[#141518] ${selectedRoomObj ? 'hover:text-[#9E7B3B] hover:underline' : ''}`}
              >
                {selectedFurn
                  ? selectedFurn.label
                  : selectedRoomObj
                  ? lang === 'hi'
                    ? selectedRoomObj.nameHi
                    : selectedRoomObj.name
                  : selectedDoor
                  ? lang === 'hi'
                    ? 'दरवाज़ा'
                    : 'Door'
                  : lang === 'hi'
                  ? 'खिड़की'
                  : 'Window'}
              </button>
            )}

            {(selectedFurn || selectedRoomObj) && !editingSize && (
              <button
                type="button"
                onClick={() => {
                  const obj = selectedFurn ?? selectedRoomObj!;
                  openSizeEditor(obj.widthFt, obj.depthFt);
                }}
                title={lang === 'hi' ? 'सीधे साइज लिखकर बदलें' : 'Click to type exact width × depth'}
                className="inline-flex items-center gap-1 rounded-md border border-[#2563EB]/40 bg-white px-2 py-0.5 font-mono text-[11px] font-semibold tabular-nums text-[#1D4ED8] hover:border-[#2563EB]"
              >
                <Pencil className="h-2.5 w-2.5" />
                {formatLength((selectedFurn ?? selectedRoomObj)!.widthFt, unit)} × {formatLength((selectedFurn ?? selectedRoomObj)!.depthFt, unit)}
              </button>
            )}

            {(selectedFurn || selectedRoomObj) && editingSize && (
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  applyExactSize();
                }}
                className="inline-flex items-center gap-1"
              >
                <input
                  type="number"
                  step="0.5"
                  min={selectedFurn ? 1.2 : 4}
                  max={plan.plotWidthFt}
                  value={editW}
                  autoFocus
                  onChange={(e) => setEditW(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Escape') setEditingSize(false);
                  }}
                  aria-label="Width in feet"
                  className="w-14 rounded border border-[#2563EB] bg-white px-1.5 py-0.5 font-mono text-[11px] tabular-nums text-[#141518]"
                />
                <span className="text-[#64625B]">×</span>
                <input
                  type="number"
                  step="0.5"
                  min={selectedFurn ? 1.2 : 4}
                  max={plan.plotDepthFt}
                  value={editD}
                  onChange={(e) => setEditD(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Escape') setEditingSize(false);
                  }}
                  aria-label="Depth in feet"
                  className="w-14 rounded border border-[#2563EB] bg-white px-1.5 py-0.5 font-mono text-[11px] tabular-nums text-[#141518]"
                />
                <span className="text-[10px] text-[#64625B]">ft</span>
                <button
                  type="submit"
                  className="rounded bg-[#2563EB] px-2 py-0.5 text-[10px] font-semibold text-white hover:bg-[#1D4ED8]"
                >
                  {lang === 'hi' ? 'सेट' : 'Set'}
                </button>
              </form>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-1">
            {selectedFurn && (
              <>
                <button
                  type="button"
                  onClick={() => {
                    onBeginDragGesture?.();
                    onUpdateFurniture({
                      ...selectedFurn,
                      rotationDeg: (selectedFurn.rotationDeg + 90) % 360,
                    });
                  }}
                  className="inline-flex items-center gap-1 rounded border border-[#D4AF6A] bg-white px-2 py-0.5 text-[11px] font-medium text-[#141518] hover:bg-[#F3E9D4]"
                >
                  <RotateCw className="h-3 w-3 text-[#8A6826]" />
                  90°
                </button>
                {onDuplicateFurniture && (
                  <button
                    type="button"
                    onClick={() => {
                      onBeginDragGesture?.();
                      onDuplicateFurniture(selectedFurn);
                    }}
                    className="inline-flex items-center gap-1 rounded border border-[#D8D2C5] bg-white px-2 py-0.5 text-[11px] font-medium text-[#141518] hover:border-[#9E7B3B]"
                  >
                    <Copy className="h-3 w-3 text-[#8A6826]" />
                    {lang === 'hi' ? 'कॉपी' : 'Copy'}
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => {
                    onBeginDragGesture?.();
                    onDeleteFurniture(selectedFurn.id);
                    onSelectFurniture(null);
                  }}
                  className="inline-flex items-center gap-1 rounded border border-red-200 bg-red-50 px-2 py-0.5 text-[11px] font-medium text-red-700 hover:bg-red-100"
                >
                  <Trash2 className="h-3 w-3" />
                </button>
              </>
            )}

            {!selectedFurn && !selectedDoor && !selectedWin && selectedRoomObj && (
              <>
                <button
                  type="button"
                  onClick={() => {
                    onBeginDragGesture?.();
                    const swappedW = Math.min(plan.plotWidthFt - selectedRoomObj.xFt, selectedRoomObj.depthFt);
                    const swappedD = Math.min(plan.plotDepthFt - selectedRoomObj.yFt, selectedRoomObj.widthFt);
                    onUpdateRoom({
                      ...selectedRoomObj,
                      widthFt: Math.max(4, snapHalf(swappedW)),
                      depthFt: Math.max(4, snapHalf(swappedD)),
                    });
                  }}
                  className="inline-flex items-center gap-1 rounded border border-[#D4AF6A] bg-white px-2 py-0.5 text-[11px] font-medium text-[#141518] hover:bg-[#F3E9D4]"
                >
                  <RotateCw className="h-3 w-3 text-[#8A6826]" />
                  {lang === 'hi' ? 'घुमाएं' : 'Swap W×D'}
                </button>
                {onDeleteRoom && plan.rooms.length > 1 && (
                  <button
                    type="button"
                    onClick={() => onDeleteRoom(selectedRoomObj.id)}
                    title="Delete room (Del)"
                    className="inline-flex items-center gap-1 rounded border border-red-200 bg-red-50 px-2 py-0.5 text-[11px] font-medium text-red-700 hover:bg-red-100"
                  >
                    <Trash2 className="h-3 w-3" />
                    <span className="hidden sm:inline">{lang === 'hi' ? 'हटाएं' : 'Delete'}</span>
                  </button>
                )}
              </>
            )}

            {selectedDoor && (
              <>
                <button
                  type="button"
                  onClick={() => {
                    onBeginDragGesture?.();
                    onUpdateDoor({
                      ...selectedDoor,
                      swingSide: (selectedDoor.swingSide ?? 1) === 1 ? -1 : 1,
                    });
                  }}
                  title="Flip door swing inside/outside"
                  className="inline-flex items-center gap-1 rounded border border-[#D4AF6A] bg-white px-2 py-0.5 text-[11px] font-medium text-[#141518] hover:bg-[#F3E9D4]"
                >
                  <FlipVertical2 className="h-3 w-3 text-[#8A6826]" />
                  {lang === 'hi' ? 'स्विंग' : 'Swing'}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onBeginDragGesture?.();
                    onUpdateDoor({
                      ...selectedDoor,
                      hingeEnd: (selectedDoor.hingeEnd ?? 'start') === 'start' ? 'end' : 'start',
                    });
                  }}
                  title="Flip hinge left/right"
                  className="inline-flex items-center gap-1 rounded border border-[#D4AF6A] bg-white px-2 py-0.5 text-[11px] font-medium text-[#141518] hover:bg-[#F3E9D4]"
                >
                  <FlipHorizontal className="h-3 w-3 text-[#8A6826]" />
                  {lang === 'hi' ? 'कब्ज़ा' : 'Hinge'}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onBeginDragGesture?.();
                    onUpdateDoor({
                      ...selectedDoor,
                      orientation: selectedDoor.orientation === 'h' ? 'v' : 'h',
                    });
                  }}
                  className="inline-flex items-center gap-1 rounded border border-[#D8D2C5] bg-white px-2 py-0.5 text-[11px] font-medium text-[#141518]"
                >
                  H/V
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onBeginDragGesture?.();
                    onUpdateDoor({
                      ...selectedDoor,
                      widthFt: selectedDoor.widthFt >= 4.0 ? 2.5 : snapHalf(selectedDoor.widthFt + 0.5),
                    });
                  }}
                  className="inline-flex items-center gap-1 rounded border border-[#D8D2C5] bg-white px-2 py-0.5 font-mono text-[11px] tabular-nums text-[#141518]"
                >
                  <ArrowLeftRight className="h-3 w-3 text-[#8A6826]" />
                  {formatLengthCompact(selectedDoor.widthFt, unit)}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onBeginDragGesture?.();
                    onDeleteDoor(selectedDoor.id);
                    onSelectOpening(null);
                  }}
                  className="inline-flex items-center rounded border border-red-200 bg-red-50 px-1.5 py-0.5 text-red-700"
                >
                  <Trash2 className="h-3 w-3" />
                </button>
              </>
            )}

            {selectedWin && (
              <>
                <button
                  type="button"
                  onClick={() => {
                    onBeginDragGesture?.();
                    onUpdateWindow({
                      ...selectedWin,
                      orientation: selectedWin.orientation === 'h' ? 'v' : 'h',
                    });
                  }}
                  className="inline-flex items-center gap-1 rounded border border-[#D4AF6A] bg-white px-2 py-0.5 text-[11px] font-medium text-[#141518]"
                >
                  <FlipHorizontal className="h-3 w-3 text-[#8A6826]" />
                  H/V
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onBeginDragGesture?.();
                    onUpdateWindow({
                      ...selectedWin,
                      widthFt: selectedWin.widthFt >= 6.0 ? 2.5 : snapHalf(selectedWin.widthFt + 0.5),
                    });
                  }}
                  className="inline-flex items-center gap-1 rounded border border-[#D8D2C5] bg-white px-2 py-0.5 font-mono text-[11px] tabular-nums text-[#141518]"
                >
                  <ArrowLeftRight className="h-3 w-3 text-[#8A6826]" />
                  {formatLengthCompact(selectedWin.widthFt, unit)}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onBeginDragGesture?.();
                    onDeleteWindow(selectedWin.id);
                    onSelectOpening(null);
                  }}
                  className="inline-flex items-center rounded border border-red-200 bg-red-50 px-1.5 py-0.5 text-red-700"
                >
                  <Trash2 className="h-3 w-3" />
                </button>
              </>
            )}

            <button
              type="button"
              onClick={() => {
                onSelectRoom(null);
                onSelectFurniture(null);
                onSelectOpening(null);
              }}
              className="rounded p-0.5 text-[#64625B] hover:text-[#141518]"
              aria-label="Close selection bar"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      )}

      {/* Main Interactive CAD Canvas Region (Tool Rail + Rulers + Infinite Pan/Zoom Sheet) */}
      <div
        ref={viewportRef}
        onPointerDown={handleCanvasPointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
        onDragOver={(e) => {
          e.preventDefault();
          e.dataTransfer.dropEffect = 'copy';
          if (!dragOverCanvas) setDragOverCanvas(true);
        }}
        onDragLeave={() => setDragOverCanvas(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDragOverCanvas(false);
          if (!onDropAssetAt) return;
          const world = clientToWorldFt(e.clientX, e.clientY);
          const xFt = snapHalf(world.xFt);
          const yFt = snapHalf(world.yFt);
          const rawData =
            e.dataTransfer.getData('application/gharsutra-asset') ||
            e.dataTransfer.getData('text/plain') ||
            '';
          onDropAssetAt(xFt, yFt, rawData);
        }}
        className={`relative flex-1 min-h-0 overflow-hidden select-none touch-none transition-colors ${
          dragOverCanvas
            ? 'bg-[#FAF5EB] ring-2 ring-inset ring-[#9E7B3B]'
            : isAssetDragging
            ? 'bg-[#F5F4F0] ring-2 ring-inset ring-dashed ring-[#D4AF6A]'
            : 'bg-[#F1EFEA]'
        }`}
      >
        {/* SmartDraw / Planner 5D Floating Left CAD Tool Rail */}
        <div
          className="absolute left-3 top-3 z-20 flex flex-col gap-1 rounded-xl border border-[#DDD7CB] bg-white/95 p-1 shadow-md backdrop-blur"
          onPointerDown={(e) => e.stopPropagation()}
        >
          {(
            [
              { id: 'select', icon: MousePointer2, label: lang === 'hi' ? 'चुनें / मूव (V)' : 'Select & Move (V)' },
              { id: 'draw_room', icon: Square, label: lang === 'hi' ? 'नया कमरा बनाएं (R)' : 'Draw Room (R)' },
              { id: 'door', icon: DoorOpen, label: lang === 'hi' ? 'दीवार पर दरवाज़ा (D)' : 'Place Door on Wall (D)' },
              { id: 'window', icon: SquareSplitHorizontal, label: lang === 'hi' ? 'दीवार पर खिड़की (W)' : 'Place Window on Wall (W)' },
              { id: 'measure', icon: Ruler, label: lang === 'hi' ? 'दूरी मापें (M)' : 'Tape Measure (M)' },
              { id: 'pan', icon: Hand, label: lang === 'hi' ? 'पेज खिसकाएं (H / Space)' : 'Pan Canvas (H / Space)' },
            ] as const
          ).map(({ id, icon: Icon, label }) => {
            const active = id === 'pan' ? effectivePanMode : tool === id && !spacePressed;
            return (
              <button
                key={id}
                type="button"
                title={label}
                aria-label={label}
                onClick={() => setTool(id)}
                className={`flex h-9 w-9 items-center justify-center rounded-lg transition-colors ${
                  active
                    ? 'bg-[#141518] text-[#D4AF6A] shadow-sm'
                    : 'text-[#4A4842] hover:bg-[#F3EFE6] hover:text-[#141518]'
                }`}
              >
                <Icon className="h-4 w-4" />
              </button>
            );
          })}
        </div>

        {/* Inline Room Type Picker after Dragging a New Room */}
        {pendingRoomBox && onCreateRoomAt && (
          <div
            className="absolute left-1/2 top-4 z-30 w-[310px] -translate-x-1/2 rounded-xl border border-[#9E7B3B] bg-white p-3 shadow-xl"
            onPointerDown={(e) => e.stopPropagation()}
          >
            <div className="mb-2 flex items-center justify-between">
              <div className="text-xs font-bold text-[#141518]">
                {lang === 'hi' ? 'कमरे का नाम चुनें' : 'Choose Room Type'}
                <span className="ml-1.5 font-mono text-[10px] font-medium text-[#2563EB]">
                  {formatLength(pendingRoomBox.widthFt, unit)} × {formatLength(pendingRoomBox.depthFt, unit)}
                </span>
              </div>
              <button
                type="button"
                onClick={() => setPendingRoomBox(null)}
                className="text-[#64625B] hover:text-[#141518]"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
            <div className="grid grid-cols-3 gap-1.5">
              {DRAW_ROOM_PRESETS.map((preset) => (
                <button
                  key={preset.type}
                  type="button"
                  onClick={() => {
                    onCreateRoomAt({
                      ...pendingRoomBox,
                      type: preset.type,
                      name: preset.name,
                      nameHi: preset.nameHi,
                    });
                    setPendingRoomBox(null);
                    setTool('select');
                  }}
                  className="rounded-lg border border-[#E4DFD4] bg-[#FAF8F3] px-2 py-1.5 text-[11px] font-semibold text-[#141518] hover:border-[#9E7B3B] hover:bg-[#FAF5EB]"
                >
                  {lang === 'hi' ? preset.nameHi : preset.name}
                </button>
              ))}
            </div>
          </div>
        )}

        {(isAssetDragging || dragOverCanvas) && (
          <div className="pointer-events-none absolute left-1/2 top-3 z-20 -translate-x-1/2 rounded-lg bg-[#141518]/90 px-3 py-1 text-[11px] font-semibold text-[#D4AF6A] shadow">
            {lang === 'hi'
              ? 'यहाँ नक्शे पर छोड़ें — तुरंत सेट हो जाएगा'
              : 'Drop anywhere on the 2D floor plan to place'}
          </div>
        )}

        {/* Pan + Zoom Drawing Stage */}
        <div
          className={`flex h-full w-full items-center justify-center ${
            effectivePanMode
              ? isPanning
                ? 'cursor-grabbing'
                : 'cursor-grab'
              : tool === 'draw_room' || tool === 'measure'
              ? 'cursor-crosshair'
              : tool === 'door' || tool === 'window'
              ? 'cursor-cell'
              : 'cursor-default'
          }`}
        >
          <svg
            ref={svgRef}
            viewBox={`0 0 ${svgWidth} ${svgHeight}`}
            style={{
              transform: `translate(${panOffset.x}px, ${panOffset.y}px) scale(${zoomPct / 100})`,
              transformOrigin: 'center center',
            }}
            className="block h-auto max-h-[82vh] w-auto max-w-[94%] select-none touch-none drop-shadow-sm"
            onClick={() => {
              if (tool !== 'select') return;
              onSelectRoom(null);
              onSelectFurniture(null);
              onSelectOpening(null);
            }}
          >
            <defs>
              <pattern id="cad-grid" width={PX_PER_FT} height={PX_PER_FT} patternUnits="userSpaceOnUse">
                <path
                  d={`M ${PX_PER_FT} 0 L 0 0 0 ${PX_PER_FT}`}
                  fill="none"
                  stroke="#E5E1D8"
                  strokeWidth="0.6"
                />
              </pattern>
              <pattern id="pat-wood" width="24" height="10" patternUnits="userSpaceOnUse">
                <rect width="24" height="10" fill="#F5EBDC" />
                <line x1="0" y1="5" x2="24" y2="5" stroke="#E5D5BE" strokeWidth="1" />
                <line x1="12" y1="0" x2="12" y2="5" stroke="#E5D5BE" strokeWidth="0.8" />
              </pattern>
              <pattern id="pat-marble" width="24" height="24" patternUnits="userSpaceOnUse">
                <rect width="24" height="24" fill="#FAF9F5" />
                <path d="M 0 12 Q 12 8 24 14" fill="none" stroke="#E2E8F0" strokeWidth="1" />
              </pattern>
              <pattern id="pat-tile" width="19" height="19" patternUnits="userSpaceOnUse">
                <rect width="19" height="19" fill="#FFFFFF" />
                <rect width="19" height="19" fill="none" stroke="#E2E8F0" strokeWidth="0.7" />
              </pattern>
              <pattern id="pat-bath" width="12" height="12" patternUnits="userSpaceOnUse">
                <rect width="12" height="12" fill="#EFF6FF" />
                <rect width="12" height="12" fill="none" stroke="#DBEAFE" strokeWidth="0.7" />
              </pattern>
              <pattern id="pat-stone" width="16" height="16" patternUnits="userSpaceOnUse">
                <rect width="16" height="16" fill="#E2E8F0" />
                <rect width="16" height="16" fill="none" stroke="#CBD5E1" strokeWidth="0.7" />
              </pattern>
              <pattern id="pat-overlap" width="10" height="10" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
                <rect width="10" height="10" fill="rgba(225, 29, 72, 0.22)" />
                <line x1="0" y1="0" x2="0" y2="10" stroke="#E11D48" strokeWidth="2.4" />
              </pattern>
            </defs>

            {/* Architectural Grid Sheet */}
            <rect x={0} y={0} width={svgWidth} height={svgHeight} fill="url(#cad-grid)" />

            {/* True Directional Compass Rose Rotated Relative to Plot Facing */}
            <g transform={`translate(${svgWidth - 34}, 32)`} pointerEvents="none">
              <circle cx={0} cy={0} r={16} fill="#FFFFFF" stroke="#9E7B3B" strokeWidth={1.2} />
              <g transform={`rotate(${northDeg})`}>
                <polygon points="0,-12 3.8,2 0,0 -3.8,2" fill="#141518" />
                <polygon points="0,12 3,-1 0,1 -3,-1" fill="#CBD5E1" />
                <text x={0} y={-14} textAnchor="middle" fontSize="7.5" fontWeight="800" fill="#9E7B3B">
                  N
                </text>
              </g>
            </g>

            {/* Cardinal Edge Markers */}
            <g pointerEvents="none" fontFamily="JetBrains Mono, monospace" fontSize="8" fontWeight="700" fill="#8A6826">
              <text x={padX + plotPxW + 10} y={padTop + plotPxD / 2} textAnchor="middle">
                {edges.right}
              </text>
              <text x={padX - 36} y={padTop + plotPxD / 2} textAnchor="middle">
                {edges.left}
              </text>
              <text x={padX + plotPxW / 2} y={padTop + plotPxD + 11} textAnchor="middle">
                {edges.bottom}
              </text>
            </g>

            {/* Outer Plot Compound & Setback Lawn */}
            <rect
              x={padX}
              y={padTop}
              width={plotPxW}
              height={plotPxD}
              fill={traceImageUrl ? '#FFFFFF' : '#E7F0E4'}
              stroke="#475569"
              strokeWidth={2}
              strokeDasharray="7 3"
            />

            {/* Optional Uploaded Blueprint / Hand-Sketch Trace Layer */}
            {traceImageUrl && (
              <image
                href={traceImageUrl}
                x={padX}
                y={padTop}
                width={plotPxW}
                height={plotPxD}
                preserveAspectRatio="xMidYMid meet"
                opacity={traceOpacity}
                pointerEvents="none"
              />
            )}

            {/* Municipal Setback / Buildable Margin Boundary */}
            {hasSetback && (
              <g pointerEvents="none">
                <rect
                  x={padX + setback.left * PX_PER_FT}
                  y={padTop + setback.front * PX_PER_FT}
                  width={Math.max(0, (plan.plotWidthFt - setback.left - setback.right) * PX_PER_FT)}
                  height={Math.max(0, (plan.plotDepthFt - setback.front - setback.rear) * PX_PER_FT)}
                  fill="none"
                  stroke="#059669"
                  strokeWidth={1.6}
                  strokeDasharray="6 3"
                />
                {setback.front > 0 && (
                  <text
                    x={padX + plotPxW / 2}
                    y={padTop + Math.max(10, setback.front * PX_PER_FT - 3)}
                    textAnchor="middle"
                    fontSize="7"
                    fontWeight="700"
                    fontFamily="JetBrains Mono, monospace"
                    fill="#047857"
                  >
                    SETBACK F:{setback.front}&apos; B:{setback.rear}&apos; L:{setback.left}&apos; R:{setback.right}&apos;
                  </text>
                )}
              </g>
            )}

            {/* Approach Road Indicator at Plot Front */}
            <g pointerEvents="none">
              <rect x={padX - 10} y={14} width={plotPxW + 20} height={24} rx={3} fill="#E2E8F0" />
              <line
                x1={padX}
                y1={26}
                x2={padX + plotPxW}
                y2={26}
                stroke="#94A3B8"
                strokeWidth={1.2}
                strokeDasharray="8 6"
              />
              <text
                x={padX + plotPxW / 2}
                y={29}
                textAnchor="middle"
                fontSize="8.5"
                fontWeight="700"
                fontFamily="JetBrains Mono, monospace"
                fill="#1E293B"
              >
                {plan.facingDirection.toUpperCase()} ENTRY ROAD · {plan.plotWidthFt}&apos;-0&quot; WIDE
              </text>
            </g>

            {/* Overall CAD Dimension Chains + Architectural Scale Rulers */}
            {showDimensions && (
              <g pointerEvents="none">
                {/* Top 5-ft scale ticks */}
                {Array.from({ length: Math.floor(plan.plotWidthFt / 5) + 1 }).map((_, idx) => {
                  const ftVal = idx * 5;
                  const tx = padX + ftVal * PX_PER_FT;
                  return (
                    <g key={`rx-${ftVal}`}>
                      <line x1={tx} y1={padTop - 8} x2={tx} y2={padTop - 2} stroke="#94A3B8" strokeWidth={0.9} />
                      {ftVal > 0 && ftVal < plan.plotWidthFt && (
                        <text x={tx} y={padTop - 9.5} textAnchor="middle" fontSize="6.8" fontFamily="JetBrains Mono, monospace" fill="#64748B">
                          {formatLengthCompact(ftVal, unit)}
                        </text>
                      )}
                    </g>
                  );
                })}
                {/* Left 5-ft scale ticks */}
                {Array.from({ length: Math.floor(plan.plotDepthFt / 5) + 1 }).map((_, idx) => {
                  const ftVal = idx * 5;
                  const ty = padTop + ftVal * PX_PER_FT;
                  return (
                    <g key={`ry-${ftVal}`}>
                      <line x1={padX - 8} y1={ty} x2={padX - 2} y2={ty} stroke="#94A3B8" strokeWidth={0.9} />
                      {ftVal > 0 && ftVal < plan.plotDepthFt && (
                        <text x={padX - 10} y={ty + 2.2} textAnchor="end" fontSize="6.8" fontFamily="JetBrains Mono, monospace" fill="#64748B">
                          {formatLengthCompact(ftVal, unit)}
                        </text>
                      )}
                    </g>
                  );
                })}

                <line x1={padX} y1={padTop - 22} x2={padX + plotPxW} y2={padTop - 22} stroke="#141518" strokeWidth={1} />
                <line x1={padX} y1={padTop - 27} x2={padX} y2={padTop - 17} stroke="#141518" strokeWidth={1.2} />
                <line x1={padX + plotPxW} y1={padTop - 27} x2={padX + plotPxW} y2={padTop - 17} stroke="#141518" strokeWidth={1.2} />
                <rect x={padX + plotPxW / 2 - 30} y={padTop - 29} width={60} height={14} fill="#FAFAF8" />
                <text
                  x={padX + plotPxW / 2}
                  y={padTop - 19}
                  textAnchor="middle"
                  fontSize="10"
                  fontWeight="700"
                  fontFamily="JetBrains Mono, monospace"
                  fill="#141518"
                >
                  {formatLength(plan.plotWidthFt, unit)}
                </text>

                <line x1={padX - 28} y1={padTop} x2={padX - 28} y2={padTop + plotPxD} stroke="#141518" strokeWidth={1} />
                <line x1={padX - 33} y1={padTop} x2={padX - 23} y2={padTop} stroke="#141518" strokeWidth={1.2} />
                <line x1={padX - 33} y1={padTop + plotPxD} x2={padX - 23} y2={padTop + plotPxD} stroke="#141518" strokeWidth={1.2} />
                <text
                  x={padX - 36}
                  y={padTop + plotPxD / 2}
                  textAnchor="middle"
                  fontSize="10"
                  fontWeight="700"
                  fontFamily="JetBrains Mono, monospace"
                  fill="#141518"
                  transform={`rotate(-90 ${padX - 36} ${padTop + plotPxD / 2})`}
                >
                  {formatLength(plan.plotDepthFt, unit)}
                </text>
              </g>
            )}

            {/* Rooms: Draggable Body + Floor Finish + Double-Line Walls */}
            {floorRooms.map((room) => {
              const rx = padX + room.xFt * PX_PER_FT;
              const ry = padTop + room.yFt * PX_PER_FT;
              const rw = room.widthFt * PX_PER_FT;
              const rd = room.depthFt * PX_PER_FT;
              const isSelected = room.id === selectedRoomId;

              return (
                <g
                  key={room.id}
                  onMouseEnter={() =>
                    setHoveredItem({
                      kind: 'room',
                      id: room.id,
                      label: lang === 'hi' ? room.nameHi : room.name,
                      sub: `${room.widthFt}'×${room.depthFt}' · ${Math.round(room.widthFt * room.depthFt)} sq.ft.`,
                    })
                  }
                  onMouseLeave={() => setHoveredItem((cur) => (cur?.id === room.id ? null : cur))}
                  onPointerDown={(e) => {
                    if (tool !== 'select' || effectivePanMode) return;
                    onSelectFurniture(null);
                    onSelectOpening(null);
                    onSelectRoom(room.id);
                    beginDrag(e, {
                      kind: 'room',
                      mode: 'move',
                      room: { ...room },
                      startClientX: e.clientX,
                      startClientY: e.clientY,
                    });
                  }}
                  onDoubleClick={(e) => {
                    if (tool !== 'select') return;
                    e.stopPropagation();
                    onSelectRoom(room.id);
                    setEditNameVal(lang === 'hi' ? room.nameHi : room.name);
                    setEditingRoomName(true);
                  }}
                  onClick={(e) => {
                    if (tool !== 'select') return;
                    e.stopPropagation();
                    onSelectFurniture(null);
                    onSelectOpening(null);
                    onSelectRoom(room.id);
                  }}
                  className={tool !== 'select' ? '' : isSelected ? 'cursor-move' : 'cursor-pointer'}
                >
                  {/* True Floor Pattern (translucent when tracing uploaded sketch) */}
                  <rect
                    x={rx}
                    y={ry}
                    width={rw}
                    height={rd}
                    fill={getRoomPattern(room)}
                    fillOpacity={traceImageUrl ? 0.5 : 1}
                  />

                  {/* Room Wall Paint Swatch Rim */}
                  <rect
                    x={rx + 4}
                    y={ry + 4}
                    width={Math.max(0, rw - 8)}
                    height={Math.max(0, rd - 8)}
                    fill={room.wallColor || '#FFFFFF'}
                    fillOpacity={0.22}
                    stroke={room.wallColor || '#F8FAFC'}
                    strokeWidth={3.2}
                    opacity={0.85}
                  />

                  {/* Architectural Double-Line Masonry Wall */}
                  <rect
                    x={rx}
                    y={ry}
                    width={rw}
                    height={rd}
                    fill="none"
                    stroke={isSelected ? '#9E7B3B' : '#141518'}
                    strokeWidth={room.type === 'balcony' ? 2.5 : isSelected ? 7.5 : 6.5}
                    strokeDasharray={room.type === 'balcony' ? '4 2' : undefined}
                  />
                  {room.type !== 'balcony' && (
                    <rect
                      x={rx}
                      y={ry}
                      width={rw}
                      height={rd}
                      fill="none"
                      stroke="#FFFFFF"
                      strokeWidth={1.8}
                      opacity={0.35}
                    />
                  )}

                  {isSelected && (
                    <rect
                      x={rx + 4}
                      y={ry + 4}
                      width={Math.max(0, rw - 8)}
                      height={Math.max(0, rd - 8)}
                      fill="rgba(182,141,64,0.09)"
                      pointerEvents="none"
                    />
                  )}
                </g>
              );
            })}

            {/* RCC Structural Columns */}
            {columnPoints.map((pt, i) => (
              <rect
                key={`col-${i}`}
                x={padX + pt.x * PX_PER_FT - 4.5}
                y={padTop + pt.y * PX_PER_FT - 4.5}
                width={9}
                height={9}
                fill="#141518"
                pointerEvents="none"
              />
            ))}

            {/* Staircase CAD Symbol (UP on Ground Floor, DN on First Floor) */}
            {plan.staircase && (
              <g pointerEvents="none">
                {(() => {
                  const st = plan.staircase;
                  const sx = padX + st.xFt * PX_PER_FT;
                  const sy = padTop + st.yFt * PX_PER_FT;
                  const sw = st.widthFt * PX_PER_FT;
                  const sd = st.depthFt * PX_PER_FT;
                  const steps = 10;
                  return (
                    <g opacity={activeFloor === 0 ? 1 : 0.85}>
                      <rect x={sx} y={sy} width={sw} height={sd} fill="#F8FAFC" stroke="#334155" strokeWidth={1.4} />
                      {Array.from({ length: steps }).map((_, idx) => {
                        const ty = sy + ((idx + 1) * sd) / (steps + 1);
                        return (
                          <line key={idx} x1={sx} y1={ty} x2={sx + sw} y2={ty} stroke="#64748B" strokeWidth={1} />
                        );
                      })}
                      <line
                        x1={sx + sw / 2}
                        y1={sy + sd - 8}
                        x2={sx + sw / 2}
                        y2={sy + 10}
                        stroke="#9E7B3B"
                        strokeWidth={1.6}
                      />
                      <polygon
                        points={
                          activeFloor === 0
                            ? `${sx + sw / 2},${sy + 6} ${sx + sw / 2 - 4},${sy + 13} ${sx + sw / 2 + 4},${sy + 13}`
                            : `${sx + sw / 2},${sy + sd - 5} ${sx + sw / 2 - 4},${sy + sd - 12} ${sx + sw / 2 + 4},${sy + sd - 12}`
                        }
                        fill="#9E7B3B"
                      />
                      <text
                        x={sx + sw / 2}
                        y={sy + sd - 2}
                        textAnchor="middle"
                        fontSize="7.5"
                        fontWeight="700"
                        fill="#8A6826"
                      >
                        {activeFloor === 0 ? 'UP' : 'DN'}
                      </text>
                    </g>
                  );
                })()}
              </g>
            )}

            {/* Interactive Windows & Doors */}
            {floorWindows.map(renderWindow)}
            {floorDoors.map(renderDoor)}

            {/* Interactive Furniture */}
            {showFurniture && floorFurniture.map(renderFurniture)}

            {/* Floating Upright Name Tag Over Hovered or Selected Furniture */}
            {showFurniture &&
              (() => {
                const tagFurn =
                  (hoveredItem?.kind === 'furniture'
                    ? floorFurniture.find((f) => f.id === hoveredItem.id)
                    : null) ?? selectedFurn;
                if (!tagFurn) return null;
                const tx = padX + (tagFurn.xFt + tagFurn.widthFt / 2) * PX_PER_FT;
                const ty = Math.max(22, padTop + tagFurn.yFt * PX_PER_FT - 26);
                const textStr = `${tagFurn.label} (${tagFurn.widthFt}'×${tagFurn.depthFt}')`;
                const boxW = Math.max(76, textStr.length * 5.6 + 14);
                return (
                  <g pointerEvents="none">
                    <rect
                      x={tx - boxW / 2}
                      y={ty - 11}
                      width={boxW}
                      height={17}
                      rx={4}
                      fill="#141518"
                      fillOpacity={0.92}
                      stroke="#D4AF6A"
                      strokeWidth={0.9}
                    />
                    <text
                      x={tx}
                      y={ty + 0.5}
                      textAnchor="middle"
                      fontSize="8"
                      fontWeight="700"
                      fontFamily="Plus Jakarta Sans, sans-serif"
                      fill="#FFFFFF"
                    >
                      {textStr}
                    </text>
                  </g>
                );
              })()}

            {/* Non-Obstructive Room Names & Exact Areas */}
            {floorRooms.map((room) => {
              const rx = padX + room.xFt * PX_PER_FT;
              const ry = padTop + room.yFt * PX_PER_FT;
              const rw = room.widthFt * PX_PER_FT;
              const rd = room.depthFt * PX_PER_FT;
              const tagY = rd >= 70 ? ry + rd - 18 : ry + rd / 2 - 5;

              return (
                <g key={`lbl-${room.id}`} pointerEvents="none">
                  <text
                    x={rx + rw / 2}
                    y={tagY}
                    textAnchor="middle"
                    fontSize="9.5"
                    fontWeight="700"
                    fontFamily="Plus Jakarta Sans, sans-serif"
                    fill="#141518"
                    stroke="#FFFFFF"
                    strokeWidth={2.5}
                    paintOrder="stroke"
                  >
                    {lang === 'hi' ? room.nameHi : room.name}
                  </text>
                  <text
                    x={rx + rw / 2}
                    y={tagY + 10.5}
                    textAnchor="middle"
                    fontSize="8.2"
                    fontFamily="JetBrains Mono, monospace"
                    fill="#4A4842"
                    stroke="#FFFFFF"
                    strokeWidth={2}
                    paintOrder="stroke"
                  >
                    {formatLength(room.widthFt, unit)} × {formatLength(room.depthFt, unit)} ({Math.round(room.widthFt * room.depthFt)} sf)
                  </text>
                </g>
              );
            })}

            {/* Direct Wall Resize Handles for Selected Room (N, S, E, W + Corner SE) */}
            {floorRooms
              .filter((r) => r.id === selectedRoomId)
              .map((room) => {
                const rx = padX + room.xFt * PX_PER_FT;
                const ry = padTop + room.yFt * PX_PER_FT;
                const rw = room.widthFt * PX_PER_FT;
                const rd = room.depthFt * PX_PER_FT;
                const handleFill = '#B68D40';
                return (
                  <g key={`handles-${room.id}`}>
                    {/* Top Edge (North Wall Resize) */}
                    <rect
                      x={rx + rw / 2 - 12}
                      y={ry - 4}
                      width={24}
                      height={8}
                      rx={3}
                      fill={handleFill}
                      stroke="#FFFFFF"
                      strokeWidth={1.5}
                      className="cursor-ns-resize"
                      onPointerDown={(e) =>
                        beginDrag(e, {
                          kind: 'room',
                          mode: 'n',
                          room: { ...room },
                          startClientX: e.clientX,
                          startClientY: e.clientY,
                        })
                      }
                    />
                    {/* Bottom Edge (South Wall Resize) */}
                    <rect
                      x={rx + rw / 2 - 12}
                      y={ry + rd - 4}
                      width={24}
                      height={8}
                      rx={3}
                      fill={handleFill}
                      stroke="#FFFFFF"
                      strokeWidth={1.5}
                      className="cursor-ns-resize"
                      onPointerDown={(e) =>
                        beginDrag(e, {
                          kind: 'room',
                          mode: 's',
                          room: { ...room },
                          startClientX: e.clientX,
                          startClientY: e.clientY,
                        })
                      }
                    />
                    {/* Left Edge (West Wall Resize) */}
                    <rect
                      x={rx - 4}
                      y={ry + rd / 2 - 12}
                      width={8}
                      height={24}
                      rx={3}
                      fill={handleFill}
                      stroke="#FFFFFF"
                      strokeWidth={1.5}
                      className="cursor-ew-resize"
                      onPointerDown={(e) =>
                        beginDrag(e, {
                          kind: 'room',
                          mode: 'w',
                          room: { ...room },
                          startClientX: e.clientX,
                          startClientY: e.clientY,
                        })
                      }
                    />
                    {/* Right Edge (East Wall Resize) */}
                    <rect
                      x={rx + rw - 4}
                      y={ry + rd / 2 - 12}
                      width={8}
                      height={24}
                      rx={3}
                      fill={handleFill}
                      stroke="#FFFFFF"
                      strokeWidth={1.5}
                      className="cursor-ew-resize"
                      onPointerDown={(e) =>
                        beginDrag(e, {
                          kind: 'room',
                          mode: 'e',
                          room: { ...room },
                          startClientX: e.clientX,
                          startClientY: e.clientY,
                        })
                      }
                    />
                    {/* Corner SE Diagonal Resize */}
                    <circle
                      cx={rx + rw}
                      cy={ry + rd}
                      r={6}
                      fill="#141518"
                      stroke="#D4AF6A"
                      strokeWidth={2}
                      className="cursor-nwse-resize"
                      onPointerDown={(e) =>
                        beginDrag(e, {
                          kind: 'room',
                          mode: 'se',
                          room: { ...room },
                          startClientX: e.clientX,
                          startClientY: e.clientY,
                        })
                      }
                    />
                  </g>
                );
              })}

            {/* Optional Vastu Shastra Quadrant Overlay */}
            {showVastu && (
              <g pointerEvents="none">
                <line
                  x1={padX + plotPxW / 2}
                  y1={padTop}
                  x2={padX + plotPxW / 2}
                  y2={padTop + plotPxD}
                  stroke="#B68D40"
                  strokeWidth={1.4}
                  strokeDasharray="6 4"
                />
                <line
                  x1={padX}
                  y1={padTop + plotPxD / 2}
                  x2={padX + plotPxW}
                  y2={padTop + plotPxD / 2}
                  stroke="#B68D40"
                  strokeWidth={1.4}
                  strokeDasharray="6 4"
                />
                {[
                  { x: padX + plotPxW * 0.25, y: padTop + 16, txt: vastuQuads.tl },
                  { x: padX + plotPxW * 0.75, y: padTop + 16, txt: vastuQuads.tr },
                  { x: padX + plotPxW * 0.25, y: padTop + plotPxD - 10, txt: vastuQuads.bl },
                  { x: padX + plotPxW * 0.75, y: padTop + plotPxD - 10, txt: vastuQuads.br },
                ].map((q, idx) => (
                  <g key={idx}>
                    <rect
                      x={q.x - 62}
                      y={q.y - 10}
                      width={124}
                      height={14}
                      rx={3}
                      fill="#141518"
                      fillOpacity={0.82}
                    />
                    <text
                      x={q.x}
                      y={q.y}
                      textAnchor="middle"
                      fontSize="7.5"
                      fontWeight="700"
                      fill="#D4AF6A"
                    >
                      {q.txt}
                    </text>
                  </g>
                ))}
              </g>
            )}

            {/* Live Red Hatched Room Overlap Warnings */}
            {diagnostics.overlaps.length > 0 && (
              <g pointerEvents="none">
                {diagnostics.overlaps.map((ov) => {
                  const ox = padX + ov.xFt * PX_PER_FT;
                  const oy = padTop + ov.yFt * PX_PER_FT;
                  const ow = ov.widthFt * PX_PER_FT;
                  const od = ov.depthFt * PX_PER_FT;
                  return (
                    <g key={ov.id}>
                      <rect
                        x={ox}
                        y={oy}
                        width={ow}
                        height={od}
                        fill="url(#pat-overlap)"
                        stroke="#E11D48"
                        strokeWidth={2}
                      />
                      {ow >= 36 && od >= 18 && (
                        <>
                          <rect
                            x={ox + ow / 2 - 28}
                            y={oy + od / 2 - 8}
                            width={56}
                            height={15}
                            rx={3}
                            fill="#E11D48"
                          />
                          <text
                            x={ox + ow / 2}
                            y={oy + od / 2 + 2.5}
                            textAnchor="middle"
                            fontSize="7"
                            fontWeight="700"
                            fontFamily="JetBrains Mono, monospace"
                            fill="#FFFFFF"
                          >
                            +{ov.areaSqFt} sf OVERLAP
                          </text>
                        </>
                      )}
                    </g>
                  );
                })}
              </g>
            )}

            {/* Live SmartDraw-Style Blue Distance Guides for Selected Room / Furniture */}
            {(() => {
              const target = selectedFurn ?? selectedRoomObj;
              if (!target) return null;
              const isFurn = Boolean(selectedFurn);
              const bounds = (() => {
                if (isFurn) {
                  const cx = target.xFt + target.widthFt / 2;
                  const cy = target.yFt + target.depthFt / 2;
                  const containing = floorRooms.find(
                    (rm) => cx >= rm.xFt && cx <= rm.xFt + rm.widthFt && cy >= rm.yFt && cy <= rm.yFt + rm.depthFt
                  );
                  if (containing) {
                    return {
                      left: containing.xFt,
                      right: containing.xFt + containing.widthFt,
                      top: containing.yFt,
                      bottom: containing.yFt + containing.depthFt,
                    };
                  }
                }
                return { left: 0, right: plan.plotWidthFt, top: 0, bottom: plan.plotDepthFt };
              })();

              const dLeft = +(target.xFt - bounds.left).toFixed(1);
              const dRight = +(bounds.right - (target.xFt + target.widthFt)).toFixed(1);
              const dTop = +(target.yFt - bounds.top).toFixed(1);
              const dBottom = +(bounds.bottom - (target.yFt + target.depthFt)).toFixed(1);

              const midX = padX + (target.xFt + target.widthFt / 2) * PX_PER_FT;
              const midY = padTop + (target.yFt + target.depthFt / 2) * PX_PER_FT;
              const x1 = padX + target.xFt * PX_PER_FT;
              const x2 = padX + (target.xFt + target.widthFt) * PX_PER_FT;
              const y1 = padTop + target.yFt * PX_PER_FT;
              const y2 = padTop + (target.yFt + target.depthFt) * PX_PER_FT;

              const drawGuide = (
                key: string,
                ax: number,
                ay: number,
                bx: number,
                by: number,
                val: number
              ) => {
                if (val < 0.25) return null;
                const lx = (ax + bx) / 2;
                const ly = (ay + by) / 2;
                return (
                  <g key={key}>
                    <line
                      x1={ax}
                      y1={ay}
                      x2={bx}
                      y2={by}
                      stroke="#2563EB"
                      strokeWidth={1.2}
                      strokeDasharray="3 2"
                    />
                    <circle cx={ax} cy={ay} r={2} fill="#2563EB" />
                    <circle cx={bx} cy={by} r={2} fill="#2563EB" />
                    <rect x={lx - 14} y={ly - 7} width={28} height={13} rx={3} fill="#2563EB" />
                    <text
                      x={lx}
                      y={ly + 2.5}
                      textAnchor="middle"
                      fontSize="7.5"
                      fontWeight="700"
                      fontFamily="JetBrains Mono, monospace"
                      fill="#FFFFFF"
                    >
                      {formatLengthCompact(val, unit)}
                    </text>
                  </g>
                );
              };

              return (
                <g pointerEvents="none">
                  {/* For rooms, only show clean outer-gap distances (<= 14 ft) so lines never cut messily across other rooms */}
                  {(isFurn || dLeft <= 14) && drawGuide('g-left', padX + bounds.left * PX_PER_FT, midY, x1, midY, dLeft)}
                  {(isFurn || dRight <= 14) && drawGuide('g-right', x2, midY, padX + bounds.right * PX_PER_FT, midY, dRight)}
                  {(isFurn || dTop <= 14) && drawGuide('g-top', midX, padTop + bounds.top * PX_PER_FT, midX, y1, dTop)}
                  {(isFurn || dBottom <= 14) && drawGuide('g-bottom', midX, y2, midX, padTop + bounds.bottom * PX_PER_FT, dBottom)}
                </g>
              );
            })()}

            {/* Live SmartDraw Alignment Guide Lines (Magnet Snap Feedback) */}
            {snapGuideLines.x !== undefined && (
              <line
                x1={padX + snapGuideLines.x * PX_PER_FT}
                y1={padTop}
                x2={padX + snapGuideLines.x * PX_PER_FT}
                y2={padTop + plotPxD}
                stroke="#E11D48"
                strokeWidth={1.2}
                strokeDasharray="4 3"
                pointerEvents="none"
              />
            )}
            {snapGuideLines.y !== undefined && (
              <line
                x1={padX}
                y1={padTop + snapGuideLines.y * PX_PER_FT}
                x2={padX + plotPxW}
                y2={padTop + snapGuideLines.y * PX_PER_FT}
                stroke="#E11D48"
                strokeWidth={1.2}
                strokeDasharray="4 3"
                pointerEvents="none"
              />
            )}

            {/* Live Click-and-Drag New Room Drawing Preview */}
            {(() => {
              const box = drawDraft
                ? {
                    xFt: Math.min(drawDraft.x1, drawDraft.x2),
                    yFt: Math.min(drawDraft.y1, drawDraft.y2),
                    widthFt: Math.abs(drawDraft.x2 - drawDraft.x1),
                    depthFt: Math.abs(drawDraft.y2 - drawDraft.y1),
                  }
                : pendingRoomBox;
              if (!box) return null;
              const bx = padX + box.xFt * PX_PER_FT;
              const by = padTop + box.yFt * PX_PER_FT;
              const bw = Math.max(2, box.widthFt * PX_PER_FT);
              const bd = Math.max(2, box.depthFt * PX_PER_FT);
              return (
                <g pointerEvents="none">
                  <rect
                    x={bx}
                    y={by}
                    width={bw}
                    height={bd}
                    fill="rgba(37, 99, 235, 0.14)"
                    stroke="#2563EB"
                    strokeWidth={2.5}
                    strokeDasharray="5 3"
                  />
                  {bw >= 24 && bd >= 18 && (
                    <>
                      <rect
                        x={bx + bw / 2 - 46}
                        y={by + bd / 2 - 10}
                        width={92}
                        height={19}
                        rx={4}
                        fill="#1D4ED8"
                      />
                      <text
                        x={bx + bw / 2}
                        y={by + bd / 2 + 2.5}
                        textAnchor="middle"
                        fontSize="8.5"
                        fontWeight="700"
                        fontFamily="JetBrains Mono, monospace"
                        fill="#FFFFFF"
                      >
                        {formatLength(box.widthFt, unit)} × {formatLength(box.depthFt, unit)}
                      </text>
                    </>
                  )}
                </g>
              );
            })()}

            {/* Live Magnetic Wall-Snap Preview for Door / Window Tool */}
            {wallPreview && (tool === 'door' || tool === 'window') && (() => {
              const px = padX + wallPreview.xFt * PX_PER_FT;
              const py = padTop + wallPreview.yFt * PX_PER_FT;
              const len = (wallPreview.kind === 'door' ? 3.0 : 4.0) * PX_PER_FT;
              return (
                <g pointerEvents="none">
                  {wallPreview.orientation === 'h' ? (
                    <rect
                      x={px}
                      y={py - 6}
                      width={len}
                      height={12}
                      rx={2}
                      fill={wallPreview.kind === 'door' ? 'rgba(182,141,64,0.45)' : 'rgba(37,99,235,0.4)'}
                      stroke={wallPreview.kind === 'door' ? '#9E7B3B' : '#1D4ED8'}
                      strokeWidth={2}
                    />
                  ) : (
                    <rect
                      x={px - 6}
                      y={py}
                      width={12}
                      height={len}
                      rx={2}
                      fill={wallPreview.kind === 'door' ? 'rgba(182,141,64,0.45)' : 'rgba(37,99,235,0.4)'}
                      stroke={wallPreview.kind === 'door' ? '#9E7B3B' : '#1D4ED8'}
                      strokeWidth={2}
                    />
                  )}
                </g>
              );
            })()}

            {/* Live Tape Measure Overlay */}
            {tool === 'measure' && measureA && (() => {
              const endPt = measureB ?? (cursorWorld ? { xFt: cursorWorld.x, yFt: cursorWorld.y } : null);
              if (!endPt) return null;
              const x1 = padX + measureA.xFt * PX_PER_FT;
              const y1 = padTop + measureA.yFt * PX_PER_FT;
              const x2 = padX + endPt.xFt * PX_PER_FT;
              const y2 = padTop + endPt.yFt * PX_PER_FT;
              const distFt = Math.hypot(endPt.xFt - measureA.xFt, endPt.yFt - measureA.yFt);
              const mx = (x1 + x2) / 2;
              const my = (y1 + y2) / 2;
              return (
                <g pointerEvents="none">
                  <line x1={x1} y1={y1} x2={x2} y2={y2} stroke="#0F766E" strokeWidth={2.2} strokeDasharray="5 3" />
                  <circle cx={x1} cy={y1} r={4} fill="#0F766E" stroke="#FFFFFF" strokeWidth={1.5} />
                  <circle cx={x2} cy={y2} r={4} fill="#0F766E" stroke="#FFFFFF" strokeWidth={1.5} />
                  <rect x={mx - 36} y={my - 18} width={72} height={18} rx={4} fill="#0F766E" />
                  <text
                    x={mx}
                    y={my - 6}
                    textAnchor="middle"
                    fontSize="8.5"
                    fontWeight="700"
                    fontFamily="JetBrains Mono, monospace"
                    fill="#FFFFFF"
                  >
                    {formatLength(distFt, unit)}
                  </text>
                </g>
              );
            })()}

            {/* Blueprint Title Block Footer */}
            <g transform={`translate(${padX}, ${padTop + plotPxD + 22})`} pointerEvents="none">
              <rect x={0} y={0} width={plotPxW} height={44} rx={4} fill="#FFFFFF" stroke="#D8D2C5" strokeWidth={1} />
              <text x={12} y={17} fontSize="10" fontWeight="700" fill="#141518">
                {plan.projectTitle} · {activeFloor === 0 ? 'GROUND FLOOR' : 'FIRST FLOOR'} · {plan.city}
              </text>
              <text x={12} y={33} fontSize="8.5" fontFamily="JetBrains Mono, monospace" fill="#4A4842">
                {plotSqFt} sq.ft. ({plotVaar} {region.landUnit}) · Built-Up {plan.totalBuiltUpSqFt} sq.ft. · Est. ₹
                {plan.estimatedCostLakhs.toFixed(1)}L
              </text>
            </g>
          </svg>
        </div>

        {/* Live Bottom-Right CAD Coordinate & Active Tool Micro-Readout */}
        <div className="pointer-events-none absolute bottom-2.5 right-3 z-20 flex items-center gap-2 rounded-lg border border-[#DDD7CB] bg-white/95 px-2.5 py-1 font-mono text-[10px] text-[#4A4842] shadow-sm backdrop-blur">
          <span className="font-semibold text-[#141518]">
            {tool === 'draw_room'
              ? 'Drag to draw room'
              : tool === 'door'
              ? 'Click wall to place door'
              : tool === 'window'
              ? 'Click wall to place window'
              : tool === 'measure'
              ? measureA && !measureB
                ? 'Click end point'
                : 'Click start point'
              : effectivePanMode
              ? 'Drag to pan canvas'
              : 'Scroll to zoom · Space+drag pan'}
          </span>
          {cursorWorld && (
            <>
              <span className="text-[#CBD5E1]">|</span>
              <span className="tabular-nums text-[#2563EB]">
                X:{formatLengthCompact(cursorWorld.x, unit)} Y:{formatLengthCompact(cursorWorld.y, unit)}
              </span>
            </>
          )}
        </div>
      </div>

      {/* Printable Contractor / Mistry Blueprint Sheet Modal */}
      {showBlueprintSheet && (
        <BlueprintPrintSheet
          plan={plan}
          lang={lang}
          onClose={() => setShowBlueprintSheet(false)}
        />
      )}
    </div>
  );
};
