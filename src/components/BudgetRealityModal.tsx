import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Calculator,
  Check,
  CheckCircle2,
  Copy,
  RotateCcw,
  Share2,
  X,
} from 'lucide-react';
import { FinishTier, HousePlan, Language } from '../types';
import { TIER_RATES_INR } from '../utils/boqCalculator';
import {
  buildWhatsAppSummary,
  computePlotMetrics,
  PlotSetback,
} from '../utils/planDiagnostics';

interface BudgetRealityModalProps {
  plan: HousePlan;
  lang: Language;
  setback: PlotSetback;
  targetBudgetLakhs: number;
  customRatePerSqFt: number | null;
  onChangeBudgetLakhs: (budget: number) => void;
  onChangeCustomRate: (rate: number | null) => void;
  onChangeFinishTier: (tier: FinishTier) => void;
  onClose: () => void;
}

const TIERS: { id: FinishTier; en: string; hi: string }[] = [
  { id: 'Economy', en: 'Economy', hi: 'बजट' },
  { id: 'Standard', en: 'Standard', hi: 'स्टैंडर्ड' },
  { id: 'Premium', en: 'Premium', hi: 'प्रीमियम' },
];

export const BudgetRealityModal: React.FC<BudgetRealityModalProps> = ({
  plan,
  lang,
  setback,
  targetBudgetLakhs,
  customRatePerSqFt,
  onChangeBudgetLakhs,
  onChangeCustomRate,
  onChangeFinishTier,
  onClose,
}) => {
  const [copied, setCopied] = useState(false);

  const metrics = useMemo(() => computePlotMetrics(plan, setback), [plan, setback]);

  const effectiveRate = useMemo(() => {
    if (customRatePerSqFt && customRatePerSqFt > 500) return customRatePerSqFt;
    return Math.round(
      (plan.estimatedCostLakhs * 100000) / Math.max(1, plan.totalBuiltUpSqFt)
    );
  }, [customRatePerSqFt, plan.estimatedCostLakhs, plan.totalBuiltUpSqFt]);

  const effectiveCostLakhs = useMemo(() => {
    if (customRatePerSqFt && customRatePerSqFt > 500) {
      return Number(((plan.totalBuiltUpSqFt * customRatePerSqFt) / 100000).toFixed(1));
    }
    return plan.estimatedCostLakhs;
  }, [customRatePerSqFt, plan.totalBuiltUpSqFt, plan.estimatedCostLakhs]);

  const diffLakhs = Number((effectiveCostLakhs - targetBudgetLakhs).toFixed(1));
  const isOver = diffLakhs > 0.2;
  const maxAffordableSqFt = Math.round(
    (targetBudgetLakhs * 100000) / Math.max(900, effectiveRate)
  );

  // Home loan EMI snapshot (20% down payment, 8.55% p.a., 20 years)
  const loanPrincipal = effectiveCostLakhs * 100000 * 0.8;
  const monthlyRate = 0.0855 / 12;
  const months = 240;
  const emiINR = Math.round(
    (loanPrincipal * monthlyRate * Math.pow(1 + monthlyRate, months)) /
      (Math.pow(1 + monthlyRate, months) - 1)
  );

  const handleCopySummary = async () => {
    const text = buildWhatsAppSummary(plan, lang, setback, customRatePerSqFt);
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
    setCopied(true);
    window.setTimeout(() => setCopied(false), 2200);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-[2px]"
      onClick={onClose}
    >
      <div
        className="w-full max-w-2xl max-h-[90vh] overflow-y-auto rounded-2xl border border-[#E4DFD4] bg-white p-5 shadow-2xl space-y-4"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2 className="flex items-center gap-2 text-lg font-bold text-[#141518]">
              <Calculator className="h-5 w-5 text-[#9E7B3B]" />
              {lang === 'hi' ? 'बजट, रेट और मटेरियल हिसाब' : 'Budget Reality Check & Materials'}
            </h2>
            <p className="text-xs text-[#64625B] mt-0.5">
              {plan.projectTitle} · {plan.totalBuiltUpSqFt} sq.ft. · Coverage{' '}
              {metrics.groundCoveragePct}% · FSI {metrics.fsi}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg border border-[#E4DFD4] p-1.5 text-[#64625B] hover:text-[#141518]"
            aria-label="Close calculator"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Instant Verdict Banner */}
        <div
          className={`flex flex-wrap items-center justify-between gap-3 rounded-xl border p-3.5 ${
            isOver
              ? 'border-rose-200 bg-rose-50 text-rose-900'
              : 'border-emerald-200 bg-emerald-50 text-emerald-900'
          }`}
        >
          <div className="flex items-center gap-2.5">
            {isOver ? (
              <AlertTriangle className="h-5 w-5 shrink-0 text-rose-600" />
            ) : (
              <CheckCircle2 className="h-5 w-5 shrink-0 text-emerald-600" />
            )}
            <div>
              <div className="text-sm font-bold">
                {isOver
                  ? lang === 'hi'
                    ? `₹${diffLakhs} लाख बजट से ज़्यादा`
                    : `₹${diffLakhs}L Over Your Budget`
                  : lang === 'hi'
                  ? `₹${Math.abs(diffLakhs)} लाख बजट के अंदर`
                  : `₹${Math.abs(diffLakhs)}L Under Budget`}
              </div>
              <div className="text-[11px] opacity-85">
                {lang === 'hi'
                  ? `₹${effectiveRate}/sq.ft. पर आपका ₹${targetBudgetLakhs}L बजट ~${maxAffordableSqFt} sq.ft. घर बनाता है।`
                  : `At ₹${effectiveRate}/sq.ft., ₹${targetBudgetLakhs}L builds ~${maxAffordableSqFt} sq.ft. (current plan: ${plan.totalBuiltUpSqFt} sq.ft.)`}
              </div>
            </div>
          </div>

          <div className="text-right font-mono tabular-nums">
            <div className="text-lg font-bold">₹{effectiveCostLakhs.toFixed(1)}L</div>
            <div className="text-[10px] opacity-75">
              EMI ~₹{emiINR.toLocaleString('en-IN')}/mo
            </div>
          </div>
        </div>

        {/* Interactive Budget + Local Contractor Rate Controls */}
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 rounded-xl border border-[#ECE8DF] bg-[#FAF8F3] p-3.5">
          <div>
            <label className="flex items-center justify-between text-xs font-semibold text-[#141518]">
              <span>{lang === 'hi' ? 'आपका टारगेट बजट' : 'Your Target Budget'}</span>
              <span className="font-mono text-[#8A6826]">₹{targetBudgetLakhs} Lakh</span>
            </label>
            <input
              type="range"
              min={10}
              max={150}
              step={1}
              value={targetBudgetLakhs}
              onChange={(e) => onChangeBudgetLakhs(Number(e.target.value))}
              className="mt-2 w-full accent-[#9E7B3B]"
            />
          </div>

          <div>
            <div className="flex items-center justify-between text-xs font-semibold text-[#141518]">
              <span>{lang === 'hi' ? 'ठेकेदार रेट (₹/sq.ft.)' : 'Contractor Rate (₹/sq.ft.)'}</span>
              {customRatePerSqFt !== null && (
                <button
                  type="button"
                  onClick={() => onChangeCustomRate(null)}
                  className="inline-flex items-center gap-1 text-[10px] font-medium text-[#2563EB] hover:underline"
                >
                  <RotateCcw className="h-2.5 w-2.5" />
                  {lang === 'hi' ? 'शहर रेट' : 'Reset'}
                </button>
              )}
            </div>
            <input
              type="number"
              min={900}
              max={5500}
              step={50}
              value={effectiveRate}
              onChange={(e) => {
                const v = Number(e.target.value);
                if (v >= 900 && v <= 5500) onChangeCustomRate(v);
              }}
              className="mt-1.5 w-full rounded-lg border border-[#D8D2C5] bg-white px-2.5 py-1.5 font-mono text-xs font-semibold tabular-nums text-[#141518]"
            />
          </div>

          <div className="sm:col-span-2 flex flex-wrap items-center gap-1.5 pt-1">
            <span className="text-[11px] font-medium text-[#64625B] mr-1">
              {lang === 'hi' ? 'फिनिश क्वालिटी:' : 'Quality Tier:'}
            </span>
            {TIERS.map((tr) => {
              const active = plan.finishTier === tr.id && customRatePerSqFt === null;
              return (
                <button
                  key={tr.id}
                  type="button"
                  onClick={() => {
                    onChangeCustomRate(null);
                    onChangeFinishTier(tr.id);
                  }}
                  className={`rounded-lg border px-2.5 py-1 text-[11px] font-semibold transition-colors ${
                    active
                      ? 'border-[#141518] bg-[#141518] text-white'
                      : 'border-[#D8D2C5] bg-white text-[#141518] hover:border-[#9E7B3B]'
                  }`}
                >
                  {lang === 'hi' ? tr.hi : tr.en} · ₹{TIER_RATES_INR[tr.id].civilPerSqFt}/sf
                </button>
              );
            })}
          </div>
        </div>

        {/* Exact Material Quantities to Buy */}
        <div>
          <h3 className="text-xs font-bold uppercase tracking-wide text-[#64625B] mb-2">
            {lang === 'hi'
              ? 'लगने वाला असली मटेरियल (अनुमान)'
              : 'Estimated Real Material Quantities'}
          </h3>
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
            {plan.materialsBOQ.slice(0, 6).map((item) => (
              <div
                key={item.item}
                className="rounded-xl border border-[#ECE8DF] bg-white p-2.5"
              >
                <div className="text-[10px] font-medium text-[#64625B] truncate">
                  {lang === 'hi' ? item.itemHi : item.item}
                </div>
                <div className="mt-0.5 font-mono text-sm font-bold tabular-nums text-[#141518]">
                  {item.quantity.toLocaleString('en-IN')}{' '}
                  <span className="text-[10px] font-normal text-[#64625B]">
                    {lang === 'hi' ? item.unitHi : item.unit}
                  </span>
                </div>
                <div className="font-mono text-[10px] text-[#8A6826]">
                  ~₹{(item.estimatedCostINR / 100000).toFixed(2)}L
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* WhatsApp Share CTA */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#ECE8DF] pt-3">
          <p className="text-[11px] text-[#64625B]">
            {lang === 'hi'
              ? 'घर वालों या मिस्त्री को WhatsApp पर पूरा हिसाब भेजें'
              : 'Send rooms, sizes, FSI & material list to family or contractor on WhatsApp'}
          </p>
          <button
            type="button"
            onClick={handleCopySummary}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#141518] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#9E7B3B] transition-colors"
          >
            {copied ? <Check className="h-3.5 w-3.5 text-emerald-300" /> : <Share2 className="h-3.5 w-3.5" />}
            {copied
              ? lang === 'hi'
                ? 'कॉपी हो गया! WhatsApp में पेस्ट करें'
                : 'Copied for WhatsApp!'
              : lang === 'hi'
              ? 'WhatsApp समरी कॉपी करें'
              : 'Copy WhatsApp Brief'}
            {!copied && <Copy className="h-3 w-3 opacity-70" />}
          </button>
        </div>
      </div>
    </div>
  );
};
