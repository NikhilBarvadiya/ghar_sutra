import {
  BrandCategoryId,
  FinishTier,
  FloorMaterialType,
  HardwareFinish,
  HousePlan,
  KitchenCabinetFinish,
  KitchenCountertop,
  PlanBrandSelections,
} from '../types';

export interface BrandProductLine {
  id: string;
  category: BrandCategoryId;
  brand: string;
  collection: string;
  collectionHi: string;
  finishLabel: string;
  finishLabelHi: string;
  shadeCode?: string;
  swatchHex: string;
  unitRateINR: number;
  unitLabel: string;
  unitLabelHi: string;
  tier: FinishTier;
  applyWallHex?: string;
  applyFloorMaterial?: FloorMaterialType;
  applyHardwareFinish?: HardwareFinish;
  applyKitchenFinish?: KitchenCabinetFinish;
  applyKitchenTop?: KitchenCountertop;
}

export interface BrandCategoryMeta {
  id: BrandCategoryId;
  label: string;
  labelHi: string;
  brands: string[];
}

export const BRAND_CATEGORIES: BrandCategoryMeta[] = [
  {
    id: 'faucets',
    label: 'Faucets & Bath',
    labelHi: 'नल व बाथ फिटिंग',
    brands: ['Jaquar', 'Kohler', 'Hindware'],
  },
  {
    id: 'paint',
    label: 'Wall Paints',
    labelHi: 'वॉल पेंट व शेड्स',
    brands: ['Asian Paints', 'Berger', 'Dulux'],
  },
  {
    id: 'flooring',
    label: 'Marble & Tiles',
    labelHi: 'मार्बल व टाइल्स',
    brands: ['Italian Marble', 'Kajaria', 'Simpolo', 'Greenlam Wood'],
  },
  {
    id: 'kitchen',
    label: 'Modular Kitchen',
    labelHi: 'मॉड्यूलर किचन',
    brands: ['Century + Hettich', 'Greenply + Blum', 'Action + Ebco'],
  },
  {
    id: 'electrical',
    label: 'Wires & Switches',
    labelHi: 'वायर व स्विच',
    brands: ['Finolex + Legrand', 'Polycab + Schneider', 'RR + Anchor'],
  },
  {
    id: 'doors',
    label: 'Doors & Windows',
    labelHi: 'दरवाजे व खिड़की',
    brands: ['Burma Teak', 'Fenesta UPVC', 'Century Veneer'],
  },
  {
    id: 'structure',
    label: 'Cement & Steel',
    labelHi: 'सीमेंट व सरिया',
    brands: ['UltraTech + Tata Tiscon', 'Ambuja + JSW', 'JK + Kamdhenu'],
  },
];

export const BRAND_PRODUCTS: BrandProductLine[] = [
  // FAUCETS & BATHWARE (Jaquar, Kohler, Hindware)
  {
    id: 'faucet-jaquar-florentine',
    category: 'faucets',
    brand: 'Jaquar',
    collection: 'Florentine Prime Set',
    collectionHi: 'फ्लोरेंटाइन क्रोम सेट',
    finishLabel: 'Mirror Chrome',
    finishLabelHi: 'मिरर क्रोम',
    swatchHex: '#D4D8DF',
    unitRateINR: 34500,
    unitLabel: 'Per Bath Set',
    unitLabelHi: 'प्रति बाथरूम सेट',
    tier: 'Standard',
    applyHardwareFinish: 'chrome',
  },
  {
    id: 'faucet-jaquar-kubix-black',
    category: 'faucets',
    brand: 'Jaquar',
    collection: 'Kubix Prime Matte',
    collectionHi: 'क्यूबिक्स प्राइम मैट ब्लैक',
    finishLabel: 'Matte Black',
    finishLabelHi: 'मैट ब्लैक',
    swatchHex: '#1E2024',
    unitRateINR: 44800,
    unitLabel: 'Per Bath Set',
    unitLabelHi: 'प्रति बाथरूम सेट',
    tier: 'Premium',
    applyHardwareFinish: 'matte_black',
  },
  {
    id: 'faucet-jaquar-lyric-gold',
    category: 'faucets',
    brand: 'Jaquar',
    collection: 'Artize Tiaara Gold',
    collectionHi: 'आर्टाइज़ ब्रश्ड गोल्ड',
    finishLabel: 'Brushed Gold',
    finishLabelHi: 'ब्रश्ड गोल्ड',
    swatchHex: '#C9A24B',
    unitRateINR: 56000,
    unitLabel: 'Per Bath Set',
    unitLabelHi: 'प्रति बाथरूम सेट',
    tier: 'Premium',
    applyHardwareFinish: 'brushed_gold',
  },
  {
    id: 'faucet-kohler-aleo',
    category: 'faucets',
    brand: 'Kohler',
    collection: 'Aleo Concealed Chrome',
    collectionHi: 'कोहलर एलियो क्रोम',
    finishLabel: 'Polished Chrome',
    finishLabelHi: 'पॉलिश क्रोम',
    swatchHex: '#E2E8F0',
    unitRateINR: 48500,
    unitLabel: 'Per Bath Set',
    unitLabelHi: 'प्रति बाथरूम सेट',
    tier: 'Premium',
    applyHardwareFinish: 'chrome',
  },
  {
    id: 'faucet-kohler-composed-black',
    category: 'faucets',
    brand: 'Kohler',
    collection: 'Composed Rain Matte',
    collectionHi: 'कोहलर रेन मैट ब्लैक',
    finishLabel: 'Matte Black',
    finishLabelHi: 'मैट ब्लैक',
    swatchHex: '#18181B',
    unitRateINR: 62000,
    unitLabel: 'Per Bath Set',
    unitLabelHi: 'प्रति बाथरूम सेट',
    tier: 'Premium',
    applyHardwareFinish: 'matte_black',
  },
  {
    id: 'faucet-hindware-element',
    category: 'faucets',
    brand: 'Hindware',
    collection: 'Element Mixer Pack',
    collectionHi: 'हिंदवेयर एलिमेंट सेट',
    finishLabel: 'Classic Chrome',
    finishLabelHi: 'क्लासिक क्रोम',
    swatchHex: '#CBD5E1',
    unitRateINR: 22500,
    unitLabel: 'Per Bath Set',
    unitLabelHi: 'प्रति बाथरूम सेट',
    tier: 'Economy',
    applyHardwareFinish: 'chrome',
  },

  // WALL PAINTS (Asian Paints, Berger, Dulux)
  {
    id: 'paint-ap-ivory',
    category: 'paint',
    brand: 'Asian Paints',
    collection: 'Royale Health Shield · Ivory Fantasy',
    collectionHi: 'रॉयल · आइवरी फैंटेसी',
    finishLabel: 'Soft Satin',
    finishLabelHi: 'सॉफ्ट सैटिन',
    shadeCode: 'AP 7843',
    swatchHex: '#FAF5E8',
    unitRateINR: 610,
    unitLabel: 'Per Liter',
    unitLabelHi: 'प्रति लीटर',
    tier: 'Standard',
    applyWallHex: '#FAF5E8',
  },
  {
    id: 'paint-ap-mist',
    category: 'paint',
    brand: 'Asian Paints',
    collection: 'Royale Luxury · Morning Mist',
    collectionHi: 'रॉयल · मॉर्निंग मिस्ट',
    finishLabel: 'Velvet Matte',
    finishLabelHi: 'वेलवेट मैट',
    shadeCode: 'AP 0765',
    swatchHex: '#EFF3F6',
    unitRateINR: 640,
    unitLabel: 'Per Liter',
    unitLabelHi: 'प्रति लीटर',
    tier: 'Standard',
    applyWallHex: '#EFF3F6',
  },
  {
    id: 'paint-ap-sage',
    category: 'paint',
    brand: 'Asian Paints',
    collection: 'Royale Aspira · Sage Whisper',
    collectionHi: 'रॉयल एस्पिरा · सेज ग्रीन',
    finishLabel: 'Washable Sheen',
    finishLabelHi: 'वाशेबल शीन',
    shadeCode: 'AP 7521',
    swatchHex: '#E5EFE8',
    unitRateINR: 740,
    unitLabel: 'Per Liter',
    unitLabelHi: 'प्रति लीटर',
    tier: 'Premium',
    applyWallHex: '#E5EFE8',
  },
  {
    id: 'paint-ap-terracotta',
    category: 'paint',
    brand: 'Asian Paints',
    collection: 'Royale Glitz · Warm Clay',
    collectionHi: 'रॉयल ग्लिट्ज़ · वॉर्म क्ले',
    finishLabel: 'Teflon Sheen',
    finishLabelHi: 'टेफलॉन शीन',
    shadeCode: 'AP 8564',
    swatchHex: '#F3E3D3',
    unitRateINR: 760,
    unitLabel: 'Per Liter',
    unitLabelHi: 'प्रति लीटर',
    tier: 'Premium',
    applyWallHex: '#F3E3D3',
  },
  {
    id: 'paint-berger-silk',
    category: 'paint',
    brand: 'Berger',
    collection: 'Silk Glamor · Almond Crumb',
    collectionHi: 'बर्जर सिल्क · बादाम शेड',
    finishLabel: 'Luxury Silk',
    finishLabelHi: 'लक्ज़री सिल्क',
    shadeCode: 'BG 2D06',
    swatchHex: '#F5EBDC',
    unitRateINR: 560,
    unitLabel: 'Per Liter',
    unitLabelHi: 'प्रति लीटर',
    tier: 'Standard',
    applyWallHex: '#F5EBDC',
  },
  {
    id: 'paint-berger-slate',
    category: 'paint',
    brand: 'Berger',
    collection: 'Silk Breathe · Urban Fog',
    collectionHi: 'बर्जर सिल्क · अर्बन ग्रे',
    finishLabel: 'Smooth Matte',
    finishLabelHi: 'स्मूथ मैट',
    shadeCode: 'BG 8A19',
    swatchHex: '#DCE2E8',
    unitRateINR: 580,
    unitLabel: 'Per Liter',
    unitLabelHi: 'प्रति लीटर',
    tier: 'Standard',
    applyWallHex: '#DCE2E8',
  },
  {
    id: 'paint-dulux-chalk',
    category: 'paint',
    brand: 'Dulux',
    collection: 'Velvet Touch · Pure Linen',
    collectionHi: 'डुलक्स · प्योर लिनेन',
    finishLabel: 'Matte Finish',
    finishLabelHi: 'मैट फिनिश',
    shadeCode: 'DL 40YY',
    swatchHex: '#F8F8F4',
    unitRateINR: 440,
    unitLabel: 'Per Liter',
    unitLabelHi: 'प्रति लीटर',
    tier: 'Economy',
    applyWallHex: '#F8F8F4',
  },

  // FLOORING (Italian Marble, Kajaria, Simpolo, Greenlam Wood)
  {
    id: 'floor-italian-statuario',
    category: 'flooring',
    brand: 'Italian Marble',
    collection: 'Statuario Venato Slab',
    collectionHi: 'इटैलियन स्टैचुएरियो मार्बल',
    finishLabel: 'Mirror Polish',
    finishLabelHi: 'मिरर पॉलिश',
    swatchHex: '#F7F5EE',
    unitRateINR: 340,
    unitLabel: 'Per sq.ft.',
    unitLabelHi: 'प्रति वर्ग फुट',
    tier: 'Premium',
    applyFloorMaterial: 'Italian Marble',
  },
  {
    id: 'floor-kajaria-eternity',
    category: 'flooring',
    brand: 'Kajaria',
    collection: 'Eternity 4×2 GVT Marble Look',
    collectionHi: 'कजारिया 4×2 बड़ी टाइल्स',
    finishLabel: 'Satin Vitrified',
    finishLabelHi: 'सैटिन विट्रिफाइड',
    swatchHex: '#ECEEF1',
    unitRateINR: 118,
    unitLabel: 'Per sq.ft.',
    unitLabelHi: 'प्रति वर्ग फुट',
    tier: 'Standard',
    applyFloorMaterial: 'Vitrified Matte',
  },
  {
    id: 'floor-simpolo-kota',
    category: 'flooring',
    brand: 'Simpolo',
    collection: 'Basalt & Kota Stone Matte',
    collectionHi: 'सिम्पोलो कोटा स्टोन मैट',
    finishLabel: 'Anti-Skid Matte',
    finishLabelHi: 'एंटी-स्किड मैट',
    swatchHex: '#8E9BA8',
    unitRateINR: 88,
    unitLabel: 'Per sq.ft.',
    unitLabelHi: 'प्रति वर्ग फुट',
    tier: 'Economy',
    applyFloorMaterial: 'Kota Stone',
  },
  {
    id: 'floor-greenlam-teak',
    category: 'flooring',
    brand: 'Greenlam Wood',
    collection: 'Mikasa Burma Teak Plank',
    collectionHi: 'ग्रीनलैम टीक वुड फ्लोरिंग',
    finishLabel: 'Natural Grain',
    finishLabelHi: 'नेचुरल वुड ग्रेन',
    swatchHex: '#A86E40',
    unitRateINR: 215,
    unitLabel: 'Per sq.ft.',
    unitLabelHi: 'प्रति वर्ग फुट',
    tier: 'Premium',
    applyFloorMaterial: 'Teak Wood',
  },

  // MODULAR KITCHEN (Century + Hettich, Greenply + Blum, Action + Ebco)
  {
    id: 'kitchen-century-sage',
    category: 'kitchen',
    brand: 'Century + Hettich',
    collection: 'BWR 710 · Sage & Quartz',
    collectionHi: 'सेंचुरी BWR · सेज व क्वार्ट्ज़',
    finishLabel: 'Soft-Close Acrylic',
    finishLabelHi: 'सॉफ्ट-क्लोज़ एक्रिलिक',
    swatchHex: '#52796F',
    unitRateINR: 185000,
    unitLabel: 'Complete Kitchen',
    unitLabelHi: 'पूरा किचन',
    tier: 'Standard',
    applyKitchenFinish: 'Sage Matte',
    applyKitchenTop: 'White Quartz',
  },
  {
    id: 'kitchen-greenply-walnut',
    category: 'kitchen',
    brand: 'Greenply + Blum',
    collection: 'HDHMR · Walnut & Marble Top',
    collectionHi: 'ग्रीनप्लाई ब्लम · वॉलनट व मार्बल',
    finishLabel: 'PU Matte + Tandem',
    finishLabelHi: 'PU मैट + टैंडम',
    swatchHex: '#7A4E2D',
    unitRateINR: 245000,
    unitLabel: 'Complete Kitchen',
    unitLabelHi: 'पूरा किचन',
    tier: 'Premium',
    applyKitchenFinish: 'Walnut Teak',
    applyKitchenTop: 'Beige Marble',
  },
  {
    id: 'kitchen-greenply-navy',
    category: 'kitchen',
    brand: 'Greenply + Blum',
    collection: 'Charcoal Navy + Galaxy Granite',
    collectionHi: 'नेवी चारकोल + गैलेक्सी ग्रेनाइट',
    finishLabel: 'Fluted Matte',
    finishLabelHi: 'फ्लूटेड मैट',
    swatchHex: '#1E293B',
    unitRateINR: 235000,
    unitLabel: 'Complete Kitchen',
    unitLabelHi: 'पूरा किचन',
    tier: 'Premium',
    applyKitchenFinish: 'Navy Charcoal',
    applyKitchenTop: 'Black Galaxy Granite',
  },
  {
    id: 'kitchen-action-ivory',
    category: 'kitchen',
    brand: 'Action + Ebco',
    collection: 'Ivory Laminate + Granite',
    collectionHi: 'आइवरी लैमिनेट + ग्रेनाइट',
    finishLabel: 'Gloss Laminate',
    finishLabelHi: 'ग्लॉस लैमिनेट',
    swatchHex: '#EAE5DA',
    unitRateINR: 132000,
    unitLabel: 'Complete Kitchen',
    unitLabelHi: 'पूरा किचन',
    tier: 'Economy',
    applyKitchenFinish: 'Ivory Gloss',
    applyKitchenTop: 'Black Galaxy Granite',
  },

  // ELECTRICAL & SWITCHES
  {
    id: 'elec-finolex-legrand',
    category: 'electrical',
    brand: 'Finolex + Legrand',
    collection: 'FR-LSH Wire + Mylinc DB',
    collectionHi: 'फिनोलेक्स वायर + लेग्रां स्विच',
    finishLabel: 'Matte White',
    finishLabelHi: 'मैट व्हाइट',
    swatchHex: '#E5E7EB',
    unitRateINR: 2050,
    unitLabel: 'Per 90m Coil + DB',
    unitLabelHi: 'प्रति 90m बंडल',
    tier: 'Standard',
  },
  {
    id: 'elec-polycab-schneider',
    category: 'electrical',
    brand: 'Polycab + Schneider',
    collection: 'Green FR + AvatarOn Touch',
    collectionHi: 'पॉलीकैब + श्नाइडर अवतारऑन',
    finishLabel: 'Brushed Metal',
    finishLabelHi: 'ब्रश्ड मेटल',
    swatchHex: '#475569',
    unitRateINR: 2580,
    unitLabel: 'Per 90m Coil + DB',
    unitLabelHi: 'प्रति 90m बंडल',
    tier: 'Premium',
  },
  {
    id: 'elec-rr-anchor',
    category: 'electrical',
    brand: 'RR + Anchor',
    collection: 'Superex FR + Roma Classic',
    collectionHi: 'RR वायर + एंकर रोमा',
    finishLabel: 'Classic Ivory',
    finishLabelHi: 'क्लासिक आइवरी',
    swatchHex: '#F3EFE6',
    unitRateINR: 1690,
    unitLabel: 'Per 90m Coil + DB',
    unitLabelHi: 'प्रति 90m बंडल',
    tier: 'Economy',
  },

  // DOORS & WINDOWS
  {
    id: 'door-century-veneer',
    category: 'doors',
    brand: 'Century Veneer',
    collection: 'Teak Veneer + Anodized Window',
    collectionHi: 'सेंचुरी सागवान विनियर + ग्लास',
    finishLabel: 'Warm Teak',
    finishLabelHi: 'वॉर्म टीक',
    swatchHex: '#8C5730',
    unitRateINR: 20500,
    unitLabel: 'Per Opening',
    unitLabelHi: 'प्रति दरवाजा/खिड़की',
    tier: 'Standard',
  },
  {
    id: 'door-fenesta-upvc',
    category: 'doors',
    brand: 'Fenesta UPVC',
    collection: 'Soundproof Double-Glass + Teak',
    collectionHi: 'फेनेस्टा डबल-ग्लास + बर्मा टीक',
    finishLabel: 'Acoustic Walnut',
    finishLabelHi: 'साउंडप्रूफ वॉलनट',
    swatchHex: '#5C3A21',
    unitRateINR: 31500,
    unitLabel: 'Per Opening',
    unitLabelHi: 'प्रति दरवाजा/खिड़की',
    tier: 'Premium',
  },
  {
    id: 'door-burma-teak',
    category: 'doors',
    brand: 'Burma Teak',
    collection: 'Flush Door + Powder Aluminum',
    collectionHi: 'फ्लश दरवाजा + एल्युमीनियम',
    finishLabel: 'Natural Wood',
    finishLabelHi: 'नेचुरल वुड',
    swatchHex: '#B68D40',
    unitRateINR: 14500,
    unitLabel: 'Per Opening',
    unitLabelHi: 'प्रति दरवाजा/खिड़की',
    tier: 'Economy',
  },

  // STRUCTURE (CEMENT & STEEL)
  {
    id: 'struct-ultratech-tata',
    category: 'structure',
    brand: 'UltraTech + Tata Tiscon',
    collection: 'OPC 53 + Fe-550D SD Bars',
    collectionHi: 'अल्ट्राटेक + टाटा टिस्कॉन Fe-550D',
    finishLabel: 'Earthquake Grade',
    finishLabelHi: 'भूकंप-रोधी ग्रेड',
    swatchHex: '#334155',
    unitRateINR: 1120,
    unitLabel: 'Per sq.ft. Civil',
    unitLabelHi: 'प्रति वर्ग फुट',
    tier: 'Standard',
  },
  {
    id: 'struct-ambuja-jsw',
    category: 'structure',
    brand: 'Ambuja + JSW',
    collection: 'Kawach + Neosteel Epoxy',
    collectionHi: 'अंबुजा कवच + JSW निओस्टील',
    finishLabel: 'Anti-Corrosion',
    finishLabelHi: 'जंग-रोधी ग्रेड',
    swatchHex: '#1E293B',
    unitRateINR: 1240,
    unitLabel: 'Per sq.ft. Civil',
    unitLabelHi: 'प्रति वर्ग फुट',
    tier: 'Premium',
  },
  {
    id: 'struct-jk-kamdhenu',
    category: 'structure',
    brand: 'JK + Kamdhenu',
    collection: 'JK Super + Kamdhenu Nxt',
    collectionHi: 'JK सुपर + कामधेनु Nxt',
    finishLabel: 'Standard RCC',
    finishLabelHi: 'स्टैंडर्ड RCC',
    swatchHex: '#64748B',
    unitRateINR: 960,
    unitLabel: 'Per sq.ft. Civil',
    unitLabelHi: 'प्रति वर्ग फुट',
    tier: 'Economy',
  },
];

export const DEFAULT_BRAND_SELECTIONS: PlanBrandSelections = {
  faucets: 'faucet-jaquar-florentine',
  paint: 'paint-ap-ivory',
  flooring: 'floor-kajaria-eternity',
  kitchen: 'kitchen-century-sage',
  electrical: 'elec-finolex-legrand',
  doors: 'door-century-veneer',
  structure: 'struct-ultratech-tata',
};

export function getResolvedBrandSelections(
  selections?: Partial<PlanBrandSelections>
): PlanBrandSelections {
  return {
    ...DEFAULT_BRAND_SELECTIONS,
    ...(selections ?? {}),
  };
}

export function getSelectedProductForCategory(
  category: BrandCategoryId,
  selections?: Partial<PlanBrandSelections>
): BrandProductLine {
  const resolved = getResolvedBrandSelections(selections);
  const id = resolved[category];
  return (
    BRAND_PRODUCTS.find((p) => p.id === id) ??
    BRAND_PRODUCTS.find((p) => p.category === category)!
  );
}

export function calculateBrandProductQuantity(
  product: BrandProductLine,
  plan: HousePlan
): { qty: number; totalINR: number } {
  const sf = plan.totalBuiltUpSqFt;
  const bathCount = Math.max(1, plan.rooms.filter((r) => r.type === 'bathroom').length);
  const doorCount = Math.max(4, plan.doors?.length || 6);

  switch (product.category) {
    case 'faucets':
      return { qty: bathCount, totalINR: bathCount * product.unitRateINR };
    case 'paint': {
      const liters = Math.round(sf * 0.14);
      return { qty: liters, totalINR: liters * product.unitRateINR };
    }
    case 'flooring': {
      const tileSqFt = Math.round(sf * 1.12);
      return { qty: tileSqFt, totalINR: tileSqFt * product.unitRateINR };
    }
    case 'kitchen': {
      const layoutMult =
        plan.kitchenConfig?.layout === 'Island Open'
          ? 1.25
          : plan.kitchenConfig?.layout === 'Parallel'
          ? 1.1
          : 1.0;
      return { qty: 1, totalINR: Math.round(product.unitRateINR * layoutMult) };
    }
    case 'electrical': {
      const coils = Math.max(8, Math.round(sf / 68));
      return { qty: coils, totalINR: coils * product.unitRateINR };
    }
    case 'doors':
      return { qty: doorCount, totalINR: doorCount * product.unitRateINR };
    case 'structure':
    default:
      return { qty: sf, totalINR: sf * product.unitRateINR };
  }
}

export function applyBrandProductToPlan(
  plan: HousePlan,
  product: BrandProductLine,
  targetRoomId?: string | null
): HousePlan {
  const nextSelections: PlanBrandSelections = {
    ...getResolvedBrandSelections(plan.brandSelections),
    [product.category]: product.id,
  };

  let nextRooms = plan.rooms;
  let nextKitchen = plan.kitchenConfig;
  let nextHardware: HardwareFinish = plan.hardwareFinish ?? 'chrome';

  if (product.applyWallHex) {
    nextRooms = nextRooms.map((r) => {
      if (targetRoomId) {
        return r.id === targetRoomId ? { ...r, wallColor: product.applyWallHex! } : r;
      }
      return r.type === 'parking' || r.type === 'balcony'
        ? r
        : { ...r, wallColor: product.applyWallHex! };
    });
  }

  if (product.applyFloorMaterial) {
    nextRooms = nextRooms.map((r) => {
      if (targetRoomId) {
        return r.id === targetRoomId ? { ...r, floorMaterial: product.applyFloorMaterial! } : r;
      }
      return r.type === 'bathroom' || r.type === 'parking' || r.type === 'balcony'
        ? r
        : { ...r, floorMaterial: product.applyFloorMaterial! };
    });
  }

  if (product.applyHardwareFinish) {
    nextHardware = product.applyHardwareFinish;
  }

  if (product.applyKitchenFinish || product.applyKitchenTop) {
    nextKitchen = {
      ...plan.kitchenConfig,
      cabinetFinish: product.applyKitchenFinish ?? plan.kitchenConfig.cabinetFinish,
      countertop: product.applyKitchenTop ?? plan.kitchenConfig.countertop,
    };
  }

  return {
    ...plan,
    rooms: nextRooms,
    kitchenConfig: nextKitchen,
    hardwareFinish: nextHardware,
    brandSelections: nextSelections,
  };
}
