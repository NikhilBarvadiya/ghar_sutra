import React, { useMemo } from 'react';
import { Download, Printer, X } from 'lucide-react';
import { DoorOpening, FloorRoom, HousePlan, Language, WindowOpening } from '../types';
import { getRegionInfo } from '../data/regions';

interface BlueprintPrintSheetProps {
  plan: HousePlan;
  lang: Language;
  onClose: () => void;
}

const SCALE = 12; // px per ft for crisp blueprint overview

function groupOpenings(
  doors: DoorOpening[],
  windows: WindowOpening[]
): {
  doorRows: { code: string; widthFt: number; floorLabel: string; count: number; note: string }[];
  winRows: { code: string; widthFt: number; floorLabel: string; count: number; note: string }[];
} {
  const doorMap = new Map<string, { widthFt: number; floors: Set<number>; count: number; isMain: boolean }>();
  doors.forEach((d) => {
    const key = d.isMainEntry ? `MAIN-${d.widthFt}` : `D-${d.widthFt}`;
    const existing = doorMap.get(key) ?? {
      widthFt: d.widthFt,
      floors: new Set<number>(),
      count: 0,
      isMain: Boolean(d.isMainEntry),
    };
    existing.floors.add(d.floor);
    existing.count += 1;
    doorMap.set(key, existing);
  });

  const sortedDoors = Array.from(doorMap.values()).sort((a, b) =>
    a.isMain === b.isMain ? b.widthFt - a.widthFt : a.isMain ? -1 : 1
  );
  const doorRows = sortedDoors.map((item, idx) => ({
    code: item.isMain ? 'MD' : `D${idx}`,
    widthFt: item.widthFt,
    floorLabel: Array.from(item.floors)
      .sort()
      .map((f) => (f === 0 ? 'G' : '1F'))
      .join(', '),
    count: item.count,
    note: item.isMain
      ? 'Main Teak Entry · 3\'-6" × 7\'-0"'
      : item.widthFt <= 2.5
      ? 'Toilet / Pooja Flush Door · 7\'-0" H'
      : 'Bedroom / Interior Door · 7\'-0" H',
  }));

  const winMap = new Map<string, { widthFt: number; floors: Set<number>; count: number }>();
  windows.forEach((w) => {
    const key = `W-${w.widthFt}`;
    const existing = winMap.get(key) ?? { widthFt: w.widthFt, floors: new Set<number>(), count: 0 };
    existing.floors.add(w.floor);
    existing.count += 1;
    winMap.set(key, existing);
  });

  const winRows = Array.from(winMap.values())
    .sort((a, b) => b.widthFt - a.widthFt)
    .map((item, idx) => ({
      code: `W${idx + 1}`,
      widthFt: item.widthFt,
      floorLabel: Array.from(item.floors)
        .sort()
        .map((f) => (f === 0 ? 'G' : '1F'))
        .join(', '),
      count: item.count,
      note: 'UPVC / Aluminium Sliding · Sill 3\'-0"',
    }));

  return { doorRows, winRows };
}

function FloorBlueprintSvg({
  plan,
  floor,
  lang,
}: {
  plan: HousePlan;
  floor: 0 | 1;
  lang: Language;
}) {
  const pad = 42;
  const wPx = plan.plotWidthFt * SCALE;
  const hPx = plan.plotDepthFt * SCALE;
  const rooms = plan.rooms.filter((r) => r.floor === floor);
  const doors = (plan.doors ?? []).filter((d) => d.floor === floor);
  const windows = (plan.windows ?? []).filter((w) => w.floor === floor);

  const cols = useMemo(() => {
    const set = new Set<string>();
    const pts: { x: number; y: number }[] = [];
    rooms.forEach((r) => {
      if (r.type === 'balcony') return;
      [
        [r.xFt, r.yFt],
        [r.xFt + r.widthFt, r.yFt],
        [r.xFt, r.yFt + r.depthFt],
        [r.xFt + r.widthFt, r.yFt + r.depthFt],
      ].forEach(([x, y]) => {
        const k = `${Math.round(x * 2)}:${Math.round(y * 2)}`;
        if (!set.has(k)) {
          set.add(k);
          pts.push({ x, y });
        }
      });
    });
    return pts;
  }, [rooms]);

  return (
    <div className="rounded-xl border border-[#141518]/20 bg-white p-3">
      <div className="mb-2 flex items-center justify-between border-b border-[#E4DFD4] pb-1.5 text-xs font-bold text-[#141518]">
        <span>
          {floor === 0
            ? lang === 'hi'
              ? 'ग्राउंड फ्लोर (Ground Floor)'
              : 'GROUND FLOOR PLAN'
            : lang === 'hi'
            ? 'फर्स्ट फ्लोर (First Floor)'
            : 'FIRST FLOOR PLAN'}
        </span>
        <span className="font-mono text-[10px] font-medium text-[#64625B]">
          {plan.facingDirection.toUpperCase()} FACING · SCALE FIT
        </span>
      </div>
      <svg
        viewBox={`0 0 ${wPx + pad * 2} ${hPx + pad * 2}`}
        className="mx-auto block h-auto max-h-[380px] w-full"
      >
        {/* Plot boundary */}
        <rect
          x={pad}
          y={pad}
          width={wPx}
          height={hPx}
          fill="#FAFAF8"
          stroke="#141518"
          strokeWidth={1.4}
          strokeDasharray="6 3"
        />

        {/* Road line */}
        <text
          x={pad + wPx / 2}
          y={16}
          textAnchor="middle"
          fontSize="8.5"
          fontWeight="700"
          fontFamily="JetBrains Mono, monospace"
          fill="#334155"
        >
          {plan.facingDirection.toUpperCase()} ROAD ({plan.plotWidthFt}&apos;-0&quot;)
        </text>

        {/* Outer Width Dimension */}
        <line x1={pad} y1={pad - 12} x2={pad + wPx} y2={pad - 12} stroke="#141518" strokeWidth={0.9} />
        <line x1={pad} y1={pad - 16} x2={pad} y2={pad - 8} stroke="#141518" strokeWidth={1.1} />
        <line x1={pad + wPx} y1={pad - 16} x2={pad + wPx} y2={pad - 8} stroke="#141518" strokeWidth={1.1} />
        <text
          x={pad + wPx / 2}
          y={pad - 15}
          textAnchor="middle"
          fontSize="8"
          fontWeight="700"
          fontFamily="JetBrains Mono, monospace"
          fill="#141518"
        >
          {plan.plotWidthFt}&apos;-0&quot;
        </text>

        {/* Outer Depth Dimension */}
        <line x1={pad - 12} y1={pad} x2={pad - 12} y2={pad + hPx} stroke="#141518" strokeWidth={0.9} />
        <line x1={pad - 16} y1={pad} x2={pad - 8} y2={pad} stroke="#141518" strokeWidth={1.1} />
        <line x1={pad - 16} y1={pad + hPx} x2={pad - 8} y2={pad + hPx} stroke="#141518" strokeWidth={1.1} />
        <text
          x={pad - 16}
          y={pad + hPx / 2}
          textAnchor="middle"
          fontSize="8"
          fontWeight="700"
          fontFamily="JetBrains Mono, monospace"
          fill="#141518"
          transform={`rotate(-90 ${pad - 16} ${pad + hPx / 2})`}
        >
          {plan.plotDepthFt}&apos;-0&quot;
        </text>

        {/* Rooms */}
        {rooms.map((r: FloorRoom) => {
          const rx = pad + r.xFt * SCALE;
          const ry = pad + r.yFt * SCALE;
          const rw = r.widthFt * SCALE;
          const rd = r.depthFt * SCALE;
          return (
            <g key={r.id}>
              <rect
                x={rx}
                y={ry}
                width={rw}
                height={rd}
                fill={r.type === 'parking' || r.type === 'balcony' ? '#F1F5F9' : '#FFFFFF'}
                stroke="#141518"
                strokeWidth={r.type === 'balcony' ? 1.5 : 3.2}
                strokeDasharray={r.type === 'balcony' ? '4 2' : undefined}
              />
              <text
                x={rx + rw / 2}
                y={ry + rd / 2 - 2}
                textAnchor="middle"
                fontSize="7.5"
                fontWeight="700"
                fill="#141518"
              >
                {lang === 'hi' ? r.nameHi : r.name}
              </text>
              <text
                x={rx + rw / 2}
                y={ry + rd / 2 + 8}
                textAnchor="middle"
                fontSize="6.8"
                fontFamily="JetBrains Mono, monospace"
                fill="#475569"
              >
                {r.widthFt}&apos;×{r.depthFt}&apos; ({Math.round(r.widthFt * r.depthFt)} sf)
              </text>
            </g>
          );
        })}

        {/* RCC Columns */}
        {cols.map((pt, i) => (
          <rect
            key={`c-${i}`}
            x={pad + pt.x * SCALE - 3}
            y={pad + pt.y * SCALE - 3}
            width={6}
            height={6}
            fill="#141518"
          />
        ))}

        {/* Staircase */}
        {plan.staircase && (
          <g>
            <rect
              x={pad + plan.staircase.xFt * SCALE}
              y={pad + plan.staircase.yFt * SCALE}
              width={plan.staircase.widthFt * SCALE}
              height={plan.staircase.depthFt * SCALE}
              fill="#F8FAFC"
              stroke="#141518"
              strokeWidth={1.2}
            />
            {Array.from({ length: 8 }).map((_, i) => {
              const sy =
                pad +
                plan.staircase!.yFt * SCALE +
                ((i + 1) * plan.staircase!.depthFt * SCALE) / 9;
              return (
                <line
                  key={i}
                  x1={pad + plan.staircase!.xFt * SCALE}
                  y1={sy}
                  x2={pad + (plan.staircase!.xFt + plan.staircase!.widthFt) * SCALE}
                  y2={sy}
                  stroke="#64748B"
                  strokeWidth={0.8}
                />
              );
            })}
            <text
              x={pad + (plan.staircase.xFt + plan.staircase.widthFt / 2) * SCALE}
              y={pad + (plan.staircase.yFt + plan.staircase.depthFt / 2) * SCALE}
              textAnchor="middle"
              fontSize="6"
              fontWeight="700"
              fill="#8A6826"
            >
              {floor === 0 ? 'UP' : 'DN'}
            </text>
          </g>
        )}

        {/* Doors & Windows markers */}
        {doors.map((d) => {
          const dx = pad + d.xFt * SCALE;
          const dy = pad + d.yFt * SCALE;
          const len = d.widthFt * SCALE;
          return d.orientation === 'h' ? (
            <line key={d.id} x1={dx} y1={dy} x2={dx + len} y2={dy} stroke="#B45309" strokeWidth={3} />
          ) : (
            <line key={d.id} x1={dx} y1={dy} x2={dx} y2={dy + len} stroke="#B45309" strokeWidth={3} />
          );
        })}
        {windows.map((w) => {
          const wx = pad + w.xFt * SCALE;
          const wy = pad + w.yFt * SCALE;
          const len = w.widthFt * SCALE;
          return w.orientation === 'h' ? (
            <line key={w.id} x1={wx} y1={wy} x2={wx + len} y2={wy} stroke="#0284C7" strokeWidth={2.5} />
          ) : (
            <line key={w.id} x1={wx} y1={wy} x2={wx} y2={wy + len} stroke="#0284C7" strokeWidth={2.5} />
          );
        })}
      </svg>
    </div>
  );
}

export const BlueprintPrintSheet: React.FC<BlueprintPrintSheetProps> = ({
  plan,
  lang,
  onClose,
}) => {
  const region = getRegionInfo(plan.city);
  const { doorRows, winRows } = useMemo(
    () => groupOpenings(plan.doors ?? [], plan.windows ?? []),
    [plan.doors, plan.windows]
  );

  const plotSqFt = plan.plotWidthFt * plan.plotDepthFt;
  const plotVaar = Math.round(plotSqFt / 9);

  const handleDownloadJsonSummary = () => {
    const lines: string[] = [
      `GHARSUTRA ARCHITECTURAL SCHEDULE`,
      `Project: ${plan.projectTitle}`,
      `City: ${plan.city} | Facing: ${plan.facingDirection}`,
      `Plot: ${plan.plotWidthFt} ft x ${plan.plotDepthFt} ft (${plotSqFt} sq.ft. / ${plotVaar} ${region.landUnit})`,
      `Built-Up Area: ${plan.totalBuiltUpSqFt} sq.ft. | Est. Budget: Rs. ${plan.estimatedCostLakhs.toFixed(1)} Lakhs`,
      ``,
      `ROOM SCHEDULE:`,
      ...plan.rooms.map(
        (r) =>
          `- [${r.floor === 0 ? 'G' : '1F'}] ${r.name}: ${r.widthFt}' x ${r.depthFt}' (${Math.round(r.widthFt * r.depthFt)} sq.ft.) | ${r.floorMaterial}`
      ),
      ``,
      `DOOR SCHEDULE:`,
      ...doorRows.map((d) => `- ${d.code} (${d.widthFt}' wide) x ${d.count} [${d.floorLabel}] - ${d.note}`),
      ``,
      `WINDOW SCHEDULE:`,
      ...winRows.map((w) => `- ${w.code} (${w.widthFt}' wide) x ${w.count} [${w.floorLabel}] - ${w.note}`),
    ];
    const blob = new Blob([lines.join('\n')], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${plan.projectTitle.replace(/\s+/g, '_')}_Schedule.txt`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-black/70 p-4 print:static print:bg-white print:p-0">
      <div className="my-4 w-full max-w-5xl rounded-2xl border border-[#D8D2C5] bg-[#FAF9F6] shadow-2xl print:my-0 print:max-w-none print:border-0 print:shadow-none">
        {/* Top Action Header (hidden on print) */}
        <div className="sticky top-0 z-10 flex items-center justify-between gap-3 rounded-t-2xl border-b border-[#E4DFD4] bg-white px-5 py-3 print:hidden">
          <div>
            <h2 className="text-sm font-bold text-[#141518]">
              {lang === 'hi'
                ? 'ठेकेदार / मिस्त्री ब्लूप्रिंट शीट (Print / PDF)'
                : 'Contractor Blueprint Sheet (Print / PDF)'}
            </h2>
            <p className="text-[11px] text-[#64625B]">
              {lang === 'hi'
                ? 'रूम एरिया, दरवाज़े-खिड़की शेड्यूल (MD/D1/W1) और स्केल प्लान'
                : 'Includes scaled floor plans, room area table & MD/D1/W1 opening schedule'}
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleDownloadJsonSummary}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#D8D2C5] bg-white px-3 py-1.5 text-xs font-medium text-[#141518] hover:bg-[#FAF8F3]"
            >
              <Download className="h-3.5 w-3.5" />
              {lang === 'hi' ? 'शेड्यूल टेक्स्ट' : 'Download TXT'}
            </button>
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#141518] px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-[#9E7B3B]"
            >
              <Printer className="h-3.5 w-3.5" />
              {lang === 'hi' ? 'प्रिंट / PDF सेव' : 'Print / Save PDF'}
            </button>
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg p-1.5 text-[#4A4842] hover:bg-[#F3EFE6]"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Printable Architectural Sheet Content */}
        <div className="space-y-5 p-6">
          {/* Title Block */}
          <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border-2 border-[#141518] bg-white p-4">
            <div>
              <div className="font-mono text-[10px] font-bold tracking-widest text-[#9E7B3B] uppercase">
                GharSutra Working Concept Sheet
              </div>
              <h1 className="font-editorial text-xl font-bold text-[#141518]">{plan.projectTitle}</h1>
              <div className="mt-1 text-xs text-[#4A4842]">
                {plan.city} · {plan.facingDirection}-Facing · {plan.bedrooms} BHK · {plan.floors}{' '}
                {plan.floors === 2 ? 'Floors (Duplex)' : 'Floor'}
              </div>
            </div>
            <div className="grid grid-cols-3 gap-4 border-l border-[#E4DFD4] pl-4 text-right font-mono text-xs tabular-nums">
              <div>
                <div className="text-[10px] text-[#64625B]">PLOT</div>
                <div className="font-bold text-[#141518]">
                  {plan.plotWidthFt}×{plan.plotDepthFt}&apos;
                </div>
                <div className="text-[10px] text-[#8A6826]">
                  {plotVaar} {region.landUnit}
                </div>
              </div>
              <div>
                <div className="text-[10px] text-[#64625B]">BUILT-UP</div>
                <div className="font-bold text-[#141518]">{plan.totalBuiltUpSqFt} sf</div>
              </div>
              <div>
                <div className="text-[10px] text-[#64625B]">EST. COST</div>
                <div className="font-bold text-[#141518]">₹{plan.estimatedCostLakhs.toFixed(1)}L</div>
              </div>
            </div>
          </div>

          {/* Scaled Floor Plans */}
          <div className={`grid grid-cols-1 gap-4 ${plan.floors === 2 ? 'md:grid-cols-2' : ''}`}>
            <FloorBlueprintSvg plan={plan} floor={0} lang={lang} />
            {plan.floors === 2 && <FloorBlueprintSvg plan={plan} floor={1} lang={lang} />}
          </div>

          {/* Legend */}
          <div className="flex flex-wrap items-center gap-4 text-[11px] text-[#4A4842]">
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 bg-[#141518]" /> RCC Column Point
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-1 w-4 bg-[#B45309]" /> Door Opening (MD / D)
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-1 w-4 bg-[#0284C7]" /> Window Opening (W)
            </span>
          </div>

          {/* Room Area Schedule Table */}
          <div className="overflow-hidden rounded-xl border border-[#D8D2C5] bg-white">
            <div className="border-b border-[#E4DFD4] bg-[#F7F5F0] px-4 py-2 text-xs font-bold text-[#141518]">
              {lang === 'hi' ? 'कमरा साइज और एरिया टेबल (Room Schedule)' : 'ROOM AREA SCHEDULE'}
            </div>
            <table className="w-full text-left text-xs">
              <thead className="border-b border-[#ECE8DF] text-[10px] uppercase text-[#64625B]">
                <tr>
                  <th className="px-4 py-2">Floor</th>
                  <th className="px-4 py-2">Room Name</th>
                  <th className="px-4 py-2">Size (ft)</th>
                  <th className="px-4 py-2">Area (sq.ft.)</th>
                  <th className="px-4 py-2">Floor Finish</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#ECE8DF] font-mono text-[11px] tabular-nums">
                {plan.rooms.map((r) => (
                  <tr key={r.id}>
                    <td className="px-4 py-1.5 text-[#64625B]">{r.floor === 0 ? 'G' : '1F'}</td>
                    <td className="px-4 py-1.5 font-sans font-semibold text-[#141518]">
                      {lang === 'hi' ? r.nameHi : r.name}
                    </td>
                    <td className="px-4 py-1.5">
                      {r.widthFt}&apos; × {r.depthFt}&apos;
                    </td>
                    <td className="px-4 py-1.5">{Math.round(r.widthFt * r.depthFt)} sf</td>
                    <td className="px-4 py-1.5 font-sans text-[#4A4842]">{r.floorMaterial}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Door & Window Opening Schedule */}
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <div className="overflow-hidden rounded-xl border border-[#D8D2C5] bg-white">
              <div className="border-b border-[#E4DFD4] bg-[#F7F5F0] px-4 py-2 text-xs font-bold text-[#141518]">
                {lang === 'hi' ? 'दरवाज़ा शेड्यूल (Door Schedule)' : 'DOOR SCHEDULE (MD / D)'}
              </div>
              <table className="w-full text-left text-xs">
                <thead className="border-b border-[#ECE8DF] text-[10px] uppercase text-[#64625B]">
                  <tr>
                    <th className="px-3 py-1.5">Code</th>
                    <th className="px-3 py-1.5">Width</th>
                    <th className="px-3 py-1.5">Qty</th>
                    <th className="px-3 py-1.5">Floor</th>
                    <th className="px-3 py-1.5">Type</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#ECE8DF] font-mono text-[11px] tabular-nums">
                  {doorRows.map((d) => (
                    <tr key={d.code}>
                      <td className="px-3 py-1.5 font-bold text-[#9E7B3B]">{d.code}</td>
                      <td className="px-3 py-1.5">{d.widthFt}&apos;-0&quot;</td>
                      <td className="px-3 py-1.5">{d.count}</td>
                      <td className="px-3 py-1.5">{d.floorLabel}</td>
                      <td className="px-3 py-1.5 font-sans text-[10px] text-[#4A4842]">{d.note}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="overflow-hidden rounded-xl border border-[#D8D2C5] bg-white">
              <div className="border-b border-[#E4DFD4] bg-[#F7F5F0] px-4 py-2 text-xs font-bold text-[#141518]">
                {lang === 'hi' ? 'खिड़की शेड्यूल (Window Schedule)' : 'WINDOW SCHEDULE (W)'}
              </div>
              <table className="w-full text-left text-xs">
                <thead className="border-b border-[#ECE8DF] text-[10px] uppercase text-[#64625B]">
                  <tr>
                    <th className="px-3 py-1.5">Code</th>
                    <th className="px-3 py-1.5">Width</th>
                    <th className="px-3 py-1.5">Qty</th>
                    <th className="px-3 py-1.5">Floor</th>
                    <th className="px-3 py-1.5">Spec</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#ECE8DF] font-mono text-[11px] tabular-nums">
                  {winRows.map((w) => (
                    <tr key={w.code}>
                      <td className="px-3 py-1.5 font-bold text-[#0284C7]">{w.code}</td>
                      <td className="px-3 py-1.5">{w.widthFt}&apos;-0&quot;</td>
                      <td className="px-3 py-1.5">{w.count}</td>
                      <td className="px-3 py-1.5">{w.floorLabel}</td>
                      <td className="px-3 py-1.5 font-sans text-[10px] text-[#4A4842]">{w.note}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <div className="rounded-lg border border-[#ECE8DF] bg-[#FAF8F3] px-4 py-2.5 text-[10px] text-[#64625B]">
            {plan.disclaimer}
          </div>
        </div>
      </div>
    </div>
  );
};
