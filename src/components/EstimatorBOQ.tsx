import React, { useMemo, useState } from 'react';
import { ArrowRight, Calculator, Check, Download, Eye, ShieldCheck, ShoppingBag } from 'lucide-react';
import {
  BRAND_CATEGORIES,
  BRAND_PRODUCTS,
  BrandProductLine,
  calculateBrandProductQuantity,
  getResolvedBrandSelections,
} from '../data/brandCatalog';
import {
  buildDetailedMaterialGuide,
  CONSTRUCTION_STAGES,
} from '../data/constructionGuide';
import { BrandCategoryId, FinishTier, HousePlan, Language } from '../types';
import { TIER_RATES_INR } from '../utils/boqCalculator';
import { COPY } from '../utils/i18n';

interface EstimatorBOQProps {
  plan: HousePlan;
  lang: Language;
  onChangeFinishTier: (tier: FinishTier) => void;
  onApplyBrandProduct: (product: BrandProductLine) => void;
  onPreviewInStudio: () => void;
  onAddAllMaterialsToQuote: () => void;
  onProceedToMarketplace: () => void;
}

const formatINR = (amount: number) =>
  new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 0,
  }).format(amount);

const TIER_NAMES_HI: Record<FinishTier, string> = {
  Economy: 'बजट',
  Standard: 'स्टैंडर्ड',
  Premium: 'प्रीमियम',
};

const TIER_SHORT_EN: Record<FinishTier, string> = {
  Economy: 'JK Cement · Kamdhenu · Hindware',
  Standard: 'UltraTech · Tata · Jaquar · Kajaria',
  Premium: 'Italian Marble · Kohler · Blum',
};

const TIER_SHORT_HI: Record<FinishTier, string> = {
  Economy: 'JK सीमेंट · कामधेनु · हिंदवेयर',
  Standard: 'UltraTech · Tata · Jaquar · Kajaria',
  Premium: 'इटैलियन मार्बल · Kohler · Blum',
};

export const EstimatorBOQ: React.FC<EstimatorBOQProps> = ({
  plan,
  lang,
  onChangeFinishTier,
  onApplyBrandProduct,
  onPreviewInStudio,
  onAddAllMaterialsToQuote,
  onProceedToMarketplace,
}) => {
  const t = COPY[lang];
  const [guideTab, setGuideTab] = useState<'brands' | 'materials' | 'stages'>('brands');
  const [activeCategory, setActiveCategory] = useState<BrandCategoryId>('faucets');
  const [selectedBrandFilter, setSelectedBrandFilter] = useState<string>('All');
  const [selectedBoqCategory, setSelectedBoqCategory] = useState<string>('All');
  const [downPaymentPct, setDownPaymentPct] = useState<20 | 25 | 35>(20);
  const [tenureYears, setTenureYears] = useState<15 | 20 | 25>(20);

  const resolvedSelections = useMemo(
    () => getResolvedBrandSelections(plan.brandSelections),
    [plan.brandSelections]
  );

  const activeCategoryMeta = useMemo(
    () => BRAND_CATEGORIES.find((c) => c.id === activeCategory) ?? BRAND_CATEGORIES[0],
    [activeCategory]
  );

  const categoryProducts = useMemo(() => {
    return BRAND_PRODUCTS.filter((p) => {
      const catMatch = p.category === activeCategory;
      const brandMatch = selectedBrandFilter === 'All' || p.brand === selectedBrandFilter;
      return catMatch && brandMatch;
    });
  }, [activeCategory, selectedBrandFilter]);

  const detailedSpecs = useMemo(() => buildDetailedMaterialGuide(plan), [plan]);

  const boqCategories = useMemo(
    () => ['All', ...Array.from(new Set(detailedSpecs.map((s) => s.category)))],
    [detailedSpecs]
  );

  const visibleSpecs = useMemo(
    () =>
      selectedBoqCategory === 'All'
        ? detailedSpecs
        : detailedSpecs.filter((s) => s.category === selectedBoqCategory),
    [detailedSpecs, selectedBoqCategory]
  );

  const breakdown = plan.costBreakdown;
  const totalLakhs =
    breakdown.civilStructureLakhs +
    breakdown.finishingAndFlooringLakhs +
    breakdown.electricalPlumbingLakhs +
    breakdown.interiorWoodworkLakhs +
    breakdown.architectAndApprovalsLakhs;

  const estMonths = plan.floors === 2 ? '8–10' : '5–7';

  // Carpet Area & Home Construction Loan EMI Audit (8.55% p.a. Indian housing finance benchmark)
  const roomNetAreaSqFt = Math.round(
    plan.rooms
      .filter((r) => r.type !== 'balcony' && r.type !== 'parking')
      .reduce((acc, r) => acc + r.widthFt * r.depthFt * 0.9, 0)
  );
  const carpetAreaSqFt = Math.min(
    Math.round(plan.totalBuiltUpSqFt * 0.76),
    Math.max(Math.round(plan.totalBuiltUpSqFt * 0.68), roomNetAreaSqFt)
  );
  const totalBudgetINR = Math.round(totalLakhs * 100000);
  const downPaymentINR = Math.round(totalBudgetINR * (downPaymentPct / 100));
  const loanPrincipalINR = Math.max(0, totalBudgetINR - downPaymentINR);
  const annualRatePct = 8.55;
  const monthlyRate = annualRatePct / 12 / 100;
  const nMonths = tenureYears * 12;
  const emiFactor = Math.pow(1 + monthlyRate, nMonths);
  const monthlyEmiINR =
    loanPrincipalINR > 0
      ? Math.round((loanPrincipalINR * monthlyRate * emiFactor) / (emiFactor - 1))
      : 0;
  const contingencyLakhs = totalLakhs * 0.08;

  const costRows = [
    {
      label: lang === 'hi' ? '1. नींव, ईंट व छत' : '1. Structure & Slab',
      lakhs: breakdown.civilStructureLakhs,
      color: 'bg-[#141518]',
    },
    {
      label: lang === 'hi' ? '2. टाइल्स व पेंट' : '2. Flooring & Paint',
      lakhs: breakdown.finishingAndFlooringLakhs,
      color: 'bg-[#9E7B3B]',
    },
    {
      label: lang === 'hi' ? '3. किचन व दरवाजे' : '3. Kitchen & Doors',
      lakhs: breakdown.interiorWoodworkLakhs,
      color: 'bg-[#475569]',
    },
    {
      label: lang === 'hi' ? '4. बिजली व नल' : '4. Electrical & Faucets',
      lakhs: breakdown.electricalPlumbingLakhs,
      color: 'bg-[#0F766E]',
    },
    {
      label: lang === 'hi' ? '5. नक्शा व अप्रूवल' : '5. Plan & Approvals',
      lakhs: breakdown.architectAndApprovalsLakhs,
      color: 'bg-[#94A3B8]',
    },
  ];

  const handleDownloadCsv = () => {
    const header =
      'Stage,Category,Material,Where Used,Quantity,Unit,Unit Rate (INR),Total Cost (INR),Brand,Source\n';
    const rows = detailedSpecs
      .map(
        (m) =>
          `"${m.stageNumber}","${m.category}","${lang === 'hi' ? m.nameHi : m.name}","${
            lang === 'hi' ? m.whereUsedHi : m.whereUsed
          }",${m.quantity},"${lang === 'hi' ? m.unitHi : m.unit}",${m.unitRateINR},${m.totalINR},"${
            m.brandsByTier[plan.finishTier]
          }","${m.sourceMarket}"`
      )
      .join('\n');
    const blob = new Blob([header + rows], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${plan.projectTitle.toLowerCase().replace(/\s+/g, '-')}-brand-boq.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6">
      {/* 4-Metric Executive Summary with Carpet Area Audit */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-xl border border-[#E4DFD4] bg-white p-5">
          <div className="text-xs text-[#64625B]">
            {lang === 'hi' ? 'लाइव कुल बजट' : 'Live Selected Budget'}
          </div>
          <div className="mt-1 font-mono text-2xl font-bold tabular-nums text-[#141518]">
            ₹{totalLakhs.toFixed(1)} {lang === 'hi' ? 'लाख' : 'Lakhs'}
          </div>
        </div>

        <div className="rounded-xl border border-[#E4DFD4] bg-white p-5">
          <div className="text-xs text-[#64625B]">
            {lang === 'hi' ? 'निर्माण क्षेत्र (Built-Up)' : 'Built-Up Area'}
          </div>
          <div className="mt-1 font-mono text-2xl font-bold tabular-nums text-[#141518]">
            {plan.totalBuiltUpSqFt} sq.ft.
          </div>
        </div>

        <div className="rounded-xl border border-[#E4DFD4] bg-white p-5">
          <div className="text-xs text-[#64625B]">
            {lang === 'hi' ? 'कार्पेट एरिया (असली फर्श)' : 'Usable Carpet Area'}
          </div>
          <div className="mt-1 font-mono text-2xl font-bold tabular-nums text-[#8A6826]">
            {carpetAreaSqFt} sq.ft.
          </div>
          <div className="mt-0.5 font-mono text-[10px] tabular-nums text-[#64625B]">
            ~{Math.round((carpetAreaSqFt / Math.max(1, plan.totalBuiltUpSqFt)) * 100)}% RERA efficiency
          </div>
        </div>

        <div className="rounded-xl border border-[#E4DFD4] bg-white p-5">
          <div className="text-xs text-[#64625B]">
            {lang === 'hi' ? 'अनुमानित समय' : 'Timeline'}
          </div>
          <div className="mt-1 font-mono text-2xl font-bold tabular-nums text-[#141518]">
            {estMonths} {lang === 'hi' ? 'महीने' : 'Months'}
          </div>
        </div>
      </div>

      {/* Home Construction Loan EMI & Financial Readiness */}
      <div className="rounded-xl border border-[#E4DFD4] bg-white p-5">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#ECE8DF] pb-3.5">
          <div className="flex items-center gap-2">
            <Calculator className="h-4 w-4 text-[#8A6826]" />
            <div>
              <h2 className="text-sm font-semibold text-[#141518]">
                {lang === 'hi'
                  ? 'होम लोन EMI और फंड प्लानिंग (@ 8.55%)'
                  : 'Home Construction Loan & EMI Audit (@ 8.55% p.a.)'}
              </h2>
              <p className="text-[11px] text-[#64625B]">
                {lang === 'hi'
                  ? 'बैंक लोन, डाउन पेमेंट और +8% इमरजेंसी बफर का हिसाब'
                  : 'Plan down payment, bank tranche sanction, and 8% site contingency buffer'}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <div className="flex items-center gap-1 rounded-lg bg-[#FAF8F3] p-1 border border-[#E4DFD4]">
              <span className="px-2 text-[11px] text-[#64625B]">
                {lang === 'hi' ? 'डाउन:' : 'Down:'}
              </span>
              {([20, 25, 35] as const).map((pct) => (
                <button
                  key={pct}
                  type="button"
                  onClick={() => setDownPaymentPct(pct)}
                  className={`rounded-md px-2 py-1 font-mono text-[11px] font-semibold tabular-nums ${
                    downPaymentPct === pct
                      ? 'bg-[#141518] text-white'
                      : 'text-[#4A4842] hover:text-[#141518]'
                  }`}
                >
                  {pct}%
                </button>
              ))}
            </div>

            <div className="flex items-center gap-1 rounded-lg bg-[#FAF8F3] p-1 border border-[#E4DFD4]">
              <span className="px-2 text-[11px] text-[#64625B]">
                {lang === 'hi' ? 'साल:' : 'Tenure:'}
              </span>
              {([15, 20, 25] as const).map((yr) => (
                <button
                  key={yr}
                  type="button"
                  onClick={() => setTenureYears(yr)}
                  className={`rounded-md px-2 py-1 font-mono text-[11px] font-semibold tabular-nums ${
                    tenureYears === yr
                      ? 'bg-[#9E7B3B] text-white'
                      : 'text-[#4A4842] hover:text-[#141518]'
                  }`}
                >
                  {yr}Y
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
          <div className="rounded-lg bg-[#FAF8F3] px-3.5 py-2.5">
            <div className="text-[11px] text-[#64625B]">
              {lang === 'hi' ? `खुद का फंड (${downPaymentPct}%)` : `Down Payment (${downPaymentPct}%)`}
            </div>
            <div className="mt-0.5 font-mono text-base font-bold tabular-nums text-[#141518]">
              {formatINR(downPaymentINR)}
            </div>
          </div>
          <div className="rounded-lg bg-[#FAF8F3] px-3.5 py-2.5">
            <div className="text-[11px] text-[#64625B]">
              {lang === 'hi' ? 'बैंक लोन राशि' : 'Bank Loan Amount'}
            </div>
            <div className="mt-0.5 font-mono text-base font-bold tabular-nums text-[#141518]">
              {formatINR(loanPrincipalINR)}
            </div>
          </div>
          <div className="rounded-lg bg-[#FAF5EB] px-3.5 py-2.5 border border-[#D4AF6A]/40">
            <div className="text-[11px] text-[#8A6826]">
              {lang === 'hi' ? `मासिक EMI (${tenureYears} साल)` : `Monthly EMI (${tenureYears} Yrs)`}
            </div>
            <div className="mt-0.5 font-mono text-base font-bold tabular-nums text-[#141518]">
              {formatINR(monthlyEmiINR)}/mo
            </div>
          </div>
          <div className="rounded-lg bg-[#FAF8F3] px-3.5 py-2.5">
            <div className="text-[11px] text-[#64625B]">
              {lang === 'hi' ? '+8% सेफ्टी बफर' : '+8% Site Buffer'}
            </div>
            <div className="mt-0.5 font-mono text-base font-bold tabular-nums text-[#4A4842]">
              ₹{contingencyLakhs.toFixed(1)}L
            </div>
          </div>
        </div>
      </div>

      {/* Quality Grade Selector */}
      <div className="rounded-xl border border-[#E4DFD4] bg-white p-5">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 className="text-sm font-semibold text-[#141518]">{t.costTitle}</h2>
          <span className="text-xs text-[#64625B]">{t.costSubtitle}</span>
        </div>

        <div className="mt-3 grid grid-cols-1 gap-3 md:grid-cols-3">
          {(['Economy', 'Standard', 'Premium'] as const).map((tier) => {
            const active = plan.finishTier === tier;
            const info = TIER_RATES_INR[tier];
            return (
              <button
                key={tier}
                type="button"
                onClick={() => onChangeFinishTier(tier)}
                className={`rounded-xl border p-4 text-left transition-colors ${
                  active
                    ? 'border-[#9E7B3B] bg-[#FAF5EB] ring-1 ring-[#9E7B3B]'
                    : 'border-[#E4DFD4] bg-white hover:border-[#9E7B3B]/60'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-sm font-semibold text-[#141518]">
                    {lang === 'hi' ? TIER_NAMES_HI[tier] : tier}
                  </span>
                  <span className="font-mono text-xs font-bold tabular-nums text-[#8A6826]">
                    ₹{info.civilPerSqFt.toLocaleString('en-IN')}/sf
                  </span>
                </div>
                <p className="mt-1 text-xs text-[#64625B]">
                  {lang === 'hi' ? TIER_SHORT_HI[tier] : TIER_SHORT_EN[tier]}
                </p>
              </button>
            );
          })}
        </div>
      </div>

      {/* Cost Split + Brand Selector / BOQ / Stages */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Left: Phase Split + Selected Brand Summary */}
        <div className="flex flex-col justify-between rounded-xl border border-[#E4DFD4] bg-white p-5 lg:col-span-4 space-y-6">
          <div>
            <h3 className="text-sm font-semibold text-[#141518]">
              {lang === 'hi' ? 'खर्च का हिस्सा' : 'Cost Split'}
            </h3>

            <div className="mt-4 space-y-3">
              {costRows.map((row) => {
                const pct = totalLakhs > 0 ? Math.round((row.lakhs / totalLakhs) * 100) : 0;
                return (
                  <div key={row.label}>
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span className="font-medium text-[#3F3D38]">{row.label}</span>
                      <span className="font-mono tabular-nums text-[#141518] shrink-0">
                        ₹{row.lakhs.toFixed(1)}L ({pct}%)
                      </span>
                    </div>
                    <div className="mt-1.5 h-2 w-full overflow-hidden rounded-full bg-[#ECE8DF]">
                      <div
                        className={`h-full rounded-full ${row.color}`}
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Active Brand Stack Summary */}
            <div className="mt-6 border-t border-[#ECE8DF] pt-4">
              <div className="text-xs font-semibold text-[#141518]">
                {lang === 'hi' ? 'आपके चुने हुए ब्रांड्स' : 'Selected Brands'}
              </div>
              <div className="mt-2.5 space-y-2">
                {BRAND_CATEGORIES.map((cat) => {
                  const prodId = resolvedSelections[cat.id];
                  const prod = BRAND_PRODUCTS.find((p) => p.id === prodId);
                  if (!prod) return null;
                  return (
                    <button
                      key={cat.id}
                      type="button"
                      onClick={() => {
                        setGuideTab('brands');
                        setActiveCategory(cat.id);
                        setSelectedBrandFilter('All');
                      }}
                      className="flex w-full items-center justify-between gap-2 rounded-lg bg-[#FAF8F3] px-2.5 py-1.5 text-left text-xs hover:bg-[#FAF5EB]"
                    >
                      <span className="flex items-center gap-2 min-w-0">
                        <span
                          className="h-3 w-3 rounded-full border border-[#D8D2C5] shrink-0"
                          style={{ backgroundColor: prod.swatchHex }}
                        />
                        <span className="truncate font-medium text-[#141518]">
                          {prod.brand}
                        </span>
                      </span>
                      <span className="truncate text-[11px] text-[#64625B]">
                        {lang === 'hi' ? prod.finishLabelHi : prod.finishLabel}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          <div className="space-y-2">
            <button
              type="button"
              onClick={onPreviewInStudio}
              className="inline-flex w-full items-center justify-center gap-2 rounded-xl border border-[#D8D2C5] bg-[#FAF8F3] px-4 py-2.5 text-xs font-semibold text-[#141518] hover:border-[#9E7B3B] transition-colors"
            >
              <Eye className="h-4 w-4 text-[#8A6826]" />
              {lang === 'hi' ? '3D में देखें कैसा दिखेगा' : 'Preview in 3D Studio'}
            </button>
            <button
              type="button"
              onClick={onProceedToMarketplace}
              className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[#121316] px-4 py-3 text-xs font-semibold text-white hover:bg-[#9E7B3B] transition-colors"
            >
              {lang === 'hi' ? 'ठेकेदार व डीलर देखें' : 'Find Local Builders'}
              <ArrowRight className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Right: Interactive Brand Product Studio / Full BOQ / 7 Stages */}
        <div className="rounded-xl border border-[#E4DFD4] bg-white p-5 lg:col-span-8">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#ECE8DF] pb-4">
            <div className="flex items-center rounded-lg bg-[#F3EFE6] p-1">
              <button
                type="button"
                onClick={() => setGuideTab('brands')}
                className={`rounded-md px-3.5 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
                  guideTab === 'brands'
                    ? 'bg-[#141518] text-white'
                    : 'text-[#4A4842] hover:text-[#141518]'
                }`}
              >
                {lang === 'hi' ? 'कंपनी व प्रोडक्ट चुनें' : 'Brand & Product Studio'}
              </button>
              <button
                type="button"
                onClick={() => setGuideTab('materials')}
                className={`rounded-md px-3.5 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
                  guideTab === 'materials'
                    ? 'bg-[#141518] text-white'
                    : 'text-[#4A4842] hover:text-[#141518]'
                }`}
              >
                {lang === 'hi' ? '12 मटेरियल BOQ' : '12-Item BOQ'}
              </button>
              <button
                type="button"
                onClick={() => setGuideTab('stages')}
                className={`rounded-md px-3.5 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
                  guideTab === 'stages'
                    ? 'bg-[#141518] text-white'
                    : 'text-[#4A4842] hover:text-[#141518]'
                }`}
              >
                {lang === 'hi' ? '7 चरण' : '7 Stages'}
              </button>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleDownloadCsv}
                className="inline-flex items-center gap-1.5 rounded-lg border border-[#D8D2C5] bg-white px-3 py-2 text-xs font-medium text-[#141518] hover:bg-[#FAF8F3] transition-colors whitespace-nowrap shrink-0"
              >
                <Download className="h-3.5 w-3.5" />
                CSV
              </button>
              <button
                type="button"
                onClick={onAddAllMaterialsToQuote}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#9E7B3B] px-3 py-2 text-xs font-semibold text-white hover:bg-[#8A6826] transition-colors whitespace-nowrap shrink-0"
              >
                <ShoppingBag className="h-3.5 w-3.5" />
                {lang === 'hi' ? 'रेट पूछें' : 'Get Quotes'}
              </button>
            </div>
          </div>

          {guideTab === 'brands' && (
            <div className="mt-4 space-y-4">
              {/* 1. Category Selector */}
              <div className="flex flex-wrap gap-1.5">
                {BRAND_CATEGORIES.map((cat) => (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() => {
                      setActiveCategory(cat.id);
                      setSelectedBrandFilter('All');
                    }}
                    className={`rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                      activeCategory === cat.id
                        ? 'border-[#141518] bg-[#141518] text-white'
                        : 'border-[#E4DFD4] bg-[#FAF8F3] text-[#4A4842] hover:border-[#9E7B3B]'
                    }`}
                  >
                    {lang === 'hi' ? cat.labelHi : cat.label}
                  </button>
                ))}
              </div>

              {/* 2. Brand Company Filter (e.g., Jaquar / Kohler / Hindware OR Asian Paints / Berger / Dulux) */}
              <div className="flex flex-wrap items-center gap-2 border-y border-[#ECE8DF] py-3">
                <span className="text-xs font-medium text-[#64625B]">
                  {lang === 'hi' ? 'कंपनी चुनें:' : 'Brand:'}
                </span>
                <button
                  type="button"
                  onClick={() => setSelectedBrandFilter('All')}
                  className={`rounded-md px-2.5 py-1 text-xs font-medium transition-colors ${
                    selectedBrandFilter === 'All'
                      ? 'bg-[#9E7B3B] text-white'
                      : 'bg-[#F3EFE6] text-[#4A4842] hover:text-[#141518]'
                  }`}
                >
                  {lang === 'hi' ? 'सभी' : 'All'}
                </button>
                {activeCategoryMeta.brands.map((brand) => (
                  <button
                    key={brand}
                    type="button"
                    onClick={() => setSelectedBrandFilter(brand)}
                    className={`rounded-md px-2.5 py-1 text-xs font-semibold transition-colors ${
                      selectedBrandFilter === brand
                        ? 'bg-[#9E7B3B] text-white'
                        : 'bg-[#F3EFE6] text-[#141518] hover:bg-[#E4DFD4]'
                    }`}
                  >
                    {brand}
                  </button>
                ))}
              </div>

              {/* 3. Real Product Collections / Shades */}
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                {categoryProducts.map((prod) => {
                  const isSelected = resolvedSelections[prod.category] === prod.id;
                  const { qty, totalINR } = calculateBrandProductQuantity(prod, plan);
                  return (
                    <div
                      key={prod.id}
                      className={`flex flex-col justify-between rounded-xl border p-4 transition-colors ${
                        isSelected
                          ? 'border-[#9E7B3B] bg-[#FAF5EB]'
                          : 'border-[#E4DFD4] bg-white hover:border-[#9E7B3B]/60'
                      }`}
                    >
                      <div>
                        <div className="flex items-start justify-between gap-2">
                          <div className="flex items-center gap-2.5">
                            <span
                              className="h-8 w-8 rounded-lg border border-[#D8D2C5] shrink-0"
                              style={{ backgroundColor: prod.swatchHex }}
                            />
                            <div>
                              <div className="text-xs font-semibold text-[#8A6826]">
                                {prod.brand}
                                {prod.shadeCode ? ` · ${prod.shadeCode}` : ''}
                              </div>
                              <h4 className="text-sm font-semibold text-[#141518]">
                                {lang === 'hi' ? prod.collectionHi : prod.collection}
                              </h4>
                            </div>
                          </div>
                        </div>

                        <div className="mt-3 flex items-baseline justify-between rounded-lg bg-white/80 px-3 py-2 text-xs border border-[#ECE8DF]">
                          <span className="text-[#64625B]">
                            {qty.toLocaleString('en-IN')} × {formatINR(prod.unitRateINR)}
                          </span>
                          <span className="font-mono font-bold tabular-nums text-[#141518]">
                            {formatINR(totalINR)}
                          </span>
                        </div>
                      </div>

                      <div className="mt-3 flex items-center justify-between gap-2">
                        <span className="text-[11px] text-[#64625B]">
                          {lang === 'hi' ? prod.finishLabelHi : prod.finishLabel}
                        </span>
                        <button
                          type="button"
                          onClick={() => onApplyBrandProduct(prod)}
                          className={`inline-flex items-center gap-1 rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
                            isSelected
                              ? 'bg-[#9E7B3B] text-white'
                              : 'bg-[#141518] text-white hover:bg-[#9E7B3B]'
                          }`}
                        >
                          {isSelected && <Check className="h-3.5 w-3.5" />}
                          {isSelected
                            ? lang === 'hi'
                              ? 'घर में लागू'
                              : 'Applied'
                            : lang === 'hi'
                            ? 'घर में लगाएं'
                            : 'Apply to Home'}
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {guideTab === 'materials' && (
            <div className="mt-4 space-y-3">
              <div className="flex flex-wrap gap-1.5">
                {boqCategories.map((cat) => (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setSelectedBoqCategory(cat)}
                    className={`rounded-lg border px-2.5 py-1 text-[11px] font-medium transition-colors whitespace-nowrap ${
                      selectedBoqCategory === cat
                        ? 'border-[#141518] bg-[#141518] text-white'
                        : 'border-[#E4DFD4] bg-[#FAF8F3] text-[#4A4842] hover:border-[#9E7B3B]'
                    }`}
                  >
                    {cat === 'All' ? (lang === 'hi' ? 'सभी 12' : 'All 12') : cat}
                  </button>
                ))}
              </div>

              <div className="divide-y divide-[#ECE8DF] rounded-xl border border-[#ECE8DF]">
                {visibleSpecs.map((spec) => (
                  <div
                    key={spec.id}
                    className="flex flex-col justify-between gap-3 p-3.5 sm:flex-row sm:items-center"
                  >
                    <div className="min-w-0 space-y-0.5">
                      <div className="flex flex-wrap items-center gap-2">
                        <h4 className="text-sm font-semibold text-[#141518]">
                          {lang === 'hi' ? spec.nameHi : spec.name}
                        </h4>
                        <span className="text-[11px] font-medium text-[#8A6826]">
                          {spec.brandsByTier[plan.finishTier]}
                        </span>
                      </div>
                      <div className="flex flex-wrap items-center gap-2 text-xs text-[#64625B]">
                        <span>{lang === 'hi' ? spec.whereUsedHi : spec.whereUsed}</span>
                        <span aria-hidden="true">·</span>
                        <span className="inline-flex items-center gap-1 text-[#3F3D38]">
                          <ShieldCheck className="h-3 w-3 text-[#8A6826]" />
                          {lang === 'hi' ? spec.inspectionTipHi : spec.inspectionTip}
                        </span>
                      </div>
                    </div>

                    <div className="text-left sm:text-right shrink-0">
                      <div className="font-mono text-sm font-bold tabular-nums text-[#141518]">
                        {formatINR(spec.totalINR)}
                      </div>
                      <div className="font-mono text-[11px] tabular-nums text-[#64625B]">
                        {spec.quantity.toLocaleString('en-IN')} {lang === 'hi' ? spec.unitHi : spec.unit} ×{' '}
                        {formatINR(spec.unitRateINR)}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {guideTab === 'stages' && (
            <div className="mt-4 divide-y divide-[#ECE8DF] rounded-xl border border-[#ECE8DF]">
              {CONSTRUCTION_STAGES.map((st) => (
                <div key={st.stageNumber} className="p-4">
                  <div className="flex flex-wrap items-baseline justify-between gap-2">
                    <h4 className="text-sm font-semibold text-[#141518]">
                      {st.stageNumber}. {lang === 'hi' ? st.titleHi : st.title}
                    </h4>
                    <span className="font-mono text-xs font-semibold text-[#8A6826] tabular-nums">
                      {lang === 'hi' ? st.weeksLabelHi : st.weeksLabel} · {st.budgetSharePct}%
                    </span>
                  </div>
                  <div className="mt-2.5 grid grid-cols-1 gap-2 sm:grid-cols-3">
                    {(lang === 'hi' ? st.checklistHi : st.checklist).map((item) => (
                      <div key={item} className="flex items-start gap-1.5 text-xs text-[#4A4842]">
                        <ShieldCheck className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#8A6826]" />
                        <span>{item}</span>
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      <div className="text-xs text-[#64625B]">
        {lang === 'hi'
          ? 'आपके चुने हुए ब्रांड्स के अनुसार सूरत बाजार की अनुमानित कीमत।'
          : 'Live estimate calculated from your selected brands & home built-up area.'}
      </div>
    </div>
  );
};
