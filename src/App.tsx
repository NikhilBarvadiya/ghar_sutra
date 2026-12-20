import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Calculator,
  Check,
  FolderOpen,
  LayoutGrid,
  Loader2,
  MapPin,
  Palette,
  Redo2,
  RefreshCw,
  Ruler,
  Save,
  SlidersHorizontal,
  Sofa,
  Undo2,
  Wand2,
  X,
} from 'lucide-react';
import { AssetCatalogPanel } from './components/AssetCatalogPanel';
import { BudgetRealityModal } from './components/BudgetRealityModal';
import { EstimatorBOQ } from './components/EstimatorBOQ';
import { FloorPlan2D, OpeningSelection } from './components/FloorPlan2D';
import { HousePreview3D, View3DCamera } from './components/HousePreview3D';
import { LandingPage } from './components/LandingPage';
import { MarketplaceView } from './components/MarketplaceView';
import { QuoteDrawer } from './components/QuoteDrawer';
import { RoomInspector } from './components/RoomInspector';
import {
  buildWhatsAppSummary,
  computePlotMetrics,
  findBestFreeSpotForRoom,
  PlotSetback,
  SETBACK_PRESETS,
  ZERO_SETBACK,
} from './utils/planDiagnostics';
import {
  ArchitecturalModulePreset,
  AssetModuleSpec,
  AssetPatternOption,
  GATE_DESIGNS,
  getAssetSpecByKind,
  STAIR_DESIGNS,
  StudioDragPayload,
} from './data/assetLibrary';
import {
  DEFAULT_INPUTS,
  DEFAULT_PLAN,
  getRegionInfo,
  INDIAN_REGIONS,
  SURAT_MATERIALS,
} from './data/suratCatalog';
import {
  applyBrandProductToPlan,
  BRAND_CATEGORIES,
  BRAND_PRODUCTS,
  BrandProductLine,
} from './data/brandCatalog';
import {
  DoorOpening,
  FloorRoom,
  FurniturePlacement,
  HousePlan,
  InteriorThemeName,
  KitchenConfig,
  Language,
  MaterialVendorItem,
  PlannerInputs,
  QuoteCartItem,
  RoomType,
  ServiceProvider,
  WindowOpening,
} from './types';
import {
  applyInteriorThemeToPlan,
  INTERIOR_THEMES,
  recalculatePlanBOQ,
} from './utils/boqCalculator';
import {
  buildAllThreeVariants,
  CURATED_INDIAN_PRESETS,
  rescalePlanToPlot,
  validatePlanQuality,
} from './utils/floorPlanEngine';
import { COPY } from './utils/i18n';

type AppStage = 'plot' | 'studio' | 'materials' | 'builders';
type StudioViewMode = 'split' | '2d' | '3d' | 'inside';
type StudioRailTab = 'style' | 'layouts' | 'furniture';

const STORAGE_PLAN_KEY = 'gharsutra_active_plan_v6';
const STORAGE_SAVED_KEY = 'gharsutra_saved_plans_v5';
const STORAGE_CART_KEY = 'gharsutra_quote_cart_v4';
const STORAGE_LANG_KEY = 'gharsutra_lang_v1';

export default function App() {
  const [lang, setLang] = useState<Language>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_LANG_KEY);
      if (saved === 'en' || saved === 'hi') return saved;
    } catch {
      // ignore
    }
    return 'en';
  });

  const t = COPY[lang];

  const [stage, setStage] = useState<AppStage>('plot');
  const [studioView, setStudioView] = useState<StudioViewMode>('2d');
  const [view3DStyle, setView3DStyle] = useState<'outside' | 'cutaway'>('outside');
  const [eveningMode, setEveningMode] = useState(false);
  const [railTab, setRailTab] = useState<StudioRailTab>('layouts');
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [builderMode, setBuilderMode] = useState<'contractors' | 'materials'>('contractors');

  const [activeFloor, setActiveFloor] = useState<0 | 1>(0);
  const [selectedRoomId, setSelectedRoomId] = useState<string | null>(null);
  const [focusRoomId, setFocusRoomId] = useState<string | null>('g-living');
  const [selectedFurnitureId, setSelectedFurnitureId] = useState<string | null>(null);
  const [selectedOpening, setSelectedOpening] = useState<OpeningSelection>(null);
  const [quoteOpen, setQuoteOpen] = useState(false);
  const [dragPayload, setDragPayload] = useState<StudioDragPayload | null>(null);
  const dragPayloadRef = useRef<StudioDragPayload | null>(null);
  dragPayloadRef.current = dragPayload;

  const [inputs, setInputs] = useState<PlannerInputs>(DEFAULT_INPUTS);

  const [variants, setVariants] = useState<HousePlan[]>(() =>
    buildAllThreeVariants(DEFAULT_INPUTS, 'Warm Teak & Ivory', 'Standard')
  );

  const [plan, setPlan] = useState<HousePlan>(() => {
    try {
      const raw = localStorage.getItem(STORAGE_PLAN_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as HousePlan;
        if (
          parsed &&
          Array.isArray(parsed.doors) &&
          Array.isArray(parsed.windows) &&
          parsed.kitchenConfig
        ) {
          return parsed;
        }
      }
    } catch {
      // ignore
    }
    return DEFAULT_PLAN;
  });

  const [historyPast, setHistoryPast] = useState<HousePlan[]>([]);
  const [historyFuture, setHistoryFuture] = useState<HousePlan[]>([]);
  const planRef = useRef<HousePlan>(plan);
  planRef.current = plan;

  const [savedPlans, setSavedPlans] = useState<HousePlan[]>(() => {
    try {
      const raw = localStorage.getItem(STORAGE_SAVED_KEY);
      if (raw) return JSON.parse(raw) as HousePlan[];
    } catch {
      // ignore
    }
    return [DEFAULT_PLAN];
  });

  const [quoteCart, setQuoteCart] = useState<QuoteCartItem[]>(() => {
    try {
      const raw = localStorage.getItem(STORAGE_CART_KEY);
      if (raw) return JSON.parse(raw) as QuoteCartItem[];
    } catch {
      // ignore
    }
    return [];
  });

  const [quickPrompt, setQuickPrompt] = useState('');
  const [generating, setGenerating] = useState(false);
  const [statusNote, setStatusNote] = useState<string | null>(null);
  const [savedToast, setSavedToast] = useState<string | null>(null);
  const [setback, setSetback] = useState<PlotSetback>(ZERO_SETBACK);
  const [customRatePerSqFt, setCustomRatePerSqFt] = useState<number | null>(null);
  const [showBudgetModal, setShowBudgetModal] = useState(false);

  useEffect(() => {
    if (!statusNote) return;
    const timer = window.setTimeout(() => setStatusNote(null), 4000);
    return () => window.clearTimeout(timer);
  }, [statusNote]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_LANG_KEY, lang);
    } catch {
      // ignore
    }
  }, [lang]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_PLAN_KEY, JSON.stringify(plan));
    } catch {
      // ignore
    }
  }, [plan]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_SAVED_KEY, JSON.stringify(savedPlans));
    } catch {
      // ignore
    }
  }, [savedPlans]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_CART_KEY, JSON.stringify(quoteCart));
    } catch {
      // ignore
    }
  }, [quoteCart]);

  const selectedRoom = useMemo(() => {
    return plan.rooms.find((r) => r.id === selectedRoomId) ?? plan.rooms[0] ?? null;
  }, [plan.rooms, selectedRoomId]);

  const selectedDoor = useMemo(() => {
    if (selectedOpening?.kind !== 'door') return null;
    return (plan.doors ?? []).find((d) => d.id === selectedOpening.id) ?? null;
  }, [plan.doors, selectedOpening]);

  const selectedWindow = useMemo(() => {
    if (selectedOpening?.kind !== 'window') return null;
    return (plan.windows ?? []).find((w) => w.id === selectedOpening.id) ?? null;
  }, [plan.windows, selectedOpening]);

  const pushHistorySnapshot = useCallback((snapshot?: HousePlan) => {
    const snap = snapshot ?? planRef.current;
    setHistoryPast((prev) => [...prev.slice(-24), snap]);
    setHistoryFuture([]);
  }, []);

  const handleUndo = useCallback(() => {
    setHistoryPast((past) => {
      if (past.length === 0) return past;
      const previous = past[past.length - 1];
      setHistoryFuture((future) => [planRef.current, ...future.slice(0, 24)]);
      setPlan(previous);
      setSelectedOpening(null);
      setSelectedFurnitureId(null);
      return past.slice(0, -1);
    });
  }, []);

  const handleRedo = useCallback(() => {
    setHistoryFuture((future) => {
      if (future.length === 0) return future;
      const next = future[0];
      setHistoryPast((past) => [...past.slice(-24), planRef.current]);
      setPlan(next);
      setSelectedOpening(null);
      setSelectedFurnitureId(null);
      return future.slice(1);
    });
  }, []);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable)
      ) {
        return;
      }
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'z') {
        e.preventDefault();
        if (e.shiftKey) {
          handleRedo();
        } else {
          handleUndo();
        }
      } else if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'y') {
        e.preventDefault();
        handleRedo();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handleUndo, handleRedo]);

  const rebuildLayoutsFromInputs = (
    nextInputs: PlannerInputs,
    preferredVariantKey = plan.variantKey
  ) => {
    const built = buildAllThreeVariants(nextInputs, plan.interiorTheme, nextInputs.finishTier);
    setVariants(built);
    const chosen = built.find((v) => v.variantKey === preferredVariantKey) ?? built[0];
    setPlan(chosen);
    setHistoryPast([]);
    setHistoryFuture([]);
    setActiveFloor(0);
    setSelectedRoomId(chosen.rooms[0]?.id ?? null);
    setFocusRoomId(chosen.rooms.find((r) => r.type === 'living')?.id ?? chosen.rooms[0]?.id ?? null);
    setSelectedFurnitureId(null);
    setSelectedOpening(null);
  };

  const updateInputsLive = (patch: Partial<PlannerInputs>) => {
    const next = { ...inputs, ...patch };
    setInputs(next);
    rebuildLayoutsFromInputs(next);
  };

  const runSmartBriefAndBuild = async (textToParse: string, enterStudio: boolean) => {
    setGenerating(true);
    setStatusNote(null);
    let nextInputs = { ...inputs };
    let note: string | null = null;

    if (textToParse.trim()) {
      try {
        const res = await fetch('/api/parse-brief', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ prompt: textToParse, currentInputs: inputs }),
        });
        if (res.ok) {
          const parsed = await res.json();
          nextInputs = {
            ...inputs,
            prompt: textToParse,
            plotWidthFt: Number(parsed.plotWidthFt) || inputs.plotWidthFt,
            plotDepthFt: Number(parsed.plotDepthFt) || inputs.plotDepthFt,
            bedrooms: Number(parsed.bedrooms) || inputs.bedrooms,
            bathrooms: Number(parsed.bathrooms) || inputs.bathrooms,
            floors: Number(parsed.floors) === 2 ? 2 : 1,
            hasParking: typeof parsed.hasParking === 'boolean' ? parsed.hasParking : inputs.hasParking,
            hasPooja: typeof parsed.hasPooja === 'boolean' ? parsed.hasPooja : inputs.hasPooja,
            budgetLakhs: Number(parsed.budgetLakhs) || inputs.budgetLakhs,
            facingDirection: parsed.facingDirection || inputs.facingDirection,
          };
          if (parsed.friendlyNote) note = String(parsed.friendlyNote);
        }
      } catch {
        // Fallback already covers deterministic updates
      }
    }

    setInputs(nextInputs);
    rebuildLayoutsFromInputs(nextInputs);
    if (note) setStatusNote(note);
    setGenerating(false);
    if (enterStudio) {
      setStage('studio');
      setStudioView('2d');
      setRailTab('furniture');
    }
  };

  const handleGenerateFromStage1 = async (e: React.FormEvent) => {
    e.preventDefault();
    await runSmartBriefAndBuild(inputs.prompt, true);
  };

  const handleLaunchPreset = (presetInputs: Partial<PlannerInputs>) => {
    updateInputsLive(presetInputs);
    setStage('studio');
    setStudioView('3d');
    setView3DStyle('outside');
    setRailTab('furniture');
  };

  const handleQuickEditSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!quickPrompt.trim()) return;
    await runSmartBriefAndBuild(quickPrompt, false);
    setQuickPrompt('');
  };

  const handleSelectVariant = (variant: HousePlan) => {
    pushHistorySnapshot();
    setPlan(variant);
    setActiveFloor(0);
    setSelectedRoomId(variant.rooms[0]?.id ?? null);
    setFocusRoomId(variant.rooms.find((r) => r.type === 'living')?.id ?? null);
    setSelectedFurnitureId(null);
    setSelectedOpening(null);
  };

  const handleUpdateRoom = (updated: FloorRoom) => {
    setPlan((prev) => {
      const nextRooms = prev.rooms.map((r) => (r.id === updated.id ? updated : r));
      const recalc = recalculatePlanBOQ(
        nextRooms,
        prev.finishTier,
        prev.floors,
        prev.kitchenConfig,
        prev.brandSelections,
        prev.city
      );
      return {
        ...prev,
        rooms: nextRooms,
        totalBuiltUpSqFt: recalc.builtUpSqFt,
        materialsBOQ: recalc.materialsBOQ,
        costBreakdown: recalc.costBreakdown,
        estimatedCostLakhs: recalc.estimatedCostLakhs,
      };
    });
  };

  const handleAddRoom = (type: RoomType) => {
    pushHistorySnapshot();
    const defaults: Record<
      RoomType,
      { name: string; nameHi: string; w: number; d: number }
    > = {
      living: { name: 'Living Hall', nameHi: 'लिविंग हॉल', w: 13, d: 11 },
      bedroom: { name: 'Guest Bedroom', nameHi: 'गेस्ट बेडरूम', w: 11, d: 10 },
      kitchen: { name: 'Kitchen', nameHi: 'किचन', w: 9, d: 8 },
      dining: { name: 'Dining Area', nameHi: 'डाइनिंग एरिया', w: 10, d: 9 },
      bathroom: { name: 'Bathroom', nameHi: 'बाथरूम', w: 6, d: 5 },
      pooja: { name: 'Pooja Room', nameHi: 'पूजा घर', w: 5, d: 4.5 },
      balcony: { name: 'Balcony', nameHi: 'बालकनी', w: 10, d: 4.5 },
      utility: { name: 'Store / Utility', nameHi: 'स्टोर रूम', w: 6, d: 5 },
      parking: { name: 'Parking Bay', nameHi: 'पार्किंग', w: 10, d: 14 },
      passage: { name: 'Lobby Passage', nameHi: 'लॉबी', w: 8, d: 4 },
    };
    const spec = defaults[type] ?? defaults.bedroom;
    const targetFloor = activeFloor === 1 && plan.floors === 2 ? 1 : 0;
    const sameFloorCount = plan.rooms.filter(
      (r) => r.floor === targetFloor && r.type === type
    ).length;
    const w = Math.min(spec.w, Math.max(4, plan.plotWidthFt - 1));
    const d = Math.min(spec.d, Math.max(4, plan.plotDepthFt - 1));
    const freeSpot = findBestFreeSpotForRoom(
      plan.rooms,
      targetFloor,
      w,
      d,
      plan.plotWidthFt,
      plan.plotDepthFt,
      setback
    );
    const xFt = freeSpot.xFt;
    const yFt = freeSpot.yFt;

    const refRoom =
      plan.rooms.find((r) => r.floor === targetFloor && r.type === type) ??
      plan.rooms.find((r) => r.floor === targetFloor) ??
      plan.rooms[0];

    const newRoom: FloorRoom = {
      id: `custom-${type}-${Date.now()}`,
      name: sameFloorCount > 0 ? `${spec.name} ${sameFloorCount + 1}` : spec.name,
      nameHi: sameFloorCount > 0 ? `${spec.nameHi} ${sameFloorCount + 1}` : spec.nameHi,
      type,
      floor: targetFloor,
      xFt,
      yFt,
      widthFt: w,
      depthFt: d,
      wallColor: refRoom?.wallColor ?? '#F6F3EC',
      floorMaterial:
        type === 'bathroom'
          ? 'Anti-Skid Ceramic'
          : type === 'balcony' || type === 'parking'
          ? 'Kota Stone'
          : refRoom?.floorMaterial ?? 'Vitrified Tiles',
    };

    const autoDoor: DoorOpening | null =
      type === 'parking' || type === 'balcony'
        ? null
        : {
            id: `door-${Date.now()}`,
            floor: targetFloor,
            xFt: Number((xFt + w / 2).toFixed(1)),
            yFt,
            widthFt: type === 'bathroom' || type === 'pooja' || type === 'utility' ? 2.5 : 3.0,
            orientation: 'h',
          };

    setPlan((prev) => {
      const nextRooms = [...prev.rooms, newRoom];
      const nextDoors = autoDoor ? [...(prev.doors ?? []), autoDoor] : prev.doors ?? [];
      const recalc = recalculatePlanBOQ(
        nextRooms,
        prev.finishTier,
        prev.floors,
        prev.kitchenConfig,
        prev.brandSelections,
        prev.city
      );
      return {
        ...prev,
        rooms: nextRooms,
        doors: nextDoors,
        totalBuiltUpSqFt: recalc.builtUpSqFt,
        materialsBOQ: recalc.materialsBOQ,
        costBreakdown: recalc.costBreakdown,
        estimatedCostLakhs: recalc.estimatedCostLakhs,
      };
    });
    setSelectedRoomId(newRoom.id);
    setFocusRoomId(newRoom.id);
    setSelectedOpening(null);
    setSelectedFurnitureId(null);
  };

  const handleDeleteRoom = (roomId: string) => {
    if (plan.rooms.length <= 1) return;
    pushHistorySnapshot();
    const removed = plan.rooms.find((r) => r.id === roomId);
    const remaining = plan.rooms.filter((r) => r.id !== roomId);
    const nextSel =
      remaining.find((r) => r.floor === activeFloor)?.id ?? remaining[0]?.id ?? null;

    setPlan((prev) => {
      const nextRooms = prev.rooms.filter((r) => r.id !== roomId);
      const isNearRemovedOnly = (ox: number, oy: number, floor: 0 | 1) => {
        if (!removed || removed.floor !== floor) return false;
        const onRemovedEdge =
          ((Math.abs(oy - removed.yFt) < 0.4 ||
            Math.abs(oy - (removed.yFt + removed.depthFt)) < 0.4) &&
            ox >= removed.xFt - 0.3 &&
            ox <= removed.xFt + removed.widthFt + 0.3) ||
          ((Math.abs(ox - removed.xFt) < 0.4 ||
            Math.abs(ox - (removed.xFt + removed.widthFt)) < 0.4) &&
            oy >= removed.yFt - 0.3 &&
            oy <= removed.yFt + removed.depthFt + 0.3);
        if (!onRemovedEdge) return false;
        const touchesRemaining = nextRooms.some(
          (r) =>
            r.floor === floor &&
            (((Math.abs(oy - r.yFt) < 0.4 ||
              Math.abs(oy - (r.yFt + r.depthFt)) < 0.4) &&
              ox >= r.xFt - 0.3 &&
              ox <= r.xFt + r.widthFt + 0.3) ||
              ((Math.abs(ox - r.xFt) < 0.4 ||
                Math.abs(ox - (r.xFt + r.widthFt)) < 0.4) &&
                oy >= r.yFt - 0.3 &&
                oy <= r.yFt + r.depthFt + 0.3))
        );
        return !touchesRemaining;
      };

      const nextDoors = (prev.doors ?? []).filter(
        (d) => !isNearRemovedOnly(d.xFt, d.yFt, d.floor)
      );
      const nextWindows = (prev.windows ?? []).filter(
        (w) => !isNearRemovedOnly(w.xFt, w.yFt, w.floor)
      );

      const recalc = recalculatePlanBOQ(
        nextRooms,
        prev.finishTier,
        prev.floors,
        prev.kitchenConfig,
        prev.brandSelections,
        prev.city
      );
      return {
        ...prev,
        rooms: nextRooms,
        doors: nextDoors,
        windows: nextWindows,
        totalBuiltUpSqFt: recalc.builtUpSqFt,
        materialsBOQ: recalc.materialsBOQ,
        costBreakdown: recalc.costBreakdown,
        estimatedCostLakhs: recalc.estimatedCostLakhs,
      };
    });
    setSelectedRoomId(nextSel);
    setSelectedOpening(null);
  };

  const handleAddDoorToRoom = (room: FloorRoom) => {
    pushHistorySnapshot();
    const widthFt = room.type === 'bathroom' || room.type === 'pooja' ? 2.5 : 3.0;
    const door: DoorOpening = {
      id: `door-${Date.now()}`,
      floor: room.floor,
      xFt: Number((room.xFt + room.widthFt / 2).toFixed(1)),
      yFt: room.yFt,
      widthFt,
      orientation: 'h',
    };
    setPlan((prev) => ({
      ...prev,
      doors: [...(prev.doors ?? []), door],
    }));
    setSelectedOpening({ kind: 'door', id: door.id });
    setSelectedFurnitureId(null);
  };

  const handleAddWindowToRoom = (room: FloorRoom) => {
    pushHistorySnapshot();
    const widthFt = Math.min(4.0, Math.max(2.0, Number((room.widthFt * 0.4).toFixed(1))));
    const win: WindowOpening = {
      id: `win-${Date.now()}`,
      floor: room.floor,
      xFt: Number((room.xFt + room.widthFt / 2).toFixed(1)),
      yFt: Number((room.yFt + room.depthFt).toFixed(1)),
      widthFt,
      orientation: 'h',
    };
    setPlan((prev) => ({
      ...prev,
      windows: [...(prev.windows ?? []), win],
    }));
    setSelectedOpening({ kind: 'window', id: win.id });
    setSelectedFurnitureId(null);
  };

  const handleUpdateDoor = (updated: DoorOpening) => {
    setPlan((prev) => ({
      ...prev,
      doors: (prev.doors ?? []).map((d) => (d.id === updated.id ? updated : d)),
    }));
  };

  const handleDeleteDoor = (id: string) => {
    pushHistorySnapshot();
    setPlan((prev) => ({
      ...prev,
      doors: (prev.doors ?? []).filter((d) => d.id !== id),
    }));
    setSelectedOpening((cur) => (cur?.kind === 'door' && cur.id === id ? null : cur));
  };

  const handleUpdateWindow = (updated: WindowOpening) => {
    setPlan((prev) => ({
      ...prev,
      windows: (prev.windows ?? []).map((w) => (w.id === updated.id ? updated : w)),
    }));
  };

  const handleCreateRoomAt = (box: {
    xFt: number;
    yFt: number;
    widthFt: number;
    depthFt: number;
    type: RoomType;
    name: string;
    nameHi: string;
  }) => {
    pushHistorySnapshot();
    const refRoom = plan.rooms.find((r) => r.floor === activeFloor);
    const newRoom: FloorRoom = {
      id: `room-${Date.now()}`,
      name: box.name,
      nameHi: box.nameHi,
      type: box.type,
      floor: activeFloor,
      xFt: box.xFt,
      yFt: box.yFt,
      widthFt: box.widthFt,
      depthFt: box.depthFt,
      wallColor: refRoom?.wallColor ?? '#F6F3EC',
      floorMaterial:
        box.type === 'bathroom'
          ? 'Anti-Skid Ceramic'
          : box.type === 'balcony' || box.type === 'parking'
          ? 'Kota Stone'
          : refRoom?.floorMaterial ?? 'Vitrified Matte',
    };
    setPlan((prev) => {
      const nextRooms = [...prev.rooms, newRoom];
      const recalc = recalculatePlanBOQ(
        nextRooms,
        prev.finishTier,
        prev.floors,
        prev.kitchenConfig,
        prev.brandSelections,
        prev.city
      );
      return {
        ...prev,
        rooms: nextRooms,
        totalBuiltUpSqFt: recalc.builtUpSqFt,
        materialsBOQ: recalc.materialsBOQ,
        costBreakdown: recalc.costBreakdown,
        estimatedCostLakhs: recalc.estimatedCostLakhs,
      };
    });
    setSelectedRoomId(newRoom.id);
    setFocusRoomId(newRoom.id);
    setSelectedOpening(null);
    setSelectedFurnitureId(null);
  };

  const handleCreateDoorAt = (draft: Omit<DoorOpening, 'id'>) => {
    pushHistorySnapshot();
    const door: DoorOpening = { ...draft, id: `door-${Date.now()}` };
    setPlan((prev) => ({
      ...prev,
      doors: [...(prev.doors ?? []), door],
    }));
    setSelectedOpening({ kind: 'door', id: door.id });
    setSelectedRoomId(null);
    setSelectedFurnitureId(null);
  };

  const handleCreateWindowAt = (draft: Omit<WindowOpening, 'id'>) => {
    pushHistorySnapshot();
    const win: WindowOpening = { ...draft, id: `win-${Date.now()}` };
    setPlan((prev) => ({
      ...prev,
      windows: [...(prev.windows ?? []), win],
    }));
    setSelectedOpening({ kind: 'window', id: win.id });
    setSelectedRoomId(null);
    setSelectedFurnitureId(null);
  };

  const handleDeleteWindow = (id: string) => {
    pushHistorySnapshot();
    setPlan((prev) => ({
      ...prev,
      windows: (prev.windows ?? []).filter((w) => w.id !== id),
    }));
    setSelectedOpening((cur) => (cur?.kind === 'window' && cur.id === id ? null : cur));
  };

  const handleStudioPlotRescale = (
    nextW: number,
    nextD: number,
    nextFacing: HousePlan['facingDirection'],
    nextCity: string
  ) => {
    pushHistorySnapshot();
    const nextInputs: PlannerInputs = {
      ...inputs,
      plotWidthFt: nextW,
      plotDepthFt: nextD,
      facingDirection: nextFacing,
      city: nextCity,
    };
    setInputs(nextInputs);
    setVariants(buildAllThreeVariants(nextInputs, plan.interiorTheme, plan.finishTier));
    setPlan((prev) => rescalePlanToPlot(prev, nextW, nextD, nextFacing, nextCity));
  };

  const handleUpdateKitchen = (updatedKitchen: KitchenConfig) => {
    pushHistorySnapshot();
    setInputs((prev) => ({ ...prev, kitchenLayout: updatedKitchen.layout }));
    setPlan((prev) => {
      const recalc = recalculatePlanBOQ(
        prev.rooms,
        prev.finishTier,
        prev.floors,
        updatedKitchen,
        prev.brandSelections,
        prev.city
      );
      return {
        ...prev,
        kitchenConfig: updatedKitchen,
        totalBuiltUpSqFt: recalc.builtUpSqFt,
        materialsBOQ: recalc.materialsBOQ,
        costBreakdown: recalc.costBreakdown,
        estimatedCostLakhs: recalc.estimatedCostLakhs,
      };
    });
  };

  const handleApplyBrandProduct = (product: BrandProductLine, targetRoomId?: string | null) => {
    pushHistorySnapshot();
    setPlan((prev) => {
      const updated = applyBrandProductToPlan(prev, product, targetRoomId);
      const recalc = recalculatePlanBOQ(
        updated.rooms,
        updated.finishTier,
        updated.floors,
        updated.kitchenConfig,
        updated.brandSelections,
        updated.city
      );
      return {
        ...updated,
        totalBuiltUpSqFt: recalc.builtUpSqFt,
        materialsBOQ: recalc.materialsBOQ,
        costBreakdown: recalc.costBreakdown,
        estimatedCostLakhs: recalc.estimatedCostLakhs,
      };
    });
  };

  const handleApplyArchPreset = (preset: ArchitecturalModulePreset) => {
    pushHistorySnapshot();
    setPlan((prev) => ({
      ...prev,
      gateStyle: preset.archKind === 'gate' && preset.gateStyle ? preset.gateStyle : prev.gateStyle,
      stairStyle:
        preset.archKind === 'staircase' && preset.stairStyle ? preset.stairStyle : prev.stairStyle,
    }));
  };

  const handleAddFurnitureWithPattern = (
    spec: AssetModuleSpec,
    pattern: AssetPatternOption,
    explicitPos?: { xFt: number; yFt: number }
  ) => {
    pushHistorySnapshot();
    const targetRoom =
      plan.rooms.find((r) => r.id === selectedRoomId && r.floor === activeFloor) ??
      plan.rooms.find((r) => r.floor === activeFloor);
    const defaultX = targetRoom
      ? Number((targetRoom.xFt + Math.max(0.5, (targetRoom.widthFt - spec.w) / 2)).toFixed(1))
      : 4;
    const defaultY = targetRoom
      ? Number((targetRoom.yFt + Math.max(0.5, (targetRoom.depthFt - spec.d) / 2)).toFixed(1))
      : 4;

    const rawX = explicitPos ? explicitPos.xFt - spec.w / 2 : defaultX;
    const rawY = explicitPos ? explicitPos.yFt - spec.d / 2 : defaultY;

    const item: FurniturePlacement = {
      id: `furn-${Date.now()}`,
      kind: spec.kind,
      label: lang === 'hi' ? spec.labelHi : spec.label,
      floor: activeFloor,
      xFt: Number(Math.max(0.5, Math.min(plan.plotWidthFt - spec.w - 0.5, rawX)).toFixed(1)),
      yFt: Number(Math.max(0.5, Math.min(plan.plotDepthFt - spec.d - 0.5, rawY)).toFixed(1)),
      widthFt: spec.w,
      depthFt: spec.d,
      rotationDeg: 0,
      brand: pattern.brand,
      priceINR: pattern.priceINR,
      patternId: pattern.id,
      patternLabel: lang === 'hi' ? pattern.labelHi : pattern.label,
      accentHex: pattern.hex,
    };

    setPlan((prev) => ({
      ...prev,
      furniture: [...(prev.furniture ?? []), item],
    }));
    setSelectedFurnitureId(item.id);
    setSelectedOpening(null);
  };

  const handleDropAssetAt = (xFt: number, yFt: number, rawData: string) => {
    let payload: StudioDragPayload | null = dragPayloadRef.current;
    if (rawData) {
      try {
        const parsed = JSON.parse(rawData) as StudioDragPayload;
        if (parsed && (parsed.type === 'furniture' || parsed.type === 'architecture')) {
          payload = parsed;
        }
      } catch {
        // use dragPayloadRef fallback
      }
    }
    setDragPayload(null);
    if (!payload) return;

    if (payload.type === 'architecture') {
      const preset =
        payload.archKind === 'gate'
          ? GATE_DESIGNS.find((g) => g.id === payload.presetId)
          : STAIR_DESIGNS.find((s) => s.id === payload.presetId);
      if (preset) handleApplyArchPreset(preset);
      return;
    }

    const spec = getAssetSpecByKind(payload.kind);
    if (!spec) return;
    const pat = spec.patterns.find((p) => p.id === payload.patternId) ?? spec.patterns[0];
    handleAddFurnitureWithPattern(spec, pat, { xFt, yFt });
  };

  const handleUpdateFurniture = (updated: FurniturePlacement) => {
    setPlan((prev) => ({
      ...prev,
      furniture: (prev.furniture ?? []).map((f) => (f.id === updated.id ? updated : f)),
    }));
  };

  const handleDuplicateFurniture = (source: FurniturePlacement) => {
    pushHistorySnapshot();
    const copy: FurniturePlacement = {
      ...source,
      id: `furn-${Date.now()}`,
      xFt: Number(Math.min(plan.plotWidthFt - source.widthFt - 0.5, source.xFt + 1.5).toFixed(1)),
      yFt: Number(Math.min(plan.plotDepthFt - source.depthFt - 0.5, source.yFt + 1.5).toFixed(1)),
    };
    setPlan((prev) => ({
      ...prev,
      furniture: [...(prev.furniture ?? []), copy],
    }));
    setSelectedFurnitureId(copy.id);
  };

  const handleDeleteFurniture = (id: string) => {
    pushHistorySnapshot();
    setPlan((prev) => ({
      ...prev,
      furniture: (prev.furniture ?? []).filter((f) => f.id !== id),
    }));
  };

  const handleThemeSwitch = (themeName: InteriorThemeName) => {
    pushHistorySnapshot();
    setPlan((prev) => applyInteriorThemeToPlan(prev, themeName));
  };

  const handleFinishTierChange = (tier: HousePlan['finishTier']) => {
    pushHistorySnapshot();
    setInputs((prev) => ({ ...prev, finishTier: tier }));
    setPlan((prev) => {
      let nextPlan = { ...prev, finishTier: tier };
      for (const cat of BRAND_CATEGORIES) {
        const matched =
          BRAND_PRODUCTS.find((p) => p.category === cat.id && p.tier === tier) ??
          BRAND_PRODUCTS.find((p) => p.category === cat.id);
        if (matched) {
          nextPlan = applyBrandProductToPlan(nextPlan, matched);
        }
      }
      const recalc = recalculatePlanBOQ(
        nextPlan.rooms,
        tier,
        nextPlan.floors,
        nextPlan.kitchenConfig,
        nextPlan.brandSelections,
        nextPlan.city
      );
      return {
        ...nextPlan,
        finishTier: tier,
        totalBuiltUpSqFt: recalc.builtUpSqFt,
        materialsBOQ: recalc.materialsBOQ,
        costBreakdown: recalc.costBreakdown,
        estimatedCostLakhs: recalc.estimatedCostLakhs,
      };
    });
  };

  const handleSaveProject = () => {
    setSavedPlans((prev) => {
      const exists = prev.some((p) => p.id === plan.id);
      if (exists) return prev.map((p) => (p.id === plan.id ? plan : p));
      return [plan, ...prev].slice(0, 8);
    });
    setSavedToast(lang === 'hi' ? 'सेव हो गया' : 'Saved');
    window.setTimeout(() => setSavedToast(null), 2200);
  };

  const addToQuoteCart = (item: QuoteCartItem) => {
    setQuoteCart((prev) => {
      const existing = prev.find((q) => q.id === item.id);
      if (existing) {
        return prev.map((q) =>
          q.id === item.id ? { ...q, quantity: q.quantity + item.quantity } : q
        );
      }
      return [...prev, item];
    });
  };

  const handleAddMaterial = (mat: MaterialVendorItem, recommendedQty: number) => {
    addToQuoteCart({
      id: mat.id,
      kind: 'material',
      title: lang === 'hi' ? mat.nameHi : mat.name,
      subtitle: `${mat.supplierName} · ${mat.area}`,
      unitPriceINR: mat.priceINR,
      quantity: Math.max(1, Math.round(recommendedQty)),
      unitLabel: mat.unit,
    });
    setQuoteOpen(true);
  };

  const handleBookProvider = (pro: ServiceProvider) => {
    addToQuoteCart({
      id: pro.id,
      kind: 'service',
      title: `${pro.name} (${lang === 'hi' ? pro.roleHi : pro.role})`,
      subtitle: `${pro.firm} · ${pro.area}`,
      unitPriceINR: pro.consultationFeeINR,
      quantity: 1,
      unitLabel: lang === 'hi' ? 'विज़िट' : 'Visit',
    });
    setQuoteOpen(true);
  };

  const handleAddAllBoqToQuote = () => {
    SURAT_MATERIALS.slice(0, 4).forEach((mat) => {
      const qty =
        mat.category === 'Cement'
          ? Math.round(plan.totalBuiltUpSqFt * 0.44)
          : mat.category === 'TMT Steel'
          ? Math.max(1, Math.round((plan.totalBuiltUpSqFt * 3.9) / 1000))
          : 50;
      addToQuoteCart({
        id: mat.id,
        kind: 'material',
        title: lang === 'hi' ? mat.nameHi : mat.name,
        subtitle: `${mat.supplierName} · ${mat.area}`,
        unitPriceINR: mat.priceINR,
        quantity: qty,
        unitLabel: mat.unit,
      });
    });
    setQuoteOpen(true);
  };

  const activeCameraMode: View3DCamera = studioView === 'inside' ? 'inside' : view3DStyle;
  const planQuality = useMemo(() => validatePlanQuality(plan), [plan]);
  const plotMetrics = useMemo(() => computePlotMetrics(plan, setback), [plan, setback]);
  const effectiveCostLakhs = useMemo(() => {
    if (customRatePerSqFt && customRatePerSqFt > 500) {
      return Number(((plan.totalBuiltUpSqFt * customRatePerSqFt) / 100000).toFixed(1));
    }
    return plan.estimatedCostLakhs;
  }, [customRatePerSqFt, plan.totalBuiltUpSqFt, plan.estimatedCostLakhs]);
  const budgetDiffLakhs = Number((effectiveCostLakhs - inputs.budgetLakhs).toFixed(1));

  const handleAutoFixPlan = () => {
    rebuildLayoutsFromInputs(
      {
        ...inputs,
        plotWidthFt: plan.plotWidthFt,
        plotDepthFt: plan.plotDepthFt,
        facingDirection: plan.facingDirection,
        city: plan.city,
        floors: plan.floors,
        bedrooms: plan.bedrooms,
        bathrooms: plan.bathrooms,
        hasParking: plan.hasParking,
        hasPooja: plan.hasPooja,
      },
      plan.variantKey
    );
  };

  const handleShareWhatsApp = async () => {
    const text = buildWhatsAppSummary(
      { ...plan, budgetLakhs: inputs.budgetLakhs },
      lang,
      setback,
      customRatePerSqFt
    );
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      const ta = document.createElement('textarea');
      ta.value = text;
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      document.body.removeChild(ta);
    }
    setStatusNote(
      lang === 'hi'
        ? 'WhatsApp समरी कॉपी हो गई — अब परिवार या मिस्त्री को पेस्ट करके भेजें!'
        : 'Plan brief copied! Paste directly into WhatsApp for family or contractor.'
    );
  };

  const navItems: readonly [AppStage, string][] = [
    ['plot', t.navHome],
    ['studio', t.navStudio],
    ['materials', t.navMaterials],
    ['builders', t.navBuilders],
  ];

  return (
    <div
      className={
        stage === 'studio'
          ? 'flex h-screen flex-col overflow-hidden bg-[#FAFAF8] text-[#141518]'
          : 'min-h-screen bg-[#F7F5F0] text-[#141518] flex flex-col'
      }
    >
      {/* Strict 3-Zone Flush-Tab Top Bar (shown outside full-screen Studio) */}
      {stage !== 'studio' && (
      <header className="sticky top-0 z-30 border-b border-[#E4DFD4] bg-white/95 backdrop-blur-md">
        <div className="mx-auto flex max-w-[1440px] items-center justify-between gap-8 px-6">
          <button
            type="button"
            onClick={() => setStage('plot')}
            className="py-4 font-editorial text-2xl font-bold tracking-tight text-[#141518] whitespace-nowrap shrink-0"
          >
            GharSutra
          </button>

          <nav className="hidden md:flex items-center gap-9 text-sm font-medium">
            {navItems.map(([id, label]) => (
              <button
                key={id}
                type="button"
                onClick={() => setStage(id)}
                className={`border-b-2 py-4 transition-colors whitespace-nowrap shrink-0 ${
                  stage === id
                    ? 'border-[#9E7B3B] text-[#141518] font-semibold'
                    : 'border-transparent text-[#64625B] hover:text-[#141518]'
                }`}
              >
                {label}
              </button>
            ))}
          </nav>

          <div className="flex items-center shrink-0 py-3">
            <button
              type="button"
              onClick={() => setQuoteOpen(true)}
              className="rounded-lg bg-[#141518] px-4 py-2 text-xs font-semibold text-white hover:bg-[#9E7B3B] transition-colors whitespace-nowrap shrink-0"
            >
              {quoteCart.length > 0 ? `${t.ctaBuilders} (${quoteCart.length})` : t.ctaBuilders}
            </button>
          </div>
        </div>

        <div className="flex md:hidden items-center gap-1.5 overflow-x-auto border-t border-[#ECE8DF] px-4 py-2">
          {navItems.map(([id, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => setStage(id)}
              className={`rounded-md px-3 py-1.5 text-xs font-medium whitespace-nowrap shrink-0 ${
                stage === id ? 'bg-[#141518] text-white' : 'text-[#4A4842]'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </header>
      )}

      <main
        className={
          stage === 'studio'
            ? 'flex min-h-0 flex-1 flex-col overflow-hidden w-full'
            : 'mx-auto w-full flex-1 max-w-[1440px] px-6 py-6'
        }
      >
        {/* STAGE 1: ARCHITECTURAL LANDING PAGE */}
        {stage === 'plot' && (
          <LandingPage
            lang={lang}
            onToggleLang={() => setLang((prev) => (prev === 'en' ? 'hi' : 'en'))}
            inputs={inputs}
            plan={plan}
            variants={variants}
            generating={generating}
            onUpdateInputs={updateInputsLive}
            onSelectVariant={handleSelectVariant}
            onOpenInStudio={(variant) => {
              if (variant) handleSelectVariant(variant);
              setStage('studio');
              setStudioView('2d');
              setSidebarOpen(true);
              setSelectedRoomId(null);
              setRailTab('layouts');
            }}
            onLaunchPreset={handleLaunchPreset}
            onSubmitCustom={handleGenerateFromStage1}
            onJumpTo3DVilla={() => {
              setStage('studio');
              setStudioView('3d');
              setView3DStyle('outside');
            }}
            onJumpToInteriorTour={(roomType) => {
              const target =
                (roomType ? plan.rooms.find((r) => r.type === roomType) : null) ??
                plan.rooms.find((r) => r.type === 'living') ??
                plan.rooms[0] ??
                null;
              if (target) {
                setSelectedRoomId(target.id);
                setFocusRoomId(target.id);
                setActiveFloor(target.floor);
              }
              setStage('studio');
              setStudioView('inside');
            }}
            onJumpToMaterialGuide={() => setStage('materials')}
          />
        )}

        {/* STAGE 2: FULL-SCREEN PLANNER 5D / COOHOM-STYLE STUDIO */}
        {stage === 'studio' && (
          <div className="flex h-full min-h-0 flex-1 flex-col overflow-hidden">
            {/* Single Sleek 48px Studio App Bar */}
            <div className="flex h-12 shrink-0 items-center justify-between gap-2 border-b border-[#E4DFD4] bg-white px-3">
              {/* Left: Brand + Back + Plot Chip */}
              <div className="flex items-center gap-2.5 min-w-0">
                <button
                  type="button"
                  onClick={() => setStage('plot')}
                  title={lang === 'hi' ? 'होम पर वापस जाएं' : 'Back to Overview'}
                  className="inline-flex items-center gap-1.5 rounded-lg px-2 py-1 text-xs font-semibold text-[#141518] hover:bg-[#F3EFE6] whitespace-nowrap shrink-0"
                >
                  <ArrowLeft className="h-3.5 w-3.5 text-[#64625B]" />
                  <span className="font-editorial text-base font-bold tracking-tight">GharSutra</span>
                </button>
                <span className="hidden lg:inline text-[#D8D2C5]">|</span>
                <span className="hidden lg:inline truncate font-mono text-[11px] tabular-nums text-[#64625B]">
                  {plan.plotWidthFt}&apos;×{plan.plotDepthFt}&apos; · {plan.facingDirection} · {plan.city.split(',')[0]}
                </span>
              </div>

              {/* Center: Single Clean View Switcher + Floor Toggle */}
              <div className="flex items-center gap-1.5">
                <div className="flex items-center rounded-lg bg-[#F3EFE6] p-0.5">
                  {(
                    [
                      ['2d', '2D'],
                      ['split', lang === 'hi' ? 'साथ' : 'Split'],
                      ['outside', '3D'],
                      ['cutaway', lang === 'hi' ? 'कट' : 'Cut'],
                      ['inside', lang === 'hi' ? 'टूर' : 'Walk'],
                    ] as const
                  ).map(([key, label]) => {
                    const active =
                      key === 'split'
                        ? studioView === 'split'
                        : key === '2d'
                        ? studioView === '2d'
                        : key === 'inside'
                        ? studioView === 'inside'
                        : studioView === '3d' && view3DStyle === key;
                    return (
                      <button
                        key={key}
                        type="button"
                        onClick={() => {
                          if (key === 'split') {
                            setStudioView('split');
                            if (typeof window !== 'undefined' && window.innerWidth < 1680) {
                              setSidebarOpen(false);
                            }
                          } else if (key === '2d') {
                            setStudioView('2d');
                          } else if (key === 'inside') {
                            setStudioView('inside');
                          } else {
                            setStudioView('3d');
                            setView3DStyle(key);
                          }
                        }}
                        className={`rounded-md px-2.5 sm:px-3 py-1 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                          active
                            ? 'bg-[#141518] text-white shadow-xs'
                            : 'text-[#4A4842] hover:text-[#141518]'
                        }`}
                      >
                        {label}
                      </button>
                    );
                  })}
                </div>

                {plan.floors === 2 && (
                  <div className="flex items-center rounded-lg border border-[#E4DFD4] bg-white p-0.5">
                    {([0, 1] as const).map((fl) => (
                      <button
                        key={fl}
                        type="button"
                        onClick={() => {
                          setActiveFloor(fl);
                          setSelectedOpening(null);
                          setSelectedFurnitureId(null);
                          setSelectedRoomId(null);
                        }}
                        className={`rounded-md px-2 py-1 text-[11px] font-semibold whitespace-nowrap ${
                          activeFloor === fl ? 'bg-[#9E7B3B] text-white' : 'text-[#4A4842] hover:text-[#141518]'
                        }`}
                      >
                        {fl === 0 ? 'G' : '1F'}
                      </button>
                    ))}
                  </div>
                )}
              </div>

              {/* Right: Undo/Redo + Saved + Save + Next Step */}
              <div className="flex items-center gap-1.5 shrink-0">
                <div className="hidden sm:inline-flex items-center rounded-lg border border-[#E4DFD4] bg-white p-0.5">
                  <button
                    type="button"
                    onClick={handleUndo}
                    disabled={historyPast.length === 0}
                    title={lang === 'hi' ? 'पीछे जाएं (Ctrl+Z)' : 'Undo (Ctrl+Z)'}
                    className="rounded p-1 text-[#141518] hover:bg-[#FAF8F3] disabled:opacity-30"
                  >
                    <Undo2 className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={handleRedo}
                    disabled={historyFuture.length === 0}
                    title={lang === 'hi' ? 'आगे बढ़ें (Ctrl+Y)' : 'Redo (Ctrl+Y)'}
                    className="rounded p-1 text-[#141518] hover:bg-[#FAF8F3] disabled:opacity-30"
                  >
                    <Redo2 className="h-3.5 w-3.5" />
                  </button>
                </div>

                {savedPlans.length > 1 && (
                  <div className="relative hidden xl:inline-flex items-center">
                    <FolderOpen className="pointer-events-none absolute left-2 h-3.5 w-3.5 text-[#64625B]" />
                    <select
                      aria-label="Saved plans"
                      value={plan.id}
                      onChange={(e) => {
                        const found = savedPlans.find((p) => p.id === e.target.value);
                        if (found) setPlan(found);
                      }}
                      className="max-w-[140px] rounded-lg border border-[#E4DFD4] bg-white py-1 pr-2 pl-7 text-[11px] font-medium text-[#141518]"
                    >
                      {savedPlans.map((sp) => (
                        <option key={sp.id} value={sp.id}>
                          {sp.projectTitle}
                        </option>
                      ))}
                    </select>
                  </div>
                )}

                <button
                  type="button"
                  onClick={handleSaveProject}
                  className="inline-flex items-center gap-1 rounded-lg border border-[#E4DFD4] bg-white px-2.5 py-1 text-xs font-medium text-[#141518] hover:bg-[#FAF8F3] whitespace-nowrap"
                >
                  <Save className="h-3.5 w-3.5" />
                  <span className="hidden md:inline">{savedToast || (lang === 'hi' ? 'सेव' : 'Save')}</span>
                </button>

                <button
                  type="button"
                  onClick={() => setStage('materials')}
                  className="inline-flex items-center gap-1 rounded-lg bg-[#9E7B3B] px-3 py-1 text-xs font-semibold text-white hover:bg-[#8A6826] transition-colors whitespace-nowrap"
                >
                  <span className="hidden sm:inline">{lang === 'hi' ? 'ब्रांड व लागत' : 'Cost & Brands'}</span>
                  <ArrowRight className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>

            {statusNote && (
              <div className="flex shrink-0 items-center justify-between gap-2 border-b border-[#D4AF6A] bg-[#FAF5EB] px-4 py-1.5 text-xs font-medium text-[#141518]">
                <span>{statusNote}</span>
                <button
                  type="button"
                  onClick={() => setStatusNote(null)}
                  className="rounded p-0.5 text-[#64625B] hover:text-[#141518]"
                  aria-label="Dismiss notice"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>
            )}

            {/* Edge-to-Edge Workspace: Dark Slim Icon Rail + Collapsible Drawer + Full-Bleed Canvas */}
            <div className="flex min-h-0 flex-1 flex-row overflow-hidden">
              {/* Far-Left Dark Icon Rail (Planner 5D / Coohom / Figma pattern) */}
              <nav className="flex w-[58px] shrink-0 flex-col items-center gap-1.5 border-r border-[#23242A] bg-[#141518] py-3">
                {(
                  [
                    { id: 'layouts', icon: LayoutGrid, en: 'Plans', hi: 'नक्शे' },
                    { id: 'furniture', icon: Sofa, en: 'Catalog', hi: 'मॉडल' },
                    { id: 'style', icon: SlidersHorizontal, en: 'Room', hi: 'रूम' },
                  ] as const
                ).map(({ id, icon: Icon, en, hi }) => {
                  const active = sidebarOpen && railTab === id;
                  return (
                    <button
                      key={id}
                      type="button"
                      onClick={() => {
                        if (sidebarOpen && railTab === id) {
                          setSidebarOpen(false);
                        } else {
                          setRailTab(id);
                          setSidebarOpen(true);
                        }
                      }}
                      title={lang === 'hi' ? hi : en}
                      className={`flex w-12 flex-col items-center justify-center gap-0.5 rounded-lg py-2 text-[10px] font-medium transition-colors ${
                        active
                          ? 'bg-[#B68D40] text-[#141518] font-semibold'
                          : 'text-[#B8B2A6] hover:bg-white/10 hover:text-white'
                      }`}
                    >
                      <Icon className="h-4 w-4" />
                      <span>{lang === 'hi' ? hi : en}</span>
                    </button>
                  );
                })}

                <div className="my-1.5 h-px w-8 bg-white/10" />

                <button
                  type="button"
                  onClick={() => setShowBudgetModal(true)}
                  title={lang === 'hi' ? 'बजट और मटेरियल हिसाब' : 'Budget & Materials'}
                  className="flex w-12 flex-col items-center justify-center gap-0.5 rounded-lg py-2 text-[10px] font-medium text-[#B8B2A6] hover:bg-white/10 hover:text-white transition-colors"
                >
                  <Calculator className="h-4 w-4" />
                  <span>{lang === 'hi' ? 'बजट' : 'Cost'}</span>
                </button>
              </nav>

              {/* Collapsible Flush Tool Drawer */}
              {sidebarOpen && (
                <aside className="flex h-full w-[285px] sm:w-[300px] shrink-0 flex-col gap-3 overflow-y-auto border-r border-[#E4DFD4] bg-[#F7F5F0] p-3">
                  <div className="flex items-center justify-between px-0.5">
                    <span className="text-xs font-bold uppercase tracking-wider text-[#64625B]">
                      {railTab === 'layouts'
                        ? lang === 'hi'
                          ? 'तैयार नक्शे व प्लॉट'
                          : 'Plans & Plot'
                        : railTab === 'furniture'
                        ? lang === 'hi'
                          ? 'फर्नीचर व मॉडल'
                          : '3D Catalog'
                        : lang === 'hi'
                        ? 'कमरा व रंग'
                        : 'Room Editor'}
                    </span>
                    <button
                      type="button"
                      onClick={() => setSidebarOpen(false)}
                      className="rounded p-1 text-[#64625B] hover:bg-[#E4DFD4]/60 hover:text-[#141518]"
                      title={lang === 'hi' ? 'पैनल बंद करें' : 'Collapse panel'}
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  </div>

                  {railTab === 'style' && (
                    <div className="space-y-4">
                      <RoomInspector
                        rooms={plan.rooms}
                        room={selectedRoom}
                        activeFloor={activeFloor}
                        plotWidthFt={plan.plotWidthFt}
                        plotDepthFt={plan.plotDepthFt}
                        kitchenConfig={plan.kitchenConfig}
                        brandSelections={plan.brandSelections}
                        selectedOpening={selectedOpening}
                        selectedDoor={selectedDoor}
                        selectedWindow={selectedWindow}
                        lang={lang}
                        onSelectRoom={(id) => {
                          setSelectedRoomId(id);
                          setFocusRoomId(id);
                          setSelectedOpening(null);
                          const rm = plan.rooms.find((r) => r.id === id);
                          if (rm && rm.floor !== activeFloor) {
                            setActiveFloor(rm.floor);
                          }
                        }}
                        onChangeRoom={handleUpdateRoom}
                        onAddRoom={handleAddRoom}
                        onDeleteRoom={handleDeleteRoom}
                        onAddDoorToRoom={handleAddDoorToRoom}
                        onAddWindowToRoom={handleAddWindowToRoom}
                        onUpdateDoor={handleUpdateDoor}
                        onDeleteDoor={handleDeleteDoor}
                        onUpdateWindow={handleUpdateWindow}
                        onDeleteWindow={handleDeleteWindow}
                        onClearOpening={() => setSelectedOpening(null)}
                        onChangeKitchen={handleUpdateKitchen}
                        onApplyBrandProduct={handleApplyBrandProduct}
                        onTourRoom={(roomId) => {
                          setFocusRoomId(roomId);
                          setStudioView('inside');
                        }}
                      />

                      <div className="rounded-xl border border-[#E4DFD4] bg-white p-3.5 space-y-2">
                        <div className="flex items-center gap-1.5 text-xs font-semibold text-[#141518]">
                          <Palette className="h-3.5 w-3.5 text-[#8A6826]" />
                          {lang === 'hi' ? 'घर की थीम' : 'Home Theme'}
                        </div>
                        <div className="grid grid-cols-2 gap-1.5">
                          {(Object.keys(INTERIOR_THEMES) as InteriorThemeName[]).map((themeName) => {
                            const active = plan.interiorTheme === themeName;
                            const info = INTERIOR_THEMES[themeName];
                            const shortLabel = (lang === 'hi' ? info.nameHi : themeName).split(' ')[0];
                            return (
                              <button
                                key={themeName}
                                type="button"
                                onClick={() => handleThemeSwitch(themeName)}
                                title={lang === 'hi' ? info.nameHi : themeName}
                                className={`flex items-center justify-between gap-1.5 rounded-lg border px-2.5 py-1.5 text-left transition-colors ${
                                  active
                                    ? 'border-[#9E7B3B] bg-[#FAF5EB] font-semibold'
                                    : 'border-[#E4DFD4] bg-white hover:border-[#9E7B3B]/60'
                                }`}
                              >
                                <span className="truncate text-[11px] text-[#141518]">
                                  {shortLabel}
                                </span>
                                <span
                                  className="h-3 w-3 shrink-0 rounded-full border border-[#D8D2C5]"
                                  style={{ backgroundColor: info.accentHex }}
                                />
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    </div>
                  )}

                  {railTab === 'layouts' && (
                    <div className="space-y-3">
                      {/* 1-Click Proper Indian House Templates */}
                      <div className="rounded-xl border border-[#E4DFD4] bg-white p-3 space-y-2">
                        <div className="text-[11px] font-semibold text-[#141518]">
                          {lang === 'hi' ? 'तैयार भारतीय नक्शे (1-क्लिक)' : 'Ready Indian Plans (1-Click)'}
                        </div>
                        <div className="grid grid-cols-1 gap-1.5">
                          {CURATED_INDIAN_PRESETS.map((preset) => {
                            const isMatch =
                              plan.plotWidthFt === preset.inputs.plotWidthFt &&
                              plan.plotDepthFt === preset.inputs.plotDepthFt &&
                              plan.floors === preset.inputs.floors &&
                              plan.bedrooms === preset.inputs.bedrooms;
                            return (
                              <button
                                key={preset.id}
                                type="button"
                                onClick={() => {
                                  setInputs(preset.inputs);
                                  const built = buildAllThreeVariants(
                                    preset.inputs,
                                    preset.theme,
                                    preset.inputs.finishTier
                                  );
                                  setVariants(built);
                                  const picked =
                                    built.find((v) => v.variantKey === preset.variantKey) ?? built[0];
                                  setPlan(picked);
                                  setActiveFloor(0);
                                  setSelectedRoomId(picked.rooms[0]?.id ?? null);
                                  setFocusRoomId(
                                    picked.rooms.find((r) => r.type === 'living')?.id ??
                                      picked.rooms[0]?.id ??
                                      null
                                  );
                                  setSelectedOpening(null);
                                  setSelectedFurnitureId(null);
                                  setStatusNote(
                                    lang === 'hi'
                                      ? `${preset.labelHi} तैयार है — अब आप 2D और 3D दोनों में बदलाव कर सकते हैं।`
                                      : `Loaded ${preset.labelEn} — edit directly in 2D and see live 3D.`
                                  );
                                }}
                                className={`flex items-center justify-between gap-2 rounded-lg border px-2.5 py-2 text-left transition-colors ${
                                  isMatch
                                    ? 'border-[#9E7B3B] bg-[#FAF5EB]'
                                    : 'border-[#E4DFD4] bg-[#FAF8F3] hover:border-[#9E7B3B]'
                                }`}
                              >
                                <span className="truncate text-[11px] font-semibold text-[#141518]">
                                  {lang === 'hi' ? preset.labelHi : preset.labelEn}
                                </span>
                                <span className="shrink-0 rounded bg-white px-1.5 py-0.5 font-mono text-[10px] font-medium text-[#8A6826]">
                                  {preset.badge}
                                </span>
                              </button>
                            );
                          })}
                        </div>
                      </div>

                      {/* Live Plot Size, Facing & City Customizer */}
                      <div className="rounded-xl border border-[#E4DFD4] bg-white p-3.5 space-y-3">
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-1.5 text-xs font-semibold text-[#141518]">
                            <Ruler className="h-3.5 w-3.5 text-[#8A6826]" />
                            {lang === 'hi' ? 'प्लॉट, दिशा और शहर' : 'Plot, Facing & Region'}
                          </div>
                          <span className="font-mono text-[10px] tabular-nums text-[#64625B]">
                            {Math.round((plan.plotWidthFt * plan.plotDepthFt) / 9)}{' '}
                            {getRegionInfo(plan.city).landUnit}
                          </span>
                        </div>

                        <div className="grid grid-cols-2 gap-2">
                          <label className="text-[11px] font-medium text-[#4A4842]">
                            {lang === 'hi' ? 'चौड़ाई (ft)' : 'Width (ft)'}
                            <input
                              type="number"
                              min={16}
                              max={70}
                              value={plan.plotWidthFt}
                              onChange={(e) => {
                                const v = Number(e.target.value);
                                if (v >= 16 && v <= 70) {
                                  handleStudioPlotRescale(
                                    v,
                                    plan.plotDepthFt,
                                    plan.facingDirection,
                                    plan.city
                                  );
                                }
                              }}
                              className="mt-1 w-full rounded-lg border border-[#D8D2C5] bg-[#FAF8F3] px-2.5 py-1.5 font-mono text-xs font-semibold tabular-nums text-[#141518]"
                            />
                          </label>
                          <label className="text-[11px] font-medium text-[#4A4842]">
                            {lang === 'hi' ? 'गहराई (ft)' : 'Depth (ft)'}
                            <input
                              type="number"
                              min={24}
                              max={95}
                              value={plan.plotDepthFt}
                              onChange={(e) => {
                                const v = Number(e.target.value);
                                if (v >= 24 && v <= 95) {
                                  handleStudioPlotRescale(
                                    plan.plotWidthFt,
                                    v,
                                    plan.facingDirection,
                                    plan.city
                                  );
                                }
                              }}
                              className="mt-1 w-full rounded-lg border border-[#D8D2C5] bg-[#FAF8F3] px-2.5 py-1.5 font-mono text-xs font-semibold tabular-nums text-[#141518]"
                            />
                          </label>
                        </div>

                        <div className="grid grid-cols-2 gap-2">
                          <label className="text-[11px] font-medium text-[#4A4842]">
                            {lang === 'hi' ? 'दिशा (रोड)' : 'Road Facing'}
                            <select
                              value={plan.facingDirection}
                              onChange={(e) =>
                                handleStudioPlotRescale(
                                  plan.plotWidthFt,
                                  plan.plotDepthFt,
                                  e.target.value as HousePlan['facingDirection'],
                                  plan.city
                                )
                              }
                              className="mt-1 w-full rounded-lg border border-[#D8D2C5] bg-white px-2 py-1.5 text-xs font-medium text-[#141518]"
                            >
                              <option value="East">{lang === 'hi' ? 'पूर्व (East)' : 'East'}</option>
                              <option value="North">{lang === 'hi' ? 'उत्तर (North)' : 'North'}</option>
                              <option value="West">{lang === 'hi' ? 'पश्चिम (West)' : 'West'}</option>
                              <option value="South">{lang === 'hi' ? 'दक्षिण (South)' : 'South'}</option>
                            </select>
                          </label>
                          <label className="text-[11px] font-medium text-[#4A4842]">
                            {lang === 'hi' ? 'शहर / रेट्स' : 'City & Rates'}
                            <select
                              value={plan.city}
                              onChange={(e) =>
                                handleStudioPlotRescale(
                                  plan.plotWidthFt,
                                  plan.plotDepthFt,
                                  plan.facingDirection,
                                  e.target.value
                                )
                              }
                              className="mt-1 w-full rounded-lg border border-[#D8D2C5] bg-white px-2 py-1.5 text-xs font-medium text-[#141518]"
                            >
                              {INDIAN_REGIONS.map((reg) => (
                                <option key={reg.city} value={reg.city}>
                                  {reg.city}
                                </option>
                              ))}
                            </select>
                          </label>
                        </div>

                        {/* Municipal Open Margin / Setback Presets */}
                        <div className="space-y-1.5 border-t border-[#ECE8DF] pt-2.5">
                          <div className="flex items-center justify-between text-[11px] font-medium text-[#4A4842]">
                            <span>{lang === 'hi' ? 'सेटबैक / खुली मार्जिन' : 'Open Margin (Setback)'}</span>
                            <span className="font-mono text-[10px] text-[#047857]">
                              FSI {plotMetrics.fsi} · {plotMetrics.groundCoveragePct}%
                            </span>
                          </div>
                          <div className="grid grid-cols-3 gap-1">
                            {SETBACK_PRESETS.map((sp) => {
                              const isAct =
                                setback.front === sp.value.front &&
                                setback.rear === sp.value.rear &&
                                setback.left === sp.value.left;
                              return (
                                <button
                                  key={sp.id}
                                  type="button"
                                  onClick={() => setSetback(sp.value)}
                                  className={`rounded-md border px-1.5 py-1 text-[10px] font-semibold transition-colors ${
                                    isAct
                                      ? 'border-[#059669] bg-emerald-50 text-emerald-800'
                                      : 'border-[#E4DFD4] bg-[#FAF8F3] text-[#4A4842] hover:border-[#059669]/60'
                                  }`}
                                >
                                  {lang === 'hi' ? sp.labelHi : sp.labelEn}
                                </button>
                              );
                            })}
                          </div>
                        </div>

                        <button
                          type="button"
                          onClick={() => handleAutoFixPlan()}
                          className="inline-flex w-full items-center justify-center gap-1.5 rounded-lg border border-[#D8D2C5] bg-[#FAF8F3] py-1.5 text-[11px] font-semibold text-[#141518] hover:border-[#9E7B3B]"
                        >
                          <RefreshCw className="h-3 w-3 text-[#8A6826]" />
                          {lang === 'hi'
                            ? 'वास्तु के अनुसार फिर से लेआउट बनाएं'
                            : 'Re-Generate Vastu Layout'}
                        </button>
                      </div>

                      <div className="space-y-2.5">
                        {variants.map((variant) => {
                          const isCurrent = variant.variantKey === plan.variantKey;
                          return (
                            <button
                              key={variant.variantKey}
                              type="button"
                              onClick={() => handleSelectVariant(variant)}
                              className={`w-full rounded-xl border bg-white p-3 text-left transition-colors ${
                                isCurrent
                                  ? 'border-[#9E7B3B] ring-1 ring-[#9E7B3B]'
                                  : 'border-[#E4DFD4] hover:border-[#9E7B3B]/60'
                              }`}
                            >
                              <div className="flex items-center justify-between gap-2 text-xs">
                                <span className="font-semibold text-[#141518]">
                                  {lang === 'hi' ? variant.variantLabelHi : variant.variantLabel}
                                </span>
                                <span className="font-mono tabular-nums text-[#8A6826] font-semibold">
                                  ₹{variant.estimatedCostLakhs.toFixed(1)}L
                                </span>
                              </div>

                              <div className="mt-2 rounded-lg border border-[#ECE8DF] bg-[#FAF8F3] p-1">
                                <svg
                                  viewBox={`0 0 ${variant.plotWidthFt * 10} ${variant.plotDepthFt * 10}`}
                                  className="mx-auto h-20 w-full"
                                >
                                  {variant.rooms
                                    .filter((r) => r.floor === 0)
                                    .map((r) => (
                                      <rect
                                        key={r.id}
                                        x={r.xFt * 10}
                                        y={r.yFt * 10}
                                        width={r.widthFt * 10}
                                        height={r.depthFt * 10}
                                        fill={r.wallColor}
                                        stroke="#141518"
                                        strokeWidth={2.5}
                                      />
                                    ))}
                                </svg>
                              </div>

                              <div className="mt-1.5 flex items-center justify-between text-[11px] text-[#64625B]">
                                <span className="font-mono tabular-nums">
                                  {variant.totalBuiltUpSqFt} {lang === 'hi' ? 'वर्ग फुट' : 'sq.ft.'}
                                </span>
                                {isCurrent && (
                                  <span className="inline-flex items-center gap-1 font-semibold text-[#8A6826]">
                                    <Check className="h-3 w-3" />
                                    {lang === 'hi' ? 'चुना हुआ' : 'Active'}
                                  </span>
                                )}
                              </div>
                            </button>
                          );
                        })}
                      </div>

                      <div className="rounded-xl border border-[#E4DFD4] bg-white p-4 space-y-3">
                        <div className="flex items-center gap-2 text-xs font-semibold text-[#141518]">
                          <Wand2 className="h-4 w-4 text-[#8A6826]" />
                          {lang === 'hi' ? 'तुरंत बदलाव करें' : 'Quick Plot Adjustments'}
                        </div>

                        <div className="flex flex-wrap gap-1.5">
                          <button
                            type="button"
                            onClick={() => updateInputsLive({ floors: inputs.floors === 2 ? 1 : 2 })}
                            className="rounded-lg border border-[#E4DFD4] bg-[#FAF8F3] px-2.5 py-1.5 text-xs font-medium text-[#141518] hover:border-[#9E7B3B]"
                          >
                            {inputs.floors === 2 ? t.floor1 : t.floor2}
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              updateInputsLive({ bedrooms: Math.min(5, inputs.bedrooms + 1) })
                            }
                            className="rounded-lg border border-[#E4DFD4] bg-[#FAF8F3] px-2.5 py-1.5 text-xs font-medium text-[#141518] hover:border-[#9E7B3B]"
                          >
                            {lang === 'hi' ? '+1 बेडरूम' : '+1 Bedroom'}
                          </button>
                          <button
                            type="button"
                            onClick={() => updateInputsLive({ hasPooja: !inputs.hasPooja })}
                            className="rounded-lg border border-[#E4DFD4] bg-[#FAF8F3] px-2.5 py-1.5 text-xs font-medium text-[#141518] hover:border-[#9E7B3B]"
                          >
                            {inputs.hasPooja
                              ? lang === 'hi'
                                ? 'पूजा हटाएं'
                                : 'Remove Pooja'
                              : lang === 'hi'
                              ? '+ पूजा घर'
                              : '+ Pooja Room'}
                          </button>
                        </div>

                        <form onSubmit={handleQuickEditSubmit} className="space-y-2 border-t border-[#ECE8DF] pt-3">
                          <textarea
                            rows={2}
                            value={quickPrompt}
                            onChange={(e) => setQuickPrompt(e.target.value)}
                            placeholder={t.quickEditPlaceholder}
                            className="w-full rounded-lg border border-[#D8D2C5] px-3 py-2 text-xs text-[#141518] focus:border-[#9E7B3B] focus:outline-none"
                          />
                          <button
                            type="submit"
                            disabled={generating || !quickPrompt.trim()}
                            className="inline-flex w-full items-center justify-center gap-1.5 rounded-lg bg-[#141518] py-2 text-xs font-medium text-white hover:bg-[#9E7B3B] disabled:opacity-50"
                          >
                            {generating && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                            {t.applyEdit}
                          </button>
                        </form>
                      </div>
                    </div>
                  )}

                  {railTab === 'furniture' && (
                    <AssetCatalogPanel
                      furniture={plan.furniture ?? []}
                      activeFloor={activeFloor}
                      selectedFurnitureId={selectedFurnitureId}
                      targetRoomName={
                        selectedRoom
                          ? lang === 'hi'
                            ? selectedRoom.nameHi
                            : selectedRoom.name
                          : null
                      }
                      activeGateStyle={plan.gateStyle}
                      activeStairStyle={plan.stairStyle}
                      lang={lang}
                      onAddModuleWithPattern={(mod, pat) => handleAddFurnitureWithPattern(mod, pat)}
                      onApplyArchPreset={handleApplyArchPreset}
                      onStartDragPayload={setDragPayload}
                      onSelectPlacedFurniture={(id) => {
                        setSelectedFurnitureId(id);
                        setSelectedRoomId(null);
                        setSelectedOpening(null);
                      }}
                      onDeletePlacedFurniture={(id) => {
                        handleDeleteFurniture(id);
                        if (selectedFurnitureId === id) setSelectedFurnitureId(null);
                      }}
                    />
                  )}
                </aside>
              )}

              {/* Full-Bleed Dominant Canvas (2D, 3D, Walk, or 50/50 Split) */}
              <section className="relative flex min-h-0 flex-1 flex-col overflow-hidden bg-[#FAFAF8]">
                <div className="relative h-full w-full flex-1 overflow-hidden">
                  {studioView === 'split' ? (
                    <div className="grid h-full w-full grid-cols-1 divide-y divide-[#E4DFD4] xl:grid-cols-2 xl:divide-x xl:divide-y-0">
                      <div className="flex h-full min-h-[360px] flex-col overflow-hidden bg-white">
                        <FloorPlan2D
                          plan={plan}
                          lang={lang}
                          activeFloor={activeFloor}
                          selectedRoomId={selectedRoomId}
                          selectedFurnitureId={selectedFurnitureId}
                          selectedOpening={selectedOpening}
                          isAssetDragging={dragPayload !== null}
                          setback={setback}
                          onAutoFixPlan={handleAutoFixPlan}
                          onShareWhatsApp={handleShareWhatsApp}
                          onDropAssetAt={handleDropAssetAt}
                          onSelectRoom={(id) => {
                            setSelectedRoomId(id);
                            if (id) setFocusRoomId(id);
                          }}
                          onSelectFurniture={setSelectedFurnitureId}
                          onSelectOpening={(sel) => {
                            setSelectedOpening(sel);
                            if (sel) {
                              setRailTab('style');
                              setSidebarOpen(true);
                            }
                          }}
                          onBeginDragGesture={() => pushHistorySnapshot(planRef.current)}
                          onUpdateRoom={handleUpdateRoom}
                          onCreateRoomAt={handleCreateRoomAt}
                          onDeleteRoom={handleDeleteRoom}
                          onUpdateFurniture={handleUpdateFurniture}
                          onDuplicateFurniture={handleDuplicateFurniture}
                          onDeleteFurniture={handleDeleteFurniture}
                          onCreateDoorAt={handleCreateDoorAt}
                          onUpdateDoor={handleUpdateDoor}
                          onDeleteDoor={handleDeleteDoor}
                          onCreateWindowAt={handleCreateWindowAt}
                          onUpdateWindow={handleUpdateWindow}
                          onDeleteWindow={handleDeleteWindow}
                        />
                      </div>
                      <div className="h-full min-h-[360px] overflow-hidden">
                        <HousePreview3D
                          plan={plan}
                          cameraMode={view3DStyle}
                          eveningMode={eveningMode}
                          selectedRoomId={selectedRoomId}
                          focusRoomId={focusRoomId}
                          activeFloor={activeFloor}
                          lang={lang}
                          isAssetDragging={dragPayload !== null}
                          heightClassName="h-full w-full"
                          onDropAssetAt={handleDropAssetAt}
                          onSelectRoom={(id) => {
                            setSelectedRoomId(id);
                            if (id) setFocusRoomId(id);
                          }}
                          onCameraPreset={(mode, roomId) => {
                            if (mode === 'inside') {
                              setStudioView('inside');
                              if (roomId) {
                                setFocusRoomId(roomId);
                                setSelectedRoomId(roomId);
                              }
                            } else {
                              setView3DStyle(mode === 'cutaway' ? 'cutaway' : 'outside');
                            }
                          }}
                          onToggleEvening={() => setEveningMode((v) => !v)}
                        />
                      </div>
                    </div>
                  ) : studioView === '2d' ? (
                    <div className="flex h-full w-full flex-col overflow-hidden bg-white">
                      <FloorPlan2D
                        plan={plan}
                        lang={lang}
                        activeFloor={activeFloor}
                        selectedRoomId={selectedRoomId}
                        selectedFurnitureId={selectedFurnitureId}
                        selectedOpening={selectedOpening}
                        isAssetDragging={dragPayload !== null}
                        setback={setback}
                        onAutoFixPlan={handleAutoFixPlan}
                        onShareWhatsApp={handleShareWhatsApp}
                        onDropAssetAt={handleDropAssetAt}
                        onSelectRoom={(id) => {
                          setSelectedRoomId(id);
                        }}
                        onSelectFurniture={setSelectedFurnitureId}
                        onSelectOpening={(sel) => {
                          setSelectedOpening(sel);
                          if (sel) {
                            setRailTab('style');
                            setSidebarOpen(true);
                          }
                        }}
                        onBeginDragGesture={() => pushHistorySnapshot(planRef.current)}
                        onUpdateRoom={handleUpdateRoom}
                        onCreateRoomAt={handleCreateRoomAt}
                        onDeleteRoom={handleDeleteRoom}
                        onUpdateFurniture={handleUpdateFurniture}
                        onDuplicateFurniture={handleDuplicateFurniture}
                        onDeleteFurniture={handleDeleteFurniture}
                        onCreateDoorAt={handleCreateDoorAt}
                        onUpdateDoor={handleUpdateDoor}
                        onDeleteDoor={handleDeleteDoor}
                        onCreateWindowAt={handleCreateWindowAt}
                        onUpdateWindow={handleUpdateWindow}
                        onDeleteWindow={handleDeleteWindow}
                      />
                    </div>
                  ) : (
                    <HousePreview3D
                      plan={plan}
                      cameraMode={activeCameraMode}
                      eveningMode={eveningMode}
                      selectedRoomId={selectedRoomId}
                      focusRoomId={focusRoomId}
                      activeFloor={activeFloor}
                      lang={lang}
                      isAssetDragging={dragPayload !== null}
                      heightClassName="h-full w-full"
                      onDropAssetAt={handleDropAssetAt}
                      onSelectRoom={(id) => {
                        setSelectedRoomId(id);
                      }}
                      onCameraPreset={(mode, roomId) => {
                        if (mode === 'inside') {
                          setStudioView('inside');
                          if (roomId) {
                            setFocusRoomId(roomId);
                            setSelectedRoomId(roomId);
                          }
                        } else {
                          setStudioView('3d');
                          setView3DStyle(mode === 'cutaway' ? 'cutaway' : 'outside');
                        }
                      }}
                      onToggleEvening={() => setEveningMode((v) => !v)}
                    />
                  )}
                </div>

                {/* Compact Floating Bottom-Left Status Pill (zero thick footer eating height!) */}
                <div className="pointer-events-auto absolute bottom-3 left-3 z-10 flex items-center gap-2 rounded-lg border border-[#E4DFD4] bg-white/95 px-2.5 py-1.5 text-[11px] shadow-md">
                  <span className="font-mono font-semibold tabular-nums text-[#141518]">
                    {plan.totalBuiltUpSqFt} sf
                  </span>
                  <span className="text-[#D8D2C5]">|</span>
                  <button
                    type="button"
                    onClick={() => setShowBudgetModal(true)}
                    className="inline-flex items-center gap-1 font-mono font-bold tabular-nums text-[#141518] hover:text-[#9E7B3B]"
                    title={lang === 'hi' ? 'बजट, रेट और मटेरियल जांचें' : 'Open Budget & Materials Calculator'}
                  >
                    <span>₹{effectiveCostLakhs.toFixed(1)}L</span>
                    <span
                      className={`rounded px-1 py-0.5 text-[9px] font-bold ${
                        budgetDiffLakhs > 0.2
                          ? 'bg-rose-50 text-rose-700'
                          : 'bg-emerald-50 text-emerald-700'
                      }`}
                    >
                      {budgetDiffLakhs > 0.2 ? `+${budgetDiffLakhs}L` : 'OK'}
                    </span>
                  </button>
                  <span className="hidden sm:inline text-[#D8D2C5]">|</span>
                  <span className="hidden sm:inline font-mono text-[10px] tabular-nums text-[#64625B]">
                    FSI {plotMetrics.fsi} · {plotMetrics.groundCoveragePct}%
                  </span>
                  {planQuality.score < 100 && (
                    <button
                      type="button"
                      onClick={handleAutoFixPlan}
                      className="inline-flex items-center gap-1 rounded bg-[#141518] px-1.5 py-0.5 text-[10px] font-semibold text-white hover:bg-[#9E7B3B]"
                    >
                      <RefreshCw className="h-2.5 w-2.5" />
                      {lang === 'hi' ? 'फिक्स' : 'Fix'}
                    </button>
                  )}
                </div>
              </section>
            </div>
          </div>
        )}

        {/* STAGE 3: 12-ITEM MATERIAL GUIDE, BRAND PRICING & 7 CONSTRUCTION STAGES */}
        {stage === 'materials' && (
          <div className="space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-[#E4DFD4] bg-white px-5 py-4">
              <div>
                <h1 className="font-editorial text-2xl font-bold text-[#141518]">
                  {lang === 'hi' ? 'ब्रांड, मटेरियल व बजट' : 'Specs, Brands & Budget'}
                </h1>
                <div className="mt-0.5 text-xs text-[#64625B]">
                  {plan.projectTitle} · {plan.totalBuiltUpSqFt} sq.ft.
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => setStage('studio')}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-[#D8D2C5] bg-white px-3 py-2 text-xs font-medium text-[#141518] hover:bg-[#FAF8F3] whitespace-nowrap"
                >
                  <ArrowLeft className="h-3.5 w-3.5" />
                  {lang === 'hi' ? 'स्टूडियो' : 'Studio'}
                </button>
                <button
                  type="button"
                  onClick={() => setStage('builders')}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-[#141518] px-4 py-2 text-xs font-semibold text-white hover:bg-[#9E7B3B] whitespace-nowrap"
                >
                  {lang === 'hi' ? 'ठेकेदार देखें' : 'Local Builders'}
                  <ArrowRight className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>

            <EstimatorBOQ
              plan={plan}
              lang={lang}
              onChangeFinishTier={handleFinishTierChange}
              onApplyBrandProduct={(prod) => handleApplyBrandProduct(prod)}
              onPreviewInStudio={() => {
                setStage('studio');
                setStudioView('inside');
              }}
              onAddAllMaterialsToQuote={handleAddAllBoqToQuote}
              onProceedToMarketplace={() => {
                setStage('builders');
                setBuilderMode('contractors');
              }}
            />
          </div>
        )}

        {/* STAGE 4: FINAL STEP — VERIFIED LOCAL BUILDERS & MATERIAL DEALERS */}
        {stage === 'builders' && (
          <div className="space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-[#E4DFD4] bg-white px-5 py-4">
              <div>
                <h1 className="font-editorial text-2xl font-bold text-[#141518]">
                  {lang === 'hi' ? 'ठेकेदार और मटेरियल डीलर' : 'Local Builders & Depots'}
                </h1>
                <div className="mt-0.5 flex items-center gap-1.5 text-xs text-[#64625B]">
                  <MapPin className="h-3.5 w-3.5 text-[#8A6826]" />
                  <span>
                    {plan.city} · {plan.totalBuiltUpSqFt} sq.ft.
                  </span>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setStage('materials')}
                className="inline-flex items-center gap-1.5 rounded-lg border border-[#D8D2C5] bg-white px-3 py-2 text-xs font-medium text-[#141518] hover:bg-[#FAF8F3] whitespace-nowrap"
              >
                <ArrowLeft className="h-3.5 w-3.5" />
                {lang === 'hi' ? 'मटेरियल गाइड' : 'Materials'}
              </button>
            </div>

            <MarketplaceView
              plan={plan}
              lang={lang}
              mode={builderMode}
              onModeChange={setBuilderMode}
              onAddMaterial={handleAddMaterial}
              onBookProvider={handleBookProvider}
            />
          </div>
        )}
      </main>

      {/* Quiet Editorial Footer (hidden inside full-screen Studio) */}
      {stage !== 'studio' && (
      <footer className="border-t border-[#E4DFD4] bg-white/70">
        <div className="mx-auto flex max-w-[1440px] items-center justify-between gap-4 px-6 py-4 text-xs text-[#64625B]">
          <div>
            <span className="font-editorial text-sm font-bold text-[#141518]">GharSutra</span>
            <span className="mx-2 text-[#D8D2C5]">·</span>
            <span>{plan.city}</span>
          </div>

          <div className="flex items-center rounded-lg border border-[#D8D2C5] bg-white p-0.5">
            <button
              type="button"
              onClick={() => setLang('en')}
              className={`rounded-md px-2.5 py-1 text-xs font-medium transition-colors whitespace-nowrap ${
                lang === 'en' ? 'bg-[#141518] text-white' : 'text-[#64625B]'
              }`}
            >
              English
            </button>
            <button
              type="button"
              onClick={() => setLang('hi')}
              className={`rounded-md px-2.5 py-1 text-xs font-medium transition-colors whitespace-nowrap ${
                lang === 'hi' ? 'bg-[#141518] text-white' : 'text-[#64625B]'
              }`}
            >
              हिंदी
            </button>
          </div>
        </div>
      </footer>
      )}

      <QuoteDrawer
        open={quoteOpen}
        lang={lang}
        onClose={() => setQuoteOpen(false)}
        items={quoteCart}
        projectTitle={plan.projectTitle}
        city={plan.city}
        onUpdateQty={(id, delta) =>
          setQuoteCart((prev) =>
            prev
              .map((q) => (q.id === id ? { ...q, quantity: q.quantity + delta } : q))
              .filter((q) => q.quantity > 0)
          )
        }
        onRemoveItem={(id) => setQuoteCart((prev) => prev.filter((q) => q.id !== id))}
        onClearItems={() => setQuoteCart([])}
      />

      {showBudgetModal && (
        <BudgetRealityModal
          plan={{ ...plan, budgetLakhs: inputs.budgetLakhs }}
          lang={lang}
          setback={setback}
          targetBudgetLakhs={inputs.budgetLakhs}
          customRatePerSqFt={customRatePerSqFt}
          onChangeBudgetLakhs={(b) => setInputs((prev) => ({ ...prev, budgetLakhs: b }))}
          onChangeCustomRate={setCustomRatePerSqFt}
          onChangeFinishTier={(tier) => {
            setInputs((prev) => ({ ...prev, finishTier: tier }));
            setPlan((prev) => {
              const recalc = recalculatePlanBOQ(
                prev.rooms,
                tier,
                prev.floors,
                prev.kitchenConfig,
                prev.brandSelections,
                prev.city
              );
              return {
                ...prev,
                finishTier: tier,
                totalBuiltUpSqFt: recalc.builtUpSqFt,
                materialsBOQ: recalc.materialsBOQ,
                costBreakdown: recalc.costBreakdown,
                estimatedCostLakhs: recalc.estimatedCostLakhs,
              };
            });
          }}
          onClose={() => setShowBudgetModal(false)}
        />
      )}
    </div>
  );
}
