import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Building2,
  CheckCircle2,
  Compass,
  ExternalLink,
  GitCompareArrows,
  Loader2,
  MapPin,
  Navigation,
  PhoneCall,
  Plus,
  RefreshCw,
  Search,
  Send,
  ShieldCheck,
  Sparkles,
  Star,
  X,
} from 'lucide-react';
import { HousePlan, Language, MaterialVendorItem, ServiceProvider } from '../types';
import { COPY } from '../utils/i18n';

interface ApiServiceProvider extends ServiceProvider {
  matchScore: number;
}

interface ApiMaterialItem extends MaterialVendorItem {
  recommendedQty: number;
}

interface InquiryRecord {
  referenceId: string;
  customerName: string;
  phone: string;
  city: string;
  providerName?: string;
  submittedAt: string;
}

interface LiveOsmPlace {
  id: string;
  name: string;
  category: string;
  address: string;
  city?: string;
  distanceKm?: number;
  lat: number;
  lon: number;
  mapsUrl: string;
}

interface GroundedMapPlace {
  name?: string;
  url: string;
  reviewSnippets?: unknown[];
}

interface MarketplaceViewProps {
  plan: HousePlan;
  lang: Language;
  mode: 'contractors' | 'materials';
  onModeChange: (m: 'contractors' | 'materials') => void;
  onAddMaterial: (item: MaterialVendorItem, recommendedQty: number) => void;
  onBookProvider: (provider: ServiceProvider) => void;
}

const CITY_OPTIONS = [
  'Surat',
  'Ahmedabad',
  'Pune',
  'Mumbai',
  'Jaipur',
  'Delhi',
  'Bengaluru',
  'Vadodara',
  'Indore',
  'Nagpur',
  'Rajkot',
  'Lucknow',
];

const formatINR = (amount: number) =>
  new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 0,
  }).format(amount);

const formatLakhsOrINR = (amount: number) => {
  if (amount >= 100000) {
    return `₹${(amount / 100000).toFixed(1)} L`;
  }
  return formatINR(amount);
};

export const MarketplaceView: React.FC<MarketplaceViewProps> = ({
  plan,
  lang,
  mode,
  onModeChange,
  onAddMaterial,
  onBookProvider,
}) => {
  const t = COPY[lang];
  const [search, setSearch] = useState('');
  const [selectedCity, setSelectedCity] = useState(plan.city);
  const [customCityMode, setCustomCityMode] = useState(false);
  const [cityInput, setCityInput] = useState(plan.city);
  const [userCoords, setUserCoords] = useState<{ lat: number; lon: number } | null>(null);
  const [locatingGps, setLocatingGps] = useState(false);
  const [gpsError, setGpsError] = useState<string | null>(null);

  const [categoryFilter, setCategoryFilter] = useState<string>('All');
  const [roleFilter, setRoleFilter] = useState<string>('All');

  const [providers, setProviders] = useState<ApiServiceProvider[]>([]);
  const [materials, setMaterials] = useState<ApiMaterialItem[]>([]);
  const [marketCity, setMarketCity] = useState(plan.city);
  const [marketAuthority, setMarketAuthority] = useState('');
  const [loading, setLoading] = useState(true);
  const [fetchError, setFetchError] = useState<string | null>(null);

  const [compareIds, setCompareIds] = useState<string[]>([]);

  const [livePlaces, setLivePlaces] = useState<LiveOsmPlace[]>([]);
  const [liveSourceCity, setLiveSourceCity] = useState('');
  const [liveLoading, setLiveLoading] = useState(false);
  const [liveError, setLiveError] = useState<string | null>(null);

  const [mapsReportText, setMapsReportText] = useState<string | null>(null);
  const [mapsPlaces, setMapsPlaces] = useState<GroundedMapPlace[]>([]);
  const [mapsLoading, setMapsLoading] = useState(false);
  const [mapsError, setMapsError] = useState<string | null>(null);

  const [activeInquiryPro, setActiveInquiryPro] = useState<ApiServiceProvider | null>(null);
  const [inqName, setInqName] = useState('');
  const [inqPhone, setInqPhone] = useState('');
  const [sendingInq, setSendingInq] = useState(false);
  const [inqError, setInqError] = useState<string | null>(null);
  const [recentInquiries, setRecentInquiries] = useState<InquiryRecord[]>([]);

  useEffect(() => {
    setSelectedCity(plan.city);
    setCityInput(plan.city);
  }, [plan.city]);

  const materialCategories = [
    'All',
    'Cement',
    'TMT Steel',
    'Blocks & Bricks',
    'Tiles & Marble',
    'Paint & Putty',
    'Electrical & Plumbing',
  ];
  const providerRoles = [
    'All',
    'Civil Contractor',
    'Licensed Architect',
    'Interior Designer',
    'Structural Engineer',
    'MEP & Plumbing Lead',
  ];

  const loadMarketplace = useCallback(async () => {
    setLoading(true);
    setFetchError(null);
    try {
      const params = new URLSearchParams({
        city: selectedCity,
        builtUpSqFt: String(plan.totalBuiltUpSqFt),
        budgetLakhs: String(plan.estimatedCostLakhs),
        finishTier: plan.finishTier,
        category: categoryFilter,
        role: roleFilter,
        q: search.trim(),
      });
      const res = await fetch(`/api/marketplace?${params.toString()}`);
      if (!res.ok) throw new Error('Could not load local builders & dealers');
      const data = await res.json();
      setProviders(Array.isArray(data.providers) ? data.providers : []);
      setMaterials(Array.isArray(data.materials) ? data.materials : []);
      setMarketCity(data.city || selectedCity);
      setMarketAuthority(data.authority || '');
    } catch (err) {
      setFetchError(err instanceof Error ? err.message : 'Failed to load marketplace');
    } finally {
      setLoading(false);
    }
  }, [
    selectedCity,
    plan.totalBuiltUpSqFt,
    plan.estimatedCostLakhs,
    plan.finishTier,
    categoryFilter,
    roleFilter,
    search,
  ]);

  const loadLiveOsmPlaces = useCallback(async () => {
    setLiveLoading(true);
    setLiveError(null);
    try {
      const params = new URLSearchParams({
        city: selectedCity,
        kind: mode === 'materials' ? 'materials' : 'builders',
      });
      if (userCoords) {
        params.set('lat', String(userCoords.lat));
        params.set('lon', String(userCoords.lon));
      }
      const res = await fetch(`/api/marketplace/live-discover?${params.toString()}`);
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Live map directory temporarily unavailable.');
      }
      setLivePlaces(Array.isArray(data.items) ? data.items : []);
      setLiveSourceCity(data.city || selectedCity);
    } catch (err) {
      setLiveError(err instanceof Error ? err.message : 'Could not fetch live nearby places');
      setLivePlaces([]);
    } finally {
      setLiveLoading(false);
    }
  }, [selectedCity, mode, userCoords]);

  const handleFetchGoogleMapsInsights = async () => {
    setMapsLoading(true);
    setMapsError(null);
    try {
      const res = await fetch('/api/marketplace/gemini-places', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          city: selectedCity,
          kind: mode === 'materials' ? 'materials' : 'builders',
          builtUpSqFt: plan.totalBuiltUpSqFt,
          lat: userCoords?.lat,
          lon: userCoords?.lon,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Verified Google Maps lookup failed');
      }
      setMapsReportText(data.summaryText || '');
      setMapsPlaces(Array.isArray(data.places) ? data.places : []);
    } catch (err) {
      setMapsError(err instanceof Error ? err.message : 'Could not query Google Maps listings');
    } finally {
      setMapsLoading(false);
    }
  };

  useEffect(() => {
    const timer = window.setTimeout(() => {
      void loadMarketplace();
    }, 120);
    return () => window.clearTimeout(timer);
  }, [loadMarketplace]);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      void loadLiveOsmPlaces();
    }, 180);
    return () => window.clearTimeout(timer);
  }, [loadLiveOsmPlaces]);

  useEffect(() => {
    fetch('/api/marketplace/inquiries')
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (d && Array.isArray(d.inquiries)) {
          setRecentInquiries(d.inquiries);
        }
      })
      .catch(() => {
        // ignore optional initial inquiry read
      });
  }, []);

  const handleUseGpsLocation = () => {
    setGpsError(null);
    if (!navigator.geolocation) {
      setGpsError(
        lang === 'hi'
          ? 'ब्राउज़र में GPS लोकेशन उपलब्ध नहीं है।'
          : 'Geolocation not supported in this browser.'
      );
      return;
    }
    setLocatingGps(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setUserCoords({
          lat: Number(pos.coords.latitude.toFixed(5)),
          lon: Number(pos.coords.longitude.toFixed(5)),
        });
        setLocatingGps(false);
      },
      () => {
        setLocatingGps(false);
        setGpsError(
          lang === 'hi'
            ? 'लोकेशन परमिशन नहीं मिली — शहर चुनें।'
            : 'Location denied — pick any city from the list.'
        );
      },
      { timeout: 8000 }
    );
  };

  const handleApplyCitySearch = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = cityInput.trim();
    if (!trimmed) return;
    setUserCoords(null);
    setSelectedCity(trimmed);
    setCustomCityMode(false);
    setMapsReportText(null);
    setMapsPlaces([]);
  };

  const toggleCompare = (id: string) => {
    setCompareIds((prev) => {
      if (prev.includes(id)) return prev.filter((item) => item !== id);
      if (prev.length >= 3) return [...prev.slice(1), id];
      return [...prev, id];
    });
  };

  const comparedProviders = useMemo(
    () => providers.filter((p) => compareIds.includes(p.id)),
    [providers, compareIds]
  );

  const handleSubmitDirectInquiry = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeInquiryPro) return;
    setInqError(null);
    if (!inqName.trim() || inqPhone.trim().length < 6) {
      setInqError(
        lang === 'hi'
          ? 'कृपया नाम और सही मोबाइल नंबर दर्ज करें।'
          : 'Please enter your name and valid mobile number.'
      );
      return;
    }

    setSendingInq(true);
    try {
      const res = await fetch('/api/marketplace/inquiry', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          customerName: inqName.trim(),
          phone: inqPhone.trim(),
          city: marketCity,
          projectTitle: plan.projectTitle,
          builtUpSqFt: plan.totalBuiltUpSqFt,
          providerId: activeInquiryPro.id,
          providerName: `${activeInquiryPro.name} (${activeInquiryPro.firm})`,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to send inquiry');
      setRecentInquiries((prev) => [data as InquiryRecord, ...prev]);
      setActiveInquiryPro(null);
      setInqName('');
      setInqPhone('');
    } catch (err) {
      setInqError(err instanceof Error ? err.message : 'Request failed');
    } finally {
      setSendingInq(false);
    }
  };

  const reportLines = useMemo(() => {
    if (!mapsReportText) return [];
    return mapsReportText
      .split('\n')
      .map((line) => line.trim())
      .filter(Boolean);
  }, [mapsReportText]);

  return (
    <div className="space-y-6">
      {/* Clean Executive Control Strip */}
      <div className="rounded-xl border border-[#E4DFD4] bg-white p-4 space-y-3">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          {/* Left: Mode Toggle + City Context */}
          <div className="flex flex-wrap items-center gap-3">
            <div className="flex items-center rounded-lg bg-[#F3EFE6] p-1 shrink-0">
              <button
                type="button"
                onClick={() => onModeChange('contractors')}
                className={`rounded-md px-4 py-2 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                  mode === 'contractors'
                    ? 'bg-[#141518] text-white'
                    : 'text-[#4A4842] hover:text-[#141518]'
                }`}
              >
                {t.buildersTitle} ({providers.length})
              </button>
              <button
                type="button"
                onClick={() => onModeChange('materials')}
                className={`rounded-md px-4 py-2 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                  mode === 'materials'
                    ? 'bg-[#141518] text-white'
                    : 'text-[#4A4842] hover:text-[#141518]'
                }`}
              >
                {t.dealersTitle} ({materials.length})
              </button>
            </div>

            <div className="text-xs text-[#64625B]">
              <span className="font-semibold text-[#141518]">{marketCity}</span>
              {marketAuthority ? ` · ${marketAuthority}` : ''}
              {userCoords && (
                <span className="ml-1.5 font-medium text-emerald-700">· GPS Active</span>
              )}
            </div>
          </div>

          {/* Right: City Selector + GPS + Keyword Filter */}
          <div className="flex flex-wrap items-center gap-2">
            {customCityMode ? (
              <form onSubmit={handleApplyCitySearch} className="flex items-center gap-1.5">
                <input
                  type="text"
                  value={cityInput}
                  onChange={(e) => setCityInput(e.target.value)}
                  placeholder={lang === 'hi' ? 'शहर का नाम लिखें' : 'Type city name...'}
                  autoFocus
                  className="w-36 rounded-lg border border-[#9E7B3B] bg-white px-3 py-2 text-xs font-medium text-[#141518] focus:outline-none"
                />
                <button
                  type="submit"
                  className="rounded-lg bg-[#141518] px-3 py-2 text-xs font-semibold text-white hover:bg-[#9E7B3B]"
                >
                  {lang === 'hi' ? 'चुनें' : 'Set'}
                </button>
                <button
                  type="button"
                  onClick={() => setCustomCityMode(false)}
                  className="rounded-lg border border-[#D8D2C5] px-2 py-2 text-xs text-[#64625B]"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </form>
            ) : (
              <div className="flex items-center gap-1.5">
                <select
                  value={
                    CITY_OPTIONS.some((c) => c.toLowerCase() === selectedCity.toLowerCase())
                      ? CITY_OPTIONS.find((c) => c.toLowerCase() === selectedCity.toLowerCase())
                      : '__custom__'
                  }
                  onChange={(e) => {
                    const val = e.target.value;
                    if (val === '__custom__') {
                      setCustomCityMode(true);
                      return;
                    }
                    setUserCoords(null);
                    setCityInput(val);
                    setSelectedCity(val);
                    setMapsReportText(null);
                    setMapsPlaces([]);
                  }}
                  aria-label={lang === 'hi' ? 'शहर चुनें' : 'Select City'}
                  className="rounded-lg border border-[#D8D2C5] bg-[#FAF8F3] px-3 py-2 text-xs font-semibold text-[#141518] focus:border-[#9E7B3B] focus:outline-none"
                >
                  {CITY_OPTIONS.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                  {!CITY_OPTIONS.some((c) => c.toLowerCase() === selectedCity.toLowerCase()) && (
                    <option value={selectedCity}>{selectedCity}</option>
                  )}
                  <option value="__custom__">
                    {lang === 'hi' ? '+ दूसरा शहर लिखें...' : '+ Other Indian City...'}
                  </option>
                </select>
              </div>
            )}

            <button
              type="button"
              onClick={handleUseGpsLocation}
              disabled={locatingGps}
              className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-2 text-xs font-semibold transition-colors whitespace-nowrap ${
                userCoords
                  ? 'border-emerald-600 bg-emerald-50 text-emerald-800'
                  : 'border-[#D8D2C5] bg-white text-[#141518] hover:border-[#9E7B3B]'
              }`}
            >
              {locatingGps ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Navigation className="h-3.5 w-3.5 text-[#9E7B3B]" />
              )}
              {lang === 'hi' ? 'मेरी लोकेशन' : 'Near Me'}
            </button>

            <div className="relative w-full sm:w-52">
              <Search className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-[#64625B]" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder={
                  lang === 'hi' ? 'नाम या एरिया खोजें...' : 'Filter by name or area...'
                }
                className="w-full rounded-lg border border-[#D8D2C5] bg-white py-2 pr-3 pl-8 text-xs text-[#141518] focus:border-[#9E7B3B] focus:outline-none"
              />
            </div>
          </div>
        </div>

        {/* Row 2: Role / Category Tabs */}
        <div className="flex flex-wrap items-center gap-1.5 border-t border-[#ECE8DF] pt-3">
          {(mode === 'materials' ? materialCategories : providerRoles).map((tab) => {
            const active = (mode === 'materials' ? categoryFilter : roleFilter) === tab;
            return (
              <button
                key={tab}
                type="button"
                onClick={() =>
                  mode === 'materials' ? setCategoryFilter(tab) : setRoleFilter(tab)
                }
                className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                  active
                    ? 'bg-[#9E7B3B] text-white'
                    : 'bg-[#FAF8F3] text-[#4A4842] hover:bg-[#ECE8DF] hover:text-[#141518]'
                }`}
              >
                {tab === 'All' ? (lang === 'hi' ? 'सभी' : 'All') : tab}
              </button>
            );
          })}
          {gpsError && <span className="ml-auto text-[11px] text-amber-700">{gpsError}</span>}
        </div>
      </div>

      {/* Side-by-Side Comparison Matrix */}
      {mode === 'contractors' && comparedProviders.length > 0 && (
        <div className="rounded-xl border border-[#9E7B3B] bg-[#FAF5EB] p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-xs font-semibold text-[#141518]">
              <GitCompareArrows className="h-4 w-4 text-[#8A6826]" />
              {lang === 'hi'
                ? `${comparedProviders.length} बिल्डर की तुलना (${plan.totalBuiltUpSqFt} sq.ft.)`
                : `Comparison Matrix · ${plan.totalBuiltUpSqFt} sq.ft. (${comparedProviders.length}/3)`}
            </div>
            <button
              type="button"
              onClick={() => setCompareIds([])}
              className="text-xs font-medium text-[#64625B] hover:text-[#141518]"
            >
              {lang === 'hi' ? 'साफ़ करें' : 'Clear'}
            </button>
          </div>

          <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
            {comparedProviders.map((pro) => {
              const estTotal = pro.ratePerSqFtINR * plan.totalBuiltUpSqFt;
              return (
                <div
                  key={pro.id}
                  className="rounded-lg border border-[#E4DFD4] bg-white p-3.5 space-y-2.5"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="text-xs font-semibold text-[#141518]">{pro.firm}</div>
                      <div className="text-[11px] text-[#64625B]">
                        {pro.name} · {pro.role}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => toggleCompare(pro.id)}
                      className="text-[#64625B] hover:text-[#141518]"
                      aria-label="Remove from compare"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  </div>

                  <div className="grid grid-cols-2 gap-2 rounded-md bg-[#FAF8F3] p-2.5 text-[11px]">
                    <div>
                      <div className="text-[#64625B]">{lang === 'hi' ? 'दर' : 'Unit Rate'}</div>
                      <div className="font-mono font-bold tabular-nums text-[#141518]">
                        ₹{pro.ratePerSqFtINR.toLocaleString('en-IN')}/sf
                      </div>
                    </div>
                    <div>
                      <div className="text-[#64625B]">
                        {lang === 'hi' ? 'अनुमानित बजट' : 'Est. Contract'}
                      </div>
                      <div className="font-mono font-bold tabular-nums text-[#8A6826]">
                        {formatLakhsOrINR(estTotal)}
                      </div>
                    </div>
                    <div>
                      <div className="text-[#64625B]">{lang === 'hi' ? 'अनुभव' : 'Experience'}</div>
                      <div className="font-mono font-medium tabular-nums text-[#141518]">
                        {pro.experienceYears} yrs · {pro.completedProjects} homes
                      </div>
                    </div>
                    <div>
                      <div className="text-[#64625B]">{lang === 'hi' ? 'रेटिंग' : 'Rating'}</div>
                      <div className="font-mono font-medium tabular-nums text-[#141518]">
                        ★ {pro.rating.toFixed(1)}
                      </div>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => {
                      setActiveInquiryPro(pro);
                      setInqError(null);
                    }}
                    className="w-full rounded-md bg-[#141518] py-1.5 text-[11px] font-semibold text-white hover:bg-[#9E7B3B]"
                  >
                    {t.sendMyPlan}
                  </button>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Direct API Plan Inquiry Inline Strip */}
      {activeInquiryPro && (
        <form
          onSubmit={handleSubmitDirectInquiry}
          className="rounded-xl border border-[#9E7B3B] bg-[#FAF5EB] p-4 space-y-3"
        >
          <div className="flex items-start justify-between gap-3">
            <div>
              <div className="text-xs font-semibold text-[#141518]">
                {lang === 'hi'
                  ? `${activeInquiryPro.firm} (${activeInquiryPro.name}) को नक्शा भेजें`
                  : `Send ${plan.projectTitle} directly to ${activeInquiryPro.firm}`}
              </div>
              <div className="text-[11px] text-[#64625B] font-mono tabular-nums">
                {activeInquiryPro.name} · {plan.totalBuiltUpSqFt} sq.ft. · {activeInquiryPro.rateLabel}
              </div>
            </div>
            <button
              type="button"
              onClick={() => setActiveInquiryPro(null)}
              className="rounded-md p-1 text-[#64625B] hover:text-[#141518]"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
            <input
              type="text"
              value={inqName}
              onChange={(e) => setInqName(e.target.value)}
              placeholder={lang === 'hi' ? 'आपका नाम' : 'Your Full Name'}
              className="rounded-lg border border-[#D8D2C5] bg-white px-3 py-2 text-xs text-[#141518] focus:border-[#9E7B3B] focus:outline-none"
            />
            <input
              type="tel"
              value={inqPhone}
              onChange={(e) => setInqPhone(e.target.value)}
              placeholder={lang === 'hi' ? 'मोबाइल / WhatsApp (+91)' : 'Mobile / WhatsApp (+91)'}
              className="rounded-lg border border-[#D8D2C5] bg-white px-3 py-2 text-xs text-[#141518] focus:border-[#9E7B3B] focus:outline-none"
            />
            <button
              type="submit"
              disabled={sendingInq}
              className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-[#141518] px-4 py-2 text-xs font-semibold text-white hover:bg-[#9E7B3B] disabled:opacity-50 whitespace-nowrap"
            >
              {sendingInq ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Send className="h-3.5 w-3.5" />
              )}
              {sendingInq
                ? lang === 'hi'
                  ? 'भेजा जा रहा है...'
                  : 'Submitting...'
                : lang === 'hi'
                ? 'कन्फर्म भेजें'
                : 'Submit Plan Request'}
            </button>
          </div>
          {inqError && <div className="text-xs font-medium text-red-700">{inqError}</div>}
        </form>
      )}

      {/* Recent Confirmed Inquiries */}
      {recentInquiries.length > 0 && (
        <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 px-4 py-3 text-xs text-emerald-950">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 font-semibold">
              <CheckCircle2 className="h-4 w-4 text-emerald-700" />
              {lang === 'hi'
                ? `ताज़ा भेजी गई रिक्वेस्ट (${recentInquiries[0].referenceId})`
                : `Confirmed Inquiry ${recentInquiries[0].referenceId}`}
            </span>
            <span className="font-mono text-[11px] tabular-nums text-emerald-800">
              {recentInquiries[0].providerName || recentInquiries[0].city} · {recentInquiries[0].customerName}
            </span>
          </div>
        </div>
      )}

      {/* Main Executive Directory */}
      {loading ? (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {[0, 1, 2, 3].map((idx) => (
            <div
              key={idx}
              className="h-48 animate-pulse rounded-xl border border-[#E4DFD4] bg-white/70 p-5"
            />
          ))}
        </div>
      ) : fetchError ? (
        <div className="flex items-center justify-between rounded-xl border border-red-200 bg-red-50 p-4 text-xs text-red-800">
          <span>{fetchError}</span>
          <button
            type="button"
            onClick={() => void loadMarketplace()}
            className="inline-flex items-center gap-1 rounded-lg bg-white px-3 py-1.5 font-semibold text-red-700 border border-red-200"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            {lang === 'hi' ? 'फिर कोशिश करें' : 'Retry'}
          </button>
        </div>
      ) : mode === 'materials' ? (
        materials.length === 0 ? (
          <div className="rounded-xl border border-[#E4DFD4] bg-white p-8 text-center text-xs text-[#64625B]">
            {lang === 'hi' ? 'कोई मटेरियल डीलर नहीं मिला।' : 'No matching material depots found.'}
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
            {materials.map((item) => {
              const estBundleTotal = Math.round(item.recommendedQty * item.priceINR);
              return (
                <div
                  key={item.id}
                  className="flex flex-col justify-between rounded-xl border border-[#E4DFD4] bg-white p-5"
                >
                  <div>
                    <div className="flex items-center justify-between gap-2 text-[11px] text-[#64625B]">
                      <span className="font-medium uppercase tracking-wide">{item.category}</span>
                      <span className="inline-flex items-center gap-1 font-medium text-emerald-700">
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        {lang === 'hi' ? 'वेरिफाइड' : 'Verified'}
                      </span>
                    </div>
                    <h3 className="mt-1.5 text-[15px] font-semibold text-[#141518]">
                      {lang === 'hi' ? item.nameHi : item.name}
                    </h3>
                    <div className="mt-1 flex items-center gap-1.5 text-xs text-[#64625B]">
                      <MapPin className="h-3.5 w-3.5 shrink-0 text-[#8A6826]" />
                      <span className="truncate">
                        {item.supplierName} · {item.area}
                      </span>
                    </div>

                    <div className="mt-3.5 grid grid-cols-2 gap-2 rounded-lg bg-[#FAF8F3] px-3.5 py-2.5 text-xs">
                      <div>
                        <div className="text-[10px] text-[#64625B]">
                          {lang === 'hi' ? 'यूनिट रेट' : 'Unit Rate'}
                        </div>
                        <div className="font-mono font-bold tabular-nums text-[#141518]">
                          {formatINR(item.priceINR)}
                        </div>
                      </div>
                      <div className="text-right">
                        <div className="text-[10px] text-[#64625B]">
                          {item.recommendedQty} {item.unit.split(' ')[0]}
                        </div>
                        <div className="font-mono font-bold tabular-nums text-[#8A6826]">
                          {formatLakhsOrINR(estBundleTotal)}
                        </div>
                      </div>
                    </div>
                  </div>

                  <div className="mt-4 flex items-center justify-between border-t border-[#ECE8DF] pt-3">
                    <span className="text-[11px] text-[#64625B]">{item.deliveryDays}</span>
                    <button
                      type="button"
                      onClick={() => onAddMaterial(item, item.recommendedQty)}
                      className="inline-flex items-center gap-1 rounded-lg bg-[#141518] px-3 py-2 text-xs font-semibold text-white hover:bg-[#9E7B3B] transition-colors whitespace-nowrap shrink-0"
                    >
                      <Plus className="h-3.5 w-3.5" />
                      {t.addPlanQty}
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )
      ) : providers.length === 0 ? (
        <div className="rounded-xl border border-[#E4DFD4] bg-white p-8 text-center text-xs text-[#64625B]">
          {lang === 'hi' ? 'कोई ठेकेदार या आर्किटेक्ट नहीं मिला।' : 'No matching builders found.'}
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {providers.map((pro) => {
            const isComparing = compareIds.includes(pro.id);
            const estProjectValue = pro.ratePerSqFtINR * plan.totalBuiltUpSqFt;

            return (
              <div
                key={pro.id}
                className={`flex flex-col justify-between rounded-xl border p-5 transition-colors ${
                  isComparing
                    ? 'border-[#9E7B3B] bg-[#FAF5EB]/50'
                    : 'border-[#E4DFD4] bg-white hover:border-[#D4AF6A]'
                }`}
              >
                <div className="space-y-3.5">
                  {/* 1. Clean Header: Firm Name + Lead Person + Rating */}
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <Building2 className="h-4 w-4 shrink-0 text-[#9E7B3B]" />
                        <h3 className="truncate text-[15px] font-semibold text-[#141518]">
                          {pro.firm}
                        </h3>
                      </div>
                      <div className="mt-0.5 text-xs text-[#64625B]">
                        {pro.name} ·{' '}
                        <span className="font-medium text-[#3F3D38]">
                          {lang === 'hi' ? pro.roleHi : pro.role}
                        </span>
                      </div>
                    </div>

                    <div className="text-right shrink-0">
                      <div className="inline-flex items-center gap-1 font-mono text-xs font-bold tabular-nums text-[#141518]">
                        <Star className="h-3.5 w-3.5 fill-[#B68D40] text-[#B68D40]" />
                        {pro.rating.toFixed(1)}
                      </div>
                      <div className="font-mono text-[10px] font-medium tabular-nums text-emerald-700">
                        {pro.matchScore}% match
                      </div>
                    </div>
                  </div>

                  {/* 2. Structured 3-Metric Key Spec Strip */}
                  <div className="grid grid-cols-3 gap-2 rounded-lg bg-[#FAF8F3] px-3.5 py-2.5">
                    <div>
                      <div className="text-[10px] text-[#64625B]">
                        {lang === 'hi' ? 'दर / sq.ft.' : 'Rate / sq.ft.'}
                      </div>
                      <div className="mt-0.5 font-mono text-xs font-bold tabular-nums text-[#141518]">
                        ₹{pro.ratePerSqFtINR.toLocaleString('en-IN')}
                      </div>
                    </div>

                    <div>
                      <div className="text-[10px] text-[#64625B]">
                        {lang === 'hi' ? `${plan.totalBuiltUpSqFt} sf अनुमान` : `Est. (${plan.totalBuiltUpSqFt} sf)`}
                      </div>
                      <div className="mt-0.5 font-mono text-xs font-bold tabular-nums text-[#8A6826]">
                        {formatLakhsOrINR(estProjectValue)}
                      </div>
                    </div>

                    <div>
                      <div className="text-[10px] text-[#64625B]">
                        {lang === 'hi' ? 'ट्रैक रिकॉर्ड' : 'Track Record'}
                      </div>
                      <div className="mt-0.5 font-mono text-xs font-semibold tabular-nums text-[#141518]">
                        {pro.experienceYears}y · {pro.completedProjects} homes
                      </div>
                    </div>
                  </div>

                  {/* 3. Clean Single-Line Location, License & Key Scope (Zero Pill Clutter) */}
                  <div className="space-y-1 text-xs text-[#4A4842]">
                    <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#64625B]">
                      <span className="inline-flex items-center gap-1">
                        <MapPin className="h-3 w-3 text-[#8A6826]" />
                        {pro.area}, {pro.city}
                      </span>
                      <span className="inline-flex items-center gap-1 font-medium text-[#3F3D38]">
                        <ShieldCheck className="h-3 w-3 text-emerald-700" />
                        {pro.verifiedLicense}
                      </span>
                    </div>
                    <div className="truncate text-[11px] text-[#64625B]">
                      {pro.specialties.slice(0, 2).join(' · ')} ·{' '}
                      <span className="font-mono tabular-nums">
                        {lang === 'hi' ? 'विज़िट' : 'Visit'} {formatINR(pro.consultationFeeINR)}
                      </span>
                    </div>
                  </div>
                </div>

                {/* 4. Clean Action Footer */}
                <div className="mt-4 flex items-center justify-between gap-2 border-t border-[#ECE8DF] pt-3">
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => toggleCompare(pro.id)}
                      className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                        isComparing
                          ? 'bg-[#9E7B3B] text-white'
                          : 'bg-[#FAF8F3] text-[#4A4842] hover:bg-[#ECE8DF] hover:text-[#141518]'
                      }`}
                    >
                      <GitCompareArrows className="h-3.5 w-3.5" />
                      {isComparing
                        ? lang === 'hi'
                          ? 'तुलना में'
                          : 'Selected'
                        : lang === 'hi'
                        ? 'तुलना'
                        : 'Compare'}
                    </button>
                    <button
                      type="button"
                      onClick={() => onBookProvider(pro)}
                      className="rounded-md px-2.5 py-1.5 text-xs font-medium text-[#4A4842] hover:bg-[#FAF8F3] hover:text-[#141518] whitespace-nowrap"
                    >
                      {lang === 'hi' ? '+ कोट लिस्ट' : '+ Quote'}
                    </button>
                  </div>

                  <button
                    type="button"
                    onClick={() => {
                      setActiveInquiryPro(pro);
                      setInqError(null);
                    }}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-[#141518] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#9E7B3B] transition-colors whitespace-nowrap shrink-0"
                  >
                    <PhoneCall className="h-3.5 w-3.5" />
                    {t.sendMyPlan}
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Clean External Live Map Directory Section */}
      <div className="rounded-xl border border-[#E4DFD4] bg-white p-5 space-y-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between border-b border-[#ECE8DF] pb-3.5">
          <div>
            <div className="flex items-center gap-2 text-sm font-semibold text-[#141518]">
              <Compass className="h-4 w-4 text-[#9E7B3B]" />
              {lang === 'hi'
                ? `${liveSourceCity || marketCity} लाइव मैप डायरेक्टरी (OpenStreetMap)`
                : `Live OpenStreetMap Directory · ${liveSourceCity || marketCity}`}
            </div>
            <p className="mt-0.5 text-xs text-[#64625B]">
              {lang === 'hi'
                ? 'रियल-टाइम मैप डेटा से खोजे गए नज़दीकी बिल्डर्स, आर्किटेक्ट्स और मटेरियल स्टोर्स'
                : 'Real map-indexed nearby firms & material yards with instant Google Maps directions'}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => void loadLiveOsmPlaces()}
              disabled={liveLoading}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#D8D2C5] bg-[#FAF8F3] px-3 py-2 text-xs font-semibold text-[#141518] hover:border-[#9E7B3B] disabled:opacity-50 whitespace-nowrap"
            >
              {liveLoading ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <RefreshCw className="h-3.5 w-3.5" />
              )}
              {lang === 'hi' ? 'रिफ्रेश' : 'Refresh'}
            </button>

            <button
              type="button"
              onClick={() => void handleFetchGoogleMapsInsights()}
              disabled={mapsLoading}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#141518] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#9E7B3B] disabled:opacity-50 whitespace-nowrap"
            >
              {mapsLoading ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Sparkles className="h-3.5 w-3.5 text-[#D4AF6A]" />
              )}
              {mapsLoading
                ? lang === 'hi'
                  ? 'खोज रहे हैं...'
                  : 'Searching...'
                : lang === 'hi'
                ? 'Google Maps गाइड लाएं'
                : 'Google Maps AI Insights'}
            </button>
          </div>
        </div>

        {mapsError && (
          <div className="rounded-lg border border-[#E4DFD4] bg-[#FAF8F3] px-3.5 py-2.5 text-xs text-[#4A4842]">
            {mapsError}
          </div>
        )}

        {(mapsReportText || mapsPlaces.length > 0) && (
          <div className="rounded-xl border border-[#9E7B3B]/40 bg-[#FAF5EB] p-4 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-semibold text-[#141518]">
                {lang === 'hi'
                  ? 'Google Maps ग्राउंडेड लोकल गाइड'
                  : 'Google Maps Grounded Recommendations'}
              </span>
              <span className="text-[11px] font-medium text-[#8A6826]">
                {mapsPlaces.length} {lang === 'hi' ? 'मैप लिंक' : 'places'}
              </span>
            </div>

            {reportLines.length > 0 && (
              <div className="space-y-1.5 text-xs leading-relaxed text-[#2C2B27]">
                {reportLines.map((line, idx) => (
                  <p key={idx}>{line.replace(/^[-*•]\s*/, '• ')}</p>
                ))}
              </div>
            )}

            {mapsPlaces.length > 0 && (
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3 pt-1">
                {mapsPlaces.map((pl, idx) => (
                  <a
                    key={`${pl.url}-${idx}`}
                    href={pl.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex items-center justify-between gap-2 rounded-lg border border-[#E4DFD4] bg-white px-3 py-2.5 text-xs hover:border-[#9E7B3B] transition-colors"
                  >
                    <span className="truncate font-semibold text-[#141518]">
                      {pl.name || (lang === 'hi' ? 'Google Maps पर देखें' : 'View on Google Maps')}
                    </span>
                    <ExternalLink className="h-3.5 w-3.5 shrink-0 text-[#9E7B3B]" />
                  </a>
                ))}
              </div>
            )}
          </div>
        )}

        {liveLoading ? (
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {[0, 1, 2].map((i) => (
              <div
                key={i}
                className="h-20 animate-pulse rounded-lg border border-[#ECE8DF] bg-[#FAF8F3]"
              />
            ))}
          </div>
        ) : liveError ? (
          <div className="rounded-lg border border-[#E4DFD4] bg-[#FAF8F3] px-3.5 py-2.5 text-xs text-[#64625B]">
            {liveError}
          </div>
        ) : livePlaces.length === 0 ? (
          <div className="rounded-lg border border-[#ECE8DF] bg-[#FAF8F3] px-4 py-5 text-center text-xs text-[#64625B]">
            {lang === 'hi'
              ? 'इस क्षेत्र में लाइव मैप पर सीमित एंट्री मिलीं — ऊपर दिए गए वेरिफाइड बिल्डर्स से सीधे कोट लें।'
              : 'Limited OpenStreetMap entries returned for this query — reach out directly to the verified builders listed above.'}
          </div>
        ) : (
          <div className="divide-y divide-[#ECE8DF] rounded-xl border border-[#ECE8DF] sm:grid sm:grid-cols-2 sm:divide-y-0 sm:gap-px sm:bg-[#ECE8DF] overflow-hidden">
            {livePlaces.map((pl) => (
              <div
                key={pl.id}
                className="flex items-center justify-between gap-3 bg-white px-4 py-3"
              >
                <div className="min-w-0">
                  <div className="truncate text-xs font-semibold text-[#141518]">{pl.name}</div>
                  <div className="mt-0.5 truncate text-[11px] text-[#64625B]">
                    <span className="capitalize">{pl.category}</span>
                    {pl.address ? ` · ${pl.address}` : ''}
                    {typeof pl.distanceKm === 'number' && pl.distanceKm < 120
                      ? ` · ${pl.distanceKm} km`
                      : ''}
                  </div>
                </div>

                <a
                  href={pl.mapsUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 rounded-md border border-[#E4DFD4] bg-[#FAF8F3] px-2.5 py-1.5 text-[11px] font-semibold text-[#8A6826] hover:border-[#9E7B3B] whitespace-nowrap shrink-0"
                >
                  {lang === 'hi' ? 'मैप' : 'Maps'}
                  <ExternalLink className="h-3 w-3" />
                </a>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
