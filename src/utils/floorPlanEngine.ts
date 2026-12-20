import {
  DoorOpening,
  FinishTier,
  FloorRoom,
  HousePlan,
  InteriorThemeName,
  KitchenConfig,
  LayoutStylePreset,
  PlannerInputs,
  StaircaseBlock,
  WindowOpening,
} from '../types';
import {
  generateDefaultFurnitureForRooms,
  INTERIOR_THEMES,
  recalculatePlanBOQ,
} from './boqCalculator';
import { getRegionInfo } from '../data/regions';

const r1 = (n: number) => Math.round(n * 2) / 2;

export interface PlanQualityCheck {
  id: string;
  ok: boolean;
  labelEn: string;
  labelHi: string;
}

export interface PlanQualityReport {
  score: number;
  checks: PlanQualityCheck[];
}

export interface CuratedIndianPreset {
  id: string;
  labelEn: string;
  labelHi: string;
  badge: string;
  inputs: PlannerInputs;
  variantKey: LayoutStylePreset;
  theme: InteriorThemeName;
}

export const CURATED_INDIAN_PRESETS: CuratedIndianPreset[] = [
  {
    id: 'preset-30x40-east-duplex',
    labelEn: '30×40 East Duplex',
    labelHi: '30×40 पूर्व डुप्लेक्स',
    badge: '3 BHK · Vastu',
    variantKey: 'vastu',
    theme: 'Warm Teak & Ivory',
    inputs: {
      prompt: '',
      city: 'Surat, Gujarat',
      plotWidthFt: 30,
      plotDepthFt: 40,
      floors: 2,
      bedrooms: 3,
      bathrooms: 3,
      hasParking: true,
      hasPooja: true,
      facingDirection: 'East',
      budgetLakhs: 32,
      exteriorStyle: 'Modern Villa',
      kitchenLayout: 'L-Shape',
      finishTier: 'Standard',
    },
  },
  {
    id: 'preset-25x50-north-duplex',
    labelEn: '25×50 North Townhouse',
    labelHi: '25×50 उत्तर डुप्लेक्स',
    badge: '3 BHK · Long Parking',
    variantKey: 'open',
    theme: 'Modern Marble & Walnut',
    inputs: {
      prompt: '',
      city: 'Ahmedabad, Gujarat',
      plotWidthFt: 25,
      plotDepthFt: 50,
      floors: 2,
      bedrooms: 3,
      bathrooms: 3,
      hasParking: true,
      hasPooja: true,
      facingDirection: 'North',
      budgetLakhs: 36,
      exteriorStyle: 'Glass & Concrete',
      kitchenLayout: 'Parallel',
      finishTier: 'Standard',
    },
  },
  {
    id: 'preset-20x40-compact',
    labelEn: '20×40 Compact 2BHK',
    labelHi: '20×40 कॉम्पैक्ट 2BHK',
    badge: '2 BHK · Budget',
    variantKey: 'open',
    theme: 'Contemporary Sage',
    inputs: {
      prompt: '',
      city: 'Rajkot, Gujarat',
      plotWidthFt: 20,
      plotDepthFt: 40,
      floors: 1,
      bedrooms: 2,
      bathrooms: 2,
      hasParking: true,
      hasPooja: false,
      facingDirection: 'East',
      budgetLakhs: 18,
      exteriorStyle: 'Modern Villa',
      kitchenLayout: 'L-Shape',
      finishTier: 'Economy',
    },
  },
  {
    id: 'preset-30x50-courtyard',
    labelEn: '30×50 Courtyard Villa',
    labelHi: '30×50 आंगन विला',
    badge: '4 BHK · Airy',
    variantKey: 'courtyard',
    theme: 'Warm Teak & Ivory',
    inputs: {
      prompt: '',
      city: 'Pune, Maharashtra',
      plotWidthFt: 30,
      plotDepthFt: 50,
      floors: 2,
      bedrooms: 4,
      bathrooms: 3,
      hasParking: true,
      hasPooja: true,
      facingDirection: 'North',
      budgetLakhs: 48,
      exteriorStyle: 'Tropical Courtyard',
      kitchenLayout: 'Island Open',
      finishTier: 'Premium',
    },
  },
  {
    id: 'preset-40x60-bungalow',
    labelEn: '40×60 Grand Bungalow',
    labelHi: '40×60 बड़ा बंगला',
    badge: '4 BHK · Luxury',
    variantKey: 'vastu',
    theme: 'Modern Marble & Walnut',
    inputs: {
      prompt: '',
      city: 'Jaipur, Rajasthan',
      plotWidthFt: 40,
      plotDepthFt: 60,
      floors: 2,
      bedrooms: 4,
      bathrooms: 4,
      hasParking: true,
      hasPooja: true,
      facingDirection: 'East',
      budgetLakhs: 75,
      exteriorStyle: 'Modern Villa',
      kitchenLayout: 'Island Open',
      finishTier: 'Premium',
    },
  },
];

export function validatePlanQuality(plan: HousePlan): PlanQualityReport {
  const checks: PlanQualityCheck[] = [];
  const parking = plan.rooms.find((r) => r.type === 'parking');
  if (plan.hasParking || parking) {
    const ok = Boolean(parking && parking.widthFt >= 8.5 && parking.depthFt >= 13.0);
    checks.push({
      id: 'parking',
      ok,
      labelEn: ok
        ? `Car Parking fits SUV (${parking!.widthFt}'×${parking!.depthFt}')`
        : 'Parking too tight for car (need ≥ 8.5\'×13\')',
      labelHi: ok
        ? `कार पार्किंग सही (${parking!.widthFt}'×${parking!.depthFt}')`
        : 'पार्किंग छोटी है (कम से कम 8.5\'×13\' चाहिए)',
    });
  }

  const beds = plan.rooms.filter((r) => r.type === 'bedroom');
  const smallBed = beds.find((b) => Math.min(b.widthFt, b.depthFt) < 8.5);
  checks.push({
    id: 'bedrooms',
    ok: beds.length > 0 && !smallBed,
    labelEn: !smallBed
      ? `All ${beds.length} Bedrooms roomy (≥ 9 ft)`
      : `${smallBed.name} narrow (${smallBed.widthFt}'×${smallBed.depthFt}')`,
    labelHi: !smallBed
      ? `सभी ${beds.length} बेडरूम सही साइज के`
      : `${smallBed.nameHi} छोटा है (${smallBed.widthFt}'×${smallBed.depthFt}')`,
  });

  const baths = plan.rooms.filter((r) => r.type === 'bathroom');
  const hugeBath = baths.find((b) => b.widthFt * b.depthFt > 76);
  checks.push({
    id: 'baths',
    ok: !hugeBath,
    labelEn: !hugeBath
      ? 'Bathrooms compact & practical'
      : `${hugeBath.name} oversized (${Math.round(hugeBath.widthFt * hugeBath.depthFt)} sq.ft.)`,
    labelHi: !hugeBath
      ? 'बाथरूम सही और कॉम्पैक्ट साइज के'
      : `${hugeBath.nameHi} ज़्यादा बड़ा है`,
  });

  // Check overlapping rooms per floor
  let overlaps = 0;
  [0, 1].forEach((fl) => {
    const fr = plan.rooms.filter((r) => r.floor === fl);
    for (let i = 0; i < fr.length; i++) {
      for (let j = i + 1; j < fr.length; j++) {
        const a = fr[i];
        const b = fr[j];
        const ox = Math.min(a.xFt + a.widthFt, b.xFt + b.widthFt) - Math.max(a.xFt, b.xFt);
        const oy = Math.min(a.yFt + a.depthFt, b.yFt + b.depthFt) - Math.max(a.yFt, b.yFt);
        if (ox > 0.3 && oy > 0.3) overlaps++;
      }
    }
  });
  checks.push({
    id: 'overlap',
    ok: overlaps === 0,
    labelEn: overlaps === 0 ? 'Zero room overlaps' : `${overlaps} overlapping room(s) found`,
    labelHi: overlaps === 0 ? 'कोई कमरा ओवरलैप नहीं' : `${overlaps} कमरों में ओवरलैप है`,
  });

  const kitchen = plan.rooms.find((r) => r.type === 'kitchen');
  if (kitchen) {
    const midX = plan.plotWidthFt / 2;
    const isRight = kitchen.xFt + kitchen.widthFt / 2 >= midX;
    const expectedRight = plan.facingDirection === 'East' || plan.facingDirection === 'North';
    const ok = isRight === expectedRight;
    checks.push({
      id: 'vastu',
      ok,
      labelEn: ok ? 'Kitchen in Agni (SE) Vastu zone' : 'Kitchen off ideal SE zone',
      labelHi: ok ? 'किचन वास्तु (आग्नेय कोण) में है' : 'किचन आग्नेय कोण से अलग है',
    });
  }

  const passed = checks.filter((c) => c.ok).length;
  const score = Math.round((passed / Math.max(1, checks.length)) * 100);
  return { score, checks };
}

function computeSharedDoorsAndWindows(
  rooms: FloorRoom[],
  plotW: number,
  plotD: number,
  sideMargin: number,
  frontMargin: number,
  rearMargin: number
): { doors: DoorOpening[]; windows: WindowOpening[] } {
  const doors: DoorOpening[] = [];
  const windows: WindowOpening[] = [];
  const eps = 0.3;

  const isAllowedDoorPair = (a: FloorRoom, b: FloorRoom) => {
    const types = [a.type, b.type];
    if (types.includes('parking') && (types.includes('bathroom') || types.includes('bedroom'))) {
      return false;
    }
    if (types.includes('bathroom') && (types.includes('kitchen') || types.includes('pooja'))) {
      return false;
    }
    if (types.includes('bathroom') && types.includes('utility')) return false;
    // Keep living-dining open flow wide instead of cramped door
    if (a.type === 'living' && b.type === 'dining') return false;
    if (a.type === 'dining' && b.type === 'living') return false;
    return true;
  };

  const floors = Array.from(new Set(rooms.map((r) => r.floor)));
  floors.forEach((floor) => {
    const fRooms = rooms.filter((r) => r.floor === floor);

    const living = fRooms.find((r) => r.type === 'living');
    if (living) {
      doors.push({
        id: `door-main-${floor}`,
        floor,
        xFt: r1(living.xFt + Math.max(1.2, living.widthFt * 0.28)),
        yFt: living.yFt,
        orientation: 'h',
        widthFt: floor === 0 ? 3.5 : 4.0,
        isMainEntry: floor === 0,
      });
    }

    const paired = new Set<string>();
    for (let i = 0; i < fRooms.length; i++) {
      for (let j = i + 1; j < fRooms.length; j++) {
        const a = fRooms[i];
        const b = fRooms[j];
        if (!isAllowedDoorPair(a, b)) continue;

        const key = `${a.id}-${b.id}`;
        if (paired.has(key)) continue;

        const overlapXStart = Math.max(a.xFt, b.xFt);
        const overlapXEnd = Math.min(a.xFt + a.widthFt, b.xFt + b.widthFt);
        if (overlapXEnd - overlapXStart >= 3.0) {
          const dw = a.type === 'bathroom' || b.type === 'bathroom' || a.type === 'pooja' || b.type === 'pooja' ? 2.5 : 3.0;
          if (Math.abs(a.yFt + a.depthFt - b.yFt) < eps) {
            doors.push({
              id: `door-h-${a.id}-${b.id}`,
              floor,
              xFt: r1((overlapXStart + overlapXEnd) / 2 - dw / 2),
              yFt: r1(b.yFt),
              orientation: 'h',
              widthFt: dw,
            });
            paired.add(key);
            continue;
          }
          if (Math.abs(b.yFt + b.depthFt - a.yFt) < eps) {
            doors.push({
              id: `door-h-${b.id}-${a.id}`,
              floor,
              xFt: r1((overlapXStart + overlapXEnd) / 2 - dw / 2),
              yFt: r1(a.yFt),
              orientation: 'h',
              widthFt: dw,
            });
            paired.add(key);
            continue;
          }
        }

        const overlapYStart = Math.max(a.yFt, b.yFt);
        const overlapYEnd = Math.min(a.yFt + a.depthFt, b.yFt + b.depthFt);
        if (overlapYEnd - overlapYStart >= 3.0) {
          const dw = a.type === 'bathroom' || b.type === 'bathroom' || a.type === 'pooja' || b.type === 'pooja' ? 2.5 : 3.0;
          if (Math.abs(a.xFt + a.widthFt - b.xFt) < eps) {
            doors.push({
              id: `door-v-${a.id}-${b.id}`,
              floor,
              xFt: r1(b.xFt),
              yFt: r1((overlapYStart + overlapYEnd) / 2 - dw / 2),
              orientation: 'v',
              widthFt: dw,
            });
            paired.add(key);
            continue;
          }
          if (Math.abs(b.xFt + b.widthFt - a.xFt) < eps) {
            doors.push({
              id: `door-v-${b.id}-${a.id}`,
              floor,
              xFt: r1(a.xFt),
              yFt: r1((overlapYStart + overlapYEnd) / 2 - dw / 2),
              orientation: 'v',
              widthFt: dw,
            });
            paired.add(key);
          }
        }
      }
    }

    // Generous exterior windows for natural cross-ventilation
    fRooms.forEach((room) => {
      if (
        room.type !== 'living' &&
        room.type !== 'bedroom' &&
        room.type !== 'kitchen' &&
        room.type !== 'dining'
      ) {
        return;
      }
      if (Math.abs(room.yFt - frontMargin) < eps && room.widthFt >= 6.5) {
        windows.push({
          id: `win-f-${room.id}`,
          floor,
          xFt: r1(room.xFt + room.widthFt * 0.56),
          yFt: room.yFt,
          orientation: 'h',
          widthFt: Math.min(5.0, r1(room.widthFt * 0.34)),
        });
      }
      if (Math.abs(room.yFt + room.depthFt - (plotD - rearMargin)) < eps && room.widthFt >= 6) {
        windows.push({
          id: `win-r-${room.id}`,
          floor,
          xFt: r1(room.xFt + room.widthFt * 0.34),
          yFt: r1(room.yFt + room.depthFt),
          orientation: 'h',
          widthFt: Math.min(4.5, r1(room.widthFt * 0.34)),
        });
      }
      if (Math.abs(room.xFt - sideMargin) < eps && room.depthFt >= 6) {
        windows.push({
          id: `win-l-${room.id}`,
          floor,
          xFt: room.xFt,
          yFt: r1(room.yFt + room.depthFt * 0.35),
          orientation: 'v',
          widthFt: Math.min(4.0, r1(room.depthFt * 0.34)),
        });
      }
      if (Math.abs(room.xFt + room.widthFt - (plotW - sideMargin)) < eps && room.depthFt >= 6) {
        windows.push({
          id: `win-rt-${room.id}`,
          floor,
          xFt: r1(room.xFt + room.widthFt),
          yFt: r1(room.yFt + room.depthFt * 0.35),
          orientation: 'v',
          widthFt: Math.min(4.0, r1(room.depthFt * 0.34)),
        });
      }
    });
  });

  return { doors, windows };
}

export function buildWatertightHousePlan(
  inputs: PlannerInputs,
  variantKey: LayoutStylePreset,
  themeName: InteriorThemeName = 'Warm Teak & Ivory',
  finishTierOverride?: FinishTier
): HousePlan {
  const finishTier = finishTierOverride ?? inputs.finishTier ?? 'Standard';
  const W = Math.max(16, Math.min(65, Math.round(inputs.plotWidthFt)));
  const D = Math.max(24, Math.min(90, Math.round(inputs.plotDepthFt)));
  const sideMargin = W >= 26 ? 1.5 : 0.5;
  const frontMargin = D >= 36 ? 2.5 : 1.5;
  const rearMargin = D >= 36 ? 1.5 : 0.5;

  const bx = sideMargin;
  const by = frontMargin;
  const bw = r1(W - sideMargin * 2);
  const bd = r1(D - frontMargin - rearMargin);

  const theme = INTERIOR_THEMES[themeName];
  const rooms: FloorRoom[] = [];
  const isDuplex = inputs.floors === 2;
  const kitchenOnRight =
    inputs.facingDirection === 'East' || inputs.facingDirection === 'North';

  // Proper Indian architectural proportions:
  // Parking ALWAYS gets realistic car depth (13.5 - 15.5 ft) when plot depth permits!
  const frontH = inputs.hasParking
    ? r1(Math.max(11.5, Math.min(15.5, Math.max(bd * 0.37, 13.5))))
    : r1(Math.max(10.5, Math.min(14.5, bd * 0.33)));

  // Reserve rear depth properly for generous bedrooms (10.5 - 14.5 ft)
  const remainingD = bd - frontH;
  const midH = r1(Math.max(9.5, Math.min(13.5, remainingD * 0.48)));
  const rearH = r1(Math.max(9.5, bd - frontH - midH));

  let staircase: StaircaseBlock | undefined;

  // === GROUND FLOOR PROPER ZONING (NO FULL-WIDTH HORIZONTAL BATH STRIP!) ===
  const parkingW = inputs.hasParking ? r1(Math.max(8.5, Math.min(11.5, bw * 0.4))) : 0;
  const livingW = r1(bw - parkingW);
  const parkingOnLeft = inputs.facingDirection === 'North' || inputs.facingDirection === 'West';

  if (inputs.hasParking) {
    const px = parkingOnLeft ? bx : r1(bx + livingW);
    const lx = parkingOnLeft ? r1(bx + parkingW) : bx;
    rooms.push({
      id: 'g-parking',
      name: 'Car Portico',
      nameHi: 'कार पार्किंग',
      type: 'parking',
      floor: 0,
      xFt: px,
      yFt: by,
      widthFt: parkingW,
      depthFt: frontH,
      wallColor: '#F1F5F9',
      floorMaterial: 'Kota Stone',
    });
    rooms.push({
      id: 'g-living',
      name: variantKey === 'open' ? 'Open Living Hall' : 'Drawing & Living',
      nameHi: variantKey === 'open' ? 'बड़ा लिविंग हॉल' : 'लिविंग हॉल',
      type: 'living',
      floor: 0,
      xFt: lx,
      yFt: by,
      widthFt: livingW,
      depthFt: frontH,
      wallColor: theme.livingWall,
      floorMaterial: theme.livingFloor,
      accentWall: 'fluted_wood',
      ceilingStyle: 'cove_led',
    });
  } else {
    rooms.push({
      id: 'g-living',
      name: variantKey === 'open' ? 'Grand Living Hall' : 'Living Hall',
      nameHi: 'लिविंग हॉल',
      type: 'living',
      floor: 0,
      xFt: bx,
      yFt: by,
      widthFt: bw,
      depthFt: frontH,
      wallColor: theme.livingWall,
      floorMaterial: theme.livingFloor,
      accentWall: 'fluted_wood',
      ceilingStyle: 'cove_led',
    });
  }

  // ZONE 2 (Middle Heart of House): Separate Stairwell Bay + Dining + Kitchen (NO overlap!)
  const yMid = r1(by + frontH);
  const stairW = isDuplex ? r1(Math.min(4.0, Math.max(3.5, bw * 0.145))) : 0;
  const usableMidW = r1(bw - stairW);
  const kitW = r1(
    Math.max(
      7.5,
      Math.min(variantKey === 'open' ? 11.5 : 10.5, usableMidW * (variantKey === 'courtyard' ? 0.36 : 0.41))
    )
  );
  const poojaInMid = inputs.hasPooja && variantKey === 'courtyard';
  const courtW = poojaInMid ? r1(Math.min(5.5, Math.max(4.0, usableMidW * 0.22))) : 0;
  const dinW = r1(usableMidW - kitW - courtW);

  // Place Stairwell cleanly along the outer non-kitchen side so Dining stays wide open
  if (isDuplex) {
    staircase = {
      xFt: kitchenOnRight ? bx : r1(bx + bw - stairW),
      yFt: r1(yMid + 0.5),
      widthFt: stairW,
      depthFt: Math.max(7.0, r1(midH - 1.0)),
      floor: 0,
    };
  }

  const midStart = kitchenOnRight ? r1(bx + stairW) : bx;

  if (kitchenOnRight) {
    if (poojaInMid) {
      rooms.push({
        id: 'g-courtyard',
        name: 'Pooja Courtyard',
        nameHi: 'पूजा आंगन',
        type: 'pooja',
        floor: 0,
        xFt: midStart,
        yFt: yMid,
        widthFt: courtW,
        depthFt: midH,
        wallColor: '#FFFBEB',
        floorMaterial: 'Italian Marble',
      });
    }
    rooms.push({
      id: 'g-dining',
      name: isDuplex ? 'Dining & Stair Lobby' : 'Family Dining',
      nameHi: 'डाइनिंग हॉल',
      type: 'dining',
      floor: 0,
      xFt: r1(midStart + courtW),
      yFt: yMid,
      widthFt: dinW,
      depthFt: midH,
      wallColor: theme.livingWall,
      floorMaterial: theme.livingFloor,
      ceilingStyle: variantKey === 'courtyard' ? 'wooden_beams' : 'cove_led',
    });
    rooms.push({
      id: 'g-kitchen',
      name: variantKey === 'open' ? 'Open Modular Kitchen' : 'Modular Kitchen',
      nameHi: 'मॉड्यूलर किचन',
      type: 'kitchen',
      floor: 0,
      xFt: r1(midStart + courtW + dinW),
      yFt: yMid,
      widthFt: kitW,
      depthFt: midH,
      wallColor: theme.kitchenWall,
      floorMaterial: 'Vitrified Matte',
    });
  } else {
    rooms.push({
      id: 'g-kitchen',
      name: variantKey === 'open' ? 'Open Modular Kitchen' : 'Modular Kitchen',
      nameHi: 'मॉड्यूलर किचन',
      type: 'kitchen',
      floor: 0,
      xFt: midStart,
      yFt: yMid,
      widthFt: kitW,
      depthFt: midH,
      wallColor: theme.kitchenWall,
      floorMaterial: 'Vitrified Matte',
    });
    rooms.push({
      id: 'g-dining',
      name: isDuplex ? 'Dining & Stair Lobby' : 'Family Dining',
      nameHi: 'डाइनिंग हॉल',
      type: 'dining',
      floor: 0,
      xFt: r1(midStart + kitW),
      yFt: yMid,
      widthFt: dinW,
      depthFt: midH,
      wallColor: theme.livingWall,
      floorMaterial: theme.livingFloor,
      ceilingStyle: variantKey === 'courtyard' ? 'wooden_beams' : 'cove_led',
    });
    if (poojaInMid) {
      rooms.push({
        id: 'g-courtyard',
        name: 'Pooja Courtyard',
        nameHi: 'पूजा आंगन',
        type: 'pooja',
        floor: 0,
        xFt: r1(midStart + kitW + dinW),
        yFt: yMid,
        widthFt: courtW,
        depthFt: midH,
        wallColor: '#FFFBEB',
        floorMaterial: 'Italian Marble',
      });
    }
  }

  // ZONE 3 (Rear Private Wing): Proper Bedrooms with Compact Side Bathrooms & Pooja Niche
  const yRear = r1(by + frontH + midH);
  const groundBeds = isDuplex ? 1 : Math.min(2, Math.max(1, inputs.bedrooms));
  const wantPoojaRoom = inputs.hasPooja && !poojaInMid;
  const bathColW = r1(Math.max(5.0, Math.min(6.5, bw * 0.23)));
  const remainRearW = r1(bw - bathColW);

  if (groundBeds === 1) {
    // Master Bedroom spaciously paired with compact Attached Bath + Common Bath (never spanning full width!)
    const commonBathH = r1(Math.min(5.5, rearH * 0.48));
    const attachedBathH = r1(rearH - commonBathH);
    const masterX = kitchenOnRight ? r1(bx + bathColW) : bx;
    const bathX = kitchenOnRight ? bx : r1(bx + remainRearW);

    rooms.push({
      id: 'g-bath-common',
      name: 'Common Bath',
      nameHi: 'कॉमन बाथरूम',
      type: 'bathroom',
      floor: 0,
      xFt: bathX,
      yFt: yRear,
      widthFt: bathColW,
      depthFt: commonBathH,
      wallColor: theme.bathWall,
      floorMaterial: 'Anti-Skid Ceramic',
    });
    if (inputs.bathrooms >= 2) {
      rooms.push({
        id: 'g-bath-attached',
        name: 'Attached Bath',
        nameHi: 'अटैच बाथरूम',
        type: 'bathroom',
        floor: 0,
        xFt: bathX,
        yFt: r1(yRear + commonBathH),
        widthFt: bathColW,
        depthFt: attachedBathH,
        wallColor: theme.bathWall,
        floorMaterial: 'Anti-Skid Ceramic',
      });
    } else {
      rooms.push({
        id: 'g-pooja-utility',
        name: wantPoojaRoom ? 'Pooja Room' : 'Store & Wash',
        nameHi: wantPoojaRoom ? 'पूजा घर' : 'स्टोर रूम',
        type: wantPoojaRoom ? 'pooja' : 'utility',
        floor: 0,
        xFt: bathX,
        yFt: r1(yRear + commonBathH),
        widthFt: bathColW,
        depthFt: attachedBathH,
        wallColor: wantPoojaRoom ? '#FFFBEB' : '#F1F5F9',
        floorMaterial: wantPoojaRoom ? 'Italian Marble' : 'Kota Stone',
      });
    }

    // If both Pooja & >=2 baths, carve a clean dedicated Pooja niche inside front-side of Master wing
    if (wantPoojaRoom && inputs.bathrooms >= 2 && remainRearW >= 15) {
      const poojaW = 4.5;
      const bedW = r1(remainRearW - poojaW);
      rooms.push({
        id: 'g-bed-1',
        name: 'Master Bedroom',
        nameHi: 'मास्टर बेडरूम',
        type: 'bedroom',
        floor: 0,
        xFt: masterX,
        yFt: yRear,
        widthFt: bedW,
        depthFt: rearH,
        wallColor: theme.bedroomWall,
        floorMaterial: theme.bedroomFloor,
        accentWall: 'fluted_wood',
        ceilingStyle: 'cove_led',
      });
      const poojaH = r1(Math.min(5.5, rearH * 0.48));
      const storeH = r1(rearH - poojaH);
      rooms.push({
        id: 'g-pooja',
        name: 'Pooja Room',
        nameHi: 'पूजा घर',
        type: 'pooja',
        floor: 0,
        xFt: r1(masterX + bedW),
        yFt: yRear,
        widthFt: poojaW,
        depthFt: poojaH,
        wallColor: '#FFFBEB',
        floorMaterial: 'Italian Marble',
      });
      rooms.push({
        id: 'g-store',
        name: 'Dress / Store',
        nameHi: 'ड्रेस / स्टोर',
        type: 'utility',
        floor: 0,
        xFt: r1(masterX + bedW),
        yFt: r1(yRear + poojaH),
        widthFt: poojaW,
        depthFt: storeH,
        wallColor: '#F8FAFC',
        floorMaterial: 'Vitrified Matte',
      });
    } else {
      rooms.push({
        id: 'g-bed-1',
        name: 'Master Bedroom',
        nameHi: 'मास्टर बेडरूम',
        type: 'bedroom',
        floor: 0,
        xFt: masterX,
        yFt: yRear,
        widthFt: remainRearW,
        depthFt: rearH,
        wallColor: theme.bedroomWall,
        floorMaterial: theme.bedroomFloor,
        accentWall: 'fluted_wood',
        ceilingStyle: 'cove_led',
      });
    }
  } else {
    // Single-floor 2BHK: Two proper side-by-side bedrooms with compact shared center bath (5–6 ft wide)
    const centerBathW = r1(Math.max(4.5, Math.min(6.0, bw * 0.22)));
    const bedSideW = r1((bw - centerBathW) / 2);
    const bedRightW = r1(bw - bedSideW - centerBathW);
    rooms.push({
      id: 'g-bed-1',
      name: 'Bedroom 1',
      nameHi: 'बेडरूम 1',
      type: 'bedroom',
      floor: 0,
      xFt: bx,
      yFt: yRear,
      widthFt: bedSideW,
      depthFt: rearH,
      wallColor: theme.bedroomWall,
      floorMaterial: theme.bedroomFloor,
      ceilingStyle: 'plain',
    });
    const b1H = r1(rearH * 0.52);
    rooms.push({
      id: 'g-bath-1',
      name: 'Common Bath',
      nameHi: 'कॉमन बाथरूम',
      type: 'bathroom',
      floor: 0,
      xFt: r1(bx + bedSideW),
      yFt: yRear,
      widthFt: centerBathW,
      depthFt: b1H,
      wallColor: theme.bathWall,
      floorMaterial: 'Anti-Skid Ceramic',
    });
    rooms.push({
      id: 'g-bath-2',
      name: inputs.bathrooms >= 2 ? 'Attached Bath' : wantPoojaRoom ? 'Pooja Room' : 'Store',
      nameHi: inputs.bathrooms >= 2 ? 'अटैच बाथरूम' : wantPoojaRoom ? 'पूजा घर' : 'स्टोर',
      type: inputs.bathrooms >= 2 ? 'bathroom' : wantPoojaRoom ? 'pooja' : 'utility',
      floor: 0,
      xFt: r1(bx + bedSideW),
      yFt: r1(yRear + b1H),
      widthFt: centerBathW,
      depthFt: r1(rearH - b1H),
      wallColor: inputs.bathrooms >= 2 ? theme.bathWall : '#FFFBEB',
      floorMaterial: inputs.bathrooms >= 2 ? 'Anti-Skid Ceramic' : 'Italian Marble',
    });
    rooms.push({
      id: 'g-bed-2',
      name: 'Master Bedroom',
      nameHi: 'मास्टर बेडरूम',
      type: 'bedroom',
      floor: 0,
      xFt: r1(bx + bedSideW + centerBathW),
      yFt: yRear,
      widthFt: bedRightW,
      depthFt: rearH,
      wallColor: theme.bedroomWall,
      floorMaterial: theme.bedroomFloor,
      accentWall: 'fluted_wood',
      ceilingStyle: 'cove_led',
    });
  }

  // === FIRST FLOOR PROPER ZONING (Compact practical baths, generous Bedrooms & Balcony!) ===
  if (isDuplex) {
    const upperBeds = Math.min(3, Math.max(1, inputs.bedrooms - 1));
    const uFrontH = r1(Math.max(8.5, Math.min(11.5, bd * 0.28)));
    const uRearH = r1(Math.max(10.0, Math.min(14.0, bd * 0.36)));
    const uMidH = r1(bd - uFrontH - uRearH);

    // Front row: Wide Balcony + Family Lounge / Front Bedroom
    const balcW = r1(bw * 0.44);
    rooms.push({
      id: 'u-balcony',
      name: 'Front Balcony',
      nameHi: 'ओपन बालकनी',
      type: 'balcony',
      floor: 1,
      xFt: bx,
      yFt: by,
      widthFt: balcW,
      depthFt: uFrontH,
      wallColor: '#F0FDFA',
      floorMaterial: 'Kota Stone',
    });
    rooms.push({
      id: 'u-lounge',
      name: upperBeds >= 3 ? 'Bedroom 3 / Lounge' : 'Family Lounge',
      nameHi: upperBeds >= 3 ? 'बेडरूम 3' : 'फैमिली लाउंज',
      type: upperBeds >= 3 ? 'bedroom' : 'living',
      floor: 1,
      xFt: r1(bx + balcW),
      yFt: by,
      widthFt: r1(bw - balcW),
      depthFt: uFrontH,
      wallColor: upperBeds >= 3 ? theme.bedroomWall : theme.livingWall,
      floorMaterial: upperBeds >= 3 ? theme.bedroomFloor : theme.livingFloor,
      ceilingStyle: 'cove_led',
    });

    // Middle row: Compact Bath (5.5–6.5 ft wide max — NEVER 10×10 ft!) + Spacious Upper Lobby + Optional Study/Bath
    const uBathW = r1(Math.max(5.0, Math.min(6.5, bw * 0.22)));
    const hasSecondUpperBath = inputs.bathrooms >= 3 && bw >= 22;
    const uBath2W = hasSecondUpperBath ? r1(Math.max(4.8, Math.min(6.0, bw * 0.2))) : 0;
    const uLobbyW = r1(bw - uBathW - uBath2W);

    rooms.push({
      id: 'u-bath-1',
      name: 'Upper Common Bath',
      nameHi: 'ऊपरी बाथरूम',
      type: 'bathroom',
      floor: 1,
      xFt: bx,
      yFt: r1(by + uFrontH),
      widthFt: uBathW,
      depthFt: Math.min(7.5, uMidH),
      wallColor: theme.bathWall,
      floorMaterial: 'Anti-Skid Ceramic',
    });
    rooms.push({
      id: 'u-passage',
      name: 'Upper Stair Lobby',
      nameHi: 'ऊपरी लॉबी',
      type: 'passage',
      floor: 1,
      xFt: r1(bx + uBathW),
      yFt: r1(by + uFrontH),
      widthFt: uLobbyW,
      depthFt: uMidH,
      wallColor: theme.livingWall,
      floorMaterial: theme.livingFloor,
    });
    if (hasSecondUpperBath) {
      rooms.push({
        id: 'u-bath-2',
        name: 'Attached Bath',
        nameHi: 'अटैच बाथरूम',
        type: 'bathroom',
        floor: 1,
        xFt: r1(bx + uBathW + uLobbyW),
        yFt: r1(by + uFrontH),
        widthFt: uBath2W,
        depthFt: Math.min(7.5, uMidH),
        wallColor: theme.bathWall,
        floorMaterial: 'Anti-Skid Ceramic',
      });
    }

    // Rear row: Spacious Master Suite + Kids Bedroom
    const upY = r1(by + uFrontH + uMidH);
    const rearCount = Math.min(2, upperBeds);
    const uBedW = r1(bw / rearCount);
    for (let b = 0; b < rearCount; b++) {
      const xStart = r1(bx + b * uBedW);
      const wRoom = b === rearCount - 1 ? r1(bx + bw - xStart) : uBedW;
      rooms.push({
        id: `u-bed-${b + 1}`,
        name: b === 0 ? 'Upper Master Suite' : 'Kids Bedroom',
        nameHi: b === 0 ? 'ऊपरी मास्टर बेडरूम' : 'किड्स बेडरूम',
        type: 'bedroom',
        floor: 1,
        xFt: xStart,
        yFt: upY,
        widthFt: wRoom,
        depthFt: uRearH,
        wallColor: theme.bedroomWall,
        floorMaterial: theme.bedroomFloor,
        accentWall: b === 0 ? 'fluted_wood' : 'none',
        ceilingStyle: b === 0 ? 'cove_led' : 'plain',
      });
    }
  }

  const { doors, windows } = computeSharedDoorsAndWindows(
    rooms,
    W,
    D,
    sideMargin,
    frontMargin,
    rearMargin
  );

  const kitchenConfig: KitchenConfig = {
    layout: inputs.kitchenLayout || 'L-Shape',
    cabinetFinish:
      themeName === 'Contemporary Sage'
        ? 'Sage Matte'
        : themeName === 'Modern Marble & Walnut'
        ? 'Navy Charcoal'
        : themeName === 'Warm Teak & Ivory'
        ? 'Walnut Teak'
        : 'Ivory Gloss',
    countertop: themeName === 'Minimalist Concrete' ? 'Black Galaxy Granite' : 'White Quartz',
  };

  const furniture = generateDefaultFurnitureForRooms(rooms, staircase);
  const recalc = recalculatePlanBOQ(
    rooms,
    finishTier,
    inputs.floors,
    kitchenConfig,
    undefined,
    inputs.city
  );
  const region = getRegionInfo(inputs.city);

  const variantMeta: Record<
    LayoutStylePreset,
    { label: string; labelHi: string; titleSuffix: string; summary: string; vastu: string }
  > = {
    vastu: {
      label: 'Option A · Vastu Classic',
      labelHi: 'डिज़ाइन A · वास्तु के अनुसार',
      titleSuffix: 'Vastu Classic Home',
      summary: `${W}×${D} ft ${inputs.bedrooms} BHK ${inputs.facingDirection}-facing layout with full-depth car portico, open dining, Agni kitchen, and spacious rear suites.`,
      vastu: `${inputs.facingDirection}-facing Vastu layout: Living hall at entry, Kitchen aligned to South-East (Agni), compact attached bath, and Master suite in stable rear wing.`,
    },
    open: {
      label: 'Option B · Open Living',
      labelHi: 'डिज़ाइन B · बड़ा खुला हॉल',
      titleSuffix: 'Open Living Home',
      summary: `Bright open living-dining layout on ${W}×${D} ft with dedicated stair bay and zero wasted corridors.`,
      vastu: 'Open central flow maximizes daylight, cross-ventilation, and comfortable family gathering.',
    },
    courtyard: {
      label: 'Option C · Courtyard Sunlight',
      labelHi: 'डिज़ाइन C · आंगन और रोशनी',
      titleSuffix: 'Courtyard Sunlight Home',
      summary: `Dedicated Pooja courtyard bay brings fresh air and natural daylight into dining and kitchen on ${W}×${D} ft.`,
      vastu: 'Central light well cools Indian summers naturally and keeps sacred Pooja space serene.',
    },
  };

  const meta = variantMeta[variantKey];

  return {
    id: `plan-${variantKey}-${W}x${D}-${inputs.bedrooms}bhk-${inputs.floors}f`,
    variantKey,
    variantLabel: meta.label,
    variantLabelHi: meta.labelHi,
    projectTitle: `${W}×${D} ${inputs.bedrooms} BHK ${meta.titleSuffix}`,
    summary: meta.summary,
    city: inputs.city,
    plotWidthFt: W,
    plotDepthFt: D,
    floors: inputs.floors,
    bedrooms: inputs.bedrooms,
    bathrooms: inputs.bathrooms,
    hasParking: inputs.hasParking,
    hasPooja: inputs.hasPooja,
    facingDirection: inputs.facingDirection,
    exteriorStyle: inputs.exteriorStyle || 'Modern Villa',
    kitchenConfig,
    interiorTheme: themeName,
    finishTier,
    budgetLakhs: inputs.budgetLakhs,
    totalBuiltUpSqFt: recalc.builtUpSqFt,
    estimatedCostLakhs: recalc.estimatedCostLakhs,
    vastuNote: meta.vastu,
    rooms,
    doors,
    windows,
    staircase,
    furniture,
    materialsBOQ: recalc.materialsBOQ,
    costBreakdown: recalc.costBreakdown,
    disclaimer: `Conceptual home layout & ${region.city} rate estimate. Verify structural reinforcement and ${region.authority} approval with a licensed engineer before starting work.`,
    createdAt: new Date().toISOString(),
  };
}

export function buildAllThreeVariants(
  inputs: PlannerInputs,
  themeName: InteriorThemeName = 'Warm Teak & Ivory',
  finishTier?: FinishTier
): HousePlan[] {
  return [
    buildWatertightHousePlan(inputs, 'vastu', themeName, finishTier),
    buildWatertightHousePlan(inputs, 'open', themeName, finishTier),
    buildWatertightHousePlan(inputs, 'courtyard', themeName, finishTier),
  ];
}

export function rescalePlanToPlot(
  plan: HousePlan,
  nextW: number,
  nextD: number,
  nextFacing: HousePlan['facingDirection'],
  nextCity: string
): HousePlan {
  const wClamped = Math.max(16, Math.min(70, Math.round(nextW)));
  const dClamped = Math.max(24, Math.min(95, Math.round(nextD)));
  const sx = wClamped / Math.max(1, plan.plotWidthFt);
  const sy = dClamped / Math.max(1, plan.plotDepthFt);
  const changedPlot = wClamped !== plan.plotWidthFt || dClamped !== plan.plotDepthFt;

  const rooms = changedPlot
    ? plan.rooms.map((r) => ({
        ...r,
        xFt: r1(r.xFt * sx),
        yFt: r1(r.yFt * sy),
        widthFt: Math.max(4, r1(r.widthFt * sx)),
        depthFt: Math.max(4, r1(r.depthFt * sy)),
      }))
    : plan.rooms;

  const doors = changedPlot
    ? (plan.doors ?? []).map((d) => ({
        ...d,
        xFt: r1(d.xFt * sx),
        yFt: r1(d.yFt * sy),
      }))
    : plan.doors;

  const windows = changedPlot
    ? (plan.windows ?? []).map((w) => ({
        ...w,
        xFt: r1(w.xFt * sx),
        yFt: r1(w.yFt * sy),
      }))
    : plan.windows;

  const furniture = changedPlot
    ? (plan.furniture ?? []).map((f) => ({
        ...f,
        xFt: Math.max(0.5, Math.min(wClamped - f.widthFt - 0.5, r1(f.xFt * sx))),
        yFt: Math.max(0.5, Math.min(dClamped - f.depthFt - 0.5, r1(f.yFt * sy))),
      }))
    : plan.furniture;

  const staircase =
    plan.staircase && changedPlot
      ? {
          ...plan.staircase,
          xFt: r1(plan.staircase.xFt * sx),
          yFt: r1(plan.staircase.yFt * sy),
          widthFt: Math.max(3, r1(plan.staircase.widthFt * sx)),
          depthFt: Math.max(6, r1(plan.staircase.depthFt * sy)),
        }
      : plan.staircase;

  const recalc = recalculatePlanBOQ(
    rooms,
    plan.finishTier,
    plan.floors,
    plan.kitchenConfig,
    plan.brandSelections,
    nextCity
  );
  const region = getRegionInfo(nextCity);

  return {
    ...plan,
    plotWidthFt: wClamped,
    plotDepthFt: dClamped,
    facingDirection: nextFacing,
    city: nextCity,
    projectTitle: `${wClamped}×${dClamped} ${plan.bedrooms} BHK ${plan.variantKey === 'vastu' ? 'Vastu Home' : plan.variantKey === 'open' ? 'Open Living Home' : 'Courtyard Home'}`,
    rooms,
    doors,
    windows,
    furniture,
    staircase,
    totalBuiltUpSqFt: recalc.builtUpSqFt,
    materialsBOQ: recalc.materialsBOQ,
    costBreakdown: recalc.costBreakdown,
    estimatedCostLakhs: recalc.estimatedCostLakhs,
    disclaimer: `Conceptual home layout & ${region.city} rate estimate. Verify structural reinforcement and ${region.authority} approval with a licensed engineer before starting work.`,
  };
}
