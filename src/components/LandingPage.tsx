import React, { useEffect, useState } from 'react';
import {
  ArrowRight,
  Check,
  ChevronDown,
  ChevronUp,
  Compass,
  Eye,
  Home,
  Layers,
  Loader2,
  MapPin,
  Minus,
  Pause,
  Play,
  Plus,
  Ruler,
  ShieldCheck,
} from 'lucide-react';
import { CONSTRUCTION_STAGES } from '../data/constructionGuide';
import { getRegionInfo, INDIAN_REGIONS, PLOT_PRESETS } from '../data/suratCatalog';
import {
  ExteriorStyle,
  FinishTier,
  HousePlan,
  KitchenLayoutType,
  Language,
  PlannerInputs,
  RoomType,
} from '../types';
import { TIER_RATES_INR } from '../utils/boqCalculator';
import { COPY } from '../utils/i18n';

interface LandingPageProps {
  lang: Language;
  onToggleLang: () => void;
  inputs: PlannerInputs;
  plan: HousePlan;
  variants: HousePlan[];
  generating: boolean;
  onUpdateInputs: (patch: Partial<PlannerInputs>) => void;
  onSelectVariant: (variant: HousePlan) => void;
  onOpenInStudio: (variant?: HousePlan) => void;
  onLaunchPreset: (presetInputs: Partial<PlannerInputs>) => void;
  onSubmitCustom: (e: React.FormEvent) => void;
  onJumpTo3DVilla: () => void;
  onJumpToInteriorTour: (roomType?: RoomType) => void;
  onJumpToMaterialGuide: () => void;
}

const HERO_VILLA_IMG = '/src/assets/images/indian_modern_villa_1797401838286.jpg';

const ROOM_MODULES: {
  id: string;
  title: string;
  titleHi: string;
  spec: string;
  specHi: string;
  image: string;
  roomType?: RoomType;
  isExterior?: boolean;
}[] = [
  {
    id: 'villa-elevation',
    title: 'Modern Villa Elevation',
    titleHi: 'मॉडर्न विला एलिवेशन',
    spec: '3D Facade & Balcony',
    specHi: '3D बाहर का लुक व बालकनी',
    image: '/src/assets/images/indian_modern_villa_1797401838286.jpg',
    isExterior: true,
  },
  {
    id: 'living-hall',
    title: 'Living Hall',
    titleHi: 'लिविंग हॉल',
    spec: 'Italian Marble · Cove LED',
    specHi: 'इटालियन मार्बल · कोव LED',
    image: '/src/assets/images/indian_living_interior_1797401837456.jpg',
    roomType: 'living',
  },
  {
    id: 'modular-kitchen',
    title: 'Modular Kitchen',
    titleHi: 'मॉड्यूलर किचन',
    spec: 'L-Shape · Quartz Top',
    specHi: 'L-शेप · क्वार्ट्ज़ टॉप',
    image: '/src/assets/images/indian_modular_kitchen_1797401838278.jpg',
    roomType: 'kitchen',
  },
  {
    id: 'master-bedroom',
    title: 'Master Bedroom',
    titleHi: 'मास्टर बेडरूम',
    spec: 'Teak Fluted · Wardrobe',
    specHi: 'वुडन पैनल · वॉर्डरोब',
    image: '/src/assets/images/indian_master_bedroom_1797413179007.jpg',
    roomType: 'bedroom',
  },
  {
    id: 'luxury-bathroom',
    title: 'Designer Bathroom',
    titleHi: 'लक्ज़री बाथरूम',
    spec: 'Jaquar · Anti-Skid Tiles',
    specHi: 'जगुआर फिटिंग · एंटी-स्किड',
    image: '/src/assets/images/indian_luxury_bathroom_1797413180314.jpg',
    roomType: 'bathroom',
  },
  {
    id: 'pooja-mandir',
    title: 'Pooja Mandir',
    titleHi: 'वास्तु पूजा घर',
    spec: 'NE Corner · Carved Teak',
    specHi: 'ईशान कोण · टीक मंदिर',
    image: '/src/assets/images/indian_pooja_mandir_1797413179511.jpg',
    roomType: 'pooja',
  },
  {
    id: 'dining-staircase',
    title: 'Dining & Staircase',
    titleHi: 'डाइनिंग व सीढ़ियां',
    spec: 'Double-Height · Glass Rail',
    specHi: 'डबल हाइट · ग्लास रेलिंग',
    image: '/src/assets/images/indian_dining_staircase_1797413181837.jpg',
    roomType: 'dining',
  },
];

const VARIANT_SUMMARIES: Record<
  HousePlan['variantKey'],
  { code: string; summary: string; summaryHi: string }
> = {
  vastu: {
    code: 'OPTION A',
    summary: 'NE Pooja · SE Kitchen · SW Master Bedroom',
    summaryHi: 'ईशान में पूजा · आग्नेय में किचन · नैऋत्य में मास्टर बेडरूम',
  },
  open: {
    code: 'OPTION B',
    summary: 'Open Living-Dining Span · Island Kitchen Flow',
    summaryHi: 'बड़ा ओपन लिविंग-डाइनिंग हॉल · मॉडर्न किचन फ्लो',
  },
  courtyard: {
    code: 'OPTION C',
    summary: 'Central Sky-Lit Shaft · Cross-Ventilated Rooms',
    summaryHi: 'बीच में खुला आंगन व रोशनी · हर कमरे में क्रॉस हवा',
  },
};

const EXTERIOR_STYLES: { value: ExteriorStyle; labelHi: string }[] = [
  { value: 'Modern Villa', labelHi: 'मॉडर्न विला' },
  { value: 'Glass & Concrete', labelHi: 'ग्लास व कंक्रीट' },
  { value: 'Tropical Courtyard', labelHi: 'आंगन व वुडन' },
];

const KITCHEN_LAYOUTS: KitchenLayoutType[] = ['L-Shape', 'Parallel', 'Island Open'];

function getCompassRotation(facing: HousePlan['facingDirection']): number {
  if (facing === 'North') return 0;
  if (facing === 'East') return -90;
  if (facing === 'South') return 180;
  return 90;
}

export const LandingPage: React.FC<LandingPageProps> = ({
  lang,
  onToggleLang,
  inputs,
  plan,
  variants,
  generating,
  onUpdateInputs,
  onSelectVariant,
  onOpenInStudio,
  onSubmitCustom,
  onJumpTo3DVilla,
  onJumpToInteriorTour,
  onJumpToMaterialGuide,
}) => {
  const t = COPY[lang];
  const [imgFailed, setImgFailed] = useState<Record<string, boolean>>({});
  const [activeStageIdx, setActiveStageIdx] = useState(0);
  const [showAdvanced, setShowAdvanced] = useState(false);
  const [previewFloor, setPreviewFloor] = useState<0 | 1>(0);
  const [marqueePaused, setMarqueePaused] = useState(false);
  const [widthDraft, setWidthDraft] = useState(String(inputs.plotWidthFt));
  const [depthDraft, setDepthDraft] = useState(String(inputs.plotDepthFt));

  useEffect(() => {
    setWidthDraft(String(inputs.plotWidthFt));
  }, [inputs.plotWidthFt]);

  useEffect(() => {
    setDepthDraft(String(inputs.plotDepthFt));
  }, [inputs.plotDepthFt]);

  const activeStage = CONSTRUCTION_STAGES[activeStageIdx] ?? CONSTRUCTION_STAGES[0];
  const region = getRegionInfo(plan.city);
  const activePreviewFloor: 0 | 1 = plan.floors === 2 && previewFloor === 1 ? 1 : 0;
  const plotAreaSqFt = plan.plotWidthFt * plan.plotDepthFt;
  const plotVaar = Math.round(plotAreaSqFt / 9);

  const scrollToConfigurator = () => {
    const el = document.getElementById('custom-plot-builder');
    if (el) el.scrollIntoView({ behavior: 'smooth' });
  };

  return (
    <div className="space-y-10 pb-8">
      {/* 1. CLEAN ARCHITECTURAL HERO */}
      <section className="overflow-hidden rounded-2xl border border-[#2A2C32] bg-[#121316] text-[#F7F5F0]">
        <div className="grid grid-cols-1 items-stretch lg:grid-cols-12">
          <div className="flex flex-col justify-between p-8 md:p-12 lg:col-span-5">
            <div className="flex items-center justify-between gap-3">
              <span className="text-xs font-medium text-[#D4AF6A]">
                {plan.city} · {lang === 'hi' ? 'होम आर्किटेक्चर' : 'Residential Architecture'}
              </span>
              <button
                type="button"
                onClick={onToggleLang}
                className="text-xs font-medium text-[#C7C4BC] underline underline-offset-4 hover:text-white transition-colors whitespace-nowrap"
              >
                {lang === 'hi' ? 'English' : 'हिंदी'}
              </button>
            </div>

            <div className="my-8">
              <h1 className="font-editorial text-4xl font-semibold leading-[1.08] tracking-tight text-white md:text-[3.1rem] [text-wrap:balance]">
                {t.heroTitle}
              </h1>
              <p className="mt-4 max-w-sm text-sm leading-relaxed text-[#C7C4BC]">
                {t.heroSubtitle}
              </p>

              <div className="mt-7 flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  onClick={scrollToConfigurator}
                  className="inline-flex items-center gap-2 rounded-xl bg-[#B68D40] px-5 py-3 text-sm font-semibold text-[#121316] hover:bg-[#C99F50] transition-colors whitespace-nowrap shrink-0"
                >
                  <Ruler className="h-4 w-4" />
                  {lang === 'hi' ? 'शुरू करें' : 'Start Designing'}
                </button>

                <button
                  type="button"
                  onClick={onJumpTo3DVilla}
                  className="inline-flex items-center gap-2 rounded-xl border border-white/20 bg-white/5 px-4 py-3 text-sm font-medium text-white hover:bg-white/10 transition-colors whitespace-nowrap shrink-0"
                >
                  <Eye className="h-4 w-4 text-[#D4AF6A]" />
                  {lang === 'hi' ? '3D देखें' : '3D Villa'}
                </button>
              </div>
            </div>

            <div className="text-xs text-[#8C8980]">
              {lang === 'hi' ? '2D नक्शा · 3D रूम टूर · सटीक मटेरियल रेट' : '2D Blueprint · 3D Rooms · Material Rates'}
            </div>
          </div>

          <div className="relative min-h-[340px] lg:col-span-7 lg:min-h-[460px]">
            {!imgFailed.hero ? (
              <img
                src={HERO_VILLA_IMG}
                alt="Modern Indian architectural villa"
                referrerPolicy="no-referrer"
                onError={() => setImgFailed((prev) => ({ ...prev, hero: true }))}
                className="h-full w-full object-cover"
              />
            ) : (
              <div className="flex h-full min-h-[340px] items-center justify-center bg-[#1D1F24] p-10">
                <Home className="h-12 w-12 text-[#B68D40]" />
              </div>
            )}
            <div className="absolute inset-x-0 bottom-0 flex items-center justify-between gap-4 bg-gradient-to-t from-black/75 via-black/25 to-transparent p-6 text-white">
              <span className="font-mono text-xs text-[#E5DFD3] tabular-nums">
                {plan.exteriorStyle} · {plan.plotWidthFt}×{plan.plotDepthFt} ft
              </span>
              <button
                type="button"
                onClick={() => onJumpToInteriorTour('living')}
                className="inline-flex items-center gap-1.5 rounded-lg bg-white px-3.5 py-2 text-xs font-semibold text-[#121316] hover:bg-[#F7F5F0] transition-colors whitespace-nowrap shrink-0"
              >
                {lang === 'hi' ? 'रूम टूर' : 'Tour Rooms'}
                <ArrowRight className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* 2. ARCHITECTURAL PLOT & LAYOUT STUDIO WORKBENCH */}
      <section
        id="custom-plot-builder"
        className="overflow-hidden rounded-2xl border border-[#DDD7CA] bg-white"
      >
        {/* Studio Workbench Header Bar */}
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#ECE8DF] bg-[#FAF8F3] px-6 py-4 md:px-8">
          <div className="space-y-0.5">
            <div className="text-xs font-medium text-[#8A6826]">
              {lang === 'hi' ? 'प्लॉट और लेआउट स्टूडियो' : 'Interactive Plot & Layout Studio'}
            </div>
            <h2 className="font-editorial text-2xl font-bold tracking-tight text-[#141518]">
              {lang === 'hi'
                ? 'अपना प्लॉट साइज़ डालें, लाइव 2D वास्तु प्लान देखें'
                : 'Configure Plot Size, Facing & Layout'}
            </h2>
          </div>

          <div className="flex flex-wrap items-center gap-6 text-xs">
            <div>
              <div className="text-[11px] text-[#64625B]">
                {lang === 'hi' ? 'प्लॉट क्षेत्र' : 'Plot Area'}
              </div>
              <div className="font-mono text-sm font-bold tabular-nums text-[#141518]">
                {plotAreaSqFt} sq.ft. · {plotVaar} {lang === 'hi' ? region.landUnitHi : region.landUnit}
              </div>
            </div>
            <div>
              <div className="text-[11px] text-[#64625B]">
                {lang === 'hi' ? 'कुल बिल्ट-अप' : 'Built-Up'}
              </div>
              <div className="font-mono text-sm font-bold tabular-nums text-[#141518]">
                {plan.totalBuiltUpSqFt} sq.ft.
              </div>
            </div>
            <div>
              <div className="text-[11px] text-[#64625B]">
                {lang === 'hi' ? 'अनुमानित बजट' : 'Est. Turnkey'}
              </div>
              <div className="font-mono text-sm font-bold tabular-nums text-[#8A6826]">
                ₹{plan.estimatedCostLakhs.toFixed(1)} {lang === 'hi' ? 'लाख' : 'Lakhs'}
              </div>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 items-stretch lg:grid-cols-12">
          {/* LEFT: SPECIFICATION & DIMENSIONS PANEL */}
          <form
            onSubmit={onSubmitCustom}
            className="flex flex-col justify-between space-y-5 border-b border-[#ECE8DF] p-6 md:p-7 lg:col-span-5 lg:border-b-0 lg:border-r"
          >
            <div className="space-y-5">
              {/* City & Road Facing */}
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="flex items-center gap-1 text-xs font-semibold text-[#141518]">
                    <MapPin className="h-3.5 w-3.5 text-[#8A6826]" />
                    {lang === 'hi' ? 'शहर / लोकल रेट' : 'City & Authority'}
                  </label>
                  <select
                    aria-label="City region"
                    value={inputs.city}
                    onChange={(e) => onUpdateInputs({ city: e.target.value })}
                    className="mt-1.5 w-full rounded-lg border border-[#D8D2C5] bg-white px-3 py-2 text-xs font-medium text-[#141518] focus:border-[#9E7B3B] focus:outline-none"
                  >
                    {INDIAN_REGIONS.map((reg) => (
                      <option key={reg.city} value={reg.city}>
                        {lang === 'hi' ? `${reg.cityHi} (${reg.authority})` : `${reg.city} · ${reg.authority}`}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="flex items-center gap-1 text-xs font-semibold text-[#141518]">
                    <Compass className="h-3.5 w-3.5 text-[#8A6826]" />
                    {lang === 'hi' ? 'रोड की दिशा (वास्तु)' : 'Road Facing (Vastu)'}
                  </label>
                  <div className="mt-1.5 grid grid-cols-4 gap-1 rounded-lg bg-[#F3EFE6] p-1">
                    {(['East', 'North', 'West', 'South'] as const).map((dir) => (
                      <button
                        key={dir}
                        type="button"
                        onClick={() => onUpdateInputs({ facingDirection: dir })}
                        className={`rounded-md py-1.5 text-[11px] font-semibold transition-colors whitespace-nowrap ${
                          inputs.facingDirection === dir
                            ? 'bg-[#141518] text-white'
                            : 'text-[#4A4842] hover:text-[#141518]'
                        }`}
                      >
                        {dir[0]}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              {/* Quick Indian Plot Presets */}
              <div>
                <div className="flex items-center justify-between text-xs font-semibold text-[#141518]">
                  <span>{lang === 'hi' ? 'स्टैंडर्ड प्लॉट साइज़' : 'Quick Plot Presets'}</span>
                  <span className="font-normal text-[11px] text-[#64625B]">
                    {lang === 'hi' ? `${region.landUnitHi} में` : `in ${region.landUnit}`}
                  </span>
                </div>
                <div className="mt-2 grid grid-cols-3 gap-2">
                  {PLOT_PRESETS.map((preset) => {
                    const pw = preset.inputs.plotWidthFt ?? 25;
                    const pd = preset.inputs.plotDepthFt ?? 40;
                    const vaar = Math.round((pw * pd) / 9);
                    const active =
                      inputs.plotWidthFt === pw &&
                      inputs.plotDepthFt === pd &&
                      inputs.floors === preset.inputs.floors;
                    return (
                      <button
                        key={preset.label}
                        type="button"
                        onClick={() => onUpdateInputs(preset.inputs)}
                        className={`rounded-lg border px-3 py-2 text-left transition-colors ${
                          active
                            ? 'border-[#9E7B3B] bg-[#FAF5EB] text-[#141518]'
                            : 'border-[#E4DFD4] bg-white text-[#4A4842] hover:border-[#9E7B3B]/60'
                        }`}
                      >
                        <div className="font-mono text-xs font-bold tabular-nums text-[#141518]">
                          {pw}×{pd} ft
                        </div>
                        <div className="mt-0.5 font-mono text-[10px] tabular-nums text-[#64625B]">
                          {vaar} {lang === 'hi' ? region.landUnitHi : region.landUnit} · {preset.inputs.bedrooms}BHK
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Width, Length, Finish Grade */}
              <div className="grid grid-cols-3 gap-2.5 border-t border-[#ECE8DF] pt-4">
                <div>
                  <label className="block text-[11px] font-semibold text-[#4A4842]">
                    {t.widthLabel}
                  </label>
                  <input
                    type="number"
                    min={16}
                    max={70}
                    value={widthDraft}
                    onChange={(e) => {
                      const val = e.target.value;
                      setWidthDraft(val);
                      const num = Number(val);
                      if (Number.isFinite(num) && num >= 16 && num <= 70) {
                        onUpdateInputs({ plotWidthFt: Math.round(num) });
                      }
                    }}
                    onBlur={() => {
                      const num = Math.max(16, Math.min(70, Math.round(Number(widthDraft) || inputs.plotWidthFt)));
                      setWidthDraft(String(num));
                      if (num !== inputs.plotWidthFt) onUpdateInputs({ plotWidthFt: num });
                    }}
                    className="mt-1 w-full rounded-lg border border-[#D8D2C5] bg-[#FAF8F3] px-2.5 py-2 font-mono text-sm font-semibold tabular-nums text-[#141518] focus:border-[#9E7B3B] focus:bg-white focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-[#4A4842]">
                    {t.depthLabel}
                  </label>
                  <input
                    type="number"
                    min={24}
                    max={95}
                    value={depthDraft}
                    onChange={(e) => {
                      const val = e.target.value;
                      setDepthDraft(val);
                      const num = Number(val);
                      if (Number.isFinite(num) && num >= 24 && num <= 95) {
                        onUpdateInputs({ plotDepthFt: Math.round(num) });
                      }
                    }}
                    onBlur={() => {
                      const num = Math.max(24, Math.min(95, Math.round(Number(depthDraft) || inputs.plotDepthFt)));
                      setDepthDraft(String(num));
                      if (num !== inputs.plotDepthFt) onUpdateInputs({ plotDepthFt: num });
                    }}
                    className="mt-1 w-full rounded-lg border border-[#D8D2C5] bg-[#FAF8F3] px-2.5 py-2 font-mono text-sm font-semibold tabular-nums text-[#141518] focus:border-[#9E7B3B] focus:bg-white focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-[#4A4842]">
                    {lang === 'hi' ? 'क्वालिटी ग्रेड' : 'Build Grade'}
                  </label>
                  <select
                    value={inputs.finishTier}
                    onChange={(e) => onUpdateInputs({ finishTier: e.target.value as FinishTier })}
                    className="mt-1 w-full rounded-lg border border-[#D8D2C5] bg-white px-2 py-2 text-xs font-medium text-[#141518] focus:border-[#9E7B3B] focus:outline-none"
                  >
                    {(['Economy', 'Standard', 'Premium'] as const).map((tier) => (
                      <option key={tier} value={tier}>
                        {tier} (₹{TIER_RATES_INR[tier].civilPerSqFt})
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Bedrooms + Floors + Parking/Pooja */}
              <div className="grid grid-cols-2 gap-2.5">
                <div className="flex items-center justify-between rounded-lg border border-[#E4DFD4] bg-[#FAF8F3] px-3 py-2">
                  <div>
                    <div className="text-[10px] text-[#64625B]">{t.bedroomsLabel}</div>
                    <div className="font-mono text-xs font-bold tabular-nums text-[#141518]">
                      {inputs.bedrooms} BHK
                    </div>
                  </div>
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      aria-label="Decrease bedrooms"
                      onClick={() => onUpdateInputs({ bedrooms: Math.max(1, inputs.bedrooms - 1) })}
                      className="rounded border border-[#D8D2C5] bg-white p-1 text-[#141518] hover:border-[#9E7B3B]"
                    >
                      <Minus className="h-3 w-3" />
                    </button>
                    <button
                      type="button"
                      aria-label="Increase bedrooms"
                      onClick={() => onUpdateInputs({ bedrooms: Math.min(5, inputs.bedrooms + 1) })}
                      className="rounded border border-[#D8D2C5] bg-white p-1 text-[#141518] hover:border-[#9E7B3B]"
                    >
                      <Plus className="h-3 w-3" />
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-1 rounded-lg bg-[#F3EFE6] p-1">
                  {([1, 2] as const).map((fl) => (
                    <button
                      key={fl}
                      type="button"
                      onClick={() => onUpdateInputs({ floors: fl })}
                      className={`rounded-md py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
                        inputs.floors === fl
                          ? 'bg-[#141518] text-white'
                          : 'text-[#4A4842] hover:text-[#141518]'
                      }`}
                    >
                      {fl === 1 ? t.floor1 : t.floor2}
                    </button>
                  ))}
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => onUpdateInputs({ hasParking: !inputs.hasParking })}
                    className={`inline-flex items-center gap-1 rounded-lg border px-3 py-1.5 text-xs font-medium whitespace-nowrap ${
                      inputs.hasParking
                        ? 'border-[#9E7B3B] bg-[#FAF5EB] text-[#141518]'
                        : 'border-[#E4DFD4] bg-white text-[#64625B]'
                    }`}
                  >
                    {inputs.hasParking && <Check className="h-3 w-3 text-[#8A6826]" />}
                    {t.parkingLabel}
                  </button>
                  <button
                    type="button"
                    onClick={() => onUpdateInputs({ hasPooja: !inputs.hasPooja })}
                    className={`inline-flex items-center gap-1 rounded-lg border px-3 py-1.5 text-xs font-medium whitespace-nowrap ${
                      inputs.hasPooja
                        ? 'border-[#9E7B3B] bg-[#FAF5EB] text-[#141518]'
                        : 'border-[#E4DFD4] bg-white text-[#64625B]'
                    }`}
                  >
                    {inputs.hasPooja && <Check className="h-3 w-3 text-[#8A6826]" />}
                    {t.poojaLabel}
                  </button>
                </div>

                <button
                  type="button"
                  onClick={() => setShowAdvanced((v) => !v)}
                  className="inline-flex items-center gap-1 text-xs font-medium text-[#64625B] hover:text-[#141518] whitespace-nowrap"
                >
                  {showAdvanced ? (
                    <ChevronUp className="h-3.5 w-3.5" />
                  ) : (
                    <ChevronDown className="h-3.5 w-3.5" />
                  )}
                  {lang === 'hi' ? 'एलिवेशन व किचन' : 'Style & Brief'}
                </button>
              </div>

              {showAdvanced && (
                <div className="space-y-2.5 border-t border-[#ECE8DF] pt-3">
                  <div className="grid grid-cols-2 gap-2">
                    <select
                      aria-label="Exterior style"
                      value={inputs.exteriorStyle}
                      onChange={(e) =>
                        onUpdateInputs({ exteriorStyle: e.target.value as ExteriorStyle })
                      }
                      className="rounded-lg border border-[#D8D2C5] bg-white px-2.5 py-2 text-xs text-[#141518]"
                    >
                      {EXTERIOR_STYLES.map((st) => (
                        <option key={st.value} value={st.value}>
                          {lang === 'hi' ? st.labelHi : st.value}
                        </option>
                      ))}
                    </select>
                    <select
                      aria-label="Kitchen layout"
                      value={inputs.kitchenLayout}
                      onChange={(e) =>
                        onUpdateInputs({ kitchenLayout: e.target.value as KitchenLayoutType })
                      }
                      className="rounded-lg border border-[#D8D2C5] bg-white px-2.5 py-2 text-xs text-[#141518]"
                    >
                      {KITCHEN_LAYOUTS.map((k) => (
                        <option key={k} value={k}>
                          {k} Kitchen
                        </option>
                      ))}
                    </select>
                  </div>
                  <input
                    type="text"
                    value={inputs.prompt}
                    onChange={(e) => onUpdateInputs({ prompt: e.target.value })}
                    placeholder={t.promptPlaceholder}
                    className="w-full rounded-lg border border-[#D8D2C5] px-3 py-2 text-xs text-[#141518] focus:border-[#9E7B3B] focus:outline-none"
                  />
                </div>
              )}
            </div>

            <div className="pt-2">
              <button
                type="submit"
                disabled={generating}
                className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[#121316] px-6 py-3 text-sm font-semibold text-white hover:bg-[#9E7B3B] disabled:opacity-60 transition-colors whitespace-nowrap"
              >
                {generating ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Ruler className="h-4 w-4 text-[#D4AF6A]" />
                )}
                {generating
                  ? t.generatingBtn
                  : lang === 'hi'
                  ? 'इंटरैक्टिव स्टूडियो में खोलें'
                  : 'Open in Architectural Studio'}
              </button>
            </div>
          </form>

          {/* RIGHT: LIVE ARCHITECTURAL CAD DRAFTING SHEET */}
          <div className="flex flex-col justify-between bg-[#F7F5F0] p-5 md:p-6 lg:col-span-7">
            {/* Sheet Controls: Layout Presets + Floor Toggle */}
            <div className="flex flex-wrap items-center justify-between gap-2 pb-4">
              <div className="flex items-center gap-1 rounded-lg bg-[#E9E4D8] p-1">
                {variants.map((variant) => {
                  const active = variant.variantKey === plan.variantKey;
                  return (
                    <button
                      key={variant.variantKey}
                      type="button"
                      onClick={() => onSelectVariant(variant)}
                      className={`rounded-md px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                        active
                          ? 'bg-[#141518] text-white'
                          : 'text-[#4A4842] hover:text-[#141518]'
                      }`}
                    >
                      {lang === 'hi' ? variant.variantLabelHi : variant.variantLabel}
                    </button>
                  );
                })}
              </div>

              {plan.floors === 2 && (
                <div className="flex items-center gap-1 rounded-lg border border-[#D8D2C5] bg-white p-0.5">
                  {([0, 1] as const).map((fl) => (
                    <button
                      key={fl}
                      type="button"
                      onClick={() => setPreviewFloor(fl)}
                      className={`rounded-md px-2.5 py-1 text-xs font-semibold transition-colors whitespace-nowrap ${
                        activePreviewFloor === fl
                          ? 'bg-[#9E7B3B] text-white'
                          : 'text-[#4A4842] hover:text-[#141518]'
                      }`}
                    >
                      {fl === 0
                        ? lang === 'hi'
                          ? 'ग्राउंड'
                          : 'Ground'
                        : lang === 'hi'
                        ? 'फर्स्ट'
                        : '1st Floor'}
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* CAD Sheet Canvas */}
            <div className="blueprint-grid relative flex-1 overflow-hidden rounded-xl border border-[#D4CEC0] p-4 shadow-sm">
              {/* Directional Compass Rose */}
              <div
                title={`Road Facing: ${plan.facingDirection}`}
                className="absolute right-4 top-4 z-10 flex h-12 w-12 items-center justify-center rounded-full border border-[#D8D2C5] bg-white/95 shadow-xs"
              >
                <div
                  className="relative flex h-9 w-9 items-center justify-center transition-transform duration-300"
                  style={{ transform: `rotate(${getCompassRotation(plan.facingDirection)}deg)` }}
                >
                  <span className="absolute -top-1 text-[9px] font-bold text-[#B91C1C]">N</span>
                  <span className="absolute -bottom-1 text-[8px] font-semibold text-[#64625B]">S</span>
                  <span className="absolute -right-1 text-[8px] font-semibold text-[#64625B]">E</span>
                  <span className="absolute -left-1 text-[8px] font-semibold text-[#64625B]">W</span>
                  <svg viewBox="0 0 24 24" className="h-4 w-4">
                    <polygon points="12,2 15,12 12,10 9,12" fill="#B91C1C" />
                    <polygon points="12,22 15,12 12,14 9,12" fill="#64748B" />
                  </svg>
                </div>
              </div>

              {(() => {
                const S = 14;
                const padX = 28;
                const padTop = 36;
                const padBottom = 28;
                const plotW = plan.plotWidthFt * S;
                const plotD = plan.plotDepthFt * S;
                const vw = plotW + padX * 2;
                const vh = plotD + padTop + padBottom;
                const floorRooms = plan.rooms.filter((r) => r.floor === activePreviewFloor);
                const floorDoors = (plan.doors ?? []).filter(
                  (d) => d.floor === activePreviewFloor
                );
                const floorWindows = (plan.windows ?? []).filter(
                  (w) => w.floor === activePreviewFloor
                );
                const floorFurn = (plan.furniture ?? []).filter(
                  (f) => f.floor === activePreviewFloor
                );

                return (
                  <svg
                    viewBox={`0 0 ${vw} ${vh}`}
                    className="mx-auto max-h-[370px] w-full select-none"
                    role="img"
                    aria-label={`${plan.plotWidthFt} by ${plan.plotDepthFt} feet floor plan`}
                  >
                    {/* Road Entry Strip at Top */}
                    <rect
                      x={padX}
                      y={6}
                      width={plotW}
                      height={18}
                      rx={3}
                      fill="#E5E1D8"
                    />
                    <text
                      x={padX + plotW / 2}
                      y={18}
                      textAnchor="middle"
                      fontSize="9"
                      fontWeight="700"
                      letterSpacing="0.8"
                      fill="#4A4842"
                    >
                      ENTRY · {plan.facingDirection.toUpperCase()} ROAD ({plan.plotWidthFt}&apos;)
                    </text>

                    {/* Outer Plot Setback */}
                    <rect
                      x={padX}
                      y={padTop}
                      width={plotW}
                      height={plotD}
                      fill="#EEF2EA"
                      stroke="#78716C"
                      strokeWidth={1.5}
                      strokeDasharray="5 3"
                    />

                    {/* Right Side Depth Dimension Line */}
                    <line
                      x1={padX + plotW + 12}
                      y1={padTop}
                      x2={padX + plotW + 12}
                      y2={padTop + plotD}
                      stroke="#8A6826"
                      strokeWidth={1}
                    />
                    <text
                      x={padX + plotW + 16}
                      y={padTop + plotD / 2}
                      textAnchor="middle"
                      fontSize="9"
                      fontWeight="600"
                      fill="#8A6826"
                      transform={`rotate(-90 ${padX + plotW + 16} ${padTop + plotD / 2})`}
                    >
                      {plan.plotDepthFt}&apos; DEPTH
                    </text>

                    {/* Rooms */}
                    {floorRooms.map((r) => {
                      const rx = padX + r.xFt * S;
                      const ry = padTop + r.yFt * S;
                      const rw = r.widthFt * S;
                      const rd = r.depthFt * S;
                      const label = lang === 'hi' ? r.nameHi : r.name;
                      const showDim = rw > 54 && rd > 42;
                      return (
                        <g key={r.id}>
                          <rect
                            x={rx}
                            y={ry}
                            width={rw}
                            height={rd}
                            fill={r.wallColor}
                            stroke="#141518"
                            strokeWidth={2.6}
                          />
                          <rect
                            x={rx + 2.5}
                            y={ry + 2.5}
                            width={Math.max(0, rw - 5)}
                            height={Math.max(0, rd - 5)}
                            fill="none"
                            stroke="#141518"
                            strokeOpacity={0.14}
                            strokeWidth={0.8}
                          />
                          <text
                            x={rx + rw / 2}
                            y={ry + rd / 2 - (showDim ? 3 : 0)}
                            textAnchor="middle"
                            fontSize={rw < 64 ? '7.5' : '9'}
                            fontWeight="700"
                            fill="#141518"
                          >
                            {label.length > 14 ? label.split(' ')[0] : label}
                          </text>
                          {showDim && (
                            <text
                              x={rx + rw / 2}
                              y={ry + rd / 2 + 9}
                              textAnchor="middle"
                              fontSize="7.5"
                              fontWeight="600"
                              fill="#57534E"
                            >
                              {r.widthFt}&apos;×{r.depthFt}&apos;
                            </text>
                          )}
                        </g>
                      );
                    })}

                    {/* Subtle Furniture Footprints */}
                    {floorFurn.map((f) => {
                      const fx = padX + f.xFt * S;
                      const fy = padTop + f.yFt * S;
                      const fw = f.widthFt * S;
                      const fd = f.depthFt * S;
                      const cx = fx + fw / 2;
                      const cy = fy + fd / 2;
                      return (
                        <g
                          key={f.id}
                          transform={`rotate(${f.rotationDeg} ${cx} ${cy})`}
                          opacity={0.55}
                        >
                          <rect
                            x={fx}
                            y={fy}
                            width={fw}
                            height={fd}
                            rx={f.kind === 'car' ? 6 : 2}
                            fill={
                              f.kind === 'plant'
                                ? '#BBF7D0'
                                : f.kind === 'car'
                                ? '#CBD5E1'
                                : '#D6CFC2'
                            }
                            stroke="#475569"
                            strokeWidth={0.8}
                          />
                        </g>
                      );
                    })}

                    {/* Staircase Treads */}
                    {plan.staircase && (
                      <g>
                        <rect
                          x={padX + plan.staircase.xFt * S}
                          y={padTop + plan.staircase.yFt * S}
                          width={plan.staircase.widthFt * S}
                          height={plan.staircase.depthFt * S}
                          fill="#F5EFE4"
                          stroke="#141518"
                          strokeWidth={1.4}
                        />
                        {Array.from({ length: 7 }).map((_, idx) => {
                          const stepY =
                            padTop +
                            plan.staircase!.yFt * S +
                            ((idx + 1) / 8) * (plan.staircase!.depthFt * S);
                          return (
                            <line
                              key={idx}
                              x1={padX + plan.staircase!.xFt * S}
                              y1={stepY}
                              x2={padX + (plan.staircase!.xFt + plan.staircase!.widthFt) * S}
                              y2={stepY}
                              stroke="#64625B"
                              strokeWidth={0.8}
                            />
                          );
                        })}
                      </g>
                    )}

                    {/* Windows */}
                    {floorWindows.map((w) => {
                      const wx = padX + w.xFt * S;
                      const wy = padTop + w.yFt * S;
                      const ww = w.widthFt * S;
                      return w.orientation === 'h' ? (
                        <g key={w.id}>
                          <line
                            x1={wx - ww / 2}
                            y1={wy}
                            x2={wx + ww / 2}
                            y2={wy}
                            stroke="#FFFFFF"
                            strokeWidth={4}
                          />
                          <line
                            x1={wx - ww / 2}
                            y1={wy - 1}
                            x2={wx + ww / 2}
                            y2={wy - 1}
                            stroke="#0284C7"
                            strokeWidth={1.3}
                          />
                          <line
                            x1={wx - ww / 2}
                            y1={wy + 1}
                            x2={wx + ww / 2}
                            y2={wy + 1}
                            stroke="#0284C7"
                            strokeWidth={1.3}
                          />
                        </g>
                      ) : (
                        <g key={w.id}>
                          <line
                            x1={wx}
                            y1={wy - ww / 2}
                            x2={wx}
                            y2={wy + ww / 2}
                            stroke="#FFFFFF"
                            strokeWidth={4}
                          />
                          <line
                            x1={wx - 1}
                            y1={wy - ww / 2}
                            x2={wx - 1}
                            y2={wy + ww / 2}
                            stroke="#0284C7"
                            strokeWidth={1.3}
                          />
                          <line
                            x1={wx + 1}
                            y1={wy - ww / 2}
                            x2={wx + 1}
                            y2={wy + ww / 2}
                            stroke="#0284C7"
                            strokeWidth={1.3}
                          />
                        </g>
                      );
                    })}

                    {/* Doors with Swing Arcs */}
                    {floorDoors.map((d) => {
                      const dx = padX + d.xFt * S;
                      const dy = padTop + d.yFt * S;
                      const dw = d.widthFt * S;
                      if (d.orientation === 'h') {
                        const x0 = dx - dw / 2;
                        return (
                          <g key={d.id}>
                            <line
                              x1={x0}
                              y1={dy}
                              x2={x0 + dw}
                              y2={dy}
                              stroke="#FFFFFF"
                              strokeWidth={4}
                            />
                            <line
                              x1={x0}
                              y1={dy}
                              x2={x0}
                              y2={dy + dw}
                              stroke="#9E7B3B"
                              strokeWidth={1.4}
                            />
                            <path
                              d={`M ${x0 + dw} ${dy} A ${dw} ${dw} 0 0 1 ${x0} ${dy + dw}`}
                              fill="none"
                              stroke="#9E7B3B"
                              strokeWidth={0.9}
                              strokeDasharray="2.5 2"
                            />
                          </g>
                        );
                      }
                      const y0 = dy - dw / 2;
                      return (
                        <g key={d.id}>
                          <line
                            x1={dx}
                            y1={y0}
                            x2={dx}
                            y2={y0 + dw}
                            stroke="#FFFFFF"
                            strokeWidth={4}
                          />
                          <line
                            x1={dx}
                            y1={y0}
                            x2={dx + dw}
                            y2={y0}
                            stroke="#9E7B3B"
                            strokeWidth={1.4}
                          />
                          <path
                            d={`M ${dx} ${y0 + dw} A ${dw} ${dw} 0 0 0 ${dx + dw} ${y0}`}
                            fill="none"
                            stroke="#9E7B3B"
                            strokeWidth={0.9}
                            strokeDasharray="2.5 2"
                          />
                        </g>
                      );
                    })}
                  </svg>
                );
              })()}
            </div>

            {/* Bottom Sheet Title Block */}
            <div className="mt-3 flex flex-wrap items-center justify-between gap-3 text-xs text-[#4A4842]">
              <div className="font-mono text-[11px] tabular-nums">
                {plan.projectTitle} · {region.authority} · {plan.exteriorStyle}
              </div>
              <button
                type="button"
                onClick={onJumpTo3DVilla}
                className="inline-flex items-center gap-1 font-semibold text-[#8A6826] hover:text-[#141518] transition-colors whitespace-nowrap"
              >
                <Eye className="h-3.5 w-3.5" />
                {lang === 'hi' ? '3D एलिवेशन देखें' : 'Inspect 3D Villa'}
                <ArrowRight className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        </div>

        {/* ARCHITECTURAL OPTION A / B / C COMPARISON DECK */}
        <div className="border-t border-[#ECE8DF] bg-[#FAF8F3] p-6 md:px-8">
          <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
            <div>
              <div className="text-xs font-medium text-[#8A6826]">
                {lang === 'hi' ? '3 आर्किटेक्चरल प्लान विकल्प' : 'Architectural Layout Options'}
              </div>
              <h3 className="font-editorial text-xl font-bold text-[#141518]">
                {lang === 'hi'
                  ? 'ऑप्शन A · ऑप्शन B · ऑप्शन C — अपनी पसंद चुनें'
                  : 'Compare Option A · Option B · Option C Blueprints'}
              </h3>
            </div>
            <div className="font-mono text-xs tabular-nums text-[#64625B]">
              {plan.plotWidthFt}×{plan.plotDepthFt} ft · {plan.facingDirection}{' '}
              {lang === 'hi' ? 'मुखी' : 'Facing'} · {plan.city}
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
            {variants.map((variant, idx) => {
              const active = variant.variantKey === plan.variantKey;
              const letter = ['A', 'B', 'C'][idx] ?? 'A';
              const meta = VARIANT_SUMMARIES[variant.variantKey] ?? {
                code: `OPTION ${letter}`,
                summary: variant.vastuNote,
                summaryHi: variant.vastuNote,
              };
              const groundRooms = variant.rooms.filter((r) => r.floor === 0);
              const groundDoors = (variant.doors ?? []).filter((d) => d.floor === 0);
              const S = 10;
              const pad = 10;
              const vw = variant.plotWidthFt * S + pad * 2;
              const vh = variant.plotDepthFt * S + pad * 2;

              return (
                <div
                  key={variant.variantKey}
                  className={`group flex flex-col justify-between rounded-xl border bg-white p-4 transition-all ${
                    active
                      ? 'border-[#9E7B3B] ring-1 ring-[#9E7B3B] shadow-sm'
                      : 'border-[#E4DFD4] hover:border-[#9E7B3B]/70'
                  }`}
                >
                  <div>
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="font-mono text-[11px] font-bold tracking-wide text-[#8A6826]">
                          {meta.code}
                        </div>
                        <div className="mt-0.5 text-sm font-bold text-[#141518]">
                          {lang === 'hi' ? variant.variantLabelHi : variant.variantLabel}
                        </div>
                      </div>
                      <div className="text-right">
                        <div className="font-mono text-sm font-bold tabular-nums text-[#141518]">
                          ₹{variant.estimatedCostLakhs.toFixed(1)}L
                        </div>
                        <div className="font-mono text-[11px] tabular-nums text-[#64625B]">
                          {variant.totalBuiltUpSqFt} sq.ft.
                        </div>
                      </div>
                    </div>

                    {/* Clean Architectural CAD Thumbnail */}
                    <button
                      type="button"
                      onClick={() => onSelectVariant(variant)}
                      className="blueprint-grid mt-3 block w-full overflow-hidden rounded-lg border border-[#DDD7CA] p-2.5 text-left transition-colors hover:border-[#9E7B3B]"
                    >
                      <svg viewBox={`0 0 ${vw} ${vh}`} className="mx-auto h-40 w-full select-none">
                        <rect
                          x={pad}
                          y={pad}
                          width={variant.plotWidthFt * S}
                          height={variant.plotDepthFt * S}
                          fill="#F0EFE9"
                          stroke="#A8A29E"
                          strokeWidth={1}
                          strokeDasharray="3 2"
                        />
                        {groundRooms.map((r) => {
                          const rx = pad + r.xFt * S;
                          const ry = pad + r.yFt * S;
                          const rw = r.widthFt * S;
                          const rd = r.depthFt * S;
                          const rName = lang === 'hi' ? r.nameHi : r.name;
                          return (
                            <g key={r.id}>
                              <rect
                                x={rx}
                                y={ry}
                                width={rw}
                                height={rd}
                                fill={r.wallColor}
                                stroke="#141518"
                                strokeWidth={1.8}
                              />
                              {rw > 34 && rd > 22 && (
                                <text
                                  x={rx + rw / 2}
                                  y={ry + rd / 2 + 2.5}
                                  textAnchor="middle"
                                  fontSize="6.5"
                                  fontWeight="700"
                                  fill="#141518"
                                >
                                  {rName.split(' ')[0]}
                                </text>
                              )}
                            </g>
                          );
                        })}
                        {groundDoors.map((d) => {
                          const dx = pad + d.xFt * S;
                          const dy = pad + d.yFt * S;
                          const dw = d.widthFt * S;
                          return d.orientation === 'h' ? (
                            <line
                              key={d.id}
                              x1={dx - dw / 2}
                              y1={dy}
                              x2={dx + dw / 2}
                              y2={dy}
                              stroke="#9E7B3B"
                              strokeWidth={2.5}
                            />
                          ) : (
                            <line
                              key={d.id}
                              x1={dx}
                              y1={dy - dw / 2}
                              x2={dx}
                              y2={dy + dw / 2}
                              stroke="#9E7B3B"
                              strokeWidth={2.5}
                            />
                          );
                        })}
                      </svg>
                    </button>

                    <p className="mt-2.5 text-xs text-[#4A4842] leading-snug">
                      {lang === 'hi' ? meta.summaryHi : meta.summary}
                    </p>
                  </div>

                  <div className="mt-3.5 flex items-center gap-2 border-t border-[#ECE8DF] pt-3">
                    <button
                      type="button"
                      onClick={() => onSelectVariant(variant)}
                      className={`flex-1 rounded-lg border px-3 py-2 text-xs font-semibold transition-colors whitespace-nowrap ${
                        active
                          ? 'border-[#9E7B3B] bg-[#FAF5EB] text-[#8A6826]'
                          : 'border-[#D8D2C5] bg-white text-[#141518] hover:border-[#9E7B3B]'
                      }`}
                    >
                      {active
                        ? lang === 'hi'
                          ? 'प्रीव्यू में सक्रिय'
                          : 'Active Preview'
                        : lang === 'hi'
                        ? 'प्रीव्यू देखें'
                        : 'Preview Plan'}
                    </button>
                    <button
                      type="button"
                      onClick={() => onOpenInStudio(variant)}
                      className="inline-flex items-center justify-center gap-1 rounded-lg bg-[#141518] px-3 py-2 text-xs font-semibold text-white hover:bg-[#9E7B3B] transition-colors whitespace-nowrap"
                    >
                      {lang === 'hi' ? 'स्टूडियो' : 'Open Studio'}
                      <ArrowRight className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* 3. AUTO-SCROLLING HORIZONTAL ROOM MODULES GALLERY */}
      <section className="overflow-hidden rounded-2xl border border-[#DDD7CA] bg-white py-6">
        <div className="flex flex-wrap items-center justify-between gap-3 px-6 pb-4">
          <div>
            <div className="text-xs font-medium text-[#8A6826]">
              {lang === 'hi' ? 'इंटरैक्टिव 3D रूम मॉड्यूल' : 'Architectural Room Modules'}
            </div>
            <h2 className="font-editorial text-2xl font-bold text-[#141518]">
              {lang === 'hi'
                ? 'हर कमरे का डिज़ाइन लाइव कस्टमाइज़ करें'
                : 'Explore Every Space in Live 3D Studio'}
            </h2>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setMarqueePaused((p) => !p)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#D8D2C5] bg-[#FAF8F3] px-3 py-1.5 text-xs font-semibold text-[#141518] hover:border-[#9E7B3B] whitespace-nowrap"
            >
              {marqueePaused ? (
                <>
                  <Play className="h-3.5 w-3.5 text-[#8A6826]" />
                  {lang === 'hi' ? 'चलाएं' : 'Auto Scroll'}
                </>
              ) : (
                <>
                  <Pause className="h-3.5 w-3.5 text-[#8A6826]" />
                  {lang === 'hi' ? 'रोकें' : 'Pause'}
                </>
              )}
            </button>
            <button
              type="button"
              onClick={() => onJumpToInteriorTour('living')}
              className="inline-flex items-center gap-1 rounded-lg bg-[#141518] px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-[#9E7B3B] transition-colors whitespace-nowrap"
            >
              {lang === 'hi' ? '3D रूम टूर' : 'All 3D Rooms'}
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>

        <div className="gharsutra-marquee-wrap px-2">
          <div className="gharsutra-marquee-track" data-paused={marqueePaused ? 'true' : 'false'}>
            {[...ROOM_MODULES, ...ROOM_MODULES].map((mod, idx) => {
              const failKey = `${mod.id}-${idx}`;
              return (
                <button
                  key={failKey}
                  type="button"
                  onClick={() => {
                    if (mod.isExterior) {
                      onJumpTo3DVilla();
                    } else {
                      onJumpToInteriorTour(mod.roomType);
                    }
                  }}
                  className="group relative h-[220px] w-[300px] shrink-0 overflow-hidden rounded-xl border border-[#E4DFD4] bg-[#1D1F24] text-left transition-transform hover:-translate-y-0.5 sm:w-[330px]"
                >
                  {!imgFailed[mod.id] ? (
                    <img
                      src={mod.image}
                      alt={mod.title}
                      referrerPolicy="no-referrer"
                      onError={() => setImgFailed((prev) => ({ ...prev, [mod.id]: true }))}
                      className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-[1.04]"
                    />
                  ) : (
                    <div className="flex h-full items-center justify-center text-white">
                      <Layers className="h-8 w-8 text-[#D4AF6A]" />
                    </div>
                  )}
                  <div className="absolute inset-x-0 bottom-0 flex items-end justify-between gap-2 bg-gradient-to-t from-black/85 via-black/35 to-transparent p-4 text-white">
                    <div className="min-w-0">
                      <div className="text-sm font-semibold text-white truncate">
                        {lang === 'hi' ? mod.titleHi : mod.title}
                      </div>
                      <div className="mt-0.5 text-[11px] text-[#E5DFD3] truncate">
                        {lang === 'hi' ? mod.specHi : mod.spec}
                      </div>
                    </div>
                    <ArrowRight className="h-4 w-4 shrink-0 text-[#D4AF6A] transition-transform group-hover:translate-x-0.5" />
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      </section>

      {/* 4. 7 BUILD STAGES GUIDE */}
      <section className="rounded-2xl border border-[#E4DFD4] bg-white p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="font-editorial text-xl font-bold text-[#141518]">
              {lang === 'hi' ? '7 निर्माण चरण (चेकलिस्ट व बजट शेयर)' : '7 Construction Build Stages'}
            </h2>
          </div>
          <button
            type="button"
            onClick={onJumpToMaterialGuide}
            className="inline-flex items-center gap-1 text-xs font-semibold text-[#8A6826] hover:text-[#141518] whitespace-nowrap"
          >
            {lang === 'hi' ? 'मटेरियल व ब्रांड रेट देखें' : 'View Material & Brand Rates'}
            <ArrowRight className="h-3.5 w-3.5" />
          </button>
        </div>

        <div className="mt-4 grid grid-cols-1 gap-5 lg:grid-cols-12">
          <div className="flex flex-wrap content-start gap-1.5 lg:col-span-6">
            {CONSTRUCTION_STAGES.map((st, idx) => (
              <button
                key={st.stageNumber}
                type="button"
                onClick={() => setActiveStageIdx(idx)}
                className={`rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                  activeStageIdx === idx
                    ? 'border-[#141518] bg-[#141518] text-white'
                    : 'border-[#E4DFD4] bg-[#FAF8F3] text-[#4A4842] hover:border-[#9E7B3B]'
                }`}
              >
                {st.stageNumber}. {lang === 'hi' ? st.titleHi.split(' ')[0] : st.title.split(' ')[0]}
              </button>
            ))}
          </div>

          <div className="rounded-xl border border-[#ECE8DF] bg-[#FAF8F3] p-4 space-y-2 lg:col-span-6">
            <div className="flex items-baseline justify-between gap-2 text-xs font-semibold text-[#141518]">
              <span>
                {activeStage.stageNumber}. {lang === 'hi' ? activeStage.titleHi : activeStage.title}
              </span>
              <span className="font-mono text-[#8A6826] tabular-nums">
                {activeStage.budgetSharePct}% {lang === 'hi' ? 'बजट' : 'Budget Share'}
              </span>
            </div>
            {(lang === 'hi' ? activeStage.checklistHi : activeStage.checklist).map((item) => (
              <div key={item} className="flex items-start gap-2 text-xs text-[#4A4842]">
                <ShieldCheck className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#8A6826]" />
                <span>{item}</span>
              </div>
            ))}
          </div>
        </div>
      </section>
    </div>
  );
};
