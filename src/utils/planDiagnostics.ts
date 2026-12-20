import { FloorRoom, HousePlan, Language } from '../types';
import { getRegionInfo } from '../data/suratCatalog';

export interface PlotSetback {
  front: number;
  rear: number;
  left: number;
  right: number;
}

export const ZERO_SETBACK: PlotSetback = { front: 0, rear: 0, left: 0, right: 0 };

export const SETBACK_PRESETS: {
  id: string;
  labelEn: string;
  labelHi: string;
  value: PlotSetback;
}[] = [
  { id: 'row', labelEn: "Row (0')", labelHi: "रो-हाउस (0')", value: { front: 0, rear: 0, left: 0, right: 0 } },
  { id: 'std', labelEn: "Std (3'/2'/1.5')", labelHi: "मानक (3'/2'/1.5')", value: { front: 3, rear: 2, left: 1.5, right: 1.5 } },
  { id: 'villa', labelEn: "Villa (5'/3'/3')", labelHi: "विला (5'/3'/3')", value: { front: 5, rear: 3, left: 3, right: 3 } },
];

export interface RoomOverlapZone {
  id: string;
  xFt: number;
  yFt: number;
  widthFt: number;
  depthFt: number;
  areaSqFt: number;
  roomAName: string;
  roomBName: string;
}

export interface PlanIssueItem {
  id: string;
  severity: 'error' | 'warn';
  labelEn: string;
  labelHi: string;
}

export interface PlanDiagnosticsResult {
  overlaps: RoomOverlapZone[];
  issues: PlanIssueItem[];
}

export interface PlotMetrics {
  plotSqFt: number;
  groundBuiltSqFt: number;
  totalBuiltSqFt: number;
  groundCoveragePct: number;
  fsi: number;
  buildableSqFt: number;
}

const snapHalf = (v: number) => Math.round(v * 2) / 2;

export function rectanglesOverlap(
  a: { xFt: number; yFt: number; widthFt: number; depthFt: number },
  b: { xFt: number; yFt: number; widthFt: number; depthFt: number }
): { xFt: number; yFt: number; widthFt: number; depthFt: number; area: number } | null {
  const x1 = Math.max(a.xFt, b.xFt);
  const y1 = Math.max(a.yFt, b.yFt);
  const x2 = Math.min(a.xFt + a.widthFt, b.xFt + b.widthFt);
  const y2 = Math.min(a.yFt + a.depthFt, b.yFt + b.depthFt);
  const w = x2 - x1;
  const d = y2 - y1;
  if (w > 0.25 && d > 0.25) {
    return { xFt: x1, yFt: y1, widthFt: w, depthFt: d, area: w * d };
  }
  return null;
}

/**
 * Finds the best non-overlapping open spot on the floor grid inside setbacks
 * so clicking "Add Room" places it cleanly instead of piling onto (1.5, 2).
 */
export function findBestFreeSpotForRoom(
  rooms: FloorRoom[],
  floor: 0 | 1,
  w: number,
  d: number,
  plotW: number,
  plotD: number,
  setback: PlotSetback = ZERO_SETBACK
): { xFt: number; yFt: number } {
  const sameFloor = rooms.filter((r) => r.floor === floor);
  const minX = Math.max(0, Math.min(plotW - w, setback.left));
  const maxX = Math.max(minX, plotW - setback.right - w);
  const minY = Math.max(0, Math.min(plotD - d, setback.front));
  const maxY = Math.max(minY, plotD - setback.rear - d);

  for (let y = minY; y <= maxY + 0.01; y += 0.5) {
    for (let x = minX; x <= maxX + 0.01; x += 0.5) {
      const candidate = { xFt: x, yFt: y, widthFt: w, depthFt: d };
      const collides = sameFloor.some((rm) => rectanglesOverlap(candidate, rm) !== null);
      if (!collides) {
        return { xFt: snapHalf(x), yFt: snapHalf(y) };
      }
    }
  }

  // Fallback: relax setbacks and try anywhere in plot
  for (let y = 0; y <= Math.max(0, plotD - d) + 0.01; y += 1) {
    for (let x = 0; x <= Math.max(0, plotW - w) + 0.01; x += 1) {
      const candidate = { xFt: x, yFt: y, widthFt: w, depthFt: d };
      const collides = sameFloor.some((rm) => rectanglesOverlap(candidate, rm) !== null);
      if (!collides) {
        return { xFt: snapHalf(x), yFt: snapHalf(y) };
      }
    }
  }

  // Final fallback: tuck neatly toward bottom-right free margin
  return {
    xFt: snapHalf(Math.max(0, plotW - w)),
    yFt: snapHalf(Math.max(0, plotD - d)),
  };
}

export function detectPlanIssues(
  plan: HousePlan,
  activeFloor: 0 | 1,
  setback: PlotSetback = ZERO_SETBACK
): PlanDiagnosticsResult {
  const floorRooms = plan.rooms.filter((r) => r.floor === activeFloor);
  const overlaps: RoomOverlapZone[] = [];
  const issues: PlanIssueItem[] = [];

  for (let i = 0; i < floorRooms.length; i++) {
    const a = floorRooms[i];
    for (let j = i + 1; j < floorRooms.length; j++) {
      const b = floorRooms[j];
      const hit = rectanglesOverlap(a, b);
      if (hit && hit.area >= 1.5) {
        overlaps.push({
          id: `ov-${a.id}-${b.id}`,
          xFt: hit.xFt,
          yFt: hit.yFt,
          widthFt: hit.widthFt,
          depthFt: hit.depthFt,
          areaSqFt: Math.round(hit.area),
          roomAName: a.name,
          roomBName: b.name,
        });
        issues.push({
          id: `iss-ov-${a.id}-${b.id}`,
          severity: 'error',
          labelEn: `${a.name} overlaps ${b.name} (${Math.round(hit.area)} sq.ft.)`,
          labelHi: `${a.nameHi} और ${b.nameHi} टकरा रहे हैं (${Math.round(hit.area)} वर्ग फुट)`,
        });
      }
    }
  }

  // Check setback violations if any setback > 0
  const hasSetback = setback.front > 0 || setback.rear > 0 || setback.left > 0 || setback.right > 0;
  if (hasSetback) {
    floorRooms.forEach((rm) => {
      if (rm.type === 'balcony' || rm.type === 'parking') return;
      const outFront = rm.yFt < setback.front - 0.1;
      const outRear = rm.yFt + rm.depthFt > plan.plotDepthFt - setback.rear + 0.1;
      const outLeft = rm.xFt < setback.left - 0.1;
      const outRight = rm.xFt + rm.widthFt > plan.plotWidthFt - setback.right + 0.1;
      if (outFront || outRear || outLeft || outRight) {
        issues.push({
          id: `iss-sb-${rm.id}`,
          severity: 'warn',
          labelEn: `${rm.name} crosses open margin / setback`,
          labelHi: `${rm.nameHi} खुली मार्जिन / सेटबैक से बाहर है`,
        });
      }
    });
  }

  // Practical Indian room sizing checks
  floorRooms.forEach((rm) => {
    const area = rm.widthFt * rm.depthFt;
    if (rm.type === 'parking' && (rm.widthFt < 9 || rm.depthFt < 12.5)) {
      issues.push({
        id: `iss-pk-${rm.id}`,
        severity: 'warn',
        labelEn: `Parking (${rm.widthFt}'×${rm.depthFt}') tight for sedan/SUV (min 9.5'×13.5')`,
        labelHi: `पार्किंग (${rm.widthFt}'×${rm.depthFt}') बड़ी कार के लिए छोटी है`,
      });
    }
    if (rm.type === 'bathroom' && area < 24) {
      issues.push({
        id: `iss-bh-${rm.id}`,
        severity: 'warn',
        labelEn: `${rm.name} is compact (${Math.round(area)} sq.ft., ideal ≥ 28 sq.ft.)`,
        labelHi: `${rm.nameHi} छोटा है (${Math.round(area)} वर्ग फुट)`,
      });
    }
    if (rm.type === 'bedroom' && area < 85) {
      issues.push({
        id: `iss-bd-${rm.id}`,
        severity: 'warn',
        labelEn: `${rm.name} is small (${Math.round(area)} sq.ft., ideal ≥ 100 sq.ft.)`,
        labelHi: `${rm.nameHi} छोटा है (${Math.round(area)} वर्ग फुट)`,
      });
    }
  });

  if (plan.floors === 2 && !plan.staircase) {
    issues.push({
      id: 'iss-no-stair',
      severity: 'error',
      labelEn: 'Duplex needs a staircase block',
      labelHi: 'दो मंजिला घर में सीढ़ी ज़रूरी है',
    });
  }

  return { overlaps, issues };
}

export function computePlotMetrics(
  plan: HousePlan,
  setback: PlotSetback = ZERO_SETBACK
): PlotMetrics {
  const plotSqFt = Math.max(1, plan.plotWidthFt * plan.plotDepthFt);
  const groundRooms = plan.rooms.filter((r) => r.floor === 0);
  const groundBuiltSqFt = Math.round(
    groundRooms
      .filter((r) => r.type !== 'balcony')
      .reduce((acc, r) => acc + r.widthFt * r.depthFt, 0)
  );
  const totalBuiltSqFt = plan.totalBuiltUpSqFt;
  const groundCoveragePct = Math.min(100, Math.round((groundBuiltSqFt / plotSqFt) * 100));
  const fsi = Number((totalBuiltSqFt / plotSqFt).toFixed(2));
  const buildableW = Math.max(0, plan.plotWidthFt - setback.left - setback.right);
  const buildableD = Math.max(0, plan.plotDepthFt - setback.front - setback.rear);
  const buildableSqFt = Math.round(buildableW * buildableD);

  return {
    plotSqFt,
    groundBuiltSqFt,
    totalBuiltSqFt,
    groundCoveragePct,
    fsi,
    buildableSqFt,
  };
}

export function buildWhatsAppSummary(
  plan: HousePlan,
  lang: Language,
  setback: PlotSetback,
  customRatePerSqFt: number | null
): string {
  const region = getRegionInfo(plan.city);
  const metrics = computePlotMetrics(plan, setback);
  const vaar = Math.round(metrics.plotSqFt / 9);
  const rate = customRatePerSqFt ?? Math.round((plan.estimatedCostLakhs * 100000) / Math.max(1, plan.totalBuiltUpSqFt));
  const estLakhs = customRatePerSqFt
    ? (plan.totalBuiltUpSqFt * customRatePerSqFt) / 100000
    : plan.estimatedCostLakhs;

  const isHi = lang === 'hi';
  const formatFloorRooms = (fl: 0 | 1) =>
    plan.rooms
      .filter((r) => r.floor === fl)
      .map(
        (r) =>
          `  • ${isHi ? r.nameHi : r.name}: ${r.widthFt}' × ${r.depthFt}' (${Math.round(
            r.widthFt * r.depthFt
          )} sf)`
      )
      .join('\n');

  const cement = plan.materialsBOQ.find((m) => m.item.toLowerCase().includes('cement'));
  const steel = plan.materialsBOQ.find((m) => m.item.toLowerCase().includes('steel'));
  const blocks = plan.materialsBOQ.find((m) => m.item.toLowerCase().includes('block'));
  const tiles = plan.materialsBOQ.find((m) => m.item.toLowerCase().includes('tile'));
  const paint = plan.materialsBOQ.find((m) => m.item.toLowerCase().includes('paint'));

  const doorCount = (plan.doors ?? []).length;
  const winCount = (plan.windows ?? []).length;

  const lines = [
    isHi ? `🏠 *${plan.projectTitle} — घर का पूरा प्लान*` : `🏠 *${plan.projectTitle} — Home Plan Brief*`,
    `📍 ${plan.city} | ${plan.facingDirection} Facing`,
    `📐 Plot: ${plan.plotWidthFt}' × ${plan.plotDepthFt}' (${metrics.plotSqFt} sq.ft. / ${vaar} ${region.landUnit})`,
    `🏗 Built-Up: ${plan.totalBuiltUpSqFt} sq.ft. | Coverage: ${metrics.groundCoveragePct}% | FSI: ${metrics.fsi}`,
    `💰 Est. Cost: ₹${estLakhs.toFixed(1)} Lakh (Target: ₹${plan.budgetLakhs}L @ ~₹${rate}/sf · ${plan.finishTier})`,
    setback.front || setback.rear || setback.left || setback.right
      ? `📏 Margin/Setback: Front ${setback.front}' | Rear ${setback.rear}' | Left ${setback.left}' | Right ${setback.right}'`
      : null,
    '',
    isHi ? '*ग्राउंड फ्लोर कमरे:*' : '*Ground Floor Rooms:*',
    formatFloorRooms(0),
    plan.floors === 2
      ? `\n${isHi ? '*फ़र्स्ट फ्लोर कमरे:*' : '*First Floor Rooms:*'}\n${formatFloorRooms(1)}`
      : null,
    '',
    isHi ? '*मुख्य मटेरियल अनुमान (BOQ):*' : '*Key Material Estimate (BOQ):*',
    cement ? `  • Cement: ~${cement.quantity} bags` : null,
    steel ? `  • TMT Steel: ~${steel.quantity} kg (${(steel.quantity / 1000).toFixed(1)} Ton)` : null,
    blocks ? `  • AAC Blocks / Bricks: ~${blocks.quantity} pcs` : null,
    tiles ? `  • Flooring Tiles: ~${tiles.quantity} sq.ft.` : null,
    paint ? `  • Paint: ~${paint.quantity} L` : null,
    `  • Openings: ${doorCount} Doors, ${winCount} Windows`,
  ];

  return lines.filter((l): l is string => l !== null).join('\n');
}
