import { FinishTier, HousePlan } from '../types';

export interface ConstructionMaterialSpec {
  id: string;
  stageNumber: string;
  name: string;
  nameHi: string;
  category: string;
  whereUsed: string;
  whereUsedHi: string;
  quantity: number;
  unit: string;
  unitHi: string;
  unitRateINR: number;
  totalINR: number;
  brandsByTier: Record<FinishTier, string>;
  inspectionTip: string;
  inspectionTipHi: string;
  sourceMarket: string;
}

export interface ConstructionStageGuide {
  stageNumber: string;
  title: string;
  titleHi: string;
  weeksLabel: string;
  weeksLabelHi: string;
  budgetSharePct: number;
  summary: string;
  summaryHi: string;
  checklist: string[];
  checklistHi: string[];
}

export const CONSTRUCTION_STAGES: ConstructionStageGuide[] = [
  {
    stageNumber: '01',
    title: 'Foundation & Plinth',
    titleHi: 'नींव और प्लिंथ',
    weeksLabel: 'Wks 1–3',
    weeksLabelHi: 'सप्ताह 1–3',
    budgetSharePct: 12,
    summary: '4–5 ft footing, PCC bed & termite barrier.',
    summaryHi: '4–5 फीट नींव, PCC बेड और दीमक बचाव।',
    checklist: [
      'Anti-termite spray in footing pits & soil',
      '4-inch PCC bed (1:4:8) under steel mesh',
      'Plinth 2.5–3 ft above front road level',
    ],
    checklistHi: [
      'नींव और मिट्टी में दीमक-रोधी केमिकल',
      'जाली से पहले 4 इंच PCC (1:4:8) बेड',
      'सड़क से 2.5–3 फीट ऊंचा प्लिंथ लेवल',
    ],
  },
  {
    stageNumber: '02',
    title: 'RCC Pillars & Roof Slab',
    titleHi: 'पिलर और छत ढलाई',
    weeksLabel: 'Wks 4–10',
    weeksLabelHi: 'सप्ताह 4–10',
    budgetSharePct: 26,
    summary: 'Fe-550D steel bars, M20/M25 concrete & curing.',
    summaryHi: 'Fe-550D सरिया, M20/M25 कंक्रीट और तराई।',
    checklist: [
      'OPC 53 cement + M20/M25 concrete mix',
      'Check stirrup spacing (6 in) & bar weight',
      '14-day water ponding cure on roof slab',
    ],
    checklistHi: [
      'कॉलम व छत में OPC 53 सीमेंट व M20 मिक्स',
      'सरिया वजन व रिंग की दूरी (6 इंच) जांचें',
      'छत ढलाई के बाद 14 दिन पानी से पक्की तराई',
    ],
  },
  {
    stageNumber: '03',
    title: 'Walls & Plaster',
    titleHi: 'दीवार व प्लास्टर',
    weeksLabel: 'Wks 11–14',
    weeksLabelHi: 'सप्ताह 11–14',
    budgetSharePct: 14,
    summary: 'Thermal AAC blocks & crack-free plastering.',
    summaryHi: 'हल्के AAC ब्लॉक और मजबूत प्लास्टर।',
    checklist: [
      'Chicken wire mesh at column-wall joints',
      'PPC cement + washed river sand (1:4 / 1:5)',
      'Check wall plumb straightness with level',
    ],
    checklistHi: [
      'पिलर-दीवार जोड़ पर चिकन मेश जाली',
      'PPC सीमेंट और धुली नदी रेत से प्लास्टर',
      'एल्युमीनियम पट्टी से दीवार की सीध जांचें',
    ],
  },
  {
    stageNumber: '04',
    title: 'Waterproofing & Pipes',
    titleHi: 'वॉटरप्रूफिंग व पाइप',
    weeksLabel: 'Wks 15–17',
    weeksLabelHi: 'सप्ताह 15–17',
    budgetSharePct: 10,
    summary: 'Bathroom & terrace leak-proof sealing.',
    summaryHi: 'बाथरूम और छत की सीपेज सुरक्षा।',
    checklist: [
      '2 cross coats Dr. Fixit / Fosroc coating',
      '48-hr water ponding test before tiling',
      'Pressure-test CPVC concealed pipes',
    ],
    checklistHi: [
      'Dr. Fixit / Fosroc के 2 क्रॉस कोट',
      'टाइल्स से पहले 48 घंटे पानी लीकेज टेस्ट',
      'CPVC पाइप में प्रेशर पंप से जांच',
    ],
  },
  {
    stageNumber: '05',
    title: 'Wiring & Safety',
    titleHi: 'वायरिंग व सुरक्षा',
    weeksLabel: 'Wks 18–20',
    weeksLabelHi: 'सप्ताह 18–20',
    budgetSharePct: 8,
    summary: 'FR-LSH copper wires & shock-proof breakers.',
    summaryHi: 'फायर-सेफ कॉपर वायर और RCCB सुरक्षा।',
    checklist: [
      '1.5mm light, 2.5mm socket, 4.0mm AC wire',
      '30mA RCCB/ELCB breaker in main DB',
      'Photo-log concealed wall pipes pre-plaster',
    ],
    checklistHi: [
      'लाइट 1.5mm, सॉकेट 2.5mm, AC 4.0mm वायर',
      'मेन बोर्ड में 30mA RCCB/ELCB ब्रेकर',
      'प्लास्टर से पहले पाइप रूट की फोटो रखें',
    ],
  },
  {
    stageNumber: '06',
    title: 'Flooring & Kitchen',
    titleHi: 'फ्लोरिंग व किचन',
    weeksLabel: 'Wks 21–28',
    weeksLabelHi: 'सप्ताह 21–28',
    budgetSharePct: 21,
    summary: 'Vitrified slabs, marine ply kitchen & bathware.',
    summaryHi: 'मार्बल/टाइल्स, वॉटरप्रूफ किचन व नल।',
    checklist: [
      'Tile adhesive (Roff/Laticrete) for 4×2 slabs',
      'BWR 710 marine ply in wet kitchen zones',
      'Verify 1:100 bath floor slope to drain',
    ],
    checklistHi: [
      'बड़ी टाइल्स के लिए टाइल एडहेसिव उपयोग करें',
      'किचन में सिर्फ BWR 710 वॉटरप्रूफ प्लाई',
      'बाथरूम में नाली की ओर सही ढलान जांचें',
    ],
  },
  {
    stageNumber: '07',
    title: 'Putty, Paint & Keys',
    titleHi: 'पुट्टी, पेंट व हैंडओवर',
    weeksLabel: 'Wks 29–32',
    weeksLabelHi: 'सप्ताह 29–32',
    budgetSharePct: 9,
    summary: '2-coat putty, weather shield & final checks.',
    summaryHi: '2 कोट पुट्टी, वेदर पेंट और फाइनल जांच।',
    checklist: [
      'Cure plaster 21+ days before wall putty',
      'Damp-proof primer + 2 coats exterior paint',
      'Test every lock, switch & tap pre-handover',
    ],
    checklistHi: [
      'प्लास्टर के 21 दिन बाद ही 2 कोट पुट्टी',
      'प्राइमर + 2 कोट वेदरप्रूफ एक्सटीरियर पेंट',
      'चाबी लेने से पहले हर नल, लॉक व स्विच जांचें',
    ],
  },
];

export function buildDetailedMaterialGuide(plan: HousePlan): ConstructionMaterialSpec[] {
  const sf = plan.totalBuiltUpSqFt;
  const tier = plan.finishTier;
  const isDuplex = plan.floors === 2;
  const mult = tier === 'Premium' ? 1.28 : tier === 'Economy' ? 0.85 : 1.0;

  const cementBags = Math.round(sf * (isDuplex ? 0.46 : 0.43));
  const cementRate = tier === 'Premium' ? 425 : tier === 'Economy' ? 370 : 395;

  const steelKg = Math.round(sf * (isDuplex ? 4.1 : 3.7));
  const steelRate = tier === 'Premium' ? 74 : tier === 'Economy' ? 63 : 68;

  const sandCuFt = Math.round(sf * 1.75);
  const sandRate = 58;

  const aggCuFt = Math.round(sf * 2.65);
  const aggRate = 42;

  const aacBlocks = Math.round(sf * 1.8);
  const aacRate = 68;

  const waterproofArea = Math.round(sf * 0.65);
  const wpRate = tier === 'Premium' ? 88 : tier === 'Economy' ? 55 : 68;

  const tileSqFt = Math.round(sf * 1.15);
  const marbleArea = plan.rooms
    .filter((r) => r.floorMaterial === 'Italian Marble')
    .reduce((a, r) => a + r.widthFt * r.depthFt, 0);
  const tileRate = Math.round((82 + (marbleArea / sf) * 145) * mult);

  const wireCoils = Math.max(8, Math.round(sf / 68));
  const wireRate = tier === 'Premium' ? 2450 : tier === 'Economy' ? 1750 : 2050;

  const bathCount = Math.max(1, plan.rooms.filter((r) => r.type === 'bathroom').length);
  const plumbingCost = Math.round(bathCount * 36000 * mult);

  const kitchenCost =
    Math.round(
      (plan.kitchenConfig?.layout === 'Island Open'
        ? 235000
        : plan.kitchenConfig?.layout === 'Parallel'
        ? 180000
        : 145000) * mult
    );

  const doorCount = Math.max(4, plan.doors?.length || 6);
  const doorRate = tier === 'Premium' ? 28500 : tier === 'Economy' ? 14500 : 20500;

  const paintLiters = Math.round(sf * 0.13);
  const paintRate = Math.round(440 * mult);

  return [
    {
      id: 'spec-cement',
      stageNumber: '01–03',
      name: 'OPC 53 & PPC Cement',
      nameHi: 'OPC 53 व PPC सीमेंट',
      category: 'Structure',
      whereUsed: 'Columns & slab (OPC 53), plaster (PPC)',
      whereUsedHi: 'कॉलम-छत (OPC 53) व प्लास्टर (PPC)',
      quantity: cementBags,
      unit: 'Bags',
      unitHi: 'बोरी',
      unitRateINR: cementRate,
      totalINR: cementBags * cementRate,
      brandsByTier: {
        Economy: 'JK Super / Birla Shakti',
        Standard: 'UltraTech / Ambuja',
        Premium: 'UltraTech Premium / ACC Gold',
      },
      inspectionTip: 'Bag date must be under 90 days',
      inspectionTipHi: '90 दिन से पुरानी सीमेंट न लें',
      sourceMarket: 'Udhna Rd Depot, Surat',
    },
    {
      id: 'spec-steel',
      stageNumber: '02',
      name: 'Fe-550D TMT Steel',
      nameHi: 'Fe-550D सरिया',
      category: 'Structure',
      whereUsed: 'Footings, columns, beams & slab',
      whereUsedHi: 'नींव, पिलर, बीम और छत',
      quantity: steelKg,
      unit: 'kg',
      unitHi: 'किलो',
      unitRateINR: steelRate,
      totalINR: steelKg * steelRate,
      brandsByTier: {
        Economy: 'Kamdhenu Fe-500D',
        Standard: 'Tata Tiscon / JSW Fe-550D',
        Premium: 'Tata Tiscon Epoxy Coated',
      },
      inspectionTip: 'Verify ISI stamp & 1m sample weight',
      inspectionTipHi: 'ISI मार्का और 1 मीटर वजन जांचें',
      sourceMarket: 'Pandesara GIDC, Surat',
    },
    {
      id: 'spec-sand',
      stageNumber: '01–03',
      name: 'Washed River Sand',
      nameHi: 'धुली नदी रेत',
      category: 'Structure',
      whereUsed: 'Concrete casting & wall plaster',
      whereUsedHi: 'ढलाई और दीवार प्लास्टर',
      quantity: sandCuFt,
      unit: 'cu.ft.',
      unitHi: 'घन फुट',
      unitRateINR: sandRate,
      totalINR: sandCuFt * sandRate,
      brandsByTier: {
        Economy: 'Screened M-Sand',
        Standard: 'Tapi River Washed',
        Premium: 'Double-Washed Fine Sand',
      },
      inspectionTip: 'Rub wet sand—zero mud residue',
      inspectionTipHi: 'हाथ में मिट्टी न चिपके (साफ रेत)',
      sourceMarket: 'Kamrej Yard, Surat',
    },
    {
      id: 'spec-aggregate',
      stageNumber: '01–02',
      name: 'Stone Aggregate (20/10mm)',
      nameHi: 'काली गिट्टी (20/10mm)',
      category: 'Structure',
      whereUsed: 'M20/M25 footings, columns & slab',
      whereUsedHi: 'नींव, कॉलम और छत कंक्रीट',
      quantity: aggCuFt,
      unit: 'cu.ft.',
      unitHi: 'घन फुट',
      unitRateINR: aggRate,
      totalINR: aggCuFt * aggRate,
      brandsByTier: {
        Economy: 'Crusher 20mm Stone',
        Standard: 'Cubical Black Trap',
        Premium: 'Washed Graded Basalt',
      },
      inspectionTip: 'Prefer cubical hard black stone',
      inspectionTipHi: 'चपटी की जगह चौकोर काली गिट्टी लें',
      sourceMarket: 'Chikhli Quarry Depot',
    },
    {
      id: 'spec-aac',
      stageNumber: '03',
      name: 'AAC Wall Blocks',
      nameHi: 'AAC थर्मल ब्लॉक',
      category: 'Walls',
      whereUsed: '6-in outer & 4-in partition walls',
      whereUsedHi: 'बाहरी 6 इंच व अंदर 4 इंच दीवार',
      quantity: aacBlocks,
      unit: 'Blocks',
      unitHi: 'ब्लॉक',
      unitRateINR: aacRate,
      totalINR: aacBlocks * aacRate,
      brandsByTier: {
        Economy: 'Class-1 Red Bricks',
        Standard: 'Magicrete / Ecolite AAC',
        Premium: 'Siporex AAC + Adhesive',
      },
      inspectionTip: 'Use thin-bed adhesive for less plaster',
      inspectionTipHi: 'ब्लॉक एडहेसिव से प्लास्टर खर्च घटता है',
      sourceMarket: 'Sachin Hwy Yard, Surat',
    },
    {
      id: 'spec-waterproof',
      stageNumber: '04',
      name: 'Waterproofing Coats',
      nameHi: 'वॉटरप्रूफिंग केमिकल',
      category: 'Waterproofing',
      whereUsed: 'Bathrooms, balconies & main terrace',
      whereUsedHi: 'बाथरूम, बालकनी और छत',
      quantity: waterproofArea,
      unit: 'sq.ft.',
      unitHi: 'वर्ग फुट',
      unitRateINR: wpRate,
      totalINR: waterproofArea * wpRate,
      brandsByTier: {
        Economy: 'Dr. Fixit LW+ Additive',
        Standard: 'Dr. Fixit Pidifin 2K',
        Premium: 'Fosroc + Fibre Mesh',
      },
      inspectionTip: 'Mandatory 48-hr bath water test',
      inspectionTipHi: 'टाइल्स से पहले 48 घंटे पानी जांच',
      sourceMarket: 'Adajan Chemical Hub, Surat',
    },
    {
      id: 'spec-electrical',
      stageNumber: '05',
      name: 'FR-LSH Copper Wiring',
      nameHi: 'कॉपर वायर व MCB',
      category: 'Electrical',
      whereUsed: 'Concealed conduits, AC lines & DB',
      whereUsedHi: 'अंडरग्राउंड वायर, स्विच व DB',
      quantity: wireCoils,
      unit: 'Coils',
      unitHi: 'बंडल',
      unitRateINR: wireRate,
      totalINR: wireCoils * wireRate,
      brandsByTier: {
        Economy: 'RR Kabel + Anchor',
        Standard: 'Finolex + Legrand Mylinc',
        Premium: 'Polycab + Schneider',
      },
      inspectionTip: '4.0mm wire for AC & copper earthing',
      inspectionTipHi: 'AC के लिए 4.0mm तार व पक्की अर्थिंग',
      sourceMarket: 'Varachha Hardware, Surat',
    },
    {
      id: 'spec-plumbing',
      stageNumber: '04 & 06',
      name: 'CPVC & Bathware',
      nameHi: 'CPVC पाइप व नल',
      category: 'Plumbing',
      whereUsed: `${bathCount} bathrooms & kitchen plumbing`,
      whereUsedHi: `${bathCount} बाथरूम व किचन पाइप`,
      quantity: bathCount,
      unit: 'Bath Sets',
      unitHi: 'सेट',
      unitRateINR: Math.round(plumbingCost / bathCount),
      totalINR: plumbingCost,
      brandsByTier: {
        Economy: 'Supreme CPVC + Cera',
        Standard: 'Astral CPVC + Jaquar',
        Premium: 'Astral + Kohler / Grohe',
      },
      inspectionTip: 'SDR-11 thick pipes for hot geyser lines',
      inspectionTipHi: 'गर्म पानी के लिए SDR-11 मोटा पाइप',
      sourceMarket: 'Varachha Sanitary, Surat',
    },
    {
      id: 'spec-flooring',
      stageNumber: '06',
      name: 'Tiles & Marble Flooring',
      nameHi: 'मार्बल व विट्रिफाइड टाइल्स',
      category: 'Flooring',
      whereUsed: `${plan.rooms[0]?.floorMaterial || 'Italian Marble'} & anti-skid`,
      whereUsedHi: 'हॉल, बेडरूम व बाथरूम फर्श',
      quantity: tileSqFt,
      unit: 'sq.ft.',
      unitHi: 'वर्ग फुट',
      unitRateINR: tileRate,
      totalINR: tileSqFt * tileRate,
      brandsByTier: {
        Economy: 'Johnson / Morbi 2×2 ft',
        Standard: 'Simpolo / Kajaria 4×2 GVT',
        Premium: 'Italian Marble + Kajaria',
      },
      inspectionTip: 'Use epoxy grout in wet bath joints',
      inspectionTipHi: 'बाथरूम में एपॉक्सी ग्राउट भरवाएं',
      sourceMarket: 'Vesu Ceramic Studio, Surat',
    },
    {
      id: 'spec-kitchen',
      stageNumber: '06',
      name: `${plan.kitchenConfig?.layout || 'L-Shape'} Modular Kitchen`,
      nameHi: `मॉड्यूलर किचन (${plan.kitchenConfig?.layout || 'L-Shape'})`,
      category: 'Kitchen & Wood',
      whereUsed: 'BWR 710 ply, hardware & stone top',
      whereUsedHi: 'वॉटरप्रूफ प्लाई, चैनल व काउंटरटॉप',
      quantity: 1,
      unit: 'Complete Set',
      unitHi: 'पूरा किचन',
      unitRateINR: kitchenCost,
      totalINR: kitchenCost,
      brandsByTier: {
        Economy: 'MR Ply + Granite Top',
        Standard: 'Century BWR 710 + Hettich',
        Premium: 'HDHMR + Blum + Quartz',
      },
      inspectionTip: '2mm PVC edge-band on all shutters',
      inspectionTipHi: 'सभी पल्लों पर 2mm PVC एज-बैंडिंग',
      sourceMarket: 'Piplod Kitchen Studio, Surat',
    },
    {
      id: 'spec-doors',
      stageNumber: '06',
      name: 'Teak & UPVC Doors',
      nameHi: 'सागवान व UPVC दरवाजे',
      category: 'Doors & Windows',
      whereUsed: `${doorCount} doors & glazed windows`,
      whereUsedHi: `${doorCount} दरवाजे व स्लाइडिंग खिड़की`,
      quantity: doorCount,
      unit: 'Sets',
      unitHi: 'सेट',
      unitRateINR: doorRate,
      totalINR: doorCount * doorRate,
      brandsByTier: {
        Economy: 'Flush Door + Aluminum',
        Standard: 'Teak Veneer + UPVC Glass',
        Premium: 'Solid Burma Teak + Yale',
      },
      inspectionTip: 'WPC waterproof frames in bathrooms',
      inspectionTipHi: 'बाथरूम में सिर्फ WPC चौखट लगवाएं',
      sourceMarket: 'Udhna Timber Mart, Surat',
    },
    {
      id: 'spec-paint',
      stageNumber: '07',
      name: 'Putty & Weather Paint',
      nameHi: 'पुट्टी व वेदर पेंट',
      category: 'Painting',
      whereUsed: '2-coat putty, interior & exterior coat',
      whereUsedHi: '2 कोट पुट्टी व अंदर-बाहर पेंट',
      quantity: paintLiters,
      unit: 'Liters',
      unitHi: 'लीटर',
      unitRateINR: paintRate,
      totalINR: paintLiters * paintRate,
      brandsByTier: {
        Economy: 'Birla Putty + Tractor',
        Standard: 'Birla + Asian Royale / Apex',
        Premium: 'Royale Health + Protek',
      },
      inspectionTip: 'Side-torch test putty smoothness',
      inspectionTipHi: 'टॉर्च से पुट्टी की घिसाई चेक करें',
      sourceMarket: 'Adajan Colour Hub, Surat',
    },
  ];
}
