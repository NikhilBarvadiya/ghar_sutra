import React, { useEffect, useState } from 'react';
import {
  DoorOpen,
  Eye,
  Grid,
  Maximize2,
  Minimize2,
  Minus,
  Plus,
  RotateCw,
  Trash2,
} from 'lucide-react';
import {
  BRAND_PRODUCTS,
  BrandProductLine,
  getResolvedBrandSelections,
} from '../data/brandCatalog';
import {
  AccentWallStyle,
  CeilingStyle,
  DoorOpening,
  FloorMaterialType,
  FloorRoom,
  KitchenCabinetFinish,
  KitchenConfig,
  KitchenCountertop,
  KitchenLayoutType,
  Language,
  PlanBrandSelections,
  RoomType,
  WindowOpening,
} from '../types';
import { OpeningSelection } from './FloorPlan2D';

interface RoomInspectorProps {
  rooms: FloorRoom[];
  room: FloorRoom | null;
  activeFloor: 0 | 1;
  plotWidthFt: number;
  plotDepthFt: number;
  kitchenConfig: KitchenConfig;
  brandSelections?: Partial<PlanBrandSelections>;
  selectedOpening: OpeningSelection;
  selectedDoor: DoorOpening | null;
  selectedWindow: WindowOpening | null;
  lang: Language;
  onSelectRoom: (roomId: string) => void;
  onChangeRoom: (updated: FloorRoom) => void;
  onAddRoom: (type: RoomType) => void;
  onDeleteRoom: (roomId: string) => void;
  onAddDoorToRoom: (room: FloorRoom) => void;
  onAddWindowToRoom: (room: FloorRoom) => void;
  onUpdateDoor: (door: DoorOpening) => void;
  onDeleteDoor: (id: string) => void;
  onUpdateWindow: (win: WindowOpening) => void;
  onDeleteWindow: (id: string) => void;
  onClearOpening: () => void;
  onChangeKitchen: (updated: KitchenConfig) => void;
  onApplyBrandProduct: (product: BrandProductLine, roomId?: string | null) => void;
  onTourRoom: (roomId: string) => void;
}

type InspectorTab = 'size' | 'finish' | 'kitchen';

const PAINT_PRODUCTS = BRAND_PRODUCTS.filter((p) => p.category === 'paint');
const FLOOR_PRODUCTS = BRAND_PRODUCTS.filter((p) => p.category === 'flooring');
const FAUCET_PRODUCTS = BRAND_PRODUCTS.filter((p) => p.category === 'faucets');

const ROOM_TYPES: { value: RoomType; label: string; labelHi: string }[] = [
  { value: 'living', label: 'Living Hall', labelHi: 'लिविंग हॉल' },
  { value: 'bedroom', label: 'Bedroom', labelHi: 'बेडरूम' },
  { value: 'kitchen', label: 'Kitchen', labelHi: 'किचन' },
  { value: 'dining', label: 'Dining', labelHi: 'डाइनिंग' },
  { value: 'bathroom', label: 'Bathroom', labelHi: 'बाथरूम' },
  { value: 'pooja', label: 'Pooja Room', labelHi: 'पूजा घर' },
  { value: 'utility', label: 'Study / Store', labelHi: 'स्टडी / स्टोर' },
  { value: 'balcony', label: 'Balcony', labelHi: 'बालकनी' },
  { value: 'parking', label: 'Parking', labelHi: 'पार्किंग' },
];

const ACCENT_OPTIONS: { value: AccentWallStyle; label: string; labelHi: string }[] = [
  { value: 'none', label: 'Paint', labelHi: 'पेंट' },
  { value: 'fluted_wood', label: 'Fluted Wood', labelHi: 'वुडन पैनल' },
  { value: 'stone_texture', label: 'Stone', labelHi: 'स्टोन' },
];

const CEILING_OPTIONS: { value: CeilingStyle; label: string; labelHi: string }[] = [
  { value: 'plain', label: 'Flat POP', labelHi: 'सादा' },
  { value: 'cove_led', label: 'Cove LED', labelHi: 'कोव LED' },
  { value: 'wooden_beams', label: 'Teak Beams', labelHi: 'वुडन बीम' },
];

const KITCHEN_LAYOUTS: KitchenLayoutType[] = ['L-Shape', 'Parallel', 'Island Open'];
const KITCHEN_CABINETS: { value: KitchenCabinetFinish; hex: string }[] = [
  { value: 'Sage Matte', hex: '#52796F' },
  { value: 'Walnut Teak', hex: '#7A4E2D' },
  { value: 'Ivory Gloss', hex: '#F2EEE5' },
  { value: 'Navy Charcoal', hex: '#1E293B' },
];
const KITCHEN_TOPS: { value: KitchenCountertop; hex: string }[] = [
  { value: 'White Quartz', hex: '#F8FAFC' },
  { value: 'Black Galaxy Granite', hex: '#18181B' },
  { value: 'Beige Marble', hex: '#EAE0CC' },
];

const snapHalf = (v: number) => Math.round(v * 2) / 2;

export const RoomInspector: React.FC<RoomInspectorProps> = ({
  rooms,
  room,
  activeFloor,
  plotWidthFt,
  plotDepthFt,
  kitchenConfig,
  brandSelections,
  selectedDoor,
  selectedWindow,
  lang,
  onSelectRoom,
  onChangeRoom,
  onAddRoom,
  onDeleteRoom,
  onAddDoorToRoom,
  onAddWindowToRoom,
  onUpdateDoor,
  onDeleteDoor,
  onUpdateWindow,
  onDeleteWindow,
  onClearOpening,
  onChangeKitchen,
  onApplyBrandProduct,
  onTourRoom,
}) => {
  const [addMenuOpen, setAddMenuOpen] = useState(false);
  const [inspectorTab, setInspectorTab] = useState<InspectorTab>('size');

  useEffect(() => {
    if (selectedDoor || selectedWindow) {
      setInspectorTab('size');
    }
  }, [selectedDoor, selectedWindow]);

  const floorRooms = rooms.filter((r) => r.floor === activeFloor);
  const resolved = getResolvedBrandSelections(brandSelections);

  const handleScaleRoom = (deltaFt: number) => {
    if (!room) return;
    const nextW = Math.max(4, Math.min(plotWidthFt - room.xFt, snapHalf(room.widthFt + deltaFt)));
    const nextD = Math.max(4, Math.min(plotDepthFt - room.yFt, snapHalf(room.depthFt + deltaFt)));
    onChangeRoom({ ...room, widthFt: nextW, depthFt: nextD });
  };

  const handleRotateRoom90 = () => {
    if (!room) return;
    const swappedW = Math.max(4, Math.min(plotWidthFt, room.depthFt));
    const swappedD = Math.max(4, Math.min(plotDepthFt, room.widthFt));
    const clampedX = Math.max(0, Math.min(plotWidthFt - swappedW, room.xFt));
    const clampedY = Math.max(0, Math.min(plotDepthFt - swappedD, room.yFt));
    onChangeRoom({
      ...room,
      xFt: snapHalf(clampedX),
      yFt: snapHalf(clampedY),
      widthFt: snapHalf(swappedW),
      depthFt: snapHalf(swappedD),
    });
  };

  return (
    <div className="rounded-xl border border-[#E4DFD4] bg-white p-3.5 space-y-3">
      {/* Compact Room Switcher */}
      <div>
        <div className="flex items-center justify-between gap-2">
          <div className="text-xs font-semibold text-[#141518]">
            {lang === 'hi' ? 'कमरा चुनें' : 'Rooms'}
          </div>
          <button
            type="button"
            onClick={() => setAddMenuOpen((v) => !v)}
            className="inline-flex items-center gap-1 rounded-md border border-[#9E7B3B] bg-[#FAF5EB] px-2 py-1 text-[11px] font-semibold text-[#141518] hover:bg-[#F3E9D4] whitespace-nowrap"
          >
            <Plus className="h-3 w-3 text-[#8A6826]" />
            {lang === 'hi' ? 'नया कमरा' : 'Add Room'}
          </button>
        </div>

        {addMenuOpen && (
          <div className="mt-2 grid grid-cols-2 gap-1.5 rounded-lg border border-[#E4DFD4] bg-[#FAF8F3] p-2">
            {ROOM_TYPES.slice(0, 8).map((rt) => (
              <button
                key={rt.value}
                type="button"
                onClick={() => {
                  onAddRoom(rt.value);
                  setAddMenuOpen(false);
                }}
                className="rounded-md border border-[#E4DFD4] bg-white px-2 py-1 text-left text-[11px] font-medium text-[#141518] hover:border-[#9E7B3B]"
              >
                + {lang === 'hi' ? rt.labelHi : rt.label}
              </button>
            ))}
          </div>
        )}

        <div className="mt-2 flex flex-wrap gap-1">
          {floorRooms.map((r) => {
            const active = room?.id === r.id;
            return (
              <button
                key={r.id}
                type="button"
                onClick={() => onSelectRoom(r.id)}
                className={`rounded-md border px-2 py-1 text-[11px] font-medium transition-colors whitespace-nowrap ${
                  active
                    ? 'border-[#141518] bg-[#141518] text-white'
                    : 'border-[#E4DFD4] bg-[#FAF8F3] text-[#4A4842] hover:border-[#9E7B3B]'
                }`}
              >
                {lang === 'hi' ? r.nameHi : r.name}
              </button>
            );
          })}
        </div>
      </div>

      {/* Compact 3-Tab Edit Bar */}
      <div className="grid grid-cols-3 gap-1 rounded-lg bg-[#F3EFE6] p-1">
        {(
          [
            ['size', lang === 'hi' ? 'साइज़/दरवाज़े' : 'Size & Doors'],
            ['finish', lang === 'hi' ? 'पेंट व टाइल्स' : 'Paint & Tiles'],
            ['kitchen', lang === 'hi' ? 'किचन' : 'Kitchen'],
          ] as const
        ).map(([tabKey, label]) => (
          <button
            key={tabKey}
            type="button"
            onClick={() => setInspectorTab(tabKey)}
            className={`rounded-md px-1.5 py-1.5 text-[11px] font-semibold transition-colors whitespace-nowrap ${
              inspectorTab === tabKey
                ? 'bg-white text-[#141518] shadow-2xs'
                : 'text-[#4A4842] hover:text-[#141518]'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {/* TAB 1: SIZE, ROTATE, RESIZE & DOORS/WINDOWS */}
      {inspectorTab === 'size' && (
        <div className="space-y-3">
          {(selectedDoor || selectedWindow) && (
            <div className="rounded-lg border border-[#D4AF6A] bg-[#FAF5EB] p-2.5 space-y-2">
              <div className="flex items-center justify-between">
                <div className="text-xs font-semibold text-[#141518]">
                  {selectedDoor
                    ? lang === 'hi'
                      ? 'चुना हुआ दरवाज़ा'
                      : 'Selected Door'
                    : lang === 'hi'
                    ? 'चुनी हुई खिड़की'
                    : 'Selected Window'}
                </div>
                <button
                  type="button"
                  onClick={onClearOpening}
                  className="text-[11px] font-medium text-[#64625B] hover:text-[#141518]"
                >
                  {lang === 'hi' ? 'बंद' : 'Done'}
                </button>
              </div>

              {selectedDoor && (
                <div className="space-y-1.5">
                  <div className="grid grid-cols-2 gap-1.5 text-[11px]">
                    <button
                      type="button"
                      onClick={() =>
                        onUpdateDoor({
                          ...selectedDoor,
                          orientation: selectedDoor.orientation === 'h' ? 'v' : 'h',
                        })
                      }
                      className="rounded-md border border-[#D8D2C5] bg-white px-2 py-1 font-medium text-[#141518]"
                    >
                      {selectedDoor.orientation === 'h' ? 'Wall: Horiz' : 'Wall: Vert'}
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        onUpdateDoor({
                          ...selectedDoor,
                          widthFt:
                            selectedDoor.widthFt >= 4.0
                              ? 2.5
                              : snapHalf(selectedDoor.widthFt + 0.5),
                        })
                      }
                      className="rounded-md border border-[#D8D2C5] bg-white px-2 py-1 font-mono tabular-nums text-[#141518]"
                    >
                      W: {selectedDoor.widthFt}&apos;
                    </button>
                  </div>
                  <div className="flex items-center justify-between gap-1.5">
                    <div className="flex items-center gap-1 text-[11px]">
                      <button
                        type="button"
                        onClick={() =>
                          onUpdateDoor({
                            ...selectedDoor,
                            xFt: Math.max(0.5, snapHalf(selectedDoor.xFt - 0.5)),
                          })
                        }
                        className="rounded border border-[#D8D2C5] bg-white px-2 py-0.5"
                      >
                        -0.5&apos;
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          onUpdateDoor({
                            ...selectedDoor,
                            xFt: Math.min(plotWidthFt - 1, snapHalf(selectedDoor.xFt + 0.5)),
                          })
                        }
                        className="rounded border border-[#D8D2C5] bg-white px-2 py-0.5"
                      >
                        +0.5&apos;
                      </button>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        onDeleteDoor(selectedDoor.id);
                        onClearOpening();
                      }}
                      className="inline-flex items-center gap-1 rounded-md border border-red-200 bg-white px-2 py-0.5 text-[11px] font-medium text-red-700"
                    >
                      <Trash2 className="h-3 w-3" />
                      {lang === 'hi' ? 'हटाएं' : 'Delete'}
                    </button>
                  </div>
                </div>
              )}

              {selectedWindow && (
                <div className="space-y-1.5">
                  <div className="grid grid-cols-2 gap-1.5 text-[11px]">
                    <button
                      type="button"
                      onClick={() =>
                        onUpdateWindow({
                          ...selectedWindow,
                          orientation: selectedWindow.orientation === 'h' ? 'v' : 'h',
                        })
                      }
                      className="rounded-md border border-[#D8D2C5] bg-white px-2 py-1 font-medium text-[#141518]"
                    >
                      {selectedWindow.orientation === 'h' ? 'Wall: Horiz' : 'Wall: Vert'}
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        onUpdateWindow({
                          ...selectedWindow,
                          widthFt:
                            selectedWindow.widthFt >= 6.0
                              ? 2.5
                              : snapHalf(selectedWindow.widthFt + 0.5),
                        })
                      }
                      className="rounded-md border border-[#D8D2C5] bg-white px-2 py-1 font-mono tabular-nums text-[#141518]"
                    >
                      W: {selectedWindow.widthFt}&apos;
                    </button>
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] text-[#64625B]">
                      {lang === 'hi' ? '2D में ड्रैग करें' : 'Drag on 2D plan'}
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        onDeleteWindow(selectedWindow.id);
                        onClearOpening();
                      }}
                      className="inline-flex items-center gap-1 rounded-md border border-red-200 bg-white px-2 py-0.5 text-[11px] font-medium text-red-700"
                    >
                      <Trash2 className="h-3 w-3" />
                      {lang === 'hi' ? 'हटाएं' : 'Delete'}
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}

          {room && (
            <div className="space-y-2.5">
              {/* Name + 3D Tour */}
              <div className="flex items-center justify-between gap-1.5">
                <input
                  type="text"
                  value={lang === 'hi' ? room.nameHi : room.name}
                  onChange={(e) =>
                    onChangeRoom(
                      lang === 'hi'
                        ? { ...room, nameHi: e.target.value }
                        : { ...room, name: e.target.value }
                    )
                  }
                  aria-label="Room name"
                  className="min-w-0 flex-1 rounded-md border border-[#E4DFD4] bg-[#FAF8F3] px-2.5 py-1 text-xs font-semibold text-[#141518] focus:border-[#9E7B3B] focus:bg-white focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => onTourRoom(room.id)}
                  className="inline-flex items-center gap-1 rounded-lg bg-[#9E7B3B] px-2.5 py-1.5 text-[11px] font-semibold text-white hover:bg-[#8A6826] whitespace-nowrap shrink-0"
                >
                  <Eye className="h-3 w-3" />
                  {lang === 'hi' ? '3D टूर' : 'Tour'}
                </button>
              </div>

              {/* Quick Rectangle Scale + Rotate */}
              <div className="grid grid-cols-3 gap-1.5">
                <button
                  type="button"
                  onClick={() => handleScaleRoom(-0.5)}
                  className="inline-flex items-center justify-center gap-1 rounded-md border border-[#D8D2C5] bg-[#FAF8F3] px-2 py-1.5 text-[11px] font-semibold text-[#141518] hover:border-[#9E7B3B] whitespace-nowrap"
                >
                  <Minimize2 className="h-3 w-3 text-[#8A6826]" />
                  {lang === 'hi' ? 'छोटा -' : 'Smaller'}
                </button>
                <button
                  type="button"
                  onClick={() => handleScaleRoom(0.5)}
                  className="inline-flex items-center justify-center gap-1 rounded-md border border-[#D8D2C5] bg-[#FAF8F3] px-2 py-1.5 text-[11px] font-semibold text-[#141518] hover:border-[#9E7B3B] whitespace-nowrap"
                >
                  <Maximize2 className="h-3 w-3 text-[#8A6826]" />
                  {lang === 'hi' ? 'बड़ा +' : 'Bigger'}
                </button>
                <button
                  type="button"
                  onClick={handleRotateRoom90}
                  className="inline-flex items-center justify-center gap-1 rounded-md border border-[#D8D2C5] bg-[#FAF8F3] px-2 py-1.5 text-[11px] font-semibold text-[#141518] hover:border-[#9E7B3B] whitespace-nowrap"
                >
                  <RotateCw className="h-3 w-3 text-[#8A6826]" />
                  {lang === 'hi' ? 'घुमाएं 90°' : 'Rotate 90°'}
                </button>
              </div>

              {/* Width & Length Steppers */}
              <div className="rounded-lg border border-[#ECE8DF] bg-[#FAF8F3] p-2.5 space-y-2">
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <div className="text-[10px] font-medium text-[#64625B]">
                      {lang === 'hi' ? 'चौड़ाई (ft)' : 'Width (ft)'}
                    </div>
                    <div className="mt-0.5 flex items-center justify-between rounded-md border border-[#D8D2C5] bg-white px-1 py-0.5">
                      <button
                        type="button"
                        onClick={() =>
                          onChangeRoom({
                            ...room,
                            widthFt: Math.max(4, snapHalf(room.widthFt - 0.5)),
                          })
                        }
                        className="p-1 text-[#4A4842] hover:text-[#141518]"
                      >
                        <Minus className="h-3 w-3" />
                      </button>
                      <span className="font-mono text-xs font-semibold tabular-nums text-[#141518]">
                        {room.widthFt}&apos;
                      </span>
                      <button
                        type="button"
                        onClick={() =>
                          onChangeRoom({
                            ...room,
                            widthFt: Math.min(plotWidthFt - room.xFt, snapHalf(room.widthFt + 0.5)),
                          })
                        }
                        className="p-1 text-[#4A4842] hover:text-[#141518]"
                      >
                        <Plus className="h-3 w-3" />
                      </button>
                    </div>
                  </div>

                  <div>
                    <div className="text-[10px] font-medium text-[#64625B]">
                      {lang === 'hi' ? 'लंबाई (ft)' : 'Length (ft)'}
                    </div>
                    <div className="mt-0.5 flex items-center justify-between rounded-md border border-[#D8D2C5] bg-white px-1 py-0.5">
                      <button
                        type="button"
                        onClick={() =>
                          onChangeRoom({
                            ...room,
                            depthFt: Math.max(4, snapHalf(room.depthFt - 0.5)),
                          })
                        }
                        className="p-1 text-[#4A4842] hover:text-[#141518]"
                      >
                        <Minus className="h-3 w-3" />
                      </button>
                      <span className="font-mono text-xs font-semibold tabular-nums text-[#141518]">
                        {room.depthFt}&apos;
                      </span>
                      <button
                        type="button"
                        onClick={() =>
                          onChangeRoom({
                            ...room,
                            depthFt: Math.min(
                              plotDepthFt - room.yFt,
                              snapHalf(room.depthFt + 0.5)
                            ),
                          })
                        }
                        className="p-1 text-[#4A4842] hover:text-[#141518]"
                      >
                        <Plus className="h-3 w-3" />
                      </button>
                    </div>
                  </div>
                </div>

                <div className="flex items-center justify-between gap-2 text-[11px]">
                  <select
                    value={room.type}
                    onChange={(e) => onChangeRoom({ ...room, type: e.target.value as RoomType })}
                    className="rounded-md border border-[#D8D2C5] bg-white px-2 py-1 text-[11px] font-medium text-[#141518]"
                  >
                    {ROOM_TYPES.map((rt) => (
                      <option key={rt.value} value={rt.value}>
                        {lang === 'hi' ? rt.labelHi : rt.label}
                      </option>
                    ))}
                  </select>
                  <span className="font-mono font-semibold tabular-nums text-[#4A4842]">
                    {Math.round(room.widthFt * room.depthFt)} sq.ft.
                  </span>
                </div>

                <div className="flex items-center justify-between gap-1.5">
                  <button
                    type="button"
                    onClick={() => onAddDoorToRoom(room)}
                    className="inline-flex flex-1 items-center justify-center gap-1 rounded-md border border-[#D8D2C5] bg-white px-2 py-1 text-[11px] font-medium text-[#141518] hover:border-[#9E7B3B] whitespace-nowrap"
                  >
                    <DoorOpen className="h-3 w-3 text-[#8A6826]" />
                    {lang === 'hi' ? '+ दरवाज़ा' : '+ Door'}
                  </button>
                  <button
                    type="button"
                    onClick={() => onAddWindowToRoom(room)}
                    className="inline-flex flex-1 items-center justify-center gap-1 rounded-md border border-[#D8D2C5] bg-white px-2 py-1 text-[11px] font-medium text-[#141518] hover:border-[#9E7B3B] whitespace-nowrap"
                  >
                    <Grid className="h-3 w-3 text-[#8A6826]" />
                    {lang === 'hi' ? '+ खिड़की' : '+ Window'}
                  </button>
                  {rooms.length > 1 && (
                    <button
                      type="button"
                      onClick={() => onDeleteRoom(room.id)}
                      title={lang === 'hi' ? 'कमरा हटाएं' : 'Delete room'}
                      className="inline-flex items-center justify-center rounded-md border border-red-200 bg-white px-2 py-1 text-[11px] text-red-700 hover:bg-red-50"
                    >
                      <Trash2 className="h-3 w-3" />
                    </button>
                  )}
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* TAB 2: PAINT, FLOORING, FEATURE WALL & FAUCETS */}
      {inspectorTab === 'finish' && room && (
        <div className="space-y-3">
          {/* Wall Paint 2-Col Compact Grid */}
          <div>
            <div className="flex items-center justify-between text-[11px]">
              <span className="font-semibold text-[#141518]">
                {lang === 'hi' ? 'वॉल पेंट (कंपनी)' : 'Wall Paint Brand'}
              </span>
              <label className="inline-flex items-center gap-1 cursor-pointer font-mono text-[10px] text-[#8A6826]">
                <span>Custom</span>
                <input
                  type="color"
                  value={room.wallColor || '#FAF5E8'}
                  onChange={(e) => onChangeRoom({ ...room, wallColor: e.target.value })}
                  className="h-4 w-5 cursor-pointer rounded border border-[#D8D2C5] bg-transparent p-0"
                />
              </label>
            </div>
            <div className="mt-1.5 grid grid-cols-2 gap-1.5">
              {PAINT_PRODUCTS.map((paint) => {
                const active =
                  room.wallColor.toLowerCase() === (paint.applyWallHex ?? '').toLowerCase() &&
                  resolved.paint === paint.id;
                return (
                  <button
                    key={paint.id}
                    type="button"
                    onClick={() => onApplyBrandProduct(paint, room.id)}
                    className={`flex items-center gap-1.5 rounded-lg border px-2 py-1.5 text-left text-[11px] transition-colors ${
                      active
                        ? 'border-[#9E7B3B] bg-[#FAF5EB] font-semibold text-[#141518]'
                        : 'border-[#E4DFD4] bg-white text-[#4A4842] hover:border-[#9E7B3B]/60'
                    }`}
                  >
                    <span
                      className="h-3.5 w-3.5 rounded border border-[#D8D2C5] shrink-0"
                      style={{ backgroundColor: paint.swatchHex }}
                    />
                    <span className="min-w-0 truncate">{paint.brand.split(' ')[0]}</span>
                    <span className="ml-auto font-mono text-[10px] text-[#64625B] shrink-0">
                      ₹{paint.unitRateINR}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Flooring Brand 2-Col Compact Grid */}
          <div>
            <div className="text-[11px] font-semibold text-[#141518]">
              {lang === 'hi' ? 'फ्लोरिंग / मार्बल' : 'Flooring Brand'}
            </div>
            <div className="mt-1.5 grid grid-cols-2 gap-1.5">
              {FLOOR_PRODUCTS.map((fl) => {
                const active =
                  room.floorMaterial === (fl.applyFloorMaterial as FloorMaterialType) &&
                  resolved.flooring === fl.id;
                return (
                  <button
                    key={fl.id}
                    type="button"
                    onClick={() => onApplyBrandProduct(fl, room.id)}
                    className={`flex items-center gap-1.5 rounded-lg border px-2 py-1.5 text-left text-[11px] transition-colors ${
                      active
                        ? 'border-[#9E7B3B] bg-[#FAF5EB] font-semibold text-[#141518]'
                        : 'border-[#E4DFD4] bg-white text-[#4A4842] hover:border-[#9E7B3B]/60'
                    }`}
                  >
                    <span
                      className="h-3.5 w-3.5 rounded border border-[#D8D2C5] shrink-0"
                      style={{ backgroundColor: fl.swatchHex }}
                    />
                    <span className="min-w-0 truncate">{fl.brand.split(' ')[0]}</span>
                    <span className="ml-auto font-mono text-[10px] text-[#64625B] shrink-0">
                      ₹{fl.unitRateINR}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Feature Wall + Ceiling */}
          {room.type !== 'parking' && (
            <div className="space-y-2 border-t border-[#ECE8DF] pt-2">
              <div>
                <div className="text-[11px] font-semibold text-[#141518]">
                  {lang === 'hi' ? 'फीचर वॉल' : 'Feature Wall'}
                </div>
                <div className="mt-1 grid grid-cols-3 gap-1">
                  {ACCENT_OPTIONS.map((opt) => (
                    <button
                      key={opt.value}
                      type="button"
                      onClick={() => onChangeRoom({ ...room, accentWall: opt.value })}
                      className={`rounded-md border px-1.5 py-1 text-center text-[10px] font-medium whitespace-nowrap ${
                        (room.accentWall ?? 'none') === opt.value
                          ? 'border-[#9E7B3B] bg-[#FAF5EB] font-semibold text-[#141518]'
                          : 'border-[#E4DFD4] bg-white text-[#4A4842]'
                      }`}
                    >
                      {lang === 'hi' ? opt.labelHi : opt.label}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <div className="text-[11px] font-semibold text-[#141518]">
                  {lang === 'hi' ? 'सीलिंग' : 'Ceiling'}
                </div>
                <div className="mt-1 grid grid-cols-3 gap-1">
                  {CEILING_OPTIONS.map((opt) => (
                    <button
                      key={opt.value}
                      type="button"
                      onClick={() => onChangeRoom({ ...room, ceilingStyle: opt.value })}
                      className={`rounded-md border px-1.5 py-1 text-center text-[10px] font-medium whitespace-nowrap ${
                        (room.ceilingStyle ?? 'plain') === opt.value
                          ? 'border-[#9E7B3B] bg-[#FAF5EB] font-semibold text-[#141518]'
                          : 'border-[#E4DFD4] bg-white text-[#4A4842]'
                      }`}
                    >
                      {lang === 'hi' ? opt.labelHi : opt.label}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* Faucets when bathroom or kitchen */}
          {(room.type === 'bathroom' || room.type === 'kitchen') && (
            <div className="border-t border-[#ECE8DF] pt-2">
              <div className="text-[11px] font-semibold text-[#141518]">
                {lang === 'hi' ? 'नल व फिटिंग (3D लाइव)' : 'Faucets & Fittings'}
              </div>
              <div className="mt-1 grid grid-cols-2 gap-1.5">
                {FAUCET_PRODUCTS.slice(0, 4).map((f) => {
                  const active = resolved.faucets === f.id;
                  return (
                    <button
                      key={f.id}
                      type="button"
                      onClick={() => onApplyBrandProduct(f)}
                      className={`flex items-center gap-1.5 rounded-lg border px-2 py-1.5 text-left text-[11px] transition-colors ${
                        active
                          ? 'border-[#9E7B3B] bg-[#FAF5EB] font-semibold text-[#141518]'
                          : 'border-[#E4DFD4] bg-white text-[#4A4842]'
                      }`}
                    >
                      <span
                        className="h-3 w-3 rounded-full border border-[#D8D2C5] shrink-0"
                        style={{ backgroundColor: f.swatchHex }}
                      />
                      <span className="truncate">{f.brand}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      )}

      {/* TAB 3: MODULAR KITCHEN */}
      {inspectorTab === 'kitchen' && (
        <div className="space-y-3">
          <div>
            <div className="text-[11px] font-semibold text-[#141518]">
              {lang === 'hi' ? 'किचन लेआउट' : 'Kitchen Layout'}
            </div>
            <div className="mt-1.5 grid grid-cols-3 gap-1.5">
              {KITCHEN_LAYOUTS.map((layout) => (
                <button
                  key={layout}
                  type="button"
                  onClick={() => onChangeKitchen({ ...kitchenConfig, layout })}
                  className={`rounded-lg border px-2 py-1.5 text-[11px] font-medium whitespace-nowrap ${
                    kitchenConfig.layout === layout
                      ? 'border-[#9E7B3B] bg-[#FAF5EB] font-semibold text-[#141518]'
                      : 'border-[#E4DFD4] bg-white text-[#4A4842]'
                  }`}
                >
                  {layout}
                </button>
              ))}
            </div>
          </div>

          <div>
            <div className="text-[11px] font-semibold text-[#141518]">
              {lang === 'hi' ? 'कैबिनेट फिनिश' : 'Cabinet Finish'}
            </div>
            <div className="mt-1.5 grid grid-cols-2 gap-1.5">
              {KITCHEN_CABINETS.map((c) => (
                <button
                  key={c.value}
                  type="button"
                  onClick={() => onChangeKitchen({ ...kitchenConfig, cabinetFinish: c.value })}
                  className={`flex items-center gap-2 rounded-lg border px-2 py-1.5 text-[11px] font-medium ${
                    kitchenConfig.cabinetFinish === c.value
                      ? 'border-[#9E7B3B] bg-[#FAF5EB] font-semibold text-[#141518]'
                      : 'border-[#E4DFD4] bg-white text-[#4A4842]'
                  }`}
                >
                  <span
                    className="h-3 w-3 rounded border border-[#D8D2C5] shrink-0"
                    style={{ backgroundColor: c.hex }}
                  />
                  <span className="truncate">{c.value}</span>
                </button>
              ))}
            </div>
          </div>

          <div>
            <div className="text-[11px] font-semibold text-[#141518]">
              {lang === 'hi' ? 'काउंटरटॉप पत्थर' : 'Countertop'}
            </div>
            <div className="mt-1.5 grid grid-cols-3 gap-1.5">
              {KITCHEN_TOPS.map((top) => (
                <button
                  key={top.value}
                  type="button"
                  onClick={() => onChangeKitchen({ ...kitchenConfig, countertop: top.value })}
                  className={`flex items-center gap-1.5 rounded-lg border px-2 py-1.5 text-[11px] font-medium ${
                    kitchenConfig.countertop === top.value
                      ? 'border-[#9E7B3B] bg-[#FAF5EB] font-semibold text-[#141518]'
                      : 'border-[#E4DFD4] bg-white text-[#4A4842]'
                  }`}
                >
                  <span
                    className="h-3 w-3 rounded-full border border-[#D8D2C5] shrink-0"
                    style={{ backgroundColor: top.hex }}
                  />
                  <span className="truncate">{top.value.split(' ')[0]}</span>
                </button>
              ))}
            </div>
          </div>

          {(() => {
            const kitchenRoom = rooms.find((r) => r.type === 'kitchen');
            return kitchenRoom ? (
              <button
                type="button"
                onClick={() => {
                  onSelectRoom(kitchenRoom.id);
                  onTourRoom(kitchenRoom.id);
                }}
                className="inline-flex w-full items-center justify-center gap-1.5 rounded-lg bg-[#9E7B3B] py-2 text-xs font-semibold text-white hover:bg-[#8A6826]"
              >
                <Eye className="h-3.5 w-3.5" />
                {lang === 'hi' ? '3D किचन देखें' : 'Inspect Kitchen in 3D'}
              </button>
            ) : null;
          })()}
        </div>
      )}
    </div>
  );
};
