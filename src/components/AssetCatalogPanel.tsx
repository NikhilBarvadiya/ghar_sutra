import React, { useMemo, useState } from 'react';
import { ArrowLeft, Check, ChevronRight, GripVertical, Search, Trash2 } from 'lucide-react';
import {
  ArchitecturalModulePreset,
  ASSET_CATEGORIES,
  ASSET_MODULES,
  AssetCategoryId,
  AssetModuleSpec,
  AssetPatternOption,
  GATE_DESIGNS,
  getBrandsForModule,
  STAIR_DESIGNS,
  StudioDragPayload,
} from '../data/assetLibrary';
import {
  FurniturePlacement,
  GateDesignStyle,
  Language,
  StairDesignStyle,
} from '../types';

interface AssetCatalogPanelProps {
  furniture: FurniturePlacement[];
  activeFloor: 0 | 1;
  selectedFurnitureId: string | null;
  targetRoomName: string | null;
  activeGateStyle?: GateDesignStyle;
  activeStairStyle?: StairDesignStyle;
  lang: Language;
  onAddModuleWithPattern: (spec: AssetModuleSpec, pattern: AssetPatternOption) => void;
  onApplyArchPreset: (preset: ArchitecturalModulePreset) => void;
  onStartDragPayload: (payload: StudioDragPayload | null) => void;
  onSelectPlacedFurniture: (id: string) => void;
  onDeletePlacedFurniture: (id: string) => void;
}

type SelectedItemRef =
  | { kind: 'furniture'; mod: AssetModuleSpec }
  | { kind: 'arch'; archKind: 'gate' | 'staircase' }
  | null;

export const AssetCatalogPanel: React.FC<AssetCatalogPanelProps> = ({
  furniture,
  activeFloor,
  selectedFurnitureId,
  targetRoomName,
  activeGateStyle,
  activeStairStyle,
  lang,
  onAddModuleWithPattern,
  onApplyArchPreset,
  onStartDragPayload,
  onSelectPlacedFurniture,
  onDeletePlacedFurniture,
}) => {
  const [selectedCategory, setSelectedCategory] = useState<AssetCategoryId | null>(null);
  const [selectedItem, setSelectedItem] = useState<SelectedItemRef>(null);
  const [brandFilter, setBrandFilter] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [justAdded, setJustAdded] = useState<string | null>(null);

  const floorPlaced = useMemo(
    () => furniture.filter((f) => f.floor === activeFloor),
    [furniture, activeFloor]
  );

  const q = searchQuery.trim().toLowerCase();

  const beginHtmlDrag = (e: React.DragEvent, payload: StudioDragPayload) => {
    onStartDragPayload(payload);
    try {
      e.dataTransfer.setData('application/gharsutra-asset', JSON.stringify(payload));
      e.dataTransfer.setData('text/plain', JSON.stringify(payload));
      e.dataTransfer.effectAllowed = 'copy';
    } catch {
      // state fallback in App.tsx handles drag safely
    }
  };

  const endHtmlDrag = () => {
    window.setTimeout(() => onStartDragPayload(null), 60);
  };

  const triggerFurnitureAdd = (mod: AssetModuleSpec, pat: AssetPatternOption) => {
    onAddModuleWithPattern(mod, pat);
    setJustAdded(`${pat.brand} · ${lang === 'hi' ? pat.labelHi : pat.label}`);
    window.setTimeout(() => setJustAdded(null), 1600);
  };

  const triggerArchApply = (preset: ArchitecturalModulePreset) => {
    onApplyArchPreset(preset);
    setJustAdded(`${preset.brand} · ${lang === 'hi' ? preset.labelHi : preset.label}`);
    window.setTimeout(() => setJustAdded(null), 1600);
  };

  // Search results across all visual items & brand designs
  const searchResults = useMemo(() => {
    if (!q) return [];
    const items: {
      id: string;
      title: string;
      brand: string;
      image: string;
      hex: string;
      priceINR: number;
      dragPayload: StudioDragPayload;
      onClick: () => void;
    }[] = [];

    ASSET_MODULES.forEach((mod) => {
      const modMatch =
        mod.label.toLowerCase().includes(q) || mod.labelHi.toLowerCase().includes(q);
      mod.patterns.forEach((pat) => {
        if (
          modMatch ||
          pat.brand.toLowerCase().includes(q) ||
          pat.label.toLowerCase().includes(q) ||
          pat.labelHi.toLowerCase().includes(q)
        ) {
          items.push({
            id: `${mod.kind}-${pat.id}`,
            title: lang === 'hi' ? pat.labelHi : pat.label,
            brand: pat.brand,
            image: mod.image,
            hex: pat.hex,
            priceINR: pat.priceINR,
            dragPayload: { type: 'furniture', kind: mod.kind, patternId: pat.id },
            onClick: () => triggerFurnitureAdd(mod, pat),
          });
        }
      });
    });

    [...GATE_DESIGNS, ...STAIR_DESIGNS].forEach((arch) => {
      const archWord = arch.archKind === 'gate' ? 'gate मुख्य गेट' : 'stair सीढ़ी';
      if (
        archWord.includes(q) ||
        arch.brand.toLowerCase().includes(q) ||
        arch.label.toLowerCase().includes(q) ||
        arch.labelHi.toLowerCase().includes(q)
      ) {
        items.push({
          id: arch.id,
          title: lang === 'hi' ? arch.labelHi : arch.label,
          brand: arch.brand,
          image: arch.image,
          hex: arch.hex,
          priceINR: arch.priceINR,
          dragPayload: { type: 'architecture', archKind: arch.archKind, presetId: arch.id },
          onClick: () => triggerArchApply(arch),
        });
      }
    });

    return items;
  }, [q, lang]);

  // Sub-items belonging to the currently opened category
  const categoryModules = useMemo(() => {
    if (!selectedCategory) return [];
    // Include study_desk inside bedroom too for natural Indian planning
    if (selectedCategory === 'bedroom') {
      return ASSET_MODULES.filter(
        (m) => m.category === 'bedroom' || m.kind === 'study_desk'
      );
    }
    return ASSET_MODULES.filter((m) => m.category === selectedCategory);
  }, [selectedCategory]);

  const currentCatMeta = useMemo(
    () => ASSET_CATEGORIES.find((c) => c.id === selectedCategory) ?? null,
    [selectedCategory]
  );

  const countItemsInCategory = (catId: AssetCategoryId) => {
    const base = ASSET_MODULES.filter((m) => m.category === catId).length;
    if (catId === 'gates_stairs_cars') return base + 2;
    if (catId === 'bedroom') return base + 1;
    return base;
  };

  return (
    <div className="rounded-xl border border-[#E4DFD4] bg-white p-3.5 space-y-3">
      {/* Compact Search Bar */}
      <div className="relative">
        <Search className="pointer-events-none absolute left-2.5 top-2 h-3.5 w-3.5 text-[#8C8980]" />
        <input
          type="text"
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          placeholder={
            lang === 'hi'
              ? 'खोजें: बेड, सोफा, TV, कार, गेट, सीढ़ी...'
              : 'Search bed, sofa, TV, car, gate...'
          }
          className="w-full rounded-lg border border-[#D8D2C5] bg-[#FAF8F3] py-1.5 pr-3 pl-8 text-xs text-[#141518] placeholder:text-[#8C8980] focus:border-[#9E7B3B] focus:outline-none"
        />
      </div>

      {/* Breadcrumb / Feedback Bar */}
      {(selectedCategory || selectedItem || justAdded) && (
        <div className="flex items-center justify-between gap-2 rounded-lg border border-[#ECE8DF] bg-[#FAF8F3] px-2.5 py-1.5">
          {justAdded ? (
            <div className="flex items-center gap-1.5 text-[11px] font-semibold text-emerald-800">
              <Check className="h-3.5 w-3.5 shrink-0" />
              <span className="truncate">{justAdded}</span>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => {
                if (selectedItem) {
                  setSelectedItem(null);
                  setBrandFilter('all');
                } else {
                  setSelectedCategory(null);
                }
              }}
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#141518] hover:text-[#9E7B3B]"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              <span>
                {selectedItem
                  ? currentCatMeta
                    ? lang === 'hi'
                      ? currentCatMeta.labelHi
                      : currentCatMeta.label
                    : lang === 'hi'
                    ? 'वापस'
                    : 'Back'
                  : lang === 'hi'
                  ? 'सभी कैटेगरी'
                  : 'All Categories'}
              </span>
            </button>
          )}

          {targetRoomName && !justAdded && (
            <span className="truncate font-mono text-[10px] text-[#8A6826]">
              → {targetRoomName}
            </span>
          )}
        </div>
      )}

      {/* VIEW A: SEARCH RESULTS (2-COLUMN VISUAL CARDS) */}
      {q ? (
        <div className="grid max-h-[500px] grid-cols-2 gap-2.5 overflow-y-auto pr-0.5">
          {searchResults.map((item) => (
            <div
              key={item.id}
              draggable
              onDragStart={(e) => beginHtmlDrag(e, item.dragPayload)}
              onDragEnd={endHtmlDrag}
              onClick={item.onClick}
              className="group cursor-grab active:cursor-grabbing overflow-hidden rounded-xl border border-[#E4DFD4] bg-[#FAF8F3] transition-all hover:border-[#9E7B3B] hover:shadow-sm"
            >
              <div className="relative aspect-[4/3] w-full overflow-hidden bg-white">
                <img
                  src={item.image}
                  alt={item.title}
                  referrerPolicy="no-referrer"
                  className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                />
                <span
                  className="absolute right-1.5 bottom-1.5 h-3.5 w-3.5 rounded-full border-2 border-white shadow"
                  style={{ backgroundColor: item.hex }}
                />
                <span className="absolute top-1.5 left-1.5 rounded bg-[#141518]/80 px-1.5 py-0.5 text-[9px] font-semibold text-white">
                  {item.brand}
                </span>
              </div>
              <div className="px-2 py-1.5">
                <div className="truncate text-[11px] font-semibold text-[#141518]">
                  {item.title}
                </div>
                {item.priceINR > 0 && (
                  <div className="font-mono text-[10px] text-[#8A6826]">
                    ₹{(item.priceINR / 1000).toFixed(0)}k
                  </div>
                )}
              </div>
            </div>
          ))}
          {searchResults.length === 0 && (
            <div className="col-span-2 py-8 text-center text-xs text-[#64625B]">
              {lang === 'hi' ? 'कोई मॉडल नहीं मिला' : 'No models found'}
            </div>
          )}
        </div>
      ) : selectedItem ? (
        /* VIEW 3: BRAND SUB-MODELS IMAGE GALLERY FOR CHOSEN ITEM */
        (() => {
          if (selectedItem.kind === 'arch') {
            const list = selectedItem.archKind === 'gate' ? GATE_DESIGNS : STAIR_DESIGNS;
            const activeId =
              selectedItem.archKind === 'gate'
                ? activeGateStyle?.designId ?? GATE_DESIGNS[0].id
                : activeStairStyle?.designId ?? STAIR_DESIGNS[0].id;

            return (
              <div className="space-y-2.5">
                <div className="text-xs font-semibold text-[#141518]">
                  {selectedItem.archKind === 'gate'
                    ? lang === 'hi'
                      ? 'मुख्य गेट मॉडल चुनें'
                      : 'Main Gate Models'
                    : lang === 'hi'
                    ? 'सीढ़ी मॉडल चुनें'
                    : 'Staircase Models'}
                </div>
                <div className="grid max-h-[460px] grid-cols-2 gap-2.5 overflow-y-auto pr-0.5">
                  {list.map((arch) => {
                    const isActive = activeId === arch.id;
                    return (
                      <div
                        key={arch.id}
                        draggable
                        onDragStart={(e) =>
                          beginHtmlDrag(e, {
                            type: 'architecture',
                            archKind: arch.archKind,
                            presetId: arch.id,
                          })
                        }
                        onDragEnd={endHtmlDrag}
                        onClick={() => triggerArchApply(arch)}
                        className={`group cursor-grab active:cursor-grabbing overflow-hidden rounded-xl border transition-all hover:shadow-sm ${
                          isActive
                            ? 'border-[#9E7B3B] bg-[#FAF5EB] ring-1 ring-[#9E7B3B]'
                            : 'border-[#E4DFD4] bg-[#FAF8F3] hover:border-[#9E7B3B]'
                        }`}
                      >
                        <div className="relative aspect-[4/3] w-full overflow-hidden bg-white">
                          <img
                            src={arch.image}
                            alt={arch.label}
                            referrerPolicy="no-referrer"
                            className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                          />
                          <span
                            className="absolute right-1.5 bottom-1.5 h-3.5 w-3.5 rounded-full border-2 border-white shadow"
                            style={{ backgroundColor: arch.hex }}
                          />
                          <span className="absolute top-1.5 left-1.5 rounded bg-[#141518]/80 px-1.5 py-0.5 text-[9px] font-semibold text-white">
                            {arch.brand}
                          </span>
                        </div>
                        <div className="px-2 py-1.5">
                          <div className="truncate text-[11px] font-semibold text-[#141518]">
                            {lang === 'hi' ? arch.labelHi : arch.label}
                          </div>
                          <div className="font-mono text-[10px] text-[#8A6826]">
                            ₹{(arch.priceINR / 1000).toFixed(0)}k
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            );
          }

          const mod = selectedItem.mod;
          const brands = getBrandsForModule(mod);
          const visiblePatterns =
            brandFilter === 'all'
              ? mod.patterns
              : mod.patterns.filter((p) => p.brand === brandFilter);

          return (
            <div className="space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <div className="text-xs font-semibold text-[#141518]">
                  {lang === 'hi' ? mod.labelHi : mod.label}
                </div>
                <span className="font-mono text-[10px] text-[#64625B]">
                  {mod.w}&apos;×{mod.d}&apos;
                </span>
              </div>

              {/* Clean Brand Filter Bar */}
              <div className="flex flex-wrap gap-1">
                <button
                  type="button"
                  onClick={() => setBrandFilter('all')}
                  className={`rounded-md border px-2 py-0.5 text-[10px] font-semibold whitespace-nowrap ${
                    brandFilter === 'all'
                      ? 'border-[#141518] bg-[#141518] text-white'
                      : 'border-[#E4DFD4] bg-white text-[#4A4842] hover:border-[#9E7B3B]'
                  }`}
                >
                  {lang === 'hi' ? 'सभी कंपनी' : 'All'}
                </button>
                {brands.map((b) => (
                  <button
                    key={b}
                    type="button"
                    onClick={() => setBrandFilter(b)}
                    className={`rounded-md border px-2 py-0.5 text-[10px] font-medium whitespace-nowrap ${
                      brandFilter === b
                        ? 'border-[#141518] bg-[#141518] text-white font-semibold'
                        : 'border-[#E4DFD4] bg-white text-[#4A4842] hover:border-[#9E7B3B]'
                    }`}
                  >
                    {b}
                  </button>
                ))}
              </div>

              {/* 2-Column Visual Sub-Models Grid (Drag & Drop or Click) */}
              <div className="grid max-h-[430px] grid-cols-2 gap-2.5 overflow-y-auto pr-0.5">
                {visiblePatterns.map((pat) => (
                  <div
                    key={pat.id}
                    draggable
                    onDragStart={(e) =>
                      beginHtmlDrag(e, {
                        type: 'furniture',
                        kind: mod.kind,
                        patternId: pat.id,
                      })
                    }
                    onDragEnd={endHtmlDrag}
                    onClick={() => triggerFurnitureAdd(mod, pat)}
                    className="group cursor-grab active:cursor-grabbing overflow-hidden rounded-xl border border-[#E4DFD4] bg-[#FAF8F3] transition-all hover:border-[#9E7B3B] hover:shadow-sm"
                  >
                    <div className="relative aspect-[4/3] w-full overflow-hidden bg-white">
                      <img
                        src={mod.image}
                        alt={pat.label}
                        referrerPolicy="no-referrer"
                        className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                      />
                      <span
                        className="absolute right-1.5 bottom-1.5 h-3.5 w-3.5 rounded-full border-2 border-white shadow"
                        style={{ backgroundColor: pat.hex }}
                      />
                      <span className="absolute top-1.5 left-1.5 rounded bg-[#141518]/80 px-1.5 py-0.5 text-[9px] font-semibold text-white">
                        {pat.brand}
                      </span>
                    </div>
                    <div className="flex items-center justify-between gap-1 px-2 py-1.5">
                      <div className="min-w-0">
                        <div className="truncate text-[11px] font-semibold text-[#141518]">
                          {lang === 'hi' ? pat.labelHi : pat.label}
                        </div>
                        {pat.priceINR > 0 && (
                          <div className="font-mono text-[9.5px] text-[#8A6826]">
                            ₹{(pat.priceINR / 1000).toFixed(0)}k
                          </div>
                        )}
                      </div>
                      <GripVertical className="h-3.5 w-3.5 shrink-0 text-[#8C8980]" />
                    </div>
                  </div>
                ))}
              </div>
            </div>
          );
        })()
      ) : selectedCategory ? (
        /* VIEW 2: ITEMS INSIDE THE CHOSEN CATEGORY (2-COLUMN VISUAL CARDS) */
        <div className="space-y-2.5">
          <div className="text-xs font-semibold text-[#141518]">
            {currentCatMeta
              ? lang === 'hi'
                ? currentCatMeta.labelHi
                : currentCatMeta.label
              : ''}
          </div>
          <div className="grid max-h-[480px] grid-cols-2 gap-2.5 overflow-y-auto pr-0.5">
            {categoryModules.map((mod) => (
              <div
                key={mod.kind}
                draggable
                onDragStart={(e) =>
                  beginHtmlDrag(e, {
                    type: 'furniture',
                    kind: mod.kind,
                    patternId: mod.patterns[0].id,
                  })
                }
                onDragEnd={endHtmlDrag}
                onClick={() => {
                  setBrandFilter('all');
                  setSelectedItem({ kind: 'furniture', mod });
                }}
                className="group cursor-pointer overflow-hidden rounded-xl border border-[#E4DFD4] bg-[#FAF8F3] transition-all hover:border-[#9E7B3B] hover:shadow-sm"
              >
                <div className="relative aspect-[4/3] w-full overflow-hidden bg-white">
                  <img
                    src={mod.image}
                    alt={mod.label}
                    referrerPolicy="no-referrer"
                    className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                  />
                  <span className="absolute right-1.5 bottom-1.5 rounded bg-white/90 px-1.5 py-0.5 font-mono text-[9px] font-semibold text-[#141518] shadow-sm">
                    {mod.patterns.length} {lang === 'hi' ? 'मॉडल' : 'models'}
                  </span>
                </div>
                <div className="flex items-center justify-between gap-1 px-2.5 py-2">
                  <span className="truncate text-[11px] font-semibold text-[#141518]">
                    {lang === 'hi' ? mod.labelHi : mod.label}
                  </span>
                  <ChevronRight className="h-3.5 w-3.5 shrink-0 text-[#8A6826]" />
                </div>
              </div>
            ))}

            {selectedCategory === 'gates_stairs_cars' && (
              <>
                <div
                  draggable
                  onDragStart={(e) =>
                    beginHtmlDrag(e, {
                      type: 'architecture',
                      archKind: 'gate',
                      presetId: GATE_DESIGNS[0].id,
                    })
                  }
                  onDragEnd={endHtmlDrag}
                  onClick={() => setSelectedItem({ kind: 'arch', archKind: 'gate' })}
                  className="group cursor-pointer overflow-hidden rounded-xl border border-[#E4DFD4] bg-[#FAF8F3] transition-all hover:border-[#9E7B3B] hover:shadow-sm"
                >
                  <div className="relative aspect-[4/3] w-full overflow-hidden bg-white">
                    <img
                      src={GATE_DESIGNS[0].image}
                      alt="Main Gate"
                      referrerPolicy="no-referrer"
                      className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                    />
                    <span className="absolute right-1.5 bottom-1.5 rounded bg-white/90 px-1.5 py-0.5 font-mono text-[9px] font-semibold text-[#141518] shadow-sm">
                      {GATE_DESIGNS.length} {lang === 'hi' ? 'मॉडल' : 'models'}
                    </span>
                  </div>
                  <div className="flex items-center justify-between gap-1 px-2.5 py-2">
                    <span className="truncate text-[11px] font-semibold text-[#141518]">
                      {lang === 'hi' ? 'मुख्य गेट' : 'Main Gate'}
                    </span>
                    <ChevronRight className="h-3.5 w-3.5 shrink-0 text-[#8A6826]" />
                  </div>
                </div>

                <div
                  draggable
                  onDragStart={(e) =>
                    beginHtmlDrag(e, {
                      type: 'architecture',
                      archKind: 'staircase',
                      presetId: STAIR_DESIGNS[0].id,
                    })
                  }
                  onDragEnd={endHtmlDrag}
                  onClick={() => setSelectedItem({ kind: 'arch', archKind: 'staircase' })}
                  className="group cursor-pointer overflow-hidden rounded-xl border border-[#E4DFD4] bg-[#FAF8F3] transition-all hover:border-[#9E7B3B] hover:shadow-sm"
                >
                  <div className="relative aspect-[4/3] w-full overflow-hidden bg-white">
                    <img
                      src={STAIR_DESIGNS[0].image}
                      alt="Staircase"
                      referrerPolicy="no-referrer"
                      className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                    />
                    <span className="absolute right-1.5 bottom-1.5 rounded bg-white/90 px-1.5 py-0.5 font-mono text-[9px] font-semibold text-[#141518] shadow-sm">
                      {STAIR_DESIGNS.length} {lang === 'hi' ? 'मॉडल' : 'models'}
                    </span>
                  </div>
                  <div className="flex items-center justify-between gap-1 px-2.5 py-2">
                    <span className="truncate text-[11px] font-semibold text-[#141518]">
                      {lang === 'hi' ? 'सीढ़ी' : 'Staircase'}
                    </span>
                    <ChevronRight className="h-3.5 w-3.5 shrink-0 text-[#8A6826]" />
                  </div>
                </div>
              </>
            )}
          </div>
        </div>
      ) : (
        /* VIEW 1: CLEAN VISUAL CATEGORIES GRID (PLANNER 5D STYLE) */
        <div className="space-y-2.5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-[#141518]">
              {lang === 'hi' ? 'कैटेगरी चुनें' : 'Choose Category'}
            </span>
            <span className="text-[10px] text-[#64625B]">
              {lang === 'hi' ? 'ड्रैग-ड्रॉप या क्लिक करें' : 'Click or Drag & Drop'}
            </span>
          </div>

          <div className="grid grid-cols-2 gap-2.5">
            {ASSET_CATEGORIES.map((cat) => (
              <button
                key={cat.id}
                type="button"
                onClick={() => {
                  setSelectedCategory(cat.id);
                  setSelectedItem(null);
                  setBrandFilter('all');
                }}
                className="group overflow-hidden rounded-xl border border-[#E4DFD4] bg-[#FAF8F3] text-left transition-all hover:border-[#9E7B3B] hover:shadow-sm"
              >
                <div className="relative aspect-[4/3] w-full overflow-hidden bg-white">
                  <img
                    src={cat.image}
                    alt={cat.label}
                    referrerPolicy="no-referrer"
                    className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                  />
                  <span className="absolute right-1.5 bottom-1.5 rounded bg-[#141518]/80 px-1.5 py-0.5 font-mono text-[9px] font-semibold text-white">
                    {countItemsInCategory(cat.id)}
                  </span>
                </div>
                <div className="px-2.5 py-2">
                  <div className="truncate text-xs font-semibold text-[#141518]">
                    {lang === 'hi' ? cat.labelHi : cat.label}
                  </div>
                </div>
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Placed Items Quick Strip */}
      {floorPlaced.length > 0 && (
        <div className="border-t border-[#ECE8DF] pt-2.5">
          <div className="mb-1.5 text-[10px] font-semibold text-[#64625B]">
            {lang === 'hi'
              ? `रखे हुए आइटम (${floorPlaced.length})`
              : `Placed on Floor (${floorPlaced.length})`}
          </div>
          <div className="flex max-h-[76px] flex-wrap gap-1 overflow-y-auto">
            {floorPlaced.map((item) => {
              const isSel = item.id === selectedFurnitureId;
              return (
                <div
                  key={item.id}
                  className={`inline-flex items-center gap-1 rounded-md border px-1.5 py-0.5 text-[10px] ${
                    isSel
                      ? 'border-[#9E7B3B] bg-[#FAF5EB] font-semibold text-[#141518]'
                      : 'border-[#E4DFD4] bg-white text-[#4A4842]'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => onSelectPlacedFurniture(item.id)}
                    className="inline-flex items-center gap-1 hover:text-[#141518]"
                  >
                    {item.accentHex && (
                      <span
                        className="h-2 w-2 rounded-full border border-[#C7C2B6]"
                        style={{ backgroundColor: item.accentHex }}
                      />
                    )}
                    <span className="max-w-[90px] truncate">{item.label}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onDeletePlacedFurniture(item.id)}
                    title={lang === 'hi' ? 'हटाएं' : 'Remove'}
                    className="text-[#8C8980] hover:text-red-700"
                  >
                    <Trash2 className="h-2.5 w-2.5" />
                  </button>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
};
