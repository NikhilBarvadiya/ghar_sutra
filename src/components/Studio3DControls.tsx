import React, { useRef, useState } from 'react';
import {
  Camera,
  Check,
  ChevronDown,
  ChevronUp,
  Copy,
  HardHat,
  Home,
  ImagePlus,
  Layers,
  MapPin,
  Moon,
  Plus,
  RotateCcw,
  Sun,
  Trash2,
  Trees,
  X,
} from 'lucide-react';
import { FloorRoom } from '../types';

export type CameraPresetId = 'hero' | 'front' | 'street' | 'terrace' | 'cutaway' | 'inside';

export interface PinComment {
  id: string;
  position: [number, number, number];
  normal: [number, number, number];
  surfaceLabel: string;
  text: string;
  createdAt: number;
}

export interface StudioPhotoItem {
  id: string;
  kind: 'reference' | 'site';
  name: string;
  dataUrl: string;
  createdAt: number;
}

export type DockTabId = 'cameras' | 'scene' | 'pins' | 'photos';

export function formatIstHour(hour: number): string {
  const clamped = Math.max(0, Math.min(23.99, hour));
  const h24 = Math.floor(clamped);
  const mins = Math.round((clamped - h24) * 60);
  const adjH24 = mins === 60 ? (h24 + 1) % 24 : h24;
  const adjMins = mins === 60 ? 0 : mins;
  const ampm = adjH24 >= 12 ? 'PM' : 'AM';
  const h12 = adjH24 % 12 === 0 ? 12 : adjH24 % 12;
  return `${h12}:${String(adjMins).padStart(2, '0')} ${ampm} IST`;
}

export function getSunElevationDeg(hour: number): number {
  if (hour <= 6 || hour >= 18.75) return 0;
  const progress = (hour - 6) / 12.75;
  return Math.round(Math.sin(progress * Math.PI) * 68);
}

interface Studio3DControlsProps {
  lang: 'en' | 'hi';
  activePreset: CameraPresetId;
  cameraMode: 'outside' | 'cutaway' | 'inside';
  hasTwoFloors: boolean;
  cutawayLayer: 0 | 1 | 'all';
  tourRooms: FloorRoom[];
  focusRoomId: string | null;
  sunHour: number;
  showStreet: boolean;
  gateClosed: boolean;
  showConstruction: boolean;
  showGreenery: boolean;
  pinMode: boolean;
  pins: PinComment[];
  draftPin: { position: [number, number, number]; normal: [number, number, number]; surfaceLabel: string } | null;
  photos: StudioPhotoItem[];
  dockCollapsed: boolean;
  activeTab: DockTabId;
  onSetDockCollapsed: (v: boolean) => void;
  onSetActiveTab: (tab: DockTabId) => void;
  onSelectPreset: (preset: CameraPresetId, roomId?: string) => void;
  onSetCutawayLayer: (layer: 0 | 1 | 'all') => void;
  onChangeSunHour: (hour: number) => void;
  onToggleStreet: () => void;
  onToggleGate: () => void;
  onToggleConstruction: () => void;
  onToggleGreenery: () => void;
  onTogglePinMode: () => void;
  onSaveDraftPin: (text: string) => void;
  onCancelDraftPin: () => void;
  onFocusPin: (pin: PinComment) => void;
  onDeletePin: (id: string) => void;
  onCopyComments: () => void;
  copiedToast: boolean;
  onUploadPhotos: (kind: 'reference' | 'site', files: FileList | null) => void;
  onDeletePhoto: (id: string) => void;
  onResetCamera: () => void;
}

const SUN_QUICK_PRESETS = [
  { labelEn: 'Dawn', labelHi: 'भोर', hour: 6.5 },
  { labelEn: 'Morning', labelHi: 'सुबह', hour: 9.5 },
  { labelEn: 'Noon', labelHi: 'दोपहर', hour: 12.75 },
  { labelEn: 'Golden', labelHi: 'शाम', hour: 17.0 },
  { labelEn: 'Night', labelHi: 'रात', hour: 19.3 },
];

export const Studio3DControls: React.FC<Studio3DControlsProps> = ({
  lang,
  activePreset,
  cameraMode,
  hasTwoFloors,
  cutawayLayer,
  tourRooms,
  focusRoomId,
  sunHour,
  showStreet,
  gateClosed,
  showConstruction,
  showGreenery,
  pinMode,
  pins,
  draftPin,
  photos,
  dockCollapsed,
  activeTab,
  onSetDockCollapsed,
  onSetActiveTab,
  onSelectPreset,
  onSetCutawayLayer,
  onChangeSunHour,
  onToggleStreet,
  onToggleGate,
  onToggleConstruction,
  onToggleGreenery,
  onTogglePinMode,
  onSaveDraftPin,
  onCancelDraftPin,
  onFocusPin,
  onDeletePin,
  onCopyComments,
  copiedToast,
  onUploadPhotos,
  onDeletePhoto,
  onResetCamera,
}) => {
  const [pinText, setPinText] = useState('');
  const [lightboxPhoto, setLightboxPhoto] = useState<StudioPhotoItem | null>(null);
  const refInputRef = useRef<HTMLInputElement | null>(null);
  const siteInputRef = useRef<HTMLInputElement | null>(null);

  const sunElev = getSunElevationDeg(sunHour);
  const isEveningNow = sunHour >= 18.25;
  const refPhotos = photos.filter((p) => p.kind === 'reference');
  const sitePhotos = photos.filter((p) => p.kind === 'site');

  const submitPin = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = pinText.trim();
    if (!cleaned) return;
    onSaveDraftPin(cleaned);
    setPinText('');
  };

  return (
    <>
      {/* Top-Right Compact Pin & Copy Action Controls */}
      <div className="pointer-events-auto absolute top-3 right-3 z-10 flex items-center gap-1.5">
        <button
          type="button"
          onClick={onTogglePinMode}
          className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1.5 text-[11px] font-semibold shadow-md transition-colors ${
            pinMode
              ? 'border-[#D4AF6A] bg-[#D4AF6A] text-[#121316]'
              : 'border-white/15 bg-[#121316]/90 text-[#E5DFD3] hover:bg-[#1E2026]'
          }`}
        >
          <MapPin className="h-3.5 w-3.5" />
          <span>{pinMode ? (lang === 'hi' ? 'पिन चालू' : 'Pinning') : lang === 'hi' ? 'पिन नोट' : 'Pin Note'}</span>
        </button>
        {pins.length > 0 && (
          <button
            type="button"
            onClick={onCopyComments}
            className="inline-flex items-center gap-1 rounded-lg border border-white/15 bg-[#121316]/90 px-2.5 py-1.5 text-[11px] font-semibold text-[#E5DFD3] shadow-md hover:bg-[#1E2026]"
          >
            {copiedToast ? (
              <>
                <Check className="h-3.5 w-3.5 text-emerald-400" />
                <span className="text-emerald-300">{lang === 'hi' ? 'कॉपी हुआ' : 'Copied'}</span>
              </>
            ) : (
              <>
                <Copy className="h-3.5 w-3.5 text-[#D4AF6A]" />
                <span>{lang === 'hi' ? `कॉपी (${pins.length})` : `Copy (${pins.length})`}</span>
              </>
            )}
          </button>
        )}
      </div>

      {/* Pin Mode Helper Banner */}
      {pinMode && !draftPin && (
        <div className="pointer-events-none absolute top-14 left-1/2 z-10 -translate-x-1/2 rounded-lg border border-[#D4AF6A] bg-[#121316]/95 px-3 py-1 text-[11px] font-medium text-[#D4AF6A] shadow-lg">
          {lang === 'hi'
            ? 'किसी भी दीवार, गेट, सीढ़ी या कमरे पर क्लिक करके नोट पिन करें'
            : 'Click any wall, gate, stair, or room surface to drop a note pin'}
        </div>
      )}

      {/* Collapsible Tabbed Bottom Dock (Keeps Viewport Center 100% Unobstructed) */}
      <div className="pointer-events-auto absolute bottom-3 left-1/2 z-10 flex w-[96%] max-w-[780px] -translate-x-1/2 flex-col items-center">
        <div className="mb-1 flex items-center gap-1">
          <button
            type="button"
            onClick={() => onSetDockCollapsed(!dockCollapsed)}
            className="inline-flex items-center gap-1 rounded-t-lg border border-b-0 border-white/15 bg-[#121316]/92 px-3 py-1 text-[11px] font-medium text-white hover:bg-[#1E2026]"
          >
            {dockCollapsed ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
            {dockCollapsed ? (lang === 'hi' ? 'कंट्रोल खोलें' : 'Studio Controls') : lang === 'hi' ? 'छुपाएं' : 'Hide'}
          </button>
          <span className="rounded-t-lg border border-b-0 border-white/10 bg-[#121316]/85 px-2.5 py-1 font-mono text-[10px] tabular-nums text-[#D4AF6A]">
            {formatIstHour(sunHour)} · {sunElev}°
          </span>
        </div>

        {!dockCollapsed && (
          <div className="w-full overflow-hidden rounded-xl border border-white/15 bg-[#121316]/94 shadow-2xl">
            {/* Compact Tab Header */}
            <div className="flex items-center justify-between border-b border-white/10 px-2 py-1">
              <div className="flex items-center gap-1 overflow-x-auto">
                {(
                  [
                    { id: 'cameras', icon: Camera, label: lang === 'hi' ? 'कैमरा' : 'Cameras' },
                    { id: 'scene', icon: Sun, label: lang === 'hi' ? 'सूरज और सीन' : 'Sun & Scene' },
                    {
                      id: 'pins',
                      icon: MapPin,
                      label: `${lang === 'hi' ? 'पिन नोट्स' : 'Pins'}${pins.length ? ` (${pins.length})` : ''}`,
                    },
                    {
                      id: 'photos',
                      icon: ImagePlus,
                      label: `${lang === 'hi' ? 'फ़ोटो' : 'Photos'}${photos.length ? ` (${photos.length})` : ''}`,
                    },
                  ] as const
                ).map(({ id, icon: Icon, label }) => (
                  <button
                    key={id}
                    type="button"
                    onClick={() => onSetActiveTab(id)}
                    className={`inline-flex shrink-0 items-center gap-1 rounded-lg px-2.5 py-1 text-[11px] font-medium transition-colors ${
                      activeTab === id
                        ? 'bg-[#B68D40] text-[#121316] font-semibold'
                        : 'text-[#E5DFD3] hover:bg-white/10'
                    }`}
                  >
                    <Icon className="h-3 w-3" />
                    {label}
                  </button>
                ))}
              </div>
              <button
                type="button"
                onClick={onResetCamera}
                title={lang === 'hi' ? 'कैमरा रीसेट' : 'Reset camera'}
                className="ml-2 inline-flex shrink-0 items-center gap-1 rounded-md px-2 py-1 text-[10px] font-medium text-[#E5DFD3] hover:bg-white/10"
              >
                <RotateCcw className="h-3 w-3" />
                <span className="hidden sm:inline">{lang === 'hi' ? 'रीसेट' : 'Reset'}</span>
              </button>
            </div>

            {/* Tab Content */}
            <div className="px-3 py-2">
              {activeTab === 'cameras' && (
                <div className="flex flex-wrap items-center justify-center gap-1.5">
                  {(
                    [
                      { id: 'hero', en: '3/4 Villa', hi: '3/4 विला' },
                      { id: 'front', en: 'Front Elevation', hi: 'फ्रंट व्यू' },
                      { id: 'street', en: 'Street Level', hi: 'रोड व्यू' },
                      { id: 'terrace', en: 'Terrace Top', hi: 'छत व्यू' },
                      { id: 'cutaway', en: 'Cutaway', hi: 'कटअवे' },
                    ] as const
                  ).map((preset) => (
                    <button
                      key={preset.id}
                      type="button"
                      onClick={() => onSelectPreset(preset.id)}
                      className={`rounded-lg px-2.5 py-1.5 text-[11px] font-medium whitespace-nowrap transition-colors ${
                        activePreset === preset.id
                          ? 'bg-[#B68D40] text-[#121316] font-semibold'
                          : 'bg-white/5 text-[#E5DFD3] hover:bg-white/15'
                      }`}
                    >
                      {lang === 'hi' ? preset.hi : preset.en}
                    </button>
                  ))}

                  {cameraMode === 'cutaway' && hasTwoFloors && (
                    <div className="flex items-center gap-0.5 rounded-lg bg-white/10 p-0.5">
                      {([0, 1, 'all'] as const).map((fl) => (
                        <button
                          key={String(fl)}
                          type="button"
                          onClick={() => onSetCutawayLayer(fl)}
                          className={`rounded-md px-2 py-1 text-[10px] font-semibold ${
                            cutawayLayer === fl
                              ? 'bg-white text-[#121316]'
                              : 'text-[#E5DFD3] hover:bg-white/10'
                          }`}
                        >
                          {fl === 0 ? 'G' : fl === 1 ? '1F' : 'Both'}
                        </button>
                      ))}
                    </div>
                  )}

                  {tourRooms.length > 0 && <span className="mx-1 h-4 w-px bg-white/15" />}

                  {tourRooms.slice(0, 5).map((r) => (
                    <button
                      key={r.id}
                      type="button"
                      onClick={() => onSelectPreset('inside', r.id)}
                      className={`rounded-lg px-2.5 py-1.5 text-[11px] font-medium whitespace-nowrap transition-colors ${
                        activePreset === 'inside' && focusRoomId === r.id
                          ? 'bg-[#D4AF6A] text-[#121316] font-semibold'
                          : 'bg-white/5 text-[#E5DFD3] hover:bg-white/15'
                      }`}
                    >
                      {lang === 'hi' ? r.nameHi : r.name}
                    </button>
                  ))}
                </div>
              )}

              {activeTab === 'scene' && (
                <div className="space-y-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <div className="flex min-w-[210px] flex-1 items-center gap-2">
                      {isEveningNow ? (
                        <Moon className="h-3.5 w-3.5 shrink-0 text-[#93C5FD]" />
                      ) : (
                        <Sun className="h-3.5 w-3.5 shrink-0 text-[#D4AF6A]" />
                      )}
                      <input
                        type="range"
                        min={6}
                        max={20}
                        step={0.1}
                        value={sunHour}
                        onChange={(e) => onChangeSunHour(parseFloat(e.target.value))}
                        aria-label="IST Sun Time"
                        className="h-1.5 flex-1 cursor-pointer appearance-none rounded-lg bg-white/20 accent-[#D4AF6A]"
                      />
                    </div>
                    <div className="flex items-center gap-1">
                      {SUN_QUICK_PRESETS.map((sp) => (
                        <button
                          key={sp.labelEn}
                          type="button"
                          onClick={() => onChangeSunHour(sp.hour)}
                          className={`rounded-md px-2 py-1 text-[10px] font-semibold whitespace-nowrap ${
                            Math.abs(sunHour - sp.hour) < 0.6
                              ? 'bg-[#D4AF6A] text-[#121316]'
                              : 'bg-white/5 text-[#E5DFD3] hover:bg-white/15'
                          }`}
                        >
                          {lang === 'hi' ? sp.labelHi : sp.labelEn}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center justify-center gap-1.5 border-t border-white/10 pt-2">
                    <button
                      type="button"
                      onClick={onToggleStreet}
                      className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-[11px] font-medium transition-colors ${
                        showStreet
                          ? 'bg-[#B68D40] text-[#121316] font-semibold'
                          : 'bg-white/5 text-[#E5DFD3] hover:bg-white/15'
                      }`}
                    >
                      <Home className="h-3.5 w-3.5" />
                      {lang === 'hi' ? 'आस-पड़ोस / गली' : 'Street & Neighbors'}
                    </button>
                    <button
                      type="button"
                      onClick={onToggleGate}
                      className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-[11px] font-medium transition-colors ${
                        !gateClosed
                          ? 'bg-[#B68D40] text-[#121316] font-semibold'
                          : 'bg-white/5 text-[#E5DFD3] hover:bg-white/15'
                      }`}
                    >
                      <Layers className="h-3.5 w-3.5" />
                      {gateClosed
                        ? lang === 'hi'
                          ? 'गेट: बंद'
                          : 'Gate: Closed'
                        : lang === 'hi'
                        ? 'गेट: खुला'
                        : 'Gate: Open'}
                    </button>
                    <button
                      type="button"
                      onClick={onToggleConstruction}
                      className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-[11px] font-medium transition-colors ${
                        showConstruction
                          ? 'bg-[#D97706] text-[#121316] font-semibold'
                          : 'bg-white/5 text-[#E5DFD3] hover:bg-white/15'
                      }`}
                    >
                      <HardHat className="h-3.5 w-3.5" />
                      {lang === 'hi' ? 'कन्स्ट्रक्शन मोड' : 'Construction Mode'}
                    </button>
                    <button
                      type="button"
                      onClick={onToggleGreenery}
                      className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-[11px] font-medium transition-colors ${
                        showGreenery
                          ? 'bg-emerald-600 text-white font-semibold'
                          : 'bg-white/5 text-[#E5DFD3] hover:bg-white/15'
                      }`}
                    >
                      <Trees className="h-3.5 w-3.5" />
                      {lang === 'hi' ? 'हरियाली / फूल' : 'Terrace Plants'}
                    </button>
                  </div>
                </div>
              )}

              {activeTab === 'pins' && (
                <div className="space-y-2">
                  {draftPin ? (
                    <form onSubmit={submitPin} className="flex flex-wrap items-center gap-2">
                      <span className="rounded bg-[#D4AF6A]/20 px-2 py-1 text-[10px] font-semibold text-[#D4AF6A]">
                        {draftPin.surfaceLabel}
                      </span>
                      <input
                        type="text"
                        autoFocus
                        value={pinText}
                        onChange={(e) => setPinText(e.target.value)}
                        placeholder={
                          lang === 'hi'
                            ? 'नोट लिखें (जैसे: यहाँ लकड़ी का काम करें)...'
                            : 'Add note (e.g., Fluted teak cladding here)...'
                        }
                        className="min-w-[180px] flex-1 rounded-lg border border-white/20 bg-black/40 px-2.5 py-1.5 text-xs text-white placeholder:text-white/40 focus:border-[#D4AF6A] focus:outline-none"
                      />
                      <button
                        type="submit"
                        className="rounded-lg bg-[#B68D40] px-3 py-1.5 text-[11px] font-semibold text-[#121316] hover:bg-[#D4AF6A]"
                      >
                        {lang === 'hi' ? 'सेव' : 'Save Pin'}
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setPinText('');
                          onCancelDraftPin();
                        }}
                        className="rounded-lg bg-white/10 p-1.5 text-[#E5DFD3] hover:bg-white/20"
                      >
                        <X className="h-3.5 w-3.5" />
                      </button>
                    </form>
                  ) : pins.length === 0 ? (
                    <div className="flex items-center justify-between gap-2 text-[11px] text-[#E5DFD3]/80">
                      <span>
                        {lang === 'hi'
                          ? 'अभी कोई पिन नोट नहीं है — "Pin Note" चालू करें और घर की किसी भी जगह क्लिक करें।'
                          : 'No pinned notes yet. Enable Pin Note and click anywhere on the 3D house.'}
                      </span>
                      <button
                        type="button"
                        onClick={onTogglePinMode}
                        className="shrink-0 rounded-lg bg-[#B68D40] px-2.5 py-1 text-[11px] font-semibold text-[#121316]"
                      >
                        {lang === 'hi' ? 'पिन शुरू करें' : 'Start Pinning'}
                      </button>
                    </div>
                  ) : (
                    <div className="flex max-h-[112px] flex-col gap-1 overflow-y-auto pr-1">
                      {pins.map((pin, idx) => (
                        <div
                          key={pin.id}
                          className="flex items-center justify-between gap-2 rounded-lg bg-white/5 px-2.5 py-1.5 text-[11px] text-[#E5DFD3]"
                        >
                          <button
                            type="button"
                            onClick={() => onFocusPin(pin)}
                            className="flex min-w-0 flex-1 items-center gap-2 text-left hover:text-[#D4AF6A]"
                          >
                            <span className="inline-flex h-4 w-4 shrink-0 items-center justify-center rounded-full bg-[#D4AF6A] font-mono text-[10px] font-bold text-[#121316]">
                              {idx + 1}
                            </span>
                            <span className="shrink-0 font-semibold text-[#D4AF6A]">
                              {pin.surfaceLabel}:
                            </span>
                            <span className="truncate">{pin.text}</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => onDeletePin(pin.id)}
                            title="Delete note"
                            className="rounded p-1 text-white/50 hover:bg-white/10 hover:text-rose-400"
                          >
                            <Trash2 className="h-3 w-3" />
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}

              {activeTab === 'photos' && (
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  {/* Reference Photos */}
                  <div>
                    <div className="mb-1.5 flex items-center justify-between">
                      <span className="text-[10px] font-semibold tracking-wide text-[#D4AF6A] uppercase">
                        {lang === 'hi' ? 'रेफरेंस फ़ोटो' : 'Reference Photos'}
                      </span>
                      <button
                        type="button"
                        onClick={() => refInputRef.current?.click()}
                        className="inline-flex items-center gap-1 rounded bg-white/10 px-2 py-0.5 text-[10px] font-semibold text-white hover:bg-white/20"
                      >
                        <Plus className="h-3 w-3" />
                        {lang === 'hi' ? 'जोड़ें' : 'Add'}
                      </button>
                      <input
                        ref={refInputRef}
                        type="file"
                        accept="image/*"
                        multiple
                        className="hidden"
                        onChange={(e) => {
                          onUploadPhotos('reference', e.target.files);
                          e.target.value = '';
                        }}
                      />
                    </div>
                    <div className="flex gap-1.5 overflow-x-auto pb-0.5">
                      {refPhotos.length === 0 ? (
                        <div className="text-[10px] text-white/45">
                          {lang === 'hi' ? 'डिज़ाइन प्रेरणा इमेज जोड़ें' : 'Upload elevation ideas or inspiration'}
                        </div>
                      ) : (
                        refPhotos.map((ph) => (
                          <div key={ph.id} className="group relative h-12 w-16 shrink-0 overflow-hidden rounded-md border border-white/15">
                            <img
                              src={ph.dataUrl}
                              alt={ph.name}
                              onClick={() => setLightboxPhoto(ph)}
                              className="h-full w-full cursor-pointer object-cover"
                            />
                            <button
                              type="button"
                              onClick={() => onDeletePhoto(ph.id)}
                              className="absolute top-0.5 right-0.5 hidden rounded bg-black/75 p-0.5 text-white group-hover:block"
                            >
                              <X className="h-2.5 w-2.5" />
                            </button>
                          </div>
                        ))
                      )}
                    </div>
                  </div>

                  {/* Site Photos */}
                  <div>
                    <div className="mb-1.5 flex items-center justify-between">
                      <span className="text-[10px] font-semibold tracking-wide text-emerald-400 uppercase">
                        {lang === 'hi' ? 'साइट फ़ोटो' : 'Site Photos'}
                      </span>
                      <button
                        type="button"
                        onClick={() => siteInputRef.current?.click()}
                        className="inline-flex items-center gap-1 rounded bg-white/10 px-2 py-0.5 text-[10px] font-semibold text-white hover:bg-white/20"
                      >
                        <Plus className="h-3 w-3" />
                        {lang === 'hi' ? 'जोड़ें' : 'Add'}
                      </button>
                      <input
                        ref={siteInputRef}
                        type="file"
                        accept="image/*"
                        multiple
                        className="hidden"
                        onChange={(e) => {
                          onUploadPhotos('site', e.target.files);
                          e.target.value = '';
                        }}
                      />
                    </div>
                    <div className="flex gap-1.5 overflow-x-auto pb-0.5">
                      {sitePhotos.length === 0 ? (
                        <div className="text-[10px] text-white/45">
                          {lang === 'hi' ? 'निर्माण स्थल की फ़ोटो जोड़ें' : 'Upload ongoing site progress photos'}
                        </div>
                      ) : (
                        sitePhotos.map((ph) => (
                          <div key={ph.id} className="group relative h-12 w-16 shrink-0 overflow-hidden rounded-md border border-white/15">
                            <img
                              src={ph.dataUrl}
                              alt={ph.name}
                              onClick={() => setLightboxPhoto(ph)}
                              className="h-full w-full cursor-pointer object-cover"
                            />
                            <button
                              type="button"
                              onClick={() => onDeletePhoto(ph.id)}
                              className="absolute top-0.5 right-0.5 hidden rounded bg-black/75 p-0.5 text-white group-hover:block"
                            >
                              <X className="h-2.5 w-2.5" />
                            </button>
                          </div>
                        ))
                      )}
                    </div>
                  </div>
                </div>
              )}
            </div>
          </div>
        )}
      </div>

      {/* Lightbox Modal for Enlarged Reference / Site Photo */}
      {lightboxPhoto && (
        <div
          onClick={() => setLightboxPhoto(null)}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 p-6"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="relative max-h-[88vh] max-w-4xl overflow-hidden rounded-xl border border-white/15 bg-[#121316] shadow-2xl"
          >
            <div className="flex items-center justify-between border-b border-white/10 px-4 py-2 text-xs text-white">
              <span className="truncate font-semibold">{lightboxPhoto.name}</span>
              <button
                type="button"
                onClick={() => setLightboxPhoto(null)}
                className="rounded-md p-1 text-white/70 hover:bg-white/10 hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <img
              src={lightboxPhoto.dataUrl}
              alt={lightboxPhoto.name}
              className="max-h-[78vh] w-auto object-contain"
            />
          </div>
        </div>
      )}
    </>
  );
};
