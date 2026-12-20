import {
  FurnitureKind,
  FurniturePlacement,
  GateDesignStyle,
  StairDesignStyle,
} from '../types';

export type AssetCategoryId =
  | 'living'
  | 'bedroom'
  | 'kitchen_dining'
  | 'bath_pooja'
  | 'study_outdoor'
  | 'gates_stairs_cars';

export interface AssetPatternOption {
  id: string;
  brand: string;
  label: string;
  labelHi: string;
  hex: string;
  priceINR: number;
  styleNote: string;
  styleNoteHi: string;
}

export interface AssetModuleSpec {
  kind: FurnitureKind;
  category: AssetCategoryId;
  label: string;
  labelHi: string;
  image: string;
  w: number;
  d: number;
  patterns: AssetPatternOption[];
}

export interface ArchitecturalModulePreset {
  id: string;
  archKind: 'gate' | 'staircase';
  brand: string;
  label: string;
  labelHi: string;
  image: string;
  hex: string;
  priceINR: number;
  styleNote: string;
  styleNoteHi: string;
  gateStyle?: GateDesignStyle;
  stairStyle?: StairDesignStyle;
}

export type StudioDragPayload =
  | {
      type: 'furniture';
      kind: FurnitureKind;
      patternId: string;
    }
  | {
      type: 'architecture';
      archKind: 'gate' | 'staircase';
      presetId: string;
    };

export const ASSET_CATEGORIES: {
  id: AssetCategoryId;
  label: string;
  labelHi: string;
  subtitle: string;
  subtitleHi: string;
  image: string;
  barHex: string;
}[] = [
  {
    id: 'living',
    label: 'Living Room',
    labelHi: 'लिविंग रूम',
    subtitle: 'Sofa, TV, Tables',
    subtitleHi: 'सोफा, TV, टेबल',
    image: '/src/assets/images/indian_living_interior_1797401837456.jpg',
    barHex: '#9E7B3B',
  },
  {
    id: 'bedroom',
    label: 'Bedroom',
    labelHi: 'बेडरूम',
    subtitle: 'Beds & Wardrobe',
    subtitleHi: 'बेड व अलमारी',
    image: '/src/assets/images/indian_master_bedroom_1797413179007.jpg',
    barHex: '#334155',
  },
  {
    id: 'kitchen_dining',
    label: 'Kitchen & Dining',
    labelHi: 'किचन व डाइनिंग',
    subtitle: 'Kitchen, Dining, Bar',
    subtitleHi: 'किचन, डाइनिंग, बार',
    image: '/src/assets/images/indian_modular_kitchen_1797401838278.jpg',
    barHex: '#2F6F5E',
  },
  {
    id: 'gates_stairs_cars',
    label: 'Car, Gate & Stairs',
    labelHi: 'कार, गेट व सीढ़ी',
    subtitle: 'Cars, Main Gate, Stairs',
    subtitleHi: 'कार, गेट, सीढ़ी',
    image: '/src/assets/images/indian_modern_villa_1797401838286.jpg',
    barHex: '#7C4D2B',
  },
  {
    id: 'bath_pooja',
    label: 'Bath & Pooja',
    labelHi: 'बाथरूम व पूजा',
    subtitle: 'Bath, Tub, Mandir',
    subtitleHi: 'बाथ, टब, मंदिर',
    image: '/src/assets/images/designer_bath_jaquar_1797412121013.jpg',
    barHex: '#0284C7',
  },
  {
    id: 'study_outdoor',
    label: 'Balcony & Study',
    labelHi: 'बालकनी व स्टडी',
    subtitle: 'Desk, Jhula, Plants',
    subtitleHi: 'डेस्क, झूला, पौधे',
    image: '/src/assets/images/rooftop_terrace_lounge_1797412121093.jpg',
    barHex: '#B4532A',
  },
];

export const GATE_DESIGNS: ArchitecturalModulePreset[] = [
  {
    id: 'gate-tata-teak-louver',
    archKind: 'gate',
    brand: 'Tata Pravesh',
    label: 'Teak Louver Slider',
    labelHi: 'टीक लौवर गेट',
    image: '/src/assets/images/model_main_gate_1797417725684.jpg',
    hex: '#8C5730',
    priceINR: 85000,
    styleNote: 'Charcoal MS frame + Burma teak slats',
    styleNoteHi: 'चारकोल स्टील व सागवान स्लैट्स',
    gateStyle: {
      designId: 'gate-tata-teak-louver',
      brand: 'Tata Pravesh',
      label: 'Teak Louver Slider',
      labelHi: 'टीक लौवर गेट',
      hex: '#8C5730',
      variant: 'teak_ms',
    },
  },
  {
    id: 'gate-jindal-cnc-brass',
    archKind: 'gate',
    brand: 'Jindal Stainless',
    label: 'Royal CNC Brass',
    labelHi: 'CNC ब्रास गेट',
    image: '/src/assets/images/model_main_gate_1797417725684.jpg',
    hex: '#C49A45',
    priceINR: 112000,
    styleNote: 'Brushed gold trim + laser panel',
    styleNoteHi: 'ब्रास गोल्ड व लेज़र पैनल',
    gateStyle: {
      designId: 'gate-jindal-cnc-brass',
      brand: 'Jindal Stainless',
      label: 'Royal CNC Brass',
      labelHi: 'CNC ब्रास गेट',
      hex: '#C49A45',
      variant: 'cnc_brass',
    },
  },
  {
    id: 'gate-fenesta-slate',
    archKind: 'gate',
    brand: 'Fenesta',
    label: 'Anthracite Batten',
    labelHi: 'मैट एन्थ्रेसाइट गेट',
    image: '/src/assets/images/model_main_gate_1797417725684.jpg',
    hex: '#1E293B',
    priceINR: 94000,
    styleNote: 'Powder-coated slate louvers',
    styleNoteHi: 'मॉडर्न स्लेट लौवर व लाइट्स',
    gateStyle: {
      designId: 'gate-fenesta-slate',
      brand: 'Fenesta',
      label: 'Anthracite Batten',
      labelHi: 'मैट एन्थ्रेसाइट गेट',
      hex: '#1E293B',
      variant: 'slate_steel',
    },
  },
];

export const STAIR_DESIGNS: ArchitecturalModulePreset[] = [
  {
    id: 'stair-saintgobain-mono',
    archKind: 'staircase',
    brand: 'Saint-Gobain',
    label: 'Glass & Teak Spine',
    labelHi: 'ग्लास व टीक सीढ़ी',
    image: '/src/assets/images/indian_dining_staircase_1797413181837.jpg',
    hex: '#9A6338',
    priceINR: 165000,
    styleNote: 'Toughened glass + solid teak steps',
    styleNoteHi: 'टफन ग्लास व सागवान स्टेप्स',
    stairStyle: {
      designId: 'stair-saintgobain-mono',
      brand: 'Saint-Gobain',
      label: 'Glass & Teak Spine',
      labelHi: 'ग्लास व टीक सीढ़ी',
      hex: '#9A6338',
      variant: 'mono_glass',
    },
  },
  {
    id: 'stair-statuario-brass',
    archKind: 'staircase',
    brand: 'Italian Marble',
    label: 'Marble & Gold Rail',
    labelHi: 'मार्बल व गोल्ड सीढ़ी',
    image: '/src/assets/images/indian_dining_staircase_1797413181837.jpg',
    hex: '#E6D3B3',
    priceINR: 215000,
    styleNote: 'Statuario treads + brushed brass rail',
    styleNoteHi: 'इटैलियन मार्बल व ब्रास रेलिंग',
    stairStyle: {
      designId: 'stair-statuario-brass',
      brand: 'Italian Marble',
      label: 'Marble & Gold Rail',
      labelHi: 'मार्बल व गोल्ड सीढ़ी',
      hex: '#E6D3B3',
      variant: 'floating_marble',
    },
  },
  {
    id: 'stair-jindal-industrial',
    archKind: 'staircase',
    brand: 'Jindal Steel',
    label: 'Matte Black Spine',
    labelHi: 'मैट ब्लैक सीढ़ी',
    image: '/src/assets/images/indian_dining_staircase_1797413181837.jpg',
    hex: '#334155',
    priceINR: 142000,
    styleNote: 'Smoked walnut + black steel rail',
    styleNoteHi: 'स्मोक वॉलनट व ब्लैक स्टील',
    stairStyle: {
      designId: 'stair-jindal-industrial',
      brand: 'Jindal Steel',
      label: 'Matte Black Spine',
      labelHi: 'मैट ब्लैक सीढ़ी',
      hex: '#334155',
      variant: 'steel_teak',
    },
  },
];

export const ASSET_MODULES: AssetModuleSpec[] = [
  {
    kind: 'sofa_l',
    category: 'living',
    label: 'L-Shape Sofa',
    labelHi: 'L-शेप सोफा',
    image: '/src/assets/images/model_sofa_studio_1797417724570.jpg',
    w: 7,
    d: 3,
    patterns: [
      {
        id: 'godrej-solis-ivory',
        brand: 'Godrej Interio',
        label: 'Solis Ivory',
        labelHi: 'सोलिस आइवरी',
        hex: '#F4EFE6',
        priceINR: 68000,
        styleNote: 'Plush linen L-chaise + marble table',
        styleNoteHi: 'लिनेन सोफा व मार्बल टेबल',
      },
      {
        id: 'godrej-alton-emerald',
        brand: 'Godrej Interio',
        label: 'Alton Sage',
        labelHi: 'सेज वेलवेट',
        hex: '#4A6B5C',
        priceINR: 74500,
        styleNote: 'Emerald velvet + teak legs',
        styleNoteHi: 'सेज ग्रीन व टीक लेग्स',
      },
      {
        id: 'urbanladder-malabar-tan',
        brand: 'Urban Ladder',
        label: 'Malabar Tan',
        labelHi: 'टैन लेदर',
        hex: '#9A5B34',
        priceINR: 92000,
        styleNote: 'Cognac leather + brass trim',
        styleNoteHi: 'कॉन्यैक लेदर व ब्रास',
      },
      {
        id: 'urbanladder-apollo-slate',
        brand: 'Urban Ladder',
        label: 'Apollo Slate',
        labelHi: 'अपोलो चारकोल',
        hex: '#475569',
        priceINR: 79000,
        styleNote: 'Wide lounge arms + cushions',
        styleNoteHi: 'वाइड आर्मरेस्ट सोफा',
      },
      {
        id: 'ikea-kivik-linen',
        brand: 'IKEA',
        label: 'KIVIK Beige',
        labelHi: 'किविक बेज',
        hex: '#E7E0D3',
        priceINR: 54000,
        styleNote: 'Scandinavian deep seat',
        styleNoteHi: 'नॉर्डिक डीप सीट सोफा',
      },
      {
        id: 'durian-monaco-navy',
        brand: 'Durian',
        label: 'Monaco Navy',
        labelHi: 'रॉयल ब्लू',
        hex: '#1E3A5F',
        priceINR: 88000,
        styleNote: 'Tufted lounge + brass ferrules',
        styleNoteHi: 'रॉयल नेवी वेलवेट सोफा',
      },
    ],
  },
  {
    kind: 'tv_unit',
    category: 'living',
    label: 'TV & Console',
    labelHi: 'TV यूनिट',
    image: '/src/assets/images/model_tv_console_1797417725300.jpg',
    w: 5.5,
    d: 1.4,
    patterns: [
      {
        id: 'sony-bravia-walnut',
        brand: 'Sony Bravia',
        label: '65" Walnut Wall',
        labelHi: '65" वॉलनट पैनल',
        hex: '#7A4E2D',
        priceINR: 145000,
        styleNote: 'Fluted walnut louvers + LED',
        styleNoteHi: 'वॉलनट स्लैट व LED लाइट',
      },
      {
        id: 'sony-xr-statuario',
        brand: 'Sony Bravia',
        label: '75" Marble Wall',
        labelHi: '75" मार्बल वॉल',
        hex: '#E8E3D9',
        priceINR: 192000,
        styleNote: 'Statuario marble + soundbar',
        styleNoteHi: 'मार्बल वॉल व साउंडबार',
      },
      {
        id: 'samsung-frame-teak',
        brand: 'Samsung',
        label: 'Frame Teak',
        labelHi: 'फ्रेम टीक टीवी',
        hex: '#A86E40',
        priceINR: 118000,
        styleNote: 'Art frame TV + floating oak deck',
        styleNoteHi: 'आर्ट-फ्रेम टीवी व कंसोल',
      },
      {
        id: 'samsung-qled-charcoal',
        brand: 'Samsung',
        label: 'QLED Charcoal',
        labelHi: 'मैट चारकोल',
        hex: '#1E293B',
        priceINR: 134000,
        styleNote: 'Floating matte slate media unit',
        styleNoteHi: 'फ्लोटिंग चारकोल यूनिट',
      },
      {
        id: 'lg-oled-ivory',
        brand: 'LG OLED',
        label: 'Evo Ivory',
        labelHi: 'OLED आइवरी',
        hex: '#F1ECE3',
        priceINR: 129000,
        styleNote: 'PU ivory bench + brass inlay',
        styleNoteHi: 'आइवरी PU कंसोल',
      },
    ],
  },
  {
    kind: 'center_table',
    category: 'living',
    label: 'Center Table',
    labelHi: 'सेंटर टेबल',
    image: '/src/assets/images/indian_living_interior_1797401837456.jpg',
    w: 3.5,
    d: 2.2,
    patterns: [
      {
        id: 'durian-fluted-marble',
        brand: 'Durian',
        label: 'Onyx Marble',
        labelHi: 'मार्बल ड्रम',
        hex: '#F5F2EB',
        priceINR: 28000,
        styleNote: 'Ribbed stone pedestal + top',
        styleNoteHi: 'फ्लूटेड मार्बल टेबल',
      },
      {
        id: 'urbanladder-smoked-brass',
        brand: 'Urban Ladder',
        label: 'Glass & Brass',
        labelHi: 'स्मोक ग्लास',
        hex: '#334155',
        priceINR: 22500,
        styleNote: 'Smoked glass + gold ring',
        styleNoteHi: 'टिंटेड ग्लास व ब्रास',
      },
      {
        id: 'pepperfry-live-teak',
        brand: 'Pepperfry',
        label: 'Sheesham Nest',
        labelHi: 'शीशम टेबल',
        hex: '#7A4E2D',
        priceINR: 18500,
        styleNote: 'Solid Sagwan coffee table',
        styleNoteHi: 'सागवान वुड टेबल',
      },
    ],
  },
  {
    kind: 'bed_double',
    category: 'bedroom',
    label: 'King / Double Bed',
    labelHi: 'डबल बेड',
    image: '/src/assets/images/model_bed_studio_1797417723103.jpg',
    w: 6,
    d: 6.5,
    patterns: [
      {
        id: 'wakefit-sheesham-beige',
        brand: 'Wakefit',
        label: 'Fluted Beige',
        labelHi: 'फ्लूटेड बेज',
        hex: '#D6CFC2',
        priceINR: 42000,
        styleNote: 'Tall fluted headboard + lamps',
        styleNoteHi: 'फ्लूटेड हेडबोर्ड व लैंप',
      },
      {
        id: 'godrej-crest-indigo',
        brand: 'Godrej Interio',
        label: 'Crest Indigo',
        labelHi: 'इंडिगो बेड',
        hex: '#334155',
        priceINR: 58000,
        styleNote: 'Upholstered bench + brass lamps',
        styleNoteHi: 'फुट-बेंच व स्लेट बेड',
      },
      {
        id: 'urbanladder-baltoro-sage',
        brand: 'Urban Ladder',
        label: 'Baltoro Sage',
        labelHi: 'सेज प्लेटफॉर्म',
        hex: '#52796F',
        priceINR: 54000,
        styleNote: 'Low Japanese-Indian teak bed',
        styleNoteHi: 'लो-प्रोफाइल टीक बेड',
      },
      {
        id: 'durian-pearl-hydraulic',
        brand: 'Durian',
        label: 'Pearl Velvet',
        labelHi: 'पर्ल वेलवेट',
        hex: '#F1ECE3',
        priceINR: 72000,
        styleNote: 'Luxury hydraulic storage bed',
        styleNoteHi: 'लक्ज़री स्टोरेज बेड',
      },
    ],
  },
  {
    kind: 'wardrobe',
    category: 'bedroom',
    label: 'Wardrobe',
    labelHi: 'वॉर्डरोब / अलमारी',
    image: '/src/assets/images/model_wardrobe_studio_1797417724152.jpg',
    w: 5.5,
    d: 2,
    patterns: [
      {
        id: 'hettich-fluted-glass',
        brand: 'Hettich',
        label: 'Smoked Glass LED',
        labelHi: 'स्मोक ग्लास LED',
        hex: '#CBD5E1',
        priceINR: 92000,
        styleNote: 'Black alu frame + warm LED strip',
        styleNoteHi: 'फ्लूटेड ग्लास व LED लाइट',
      },
      {
        id: 'godrej-kreation-ivory',
        brand: 'Godrej Interio',
        label: 'Kreation Ivory',
        labelHi: 'आइवरी मैट',
        hex: '#F1ECE3',
        priceINR: 74000,
        styleNote: 'Seamless PU doors + brass pulls',
        styleNoteHi: 'मैट PU व ब्रास हैंडल',
      },
      {
        id: 'century-cane-teak',
        brand: 'Century Veneer',
        label: 'Cane & Teak',
        labelHi: 'केन व सागवान',
        hex: '#B08556',
        priceINR: 86000,
        styleNote: 'Natural rattan weave + teak frame',
        styleNoteHi: 'रतन केन व टीक फ्रेम',
      },
    ],
  },
  {
    kind: 'kitchen_l',
    category: 'kitchen_dining',
    label: 'Modular Kitchen',
    labelHi: 'मॉड्यूलर किचन',
    image: '/src/assets/images/indian_modular_kitchen_1797401838278.jpg',
    w: 7,
    d: 5.5,
    patterns: [
      {
        id: 'sleek-sage-quartz',
        brand: 'Sleek Asian Paints',
        label: 'Sage Quartz',
        labelHi: 'सेज व क्वार्ट्ज़',
        hex: '#52796F',
        priceINR: 210000,
        styleNote: '4-burner chimney, sink & fridge',
        styleNoteHi: 'चिमनी, डबल सिंक व फ्रिज',
      },
      {
        id: 'sleek-ivory-gloss',
        brand: 'Sleek Asian Paints',
        label: 'Ivory PU',
        labelHi: 'आइवरी ग्लॉस',
        hex: '#F2EEE5',
        priceINR: 185000,
        styleNote: 'Gloss acrylic shutters + LED',
        styleNoteHi: 'ग्लॉस एक्रिलिक व LED',
      },
      {
        id: 'hettich-walnut-granite',
        brand: 'Hettich',
        label: 'Walnut Granite',
        labelHi: 'वॉलनट ग्रेनाइट',
        hex: '#7A4E2D',
        priceINR: 198000,
        styleNote: 'Teak veneer + soft-close drawers',
        styleNoteHi: 'वुडन कैबिनेट व ग्रेनाइट',
      },
      {
        id: 'blum-navy-luxury',
        brand: 'Blum',
        label: 'Charcoal Navy',
        labelHi: 'चारकोल मॉडर्न',
        hex: '#1E293B',
        priceINR: 248000,
        styleNote: 'Austrian tandem boxes + fridge',
        styleNoteHi: 'टैंडम फिटिंग व डबल फ्रिज',
      },
    ],
  },
  {
    kind: 'dining_set',
    category: 'kitchen_dining',
    label: 'Dining Table',
    labelHi: 'डाइनिंग टेबल',
    image: '/src/assets/images/indian_dining_staircase_1797413181837.jpg',
    w: 5.5,
    d: 3.6,
    patterns: [
      {
        id: 'durian-statuario-6',
        brand: 'Durian',
        label: 'Statuario 6-Seat',
        labelHi: 'मार्बल 6-सीटर',
        hex: '#F7F4EC',
        priceINR: 94000,
        styleNote: 'Marble top + brass legs',
        styleNoteHi: 'मार्बल टॉप व ब्रास बेस',
      },
      {
        id: 'pepperfry-burma-teak',
        brand: 'Pepperfry',
        label: 'Burma Teak',
        labelHi: 'बर्मा टीक',
        hex: '#7C4D2B',
        priceINR: 58000,
        styleNote: 'Solid Sheesham + 6 chairs',
        styleNoteHi: 'सागवान व 6 कुशन चेयर',
      },
      {
        id: 'urbanladder-obsidian',
        brand: 'Urban Ladder',
        label: 'Matte Slate',
        labelHi: 'मैट स्लेट',
        hex: '#334155',
        priceINR: 76000,
        styleNote: 'Sintered stone + bouclé chairs',
        styleNoteHi: 'मैट स्टोन डाइनिंग',
      },
    ],
  },
  {
    kind: 'bar_counter',
    category: 'kitchen_dining',
    label: 'Breakfast Bar',
    labelHi: 'ब्रेकफास्ट बार',
    image: '/src/assets/images/indian_modular_kitchen_1797401838278.jpg',
    w: 4.8,
    d: 2.4,
    patterns: [
      {
        id: 'hettich-quartz-bar',
        brand: 'Hettich',
        label: 'Quartz Bar',
        labelHi: 'क्वार्ट्ज़ बार',
        hex: '#F2EEE5',
        priceINR: 62000,
        styleNote: 'Fluted apron + 2 high stools',
        styleNoteHi: '2 हाई स्टूल व क्वार्ट्ज़',
      },
      {
        id: 'sleek-sage-bistro',
        brand: 'Sleek Asian Paints',
        label: 'Sage Bistro',
        labelHi: 'सेज आइलैंड',
        hex: '#52796F',
        priceINR: 56000,
        styleNote: 'Matte sage bar + black stools',
        styleNoteHi: 'सेज काउंटर व स्टूल',
      },
      {
        id: 'ikea-walnut-island',
        brand: 'IKEA',
        label: 'Walnut Island',
        labelHi: 'वॉलनट काउंटर',
        hex: '#6E472B',
        priceINR: 44000,
        styleNote: 'Walnut waterfall counter',
        styleNoteHi: 'वॉलनट ब्रेकफास्ट बार',
      },
    ],
  },
  {
    kind: 'car',
    category: 'gates_stairs_cars',
    label: 'Car Model',
    labelHi: 'कार मॉडल',
    image: '/src/assets/images/model_suv_car_1797417727695.jpg',
    w: 5.5,
    d: 11,
    patterns: [
      {
        id: 'mahindra-xuv700-white',
        brand: 'Mahindra',
        label: 'XUV700 White',
        labelHi: 'XUV700 व्हाइट',
        hex: '#F1F5F9',
        priceINR: 0,
        styleNote: 'Pearl white Indian SUV',
        styleNoteHi: 'पर्ल व्हाइट SUV',
      },
      {
        id: 'mahindra-scorpion-black',
        brand: 'Mahindra',
        label: 'Scorpio-N Black',
        labelHi: 'स्कॉर्पियो-N ब्लैक',
        hex: '#1E293B',
        priceINR: 0,
        styleNote: 'Gloss obsidian SUV',
        styleNoteHi: 'ग्लॉस ब्लैक SUV',
      },
      {
        id: 'tata-nexon-ev',
        brand: 'Tata Motors',
        label: 'Nexon EV Teal',
        labelHi: 'नेक्सन EV टील',
        hex: '#2F6F5E',
        priceINR: 0,
        styleNote: 'Electric SUV bay model',
        styleNoteHi: 'इलेक्ट्रिक SUV मॉडल',
      },
      {
        id: 'tata-harrier-grey',
        brand: 'Tata Motors',
        label: 'Harrier Graphite',
        labelHi: 'हैरियर ग्रेफाइट',
        hex: '#475569',
        priceINR: 0,
        styleNote: 'Metallic slate SUV',
        styleNoteHi: 'मेटैलिक डार्क एडिशन',
      },
      {
        id: 'hyundai-creta-blue',
        brand: 'Hyundai',
        label: 'Creta Blue',
        labelHi: 'क्रेटा ब्लू',
        hex: '#1E3A5F',
        priceINR: 0,
        styleNote: 'Midnight sapphire SUV',
        styleNoteHi: 'मिडनाइट ब्लू SUV',
      },
    ],
  },
  {
    kind: 'wc_bath',
    category: 'bath_pooja',
    label: 'Bath & Faucet',
    labelHi: 'नल व बाथ फिटिंग',
    image: '/src/assets/images/designer_bath_jaquar_1797412121013.jpg',
    w: 4.5,
    d: 4.2,
    patterns: [
      {
        id: 'jaquar-chrome-glass',
        brand: 'Jaquar',
        label: 'Florentine Chrome',
        labelHi: 'फ्लोरेंटाइन क्रोम',
        hex: '#DBEAFE',
        priceINR: 34500,
        styleNote: 'Rain shower + glass + vanity',
        styleNoteHi: 'रेन शॉवर व ग्लास',
      },
      {
        id: 'jaquar-artize-gold',
        brand: 'Jaquar',
        label: 'Artize Gold',
        labelHi: 'आर्टाइज़ गोल्ड',
        hex: '#E6D3B3',
        priceINR: 56000,
        styleNote: 'Brushed gold + fluted basin',
        styleNoteHi: 'ब्रास गोल्ड व वैनिटी',
      },
      {
        id: 'kohler-composed-black',
        brand: 'Kohler',
        label: 'Composed Black',
        labelHi: 'मैट ब्लैक सेट',
        hex: '#334155',
        priceINR: 62000,
        styleNote: 'Matte black mixer + glass',
        styleNoteHi: 'ब्लैक शॉवर व टफन ग्लास',
      },
      {
        id: 'hindware-element',
        brand: 'Hindware',
        label: 'Element Pack',
        labelHi: 'एलिमेंट सेट',
        hex: '#CBD5E1',
        priceINR: 22500,
        styleNote: 'Rimless WC + basin mixer',
        styleNoteHi: 'वॉल-हंग WC व मिक्सर',
      },
    ],
  },
  {
    kind: 'bathtub_spa',
    category: 'bath_pooja',
    label: 'Spa Bathtub',
    labelHi: 'स्पा बाथटब',
    image: '/src/assets/images/indian_luxury_bathroom_1797413180314.jpg',
    w: 5.5,
    d: 2.8,
    patterns: [
      {
        id: 'kohler-soak-white',
        brand: 'Kohler',
        label: 'Soaking White',
        labelHi: 'व्हाइट स्पा टब',
        hex: '#F8FAFC',
        priceINR: 78000,
        styleNote: 'Freestanding oval tub + spout',
        styleNoteHi: 'ओवल टब व फ्लोर मिक्सर',
      },
      {
        id: 'jaquar-terrazzo-spa',
        brand: 'Jaquar',
        label: 'Terrazzo Teak',
        labelHi: 'टेराज़ो टब',
        hex: '#D6CFC2',
        priceINR: 94000,
        styleNote: 'Stone tub + Burma teak tray',
        styleNoteHi: 'मैट स्टोन टब व टीक ट्रे',
      },
      {
        id: 'cera-obsidian-bath',
        brand: 'Cera',
        label: 'Obsidian Matte',
        labelHi: 'ब्लैक स्पा टब',
        hex: '#1E293B',
        priceINR: 64000,
        styleNote: 'Matte black tub + brass spout',
        styleNoteHi: 'ब्लैक टब व गोल्ड नल',
      },
    ],
  },
  {
    kind: 'pooja_mandap',
    category: 'bath_pooja',
    label: 'Pooja Mandir',
    labelHi: 'पूजा मंदिर',
    image: '/src/assets/images/indian_pooja_mandir_1797413179511.jpg',
    w: 2.8,
    d: 1.6,
    patterns: [
      {
        id: 'makrana-backlit-onyx',
        brand: 'Makrana Craft',
        label: 'Backlit Marble',
        labelHi: 'बैकलिट मार्बल',
        hex: '#FEF3C7',
        priceINR: 48000,
        styleNote: 'White marble + golden halo',
        styleNoteHi: 'सफेद मार्बल व गोल्डन लाइट',
      },
      {
        id: 'burma-carved-teak',
        brand: 'Royal Sagwan',
        label: 'Carved Teak',
        labelHi: 'सागवान मंदिर',
        hex: '#854D27',
        priceINR: 38000,
        styleNote: 'Jali doors + brass ghanti',
        styleNoteHi: 'जाली व पीतल घंटी',
      },
      {
        id: 'corian-cnc-lotus',
        brand: 'DuPont Corian',
        label: 'CNC Lotus',
        labelHi: 'कोरियन जाली',
        hex: '#E7E0D3',
        priceINR: 44000,
        styleNote: 'Laser lotus lattice + LED',
        styleNoteHi: 'CNC कमल जाली मंदिर',
      },
    ],
  },
  {
    kind: 'study_desk',
    category: 'study_outdoor',
    label: 'Study Desk',
    labelHi: 'स्टडी डेस्क',
    image: '/src/assets/images/luxury_master_bedroom_1797412116493.jpg',
    w: 4.2,
    d: 2.2,
    patterns: [
      {
        id: 'featherlite-oak',
        brand: 'Featherlite',
        label: 'Oak & Brass',
        labelHi: 'ओक डेस्क',
        hex: '#C69C6D',
        priceINR: 24500,
        styleNote: 'Monitor setup + chair',
        styleNoteHi: 'मॉनिटर व ऑफिस चेयर',
      },
      {
        id: 'ikea-alex-charcoal',
        brand: 'IKEA',
        label: 'Charcoal Tech',
        labelHi: 'चारकोल डेस्क',
        hex: '#1E293B',
        priceINR: 18900,
        styleNote: 'Black steel frame + drawers',
        styleNoteHi: 'मैट ब्लैक व ड्रॉअर',
      },
      {
        id: 'godrej-walnut-exec',
        brand: 'Godrej Interio',
        label: 'Walnut Studio',
        labelHi: 'वॉलनट डेस्क',
        hex: '#6D4428',
        priceINR: 29500,
        styleNote: 'Walnut veneer + task chair',
        styleNoteHi: 'वॉलनट डेस्क व चेयर',
      },
    ],
  },
  {
    kind: 'swing_jhula',
    category: 'study_outdoor',
    label: 'Jhula / Swing',
    labelHi: 'मॉडर्न झूला',
    image: '/src/assets/images/vastu_pooja_courtyard_1797412121550.jpg',
    w: 3.6,
    d: 2.4,
    patterns: [
      {
        id: 'sankheda-royal-teak',
        brand: 'Royal Sagwan',
        label: 'Teak & Brass',
        labelHi: 'सागवान झूला',
        hex: '#7A4E2D',
        priceINR: 36000,
        styleNote: '2-seater teak + brass rods',
        styleNoteHi: '2-सीटर झूला व पीतल चेन',
      },
      {
        id: 'urbanladder-wicker',
        brand: 'Urban Ladder',
        label: 'Wicker Pod',
        labelHi: 'विकर झूला',
        hex: '#B8926A',
        priceINR: 21500,
        styleNote: 'Rattan pod + cream cushion',
        styleNoteHi: 'रतन हैंगिंग झूला',
      },
      {
        id: 'pepperfry-ivory-daybed',
        brand: 'Pepperfry',
        label: 'Boheme Ivory',
        labelHi: 'आइवरी झूला',
        hex: '#ECE6DA',
        priceINR: 26000,
        styleNote: 'Ivory cushion + bolsters',
        styleNoteHi: 'आधुनिक क्रीम झूला',
      },
    ],
  },
  {
    kind: 'outdoor_seating',
    category: 'study_outdoor',
    label: 'Balcony Lounge',
    labelHi: 'बालकनी सीटिंग',
    image: '/src/assets/images/rooftop_terrace_lounge_1797412121093.jpg',
    w: 4.8,
    d: 3.2,
    patterns: [
      {
        id: 'ikea-rattan-patio',
        brand: 'IKEA',
        label: 'Teak Bistro',
        labelHi: 'टीक बिस्ट्रो',
        hex: '#A67C52',
        priceINR: 19500,
        styleNote: '2 patio chairs + tea table',
        styleNoteHi: '2 चेयर व टी-टेबल',
      },
      {
        id: 'pepperfry-sage-patio',
        brand: 'Pepperfry',
        label: 'Garden Sage',
        labelHi: 'सेज पैटियो',
        hex: '#52796F',
        priceINR: 24000,
        styleNote: 'Weatherproof sage cushions',
        styleNoteHi: 'वाटरप्रूफ कुशन सेट',
      },
    ],
  },
  {
    kind: 'plant',
    category: 'study_outdoor',
    label: 'Indoor Planter',
    labelHi: 'इंडोर पौधा',
    image: '/src/assets/images/vastu_pooja_courtyard_1797412121550.jpg',
    w: 1.8,
    d: 1.8,
    patterns: [
      {
        id: 'ugaoo-terracotta-fig',
        brand: 'Ugaoo',
        label: 'Clay Fiddle Fig',
        labelHi: 'टेराकोटा गमला',
        hex: '#B4532A',
        priceINR: 3200,
        styleNote: 'Fiddle fig in ribbed pot',
        styleNoteHi: 'फिडल लीफ व गमला',
      },
      {
        id: 'nurserylive-brass-palm',
        brand: 'NurseryLive',
        label: 'Brass Palm',
        labelHi: 'ब्रास स्टैंड पाम',
        hex: '#C49A45',
        priceINR: 4500,
        styleNote: 'Areca palm on gold stand',
        styleNoteHi: 'गोल्डन स्टैंड व पाम',
      },
      {
        id: 'ikea-ceramic-monstera',
        brand: 'IKEA',
        label: 'Slate Monstera',
        labelHi: 'मैट स्लेट पॉट',
        hex: '#334155',
        priceINR: 3800,
        styleNote: 'Tropical monstera pot',
        styleNoteHi: 'सेरामिक गमला व पौधा',
      },
    ],
  },
];

export function getAssetSpecByKind(kind: FurnitureKind): AssetModuleSpec | undefined {
  return ASSET_MODULES.find((m) => m.kind === kind);
}

export function getBrandsForModule(mod: AssetModuleSpec): string[] {
  const seen = new Set<string>();
  const list: string[] = [];
  mod.patterns.forEach((p) => {
    if (!seen.has(p.brand)) {
      seen.add(p.brand);
      list.push(p.brand);
    }
  });
  return list;
}

export interface AssetCategorySummary {
  category: AssetCategoryId;
  label: string;
  labelHi: string;
  barHex: string;
  count: number;
  sqFt: number;
  pct: number;
}

export function summarizePlanAssets(
  furniture: FurniturePlacement[],
  activeFloor: 0 | 1
): {
  totalItems: number;
  floorItems: number;
  totalSqFt: number;
  categories: AssetCategorySummary[];
} {
  const floorList = furniture.filter((f) => f.floor === activeFloor);
  const counts = new Map<AssetCategoryId, { count: number; sqFt: number }>();
  ASSET_CATEGORIES.forEach((c) => counts.set(c.id, { count: 0, sqFt: 0 }));

  floorList.forEach((item) => {
    const spec = getAssetSpecByKind(item.kind);
    const catId: AssetCategoryId = spec?.category ?? 'living';
    const prev = counts.get(catId) ?? { count: 0, sqFt: 0 };
    counts.set(catId, {
      count: prev.count + 1,
      sqFt: prev.sqFt + Math.round(item.widthFt * item.depthFt),
    });
  });

  const floorItems = floorList.length;
  const totalSqFt = floorList.reduce((acc, f) => acc + Math.round(f.widthFt * f.depthFt), 0);

  const categories: AssetCategorySummary[] = ASSET_CATEGORIES.map((c) => {
    const stat = counts.get(c.id) ?? { count: 0, sqFt: 0 };
    return {
      category: c.id,
      label: c.label,
      labelHi: c.labelHi,
      barHex: c.barHex,
      count: stat.count,
      sqFt: stat.sqFt,
      pct: floorItems > 0 ? Math.round((stat.count / floorItems) * 100) : 0,
    };
  });

  return {
    totalItems: furniture.length,
    floorItems,
    totalSqFt,
    categories,
  };
}
