import {
  CostBreakdown,
  FinishTier,
  FloorRoom,
  FurniturePlacement,
  HousePlan,
  InteriorThemeName,
  KitchenConfig,
  MaterialBOQItem,
  ServiceProvider,
  StaircaseBlock,
} from '../types';

const CITY_RATE_MULTIPLIER: Record<string, number> = {
  surat: 1.0,
  ahmedabad: 1.04,
  rajkot: 0.94,
  vadodara: 0.97,
  pune: 1.12,
  mumbai: 1.32,
  jaipur: 0.95,
  delhi: 1.18,
  bengaluru: 1.16,
};

function getCityMultiplier(city?: string): number {
  const lower = (city ?? '').toLowerCase();
  for (const [k, v] of Object.entries(CITY_RATE_MULTIPLIER)) {
    if (lower.includes(k)) return v;
  }
  return 1.0;
}

export const TIER_RATES_INR: Record<
  FinishTier,
  { civilPerSqFt: number; finishMultiplier: number; label: string; labelHi: string }
> = {
  Economy: {
    civilPerSqFt: 1650,
    finishMultiplier: 0.86,
    label: 'Strong RCC structure, ceramic tiles, flush doors, standard wiring & washable paint',
    labelHi: 'मजबूत RCC ढांचा, सिरेमिक टाइल्स, फ्लश दरवाजे और वाशेबल पेंट',
  },
  Standard: {
    civilPerSqFt: 1980,
    finishMultiplier: 1.0,
    label: 'Simpolo vitrified tiles, teak main door, acrylic modular kitchen, Jaquar taps & Royale paint',
    labelHi: 'सिम्पोलो बड़ी टाइल्स, सागवान मुख्य दरवाजा, मॉड्यूलर किचन, जैगुआर नल और रॉयल पेंट',
  },
  Premium: {
    civilPerSqFt: 2480,
    finishMultiplier: 1.28,
    label: 'Italian marble, Burma teak bedrooms, cove POP ceiling, Hettich kitchen & designer elevation',
    labelHi: 'इटैलियन मार्बल, वुडन फ्लोरिंग, POP कोव लाइटिंग, हेटिच किचन और लक्ज़री एलिवेशन',
  },
};

export const INTERIOR_THEMES: Record<
  InteriorThemeName,
  {
    nameHi: string;
    livingWall: string;
    bedroomWall: string;
    kitchenWall: string;
    bathWall: string;
    livingFloor: FloorRoom['floorMaterial'];
    bedroomFloor: FloorRoom['floorMaterial'];
    accentHex: string;
    description: string;
  }
> = {
  'Warm Teak & Ivory': {
    nameHi: 'आइवरी और सागवान वुड',
    livingWall: '#FAF9F5',
    bedroomWall: '#FEFCE8',
    kitchenWall: '#ECFDF5',
    bathWall: '#F1F5F9',
    livingFloor: 'Italian Marble',
    bedroomFloor: 'Teak Wood',
    accentHex: '#B45309',
    description: 'Cream walls, marble hall, warm wooden bedrooms',
  },
  'Modern Marble & Walnut': {
    nameHi: 'मॉडर्न मार्बल और वॉलनट',
    livingWall: '#F1F5F9',
    bedroomWall: '#F8FAFC',
    kitchenWall: '#F1F5F9',
    bathWall: '#E2E8F0',
    livingFloor: 'Italian Marble',
    bedroomFloor: 'Vitrified Matte',
    accentHex: '#1E3A8A',
    description: 'White marble sheen, sleek slate & walnut wood',
  },
  'Contemporary Sage': {
    nameHi: 'नेचुरल सेज ग्रीन',
    livingWall: '#FAF5F0',
    bedroomWall: '#F0FDF4',
    kitchenWall: '#ECFDF5',
    bathWall: '#F1F5F9',
    livingFloor: 'Vitrified Matte',
    bedroomFloor: 'Teak Wood',
    accentHex: '#047857',
    description: 'Calm sage kitchen, warm sand walls & timber',
  },
  'Minimalist Concrete': {
    nameHi: 'मॉडर्न स्टोन और ग्रे',
    livingWall: '#E2E8F0',
    bedroomWall: '#F1F5F9',
    kitchenWall: '#F8FAFC',
    bathWall: '#E2E8F0',
    livingFloor: 'Kota Stone',
    bedroomFloor: 'Vitrified Matte',
    accentHex: '#334155',
    description: 'Cool stone tiles, clean grey walls & black frames',
  },
};

export function generateDefaultFurnitureForRooms(
  rooms: FloorRoom[],
  staircase?: StaircaseBlock
): FurniturePlacement[] {
  const items: FurniturePlacement[] = [];
  rooms.forEach((r) => {
    if (r.type === 'living') {
      const sw = Math.min(7.5, Math.max(4.5, r.widthFt * 0.58));
      items.push({
        id: `furn-sofa-${r.id}`,
        kind: 'sofa_l',
        label: 'Sofa Set',
        floor: r.floor,
        xFt: Number((r.xFt + (r.widthFt - sw) / 2).toFixed(1)),
        yFt: Number((r.yFt + Math.max(1.2, r.depthFt - 4.0)).toFixed(1)),
        widthFt: sw,
        depthFt: 2.8,
        rotationDeg: 0,
      });
      if (r.widthFt >= 8 && r.depthFt >= 8) {
        items.push({
          id: `furn-tv-${r.id}`,
          kind: 'tv_unit',
          label: 'TV Unit',
          floor: r.floor,
          xFt: Number((r.xFt + r.widthFt / 2 - 2.2).toFixed(1)),
          yFt: Number((r.yFt + 0.7).toFixed(1)),
          widthFt: 4.4,
          depthFt: 1.3,
          rotationDeg: 0,
        });
      }
    } else if (r.type === 'bedroom') {
      const bw = Math.min(6, Math.max(4.5, r.widthFt - 2.4));
      const bd = Math.min(6.4, Math.max(4.6, r.depthFt * 0.48));
      items.push({
        id: `furn-bed-${r.id}`,
        kind: 'bed_double',
        label: 'Double Bed',
        floor: r.floor,
        xFt: Number((r.xFt + (r.widthFt - bw) / 2).toFixed(1)),
        yFt: Number((r.yFt + 0.8).toFixed(1)),
        widthFt: bw,
        depthFt: bd,
        rotationDeg: 0,
      });
      if (r.widthFt >= 8.5) {
        items.push({
          id: `furn-wardrobe-${r.id}`,
          kind: 'wardrobe',
          label: 'Wardrobe',
          floor: r.floor,
          xFt: Number((r.xFt + 0.6).toFixed(1)),
          yFt: Number((r.yFt + r.depthFt - 2.1).toFixed(1)),
          widthFt: Math.min(4.8, r.widthFt * 0.42),
          depthFt: 1.6,
          rotationDeg: 0,
        });
      }
    } else if (r.type === 'kitchen') {
      items.push({
        id: `furn-kitchen-${r.id}`,
        kind: 'kitchen_l',
        label: 'Kitchen Counter',
        floor: r.floor,
        xFt: Number((r.xFt + 0.5).toFixed(1)),
        yFt: Number((r.yFt + 0.5).toFixed(1)),
        widthFt: Math.max(4.5, r.widthFt - 1.0),
        depthFt: Math.min(6.2, r.depthFt - 1.2),
        rotationDeg: 0,
      });
    } else if (r.type === 'dining') {
      // Check if staircase sits inside or overlaps this dining room
      const hasStairInside =
        staircase &&
        staircase.floor === r.floor &&
        staircase.xFt < r.xFt + r.widthFt &&
        staircase.xFt + staircase.widthFt > r.xFt &&
        staircase.yFt < r.yFt + r.depthFt &&
        staircase.yFt + staircase.depthFt > r.yFt;

      if (hasStairInside && staircase) {
        const stairOnLeft =
          staircase.xFt + staircase.widthFt / 2 < r.xFt + r.widthFt / 2;
        const availStart = stairOnLeft
          ? staircase.xFt + staircase.widthFt + 0.6
          : r.xFt + 0.6;
        const availEnd = stairOnLeft
          ? r.xFt + r.widthFt - 0.6
          : staircase.xFt - 0.6;
        const availW = Math.max(2.8, availEnd - availStart);
        const dw = Math.min(4.8, Math.max(2.6, availW - 0.4));
        const dd = Math.min(3.2, Math.max(2.4, r.depthFt - 2.2));
        items.push({
          id: `furn-dining-${r.id}`,
          kind: 'dining_set',
          label: 'Dining Table',
          floor: r.floor,
          xFt: Number((availStart + Math.max(0, (availW - dw) / 2)).toFixed(1)),
          yFt: Number((r.yFt + (r.depthFt - dd) / 2).toFixed(1)),
          widthFt: dw,
          depthFt: dd,
          rotationDeg: 0,
        });
      } else {
        const dw = Math.min(5.2, Math.max(3.4, r.widthFt - 2.2));
        const dd = Math.min(3.4, Math.max(2.5, r.depthFt - 2.2));
        items.push({
          id: `furn-dining-${r.id}`,
          kind: 'dining_set',
          label: 'Dining Table',
          floor: r.floor,
          xFt: Number((r.xFt + (r.widthFt - dw) / 2).toFixed(1)),
          yFt: Number((r.yFt + (r.depthFt - dd) / 2).toFixed(1)),
          widthFt: dw,
          depthFt: dd,
          rotationDeg: 0,
        });
      }
    } else if (r.type === 'bathroom') {
      items.push({
        id: `furn-bath-${r.id}`,
        kind: 'wc_bath',
        label: 'Toilet & Sink',
        floor: r.floor,
        xFt: Number((r.xFt + 0.4).toFixed(1)),
        yFt: Number((r.yFt + 0.4).toFixed(1)),
        widthFt: Math.max(2.8, r.widthFt - 0.8),
        depthFt: Math.max(2.8, r.depthFt - 0.8),
        rotationDeg: 0,
      });
    } else if (r.type === 'parking') {
      const cw = Math.min(5.6, Math.max(4, r.widthFt - 1.8));
      const cd = Math.min(11, Math.max(6, r.depthFt - 1.6));
      items.push({
        id: `furn-car-${r.id}`,
        kind: 'car',
        label: 'Car',
        floor: r.floor,
        xFt: Number((r.xFt + (r.widthFt - cw) / 2).toFixed(1)),
        yFt: Number((r.yFt + 0.8).toFixed(1)),
        widthFt: cw,
        depthFt: cd,
        rotationDeg: 0,
      });
    } else if (r.type === 'pooja') {
      items.push({
        id: `furn-pooja-${r.id}`,
        kind: 'pooja_mandap',
        label: 'Mandir',
        floor: r.floor,
        xFt: Number((r.xFt + Math.max(0.4, r.widthFt / 2 - 1.2)).toFixed(1)),
        yFt: Number((r.yFt + 0.5).toFixed(1)),
        widthFt: Math.min(2.4, Math.max(1.5, r.widthFt - 0.8)),
        depthFt: 1.3,
        rotationDeg: 0,
      });
    }
  });
  return items;
}

export function recalculatePlanBOQ(
  rooms: FloorRoom[],
  tier: FinishTier,
  floors: 1 | 2,
  kitchenConfig?: KitchenConfig,
  brandSelections?: Partial<HousePlan['brandSelections']>,
  city?: string
): {
  builtUpSqFt: number;
  materialsBOQ: MaterialBOQItem[];
  costBreakdown: CostBreakdown;
  estimatedCostLakhs: number;
} {
  const builtUpSqFt = Math.max(
    250,
    Math.round(
      rooms
        .filter((r) => r.type !== 'balcony')
        .reduce((acc, r) => acc + r.widthFt * r.depthFt, 0) +
        rooms
          .filter((r) => r.type === 'balcony')
          .reduce((acc, r) => acc + r.widthFt * r.depthFt * 0.5, 0)
    )
  );
  const { civilPerSqFt, finishMultiplier } = TIER_RATES_INR[tier];

  const marbleArea = rooms
    .filter((r) => r.floorMaterial === 'Italian Marble')
    .reduce((a, r) => a + r.widthFt * r.depthFt, 0);
  const woodArea = rooms
    .filter((r) => r.floorMaterial === 'Teak Wood')
    .reduce((a, r) => a + r.widthFt * r.depthFt, 0);
  const coveCount = rooms.filter((r) => r.ceilingStyle && r.ceilingStyle !== 'plain').length;
  const accentCount = rooms.filter((r) => r.accentWall && r.accentWall !== 'none').length;

  const cementBags = Math.round(builtUpSqFt * (floors === 2 ? 0.46 : 0.43));
  const steelKg = Math.round(builtUpSqFt * (floors === 2 ? 4.1 : 3.7));
  const aacBlocks = Math.round(builtUpSqFt * 1.8);
  const tileSqFt = Math.round(builtUpSqFt * 1.15);
  const paintLiters = Math.round(builtUpSqFt * 0.14);

  const cementCost = cementBags * 390;
  const steelCost = Math.round(steelKg * 68);
  const aacCost = Math.round(aacBlocks * 68);
  const flooringUnitRate = Math.round(
    (80 + (marbleArea / builtUpSqFt) * 140 + (woodArea / builtUpSqFt) * 90) * finishMultiplier
  );
  const flooringCost = tileSqFt * flooringUnitRate;
  const paintCost = Math.round(paintLiters * 560 * finishMultiplier);
  const mepCost = Math.round(builtUpSqFt * 200 * finishMultiplier);

  const materialsBOQ: MaterialBOQItem[] = [
    {
      category: 'Structure',
      item: 'Cement (50 kg Bags)',
      itemHi: 'सीमेंट (50 किलो बोरी)',
      quantity: cementBags,
      unit: 'Bags',
      unitHi: 'बोरी',
      estimatedCostINR: cementCost,
      qualityNote: 'UltraTech / Ambuja OPC/PPC for foundation, columns & roof slab',
    },
    {
      category: 'Structure',
      item: 'TMT Steel Bars (Sariya)',
      itemHi: 'सरिया (TMT स्टील)',
      quantity: steelKg,
      unit: 'kg',
      unitHi: 'किलो',
      estimatedCostINR: steelCost,
      qualityNote: 'Tata Tiscon / Jindal Fe-550D earthquake-safe bars',
    },
    {
      category: 'Walls',
      item: 'AAC Light-Weight Blocks',
      itemHi: 'ईंट / लाइटवेट ब्लॉक',
      quantity: aacBlocks,
      unit: 'Blocks',
      unitHi: 'नग',
      estimatedCostINR: aacCost,
      qualityNote: '600×200×150mm thermal-insulated blocks (cooler rooms)',
    },
    {
      category: 'Flooring',
      item: 'Floor Tiles / Marble / Wood',
      itemHi: 'फर्श टाइल्स और मार्बल',
      quantity: tileSqFt,
      unit: 'sq.ft.',
      unitHi: 'वर्ग फुट',
      estimatedCostINR: flooringCost,
      qualityNote: `Simpolo / Italian Marble / Wood · ~₹${flooringUnitRate}/sq.ft.`,
    },
    {
      category: 'Paint',
      item: 'Putty, Primer & Designer Paint',
      itemHi: 'पुट्टी, प्राइमर और रंग',
      quantity: paintLiters,
      unit: 'Liters',
      unitHi: 'लीटर',
      estimatedCostINR: paintCost,
      qualityNote: 'Asian Paints / Berger interior & exterior coats',
    },
    {
      category: 'Wiring & Pipes',
      item: 'Electrical Wiring & Bathroom Pipes',
      itemHi: 'बिजली वायरिंग और नल-पाइप',
      quantity: 1,
      unit: `Full Home (${builtUpSqFt} sf)`,
      unitHi: 'पूरा घर पैकेज',
      estimatedCostINR: mepCost,
      qualityNote: 'Finolex FR copper wires, Legrand MCB & Jaquar/Astral bathware',
    },
  ];

  const kitchenAddOn =
    kitchenConfig?.layout === 'Island Open' ? 85000 : kitchenConfig?.layout === 'Parallel' ? 45000 : 25000;
  const interiorAddOn = coveCount * 18000 + accentCount * 22000 + kitchenAddOn;

  // Brand-specific differential adjustments if user picked explicit brand lines
  let brandDeltaINR = 0;
  if (brandSelections) {
    const fId = brandSelections.faucets ?? '';
    const pId = brandSelections.paint ?? '';
    const flId = brandSelections.flooring ?? '';
    const kId = brandSelections.kitchen ?? '';
    const dId = brandSelections.doors ?? '';
    const sId = brandSelections.structure ?? '';
    const eId = brandSelections.electrical ?? '';

    const bathCount = Math.max(1, rooms.filter((r) => r.type === 'bathroom').length);
    if (fId.includes('kohler-composed')) brandDeltaINR += bathCount * 28000;
    else if (fId.includes('lyric-gold')) brandDeltaINR += bathCount * 21000;
    else if (fId.includes('kohler-aleo') || fId.includes('kubix-black')) brandDeltaINR += bathCount * 12000;
    else if (fId.includes('hindware')) brandDeltaINR -= bathCount * 11000;

    if (pId.includes('ap-sage') || pId.includes('ap-terracotta')) brandDeltaINR += paintLiters * 180;
    else if (pId.includes('dulux')) brandDeltaINR -= paintLiters * 120;

    if (flId.includes('italian')) brandDeltaINR += Math.round(tileSqFt * 145);
    else if (flId.includes('greenlam')) brandDeltaINR += Math.round(tileSqFt * 75);
    else if (flId.includes('simpolo')) brandDeltaINR -= Math.round(tileSqFt * 25);

    if (kId.includes('greenply')) brandDeltaINR += 55000;
    else if (kId.includes('action')) brandDeltaINR -= 45000;

    if (dId.includes('fenesta')) brandDeltaINR += 72000;
    else if (dId.includes('burma-teak')) brandDeltaINR -= 32000;

    if (sId.includes('ambuja')) brandDeltaINR += Math.round(builtUpSqFt * 110);
    else if (sId.includes('jk')) brandDeltaINR -= Math.round(builtUpSqFt * 110);

    if (eId.includes('polycab')) brandDeltaINR += 34000;
    else if (eId.includes('rr')) brandDeltaINR -= 18000;
  }

  const cityMult = getCityMultiplier(city);
  const totalINR = Math.max(
    builtUpSqFt * 1200 * cityMult,
    (builtUpSqFt * civilPerSqFt + marbleArea * 75 + woodArea * 55 + interiorAddOn + brandDeltaINR) *
      cityMult
  );
  const totalLakhs = Number((totalINR / 100000).toFixed(1));

  const civilStructureLakhs = Number((totalLakhs * 0.48).toFixed(1));
  const finishingAndFlooringLakhs = Number((totalLakhs * 0.21).toFixed(1));
  const interiorWoodworkLakhs = Number((totalLakhs * 0.14).toFixed(1));
  const electricalPlumbingLakhs = Number((totalLakhs * 0.11).toFixed(1));
  const architectAndApprovalsLakhs = Number(
    Math.max(
      0.8,
      totalLakhs -
        civilStructureLakhs -
        finishingAndFlooringLakhs -
        interiorWoodworkLakhs -
        electricalPlumbingLakhs
    ).toFixed(1)
  );

  return {
    builtUpSqFt,
    materialsBOQ,
    costBreakdown: {
      civilStructureLakhs,
      finishingAndFlooringLakhs,
      electricalPlumbingLakhs,
      interiorWoodworkLakhs,
      architectAndApprovalsLakhs,
    },
    estimatedCostLakhs: totalLakhs,
  };
}

export function scoreProviderMatch(
  provider: ServiceProvider,
  plan: HousePlan
): { score: number; reason: string; reasonHi: string } {
  const budgetFits = plan.estimatedCostLakhs <= provider.maxBudgetLakhs;
  const score = budgetFits ? 96 : 86;
  const estTotal = Math.round(provider.ratePerSqFtINR * plan.totalBuiltUpSqFt);

  if (provider.role === 'Civil Contractor') {
    return {
      score,
      reason: `Builds ${plan.totalBuiltUpSqFt} sq.ft. homes · Est. ₹${(estTotal / 100000).toFixed(1)}L`,
      reasonHi: `आपके ${plan.totalBuiltUpSqFt} वर्ग फुट घर के लिए उपयुक्त · अनुमान ₹${(estTotal / 100000).toFixed(1)} लाख`,
    };
  }
  if (provider.role === 'Licensed Architect') {
    return {
      score,
      reason: `Handles ${plan.city} plan passing & ${plan.exteriorStyle} elevation`,
      reasonHi: `${plan.city} में नक्शा पास कराने और एलिवेशन डिज़ाइन के लिए`,
    };
  }
  if (provider.role === 'Interior Designer') {
    return {
      score,
      reason: `Expert in ${plan.kitchenConfig.layout} kitchen & "${plan.interiorTheme}" interiors`,
      reasonHi: `मॉड्यूलर किचन, वॉर्डरोब और इंटीरियर सजावट के लिए`,
    };
  }
  return {
    score,
    reason: `Available for site check & quality audit in ${plan.city}`,
    reasonHi: `${plan.city} में साइट विज़िट और क्वालिटी जांच के लिए उपलब्ध`,
  };
}

export function applyInteriorThemeToPlan(
  plan: HousePlan,
  themeName: InteriorThemeName
): HousePlan {
  const theme = INTERIOR_THEMES[themeName];
  const updatedRooms = plan.rooms.map((r) => {
    if (r.type === 'living' || r.type === 'dining' || r.type === 'passage') {
      return { ...r, wallColor: theme.livingWall, floorMaterial: theme.livingFloor };
    }
    if (r.type === 'bedroom') {
      return { ...r, wallColor: theme.bedroomWall, floorMaterial: theme.bedroomFloor };
    }
    if (r.type === 'kitchen') {
      return { ...r, wallColor: theme.kitchenWall };
    }
    if (r.type === 'bathroom') {
      return { ...r, wallColor: theme.bathWall };
    }
    return r;
  });

  const recalc = recalculatePlanBOQ(
    updatedRooms,
    plan.finishTier,
    plan.floors,
    plan.kitchenConfig,
    plan.brandSelections,
    plan.city
  );
  return {
    ...plan,
    interiorTheme: themeName,
    rooms: updatedRooms,
    ...recalc,
    totalBuiltUpSqFt: recalc.builtUpSqFt,
  };
}
