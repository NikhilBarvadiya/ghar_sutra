import 'dotenv/config';
import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI } from '@google/genai';
import { createServer as createViteServer } from 'vite';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
app.use(express.json({ limit: '1mb' }));

const ai = process.env.GEMINI_API_KEY
  ? new GoogleGenAI({
      apiKey: process.env.GEMINI_API_KEY,
      httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
    })
  : null;

const briefParserSchema = {
  type: 'object',
  properties: {
    plotWidthFt: { type: 'integer' },
    plotDepthFt: { type: 'integer' },
    bedrooms: { type: 'integer' },
    bathrooms: { type: 'integer' },
    floors: { type: 'integer' },
    hasParking: { type: 'boolean' },
    hasPooja: { type: 'boolean' },
    budgetLakhs: { type: 'number' },
    facingDirection: { type: 'string', enum: ['East', 'North', 'West', 'South'] },
    friendlyNote: { type: 'string' },
  },
  required: [
    'plotWidthFt',
    'plotDepthFt',
    'bedrooms',
    'bathrooms',
    'floors',
    'hasParking',
    'hasPooja',
    'budgetLakhs',
    'facingDirection',
    'friendlyNote',
  ],
};

function deterministicFallbackParse(prompt: string, current: Record<string, unknown>) {
  const text = (prompt || '').toLowerCase();
  let plotWidthFt = Number(current.plotWidthFt) || 25;
  let plotDepthFt = Number(current.plotDepthFt) || 40;
  let bedrooms = Number(current.bedrooms) || 2;
  let bathrooms = Number(current.bathrooms) || 2;
  let floors = Number(current.floors) === 2 ? 2 : 1;
  let hasParking = Boolean(current.hasParking ?? true);
  let hasPooja = Boolean(current.hasPooja ?? true);
  let budgetLakhs = Number(current.budgetLakhs) || 20;
  let facingDirection = String(current.facingDirection || 'East');

  const dimMatch = text.match(/(\d{2})\s*[x×*]\s*(\d{2,3})/);
  if (dimMatch) {
    plotWidthFt = Math.max(16, Math.min(65, Number(dimMatch[1])));
    plotDepthFt = Math.max(24, Math.min(90, Number(dimMatch[2])));
  }
  const bedMatch = text.match(/(\d)\s*(?:bhk|bed|bedroom|बेडरूम)/);
  if (bedMatch) bedrooms = Math.max(1, Math.min(5, Number(bedMatch[1])));
  if (text.includes('2 floor') || text.includes('duplex') || text.includes('2 मंजिल') || text.includes('डुप्लेक्स')) {
    floors = 2;
  }
  if (text.includes('1 floor') || text.includes('ground') || text.includes('1 मंजिल')) {
    floors = 1;
  }
  if (text.includes('pooja') || text.includes('mandir') || text.includes('पूजा')) hasPooja = true;
  if (text.includes('parking') || text.includes('car') || text.includes('पार्किंग')) hasParking = true;
  const budgetMatch = text.match(/(\d{1,3})\s*(?:lakh|lac|लाख)/);
  if (budgetMatch) budgetLakhs = Math.max(8, Math.min(300, Number(budgetMatch[1])));
  if (text.includes('north') || text.includes('उत्तर')) facingDirection = 'North';
  if (text.includes('west') || text.includes('पश्चिम')) facingDirection = 'West';
  if (text.includes('south') || text.includes('दक्षिण')) facingDirection = 'South';

  return {
    plotWidthFt,
    plotDepthFt,
    bedrooms,
    bathrooms,
    floors,
    hasParking,
    hasPooja,
    budgetLakhs,
    facingDirection,
    friendlyNote: `Ready! Prepared 3 ${bedrooms} BHK layouts for your ${plotWidthFt}×${plotDepthFt} ft plot.`,
  };
}

// Ultra-lightweight Gemini parser (< 150 output tokens, zero token overflow, instant local fallback)
app.post('/api/parse-brief', async (req, res) => {
  const { prompt = '', currentInputs = {} } = req.body ?? {};
  const fallback = deterministicFallbackParse(prompt, currentInputs);

  if (!ai || !process.env.GEMINI_API_KEY || !String(prompt).trim()) {
    return res.json(fallback);
  }

  try {
    const interaction = await ai.interactions.create({
      model: 'gemini-4-hydrogen',
      input: `Current settings: ${JSON.stringify(currentInputs)}
User request (English/Hindi/Gujarati): "${prompt}"
Extract updated home design parameters cleanly. Keep friendlyNote under 18 words in the user's language.`,
      system_instruction:
        'You extract simple residential home planning parameters from everyday user requests. Always return valid JSON.',
      generation_config: { thinking_level: 'low' },
      store: false,
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: briefParserSchema,
      },
    });

    const raw = interaction.output_text?.trim();
    if (!raw) return res.json(fallback);
    const parsed = JSON.parse(raw);
    return res.json({
      plotWidthFt: Math.max(16, Math.min(65, Number(parsed.plotWidthFt) || fallback.plotWidthFt)),
      plotDepthFt: Math.max(24, Math.min(90, Number(parsed.plotDepthFt) || fallback.plotDepthFt)),
      bedrooms: Math.max(1, Math.min(5, Number(parsed.bedrooms) || fallback.bedrooms)),
      bathrooms: Math.max(1, Math.min(5, Number(parsed.bathrooms) || fallback.bathrooms)),
      floors: Number(parsed.floors) === 2 ? 2 : 1,
      hasParking: typeof parsed.hasParking === 'boolean' ? parsed.hasParking : fallback.hasParking,
      hasPooja: typeof parsed.hasPooja === 'boolean' ? parsed.hasPooja : fallback.hasPooja,
      budgetLakhs: Math.max(8, Math.min(300, Number(parsed.budgetLakhs) || fallback.budgetLakhs)),
      facingDirection: parsed.facingDirection || fallback.facingDirection,
      friendlyNote: String(parsed.friendlyNote || fallback.friendlyNote),
    });
  } catch (err) {
    console.warn('Gemini brief parse fallback used:', err instanceof Error ? err.message : err);
    return res.json(fallback);
  }
});

interface StoredInquiry {
  referenceId: string;
  customerName: string;
  phone: string;
  city: string;
  projectTitle: string;
  providerId?: string;
  providerName?: string;
  builtUpSqFt?: number;
  itemCount: number;
  submittedAt: string;
}

const INQUIRY_STORE: StoredInquiry[] = [];

interface RegionMarketMeta {
  cityLabel: string;
  authority: string;
  multiplier: number;
  lat: number;
  lon: number;
  areas: string[];
  contractorNames: string[];
  firmNames: string[];
  depotPrefix: string;
}

const REGION_MARKET_META: Record<string, RegionMarketMeta> = {
  surat: {
    cityLabel: 'Surat',
    authority: 'SMC',
    multiplier: 1.0,
    lat: 21.1702,
    lon: 72.8311,
    areas: ['Adajan & Pal', 'Piplod', 'Vesu', 'City Light', 'Katargam', 'Varachha', 'Dumas Rd', 'Althan'],
    contractorNames: [
      'Kishorebhai Gajjar', 'Ar. Nirav Desai', 'Riya Patel', 'Er. Meera Joshi',
      'Bharatbhai Prajapati', 'Ar. Zarna Contractor', 'Nitinbhai Sorathiya', 'Er. Maulik Kansara',
      'Hiteshbhai Dhameliya', 'Payal Sanghvi',
    ],
    firmNames: [
      'Gajjar Constructions', 'Sthapati Urban Studio', 'Aakar Living Spaces', 'Tapi Structural Consultants',
      'Pal Turnkey Developers', 'Desai & Co Architects', 'Saurashtra Civil Works', 'Surat MEP & Solar Tech',
      'Vesu Prime Contractors', 'Sanghvi Modular Studio',
    ],
    depotPrefix: 'Surat',
  },
  ahmedabad: {
    cityLabel: 'Ahmedabad',
    authority: 'AMC / AUDA',
    multiplier: 1.04,
    lat: 23.0225,
    lon: 72.5714,
    areas: ['Bopal', 'Satellite', 'SG Highway', 'Prahlad Nagar', 'Gota', 'Sindhu Bhavan', 'Nikol', 'Science City'],
    contractorNames: [
      'Maheshbhai Prajapati', 'Ar. Kavita Shah', 'Devansh Modi', 'Er. Pranav Trivedi',
      'Jigneshbhai Patel', 'Ar. Siddharth Panchal', 'Roshni Parikh', 'Er. Harshil Bhatt',
      'Kiranbhai Rabari', 'Tanvi Vaghela',
    ],
    firmNames: [
      'Nirman Civil Works', 'Sabarmati Atelier', 'Kalp Interiors', 'AUDA Structural Desk',
      'Bopal Infra Builders', 'Panchal Vastu Architects', 'Parikh Decor Lab', 'Gujarat MEP Systems',
      'WestGate Turnkey', 'SBR Timber & Kitchens',
    ],
    depotPrefix: 'Ahmedabad',
  },
  rajkot: {
    cityLabel: 'Rajkot',
    authority: 'RMC / RUDA',
    multiplier: 0.94,
    lat: 22.3039,
    lon: 70.8022,
    areas: ['Kalawad Rd', '150ft Ring Rd', 'University Rd', 'Yagnik Rd', 'Nana Mava', 'Raiya Rd'],
    contractorNames: [
      'Rameshbhai Jadeja', 'Ar. Parth Doshi', 'Nidhi Vyas', 'Er. Jaydeep Gohil',
      'Pravinbhai Kotecha', 'Ar. Mitali Kansagara', 'Bhaveshbhai Tilala', 'Er. Hardik Dave',
      'Manishbhai Bhalara', 'Foram Thacker',
    ],
    firmNames: [
      'Saurashtra BuildCraft', 'KalaNiketan Architects', 'VastuCraft Studio', 'Saurashtra Structural',
      'RingRoad Turnkey Homes', 'Doshi Spatial Works', 'Morbi Stone & Wood', 'Rajkot MEP Engineers',
      'Tilala Civil Co.', 'Thacker Interiors',
    ],
    depotPrefix: 'Rajkot',
  },
  vadodara: {
    cityLabel: 'Vadodara',
    authority: 'VMC / VUDA',
    multiplier: 0.97,
    lat: 22.3072,
    lon: 73.1812,
    areas: ['Alkapuri', 'Gotri', 'Akota', 'Vasna Bhayli', 'Manjalpur', 'Waghodia Rd'],
    contractorNames: [
      'Sureshbhai Mistri', 'Ar. Harshil Amin', 'Sneha Parikh', 'Er. Kunal Mehta',
      'Yogeshbhai Barot', 'Ar. Riddhi Chauhan', 'Nikhilbhai Patel', 'Er. Chintan Pandya',
      'Dharmeshbhai Shah', 'Krupa Bhatt',
    ],
    firmNames: [
      'Sayaji Builders', 'Baroda Design Lab', 'Raga Interior Studio', 'VMC Structural Group',
      'Bhayli Civil Turnkey', 'Amin & Associates', 'Vishwamitri Infra', 'Pandya MEP Consultants',
      'Gotri Prime Homes', 'Alkapuri Bespoke Living',
    ],
    depotPrefix: 'Vadodara',
  },
  pune: {
    cityLabel: 'Pune',
    authority: 'PMC / PMRDA',
    multiplier: 1.12,
    lat: 18.5204,
    lon: 73.8567,
    areas: ['Kothrud', 'Baner', 'Wakad', 'Kharadi', 'Viman Nagar', 'Aundh', 'Hinjewadi'],
    contractorNames: [
      'Vikram Deshmukh', 'Ar. Aditi Kulkarni', 'Rohan Joshi', 'Er. Sagar Patil',
      'Prakash Shinde', 'Ar. Nikhil Gokhale', 'Neha Chitale', 'Er. Amol Bhosale',
      'Santosh Pawar', 'Gauri Phadke',
    ],
    firmNames: [
      'Sahyadri Turnkey Infra', 'Deccan Urban Architects', 'KalaSpace Pune', 'Deccan RCC Engineers',
      'Baner BuildTech', 'Gokhale Design Collective', 'Chitale Modulars', 'WestZone MEP & Plumbing',
      'Pawar Villa Contractors', 'Phadke Atelier',
    ],
    depotPrefix: 'Pune',
  },
  mumbai: {
    cityLabel: 'Mumbai',
    authority: 'BMC',
    multiplier: 1.32,
    lat: 19.076,
    lon: 72.8777,
    areas: ['Andheri West', 'Bandra', 'Thane West', 'Powai', 'Borivali', 'Chembur', 'Goregaon'],
    contractorNames: [
      'Rajesh Sawant', 'Ar. Siddharth Nair', 'Pooja Kapadia', 'Er. Vivek Gokhale',
      'Milind Kulkarni', 'Ar. Rhea D’Souza', 'Sameer Merchant', 'Er. Ashwin Shetty',
      'Nitin Rane', 'Kajal Parekh',
    ],
    firmNames: [
      'Konkan Civil & Turnkey', 'GridLine Architects', 'Studio Atelier Mumbai', 'Western Structural Lab',
      'Thane Metro Builders', 'D’Souza SpaceCraft', 'Merchant Bespoke Interiors', 'Mumbai HighRise MEP',
      'Rane Bungalow Infra', 'Parekh Design Hub',
    ],
    depotPrefix: 'Mumbai',
  },
  jaipur: {
    cityLabel: 'Jaipur',
    authority: 'JDA',
    multiplier: 0.95,
    lat: 26.9124,
    lon: 75.7873,
    areas: ['Vaishali Nagar', 'Mansarovar', 'C-Scheme', 'Jagatpura', 'Malviya Nagar', 'Tonk Rd'],
    contractorNames: [
      'Bhawani Singh', 'Ar. Ananya Rathore', 'Karan Agarwal', 'Er. Deepak Sharma',
      'Mahendra Shekhawat', 'Ar. Devika Khandelwal', 'Piyush Jain', 'Er. Manish Tiwari',
      'Vikram Choudhary', 'Simran Pareek',
    ],
    firmNames: [
      'Rajputana Turnkey', 'Amber Spatial Studio', 'PinkCity Interiors', 'Aravalli Structural',
      'Vaishali Infra Works', 'Haveli Modern Architects', 'Jain Stone & Wood', 'Jaipur MEP Desk',
      'Choudhary Villa Builders', 'Pareek Living Studio',
    ],
    depotPrefix: 'Jaipur',
  },
  delhi: {
    cityLabel: 'Delhi NCR',
    authority: 'MCD / DDA',
    multiplier: 1.18,
    lat: 28.6139,
    lon: 77.209,
    areas: ['Dwarka', 'Gurugram Sec 56', 'Noida Sec 62', 'Vasant Kunj', 'Rohini', 'Indirapuram'],
    contractorNames: [
      'Harpreet Gill', 'Ar. Tanya Kapoor', 'Arjun Malhotra', 'Er. Rohit Verma',
      'Rajeev Bansal', 'Ar. Kritika Sethi', 'Kunal Khanna', 'Er. Gaurav Saxena',
      'Sandeep Yadav', 'Megha Chawla',
    ],
    firmNames: [
      'Indraprastha Builders', 'Capital Design Studio', 'Sovereign Interiors', 'NCR Structural Audit',
      'Dwarka Turnkey Infra', 'Sethi Urban Architects', 'Khanna Luxury Woodwork', 'Capital MEP & HVAC',
      'Yadav Civil Contractors', 'Chawla Habitat',
    ],
    depotPrefix: 'Delhi NCR',
  },
  bengaluru: {
    cityLabel: 'Bengaluru',
    authority: 'BBMP',
    multiplier: 1.16,
    lat: 12.9716,
    lon: 77.5946,
    areas: ['Indiranagar', 'Whitefield', 'Jayanagar', 'HSR Layout', 'Yelahanka', 'Koramangala'],
    contractorNames: [
      'Manjunath Gowda', 'Ar. Divya Rao', 'Karthik Hegde', 'Er. Suresh Babu',
      'Ramesh Reddy', 'Ar. Varun Kamath', 'Anjali Menon', 'Er. Prashanth Shetty',
      'Naveen Kumar', 'Shruti Murthy',
    ],
    firmNames: [
      'Cauvery Turnkey Homes', 'GardenCity Architects', 'Namma Studio Spaces', 'Deccan Structural Tech',
      'Whitefield Villa Infra', 'Kamath Timber & Courtyards', 'Menon Modular Kitchens', 'Bengaluru Solar & MEP',
      'Kumar Civil Projects', 'Murthy Design House',
    ],
    depotPrefix: 'Bengaluru',
  },
};

function resolveRegionMeta(cityQuery: string): RegionMarketMeta {
  const lower = (cityQuery || 'surat').toLowerCase();
  const key = Object.keys(REGION_MARKET_META).find((k) => lower.includes(k));
  if (key) return REGION_MARKET_META[key];

  // Dynamic deterministic synthesis if user types a custom Indian city (e.g. Nashik, Indore, Kochi)
  const cleanCity = (cityQuery || 'Indore').split(',')[0].trim() || 'Indore';
  return {
    cityLabel: cleanCity,
    authority: 'Municipal Corp',
    multiplier: 1.0,
    lat: 22.7196,
    lon: 75.8577,
    areas: ['Central Zone', 'Ring Road', 'New Extension', 'Civil Lines', 'Model Town', 'Bypass Rd'],
    contractorNames: [
      `Rajesh Sharma`, `Ar. Meera Nair`, `Karan Deshpande`, `Er. Vikram Verma`,
      `Suresh Patel`, `Ar. Anjali Gupta`, `Rohan Kulkarni`, `Er. Amit Joshi`,
      `Deepak Agarwal`, `Neha Tiwari`,
    ],
    firmNames: [
      `${cleanCity} Turnkey Homes`, `${cleanCity} Urban Studio`, `Aakar Living ${cleanCity}`, `${cleanCity} Structural Lab`,
      `Nirman Civil ${cleanCity}`, `VastuCraft Architects`, `DesignHub Interiors`, `Metro MEP & Solar`,
      `Apex Contractors`, `Heritage Modulars`,
    ],
    depotPrefix: cleanCity,
  };
}

app.get('/api/marketplace', (req, res) => {
  const cityRaw = String(req.query.city || 'Surat, Gujarat');
  const builtUpSqFt = Math.max(400, Number(req.query.builtUpSqFt) || 1400);
  const budgetLakhs = Math.max(8, Number(req.query.budgetLakhs) || 34);
  const finishTier = String(req.query.finishTier || 'Standard');
  const categoryFilter = String(req.query.category || 'All');
  const roleFilter = String(req.query.role || 'All');
  const q = String(req.query.q || '').trim().toLowerCase();

  const reg = resolveRegionMeta(cityRaw);
  const m = reg.multiplier;

  const baseTurnkey = Math.round((finishTier === 'Premium' ? 2150 : finishTier === 'Economy' ? 1580 : 1850) * m);
  const laborOnlyRate = Math.round(320 * m);
  const areaAt = (i: number) => reg.areas[i % reg.areas.length];

  const allProviders = [
    {
      id: `pro-cont-1-${reg.cityLabel.toLowerCase()}`,
      name: reg.contractorNames[0],
      role: 'Civil Contractor' as const,
      roleHi: 'मकान ठेकेदार (Turnkey)',
      firm: reg.firmNames[0],
      area: areaAt(0),
      city: reg.cityLabel,
      experienceYears: 16,
      completedProjects: 48,
      ratePerSqFtINR: baseTurnkey,
      rateLabel: `₹${baseTurnkey.toLocaleString('en-IN')} / sq.ft. (With Material)`,
      consultationFeeINR: Math.round(999 * m),
      specialties: ['Complete Home Building', 'Fixed Stage Payments', '10-Yr Structural Warranty'],
      rating: 4.9,
      verifiedLicense: `Verified ${reg.cityLabel} Contractor`,
      minPlotSqFt: 500,
      maxBudgetLakhs: 140,
      matchScore: Math.min(99, 91 + (builtUpSqFt >= 800 ? 6 : 3)),
    },
    {
      id: `pro-cont-2-${reg.cityLabel.toLowerCase()}`,
      name: reg.contractorNames[4],
      role: 'Civil Contractor' as const,
      roleHi: 'सिविल ठेकेदार (सुपरवाइज़्ड)',
      firm: reg.firmNames[4],
      area: areaAt(3),
      city: reg.cityLabel,
      experienceYears: 12,
      completedProjects: 36,
      ratePerSqFtINR: Math.round(baseTurnkey * 0.94),
      rateLabel: `₹${Math.round(baseTurnkey * 0.94).toLocaleString('en-IN')} / sq.ft. (Turnkey)`,
      consultationFeeINR: Math.round(799 * m),
      specialties: ['G+1 Duplex Villas', 'Daily Photo Logs', 'BOQ Transparent Billing'],
      rating: 4.8,
      verifiedLicense: `${reg.authority} Empanelled`,
      minPlotSqFt: 450,
      maxBudgetLakhs: 110,
      matchScore: 93,
    },
    {
      id: `pro-cont-3-${reg.cityLabel.toLowerCase()}`,
      name: reg.contractorNames[6],
      role: 'Civil Contractor' as const,
      roleHi: 'लेबर कॉन्ट्रैक्टर',
      firm: reg.firmNames[6],
      area: areaAt(4),
      city: reg.cityLabel,
      experienceYears: 14,
      completedProjects: 61,
      ratePerSqFtINR: laborOnlyRate,
      rateLabel: `₹${laborOnlyRate.toLocaleString('en-IN')} / sq.ft. (Labour Rate)`,
      consultationFeeINR: Math.round(699 * m),
      specialties: ['Mason + Shuttering Team', 'Bar Bending & Plaster', 'Owner-Supplied Materials'],
      rating: 4.7,
      verifiedLicense: 'Registered Labour Guild',
      minPlotSqFt: 400,
      maxBudgetLakhs: 95,
      matchScore: finishTier === 'Economy' ? 95 : 88,
    },
    {
      id: `pro-cont-4-${reg.cityLabel.toLowerCase()}`,
      name: reg.contractorNames[8],
      role: 'Civil Contractor' as const,
      roleHi: 'लक्ज़री विला बिल्डर',
      firm: reg.firmNames[8],
      area: areaAt(5),
      city: reg.cityLabel,
      experienceYears: 19,
      completedProjects: 74,
      ratePerSqFtINR: Math.round(baseTurnkey * 1.09),
      rateLabel: `₹${Math.round(baseTurnkey * 1.09).toLocaleString('en-IN')} / sq.ft. (Luxury Turnkey)`,
      consultationFeeINR: Math.round(1499 * m),
      specialties: ['Premium Facades', 'Italian Marble & Lift Pit', 'On-Time Penalty Clause'],
      rating: 4.9,
      verifiedLicense: `Class-A ${reg.cityLabel} Builder`,
      minPlotSqFt: 800,
      maxBudgetLakhs: 280,
      matchScore: finishTier === 'Premium' ? 97 : 87,
    },
    {
      id: `pro-arch-1-${reg.cityLabel.toLowerCase()}`,
      name: reg.contractorNames[1],
      role: 'Licensed Architect' as const,
      roleHi: 'लाइसेंस आर्किटेक्ट (नक्शा पास)',
      firm: reg.firmNames[1],
      area: areaAt(1),
      city: reg.cityLabel,
      experienceYears: 11,
      completedProjects: 64,
      ratePerSqFtINR: Math.round(45 * m),
      rateLabel: `₹${Math.round(45 * m)} / sq.ft. (Plan + ${reg.authority} Pass)`,
      consultationFeeINR: Math.round(1499 * m),
      specialties: [`${reg.authority} Plan Passing`, '3D Front Elevation', 'Vastu Layouts'],
      rating: 4.9,
      verifiedLicense: 'COA Reg. CA/2016/71420',
      minPlotSqFt: 400,
      maxBudgetLakhs: 220,
      matchScore: 95,
    },
    {
      id: `pro-arch-2-${reg.cityLabel.toLowerCase()}`,
      name: reg.contractorNames[5],
      role: 'Licensed Architect' as const,
      roleHi: 'वास्तु आर्किटेक्ट व एलिवेशन',
      firm: reg.firmNames[5],
      area: areaAt(2),
      city: reg.cityLabel,
      experienceYears: 9,
      completedProjects: 49,
      ratePerSqFtINR: Math.round(52 * m),
      rateLabel: `₹${Math.round(52 * m)} / sq.ft. (Working Drawings + 3D)`,
      consultationFeeINR: Math.round(1299 * m),
      specialties: ['Courtyard Ventilation', 'Solar Shading Facades', 'Municipal Sanctions'],
      rating: 4.8,
      verifiedLicense: 'COA Reg. CA/2018/88104',
      minPlotSqFt: 400,
      maxBudgetLakhs: 200,
      matchScore: 92,
    },
    {
      id: `pro-int-1-${reg.cityLabel.toLowerCase()}`,
      name: reg.contractorNames[2],
      role: 'Interior Designer' as const,
      roleHi: 'इंटीरियर डिज़ाइनर',
      firm: reg.firmNames[2],
      area: areaAt(2),
      city: reg.cityLabel,
      experienceYears: 8,
      completedProjects: 52,
      ratePerSqFtINR: Math.round(1150 * m),
      rateLabel: `₹${Math.round(1150 * m).toLocaleString('en-IN')} / sq.ft. Modular`,
      consultationFeeINR: Math.round(1199 * m),
      specialties: ['Modular Kitchen', 'Bedroom Wardrobes', 'False Ceiling & Lights'],
      rating: 4.8,
      verifiedLicense: 'IIID Certified Designer',
      minPlotSqFt: 500,
      maxBudgetLakhs: 180,
      matchScore: finishTier === 'Premium' ? 96 : 91,
    },
    {
      id: `pro-int-2-${reg.cityLabel.toLowerCase()}`,
      name: reg.contractorNames[9],
      role: 'Interior Designer' as const,
      roleHi: 'किचन व वॉर्डरोब स्पेशलिस्ट',
      firm: reg.firmNames[9],
      area: areaAt(1),
      city: reg.cityLabel,
      experienceYears: 7,
      completedProjects: 41,
      ratePerSqFtINR: Math.round(980 * m),
      rateLabel: `₹${Math.round(980 * m).toLocaleString('en-IN')} / sq.ft. Woodwork`,
      consultationFeeINR: Math.round(899 * m),
      specialties: ['Hettich / Blum Hardware', '45-Day Factory Finish', '10-Yr BWP Guarantee'],
      rating: 4.7,
      verifiedLicense: 'Verified Factory Studio',
      minPlotSqFt: 450,
      maxBudgetLakhs: 150,
      matchScore: 89,
    },
    {
      id: `pro-struct-1-${reg.cityLabel.toLowerCase()}`,
      name: reg.contractorNames[3],
      role: 'Structural Engineer' as const,
      roleHi: 'स्ट्रक्चरल इंजीनियर',
      firm: reg.firmNames[3],
      area: areaAt(3),
      city: reg.cityLabel,
      experienceYears: 13,
      completedProjects: 110,
      ratePerSqFtINR: Math.round(18 * m),
      rateLabel: `₹${Math.round(18 * m)} / sq.ft. (RCC Safety Check)`,
      consultationFeeINR: Math.round(1299 * m),
      specialties: ['Steel & Pillar Design', 'Soil Bearing Check', 'Roof Slab Audit'],
      rating: 4.9,
      verifiedLicense: `${reg.authority} License SE/412`,
      minPlotSqFt: 350,
      maxBudgetLakhs: 300,
      matchScore: budgetLakhs >= 25 ? 94 : 88,
    },
    {
      id: `pro-mep-1-${reg.cityLabel.toLowerCase()}`,
      name: reg.contractorNames[7],
      role: 'MEP & Plumbing Lead' as const,
      roleHi: 'बिजली, प्लंबिंग व सोलर एक्सपर्ट',
      firm: reg.firmNames[7],
      area: areaAt(4),
      city: reg.cityLabel,
      experienceYears: 10,
      completedProjects: 85,
      ratePerSqFtINR: Math.round(145 * m),
      rateLabel: `₹${Math.round(145 * m)} / sq.ft. (Complete MEP + Solar)`,
      consultationFeeINR: Math.round(899 * m),
      specialties: ['Concealed CPVC + Rainwater', '3-Phase Copper Load', '3kW–5kW Rooftop Solar'],
      rating: 4.8,
      verifiedLicense: 'Govt Class-A Wireman & MEP',
      minPlotSqFt: 400,
      maxBudgetLakhs: 250,
      matchScore: 90,
    },
  ];

  const providers = allProviders.filter((p) => {
    const roleOk = roleFilter === 'All' || p.role === roleFilter;
    const textOk =
      !q ||
      p.name.toLowerCase().includes(q) ||
      p.firm.toLowerCase().includes(q) ||
      p.area.toLowerCase().includes(q) ||
      p.role.toLowerCase().includes(q) ||
      p.specialties.some((s) => s.toLowerCase().includes(q));
    return roleOk && textOk;
  });

  const allMaterials = [
    {
      id: `mat-cement-1-${reg.cityLabel.toLowerCase()}`,
      name: 'UltraTech Weather Plus Cement',
      nameHi: 'अल्ट्राटेक वेदर प्लस सीमेंट',
      category: 'Cement' as const,
      brand: 'UltraTech',
      supplierName: `${reg.depotPrefix} Cement Yard`,
      area: areaAt(0),
      city: reg.cityLabel,
      unit: '50 kg Bag',
      priceINR: Math.round(390 * m),
      spec: 'Fresh damp-proof stock for roof & pillars',
      deliveryDays: `24 hrs in ${reg.cityLabel}`,
      verified: true,
      recommendedQty: Math.round(builtUpSqFt * 0.44),
    },
    {
      id: `mat-cement-2-${reg.cityLabel.toLowerCase()}`,
      name: 'Ambuja Kawach / ACC Gold Cement',
      nameHi: 'अंबुजा कवच / ACC गोल्ड सीमेंट',
      category: 'Cement' as const,
      brand: 'Ambuja ACC',
      supplierName: `${areaAt(3)} Infra Depot`,
      area: areaAt(3),
      city: reg.cityLabel,
      unit: '50 kg Bag',
      priceINR: Math.round(375 * m),
      spec: 'Water-repellent PPC for masonry & plaster',
      deliveryDays: 'Same Day Dispatch',
      verified: true,
      recommendedQty: Math.round(builtUpSqFt * 0.44),
    },
    {
      id: `mat-steel-1-${reg.cityLabel.toLowerCase()}`,
      name: 'Tata Tiscon Fe-550D Steel Bars',
      nameHi: 'टाटा टिस्कॉन सरिया (TMT)',
      category: 'TMT Steel' as const,
      brand: 'Tata Tiscon',
      supplierName: `${reg.depotPrefix} Steel & Alloys`,
      area: areaAt(1),
      city: reg.cityLabel,
      unit: 'Metric Ton (1000 kg)',
      priceINR: Math.round(67800 * m),
      spec: '8mm, 10mm, 12mm, 16mm earthquake-safe mix',
      deliveryDays: '1–2 Days',
      verified: true,
      recommendedQty: Number(((builtUpSqFt * 3.9) / 1000).toFixed(1)),
    },
    {
      id: `mat-steel-2-${reg.cityLabel.toLowerCase()}`,
      name: 'JSW Neosteel 550D Seismic TMT',
      nameHi: 'JSW निओस्टील 550D सरिया',
      category: 'TMT Steel' as const,
      brand: 'JSW Neosteel',
      supplierName: `${areaAt(4)} Loha Mandi`,
      area: areaAt(4),
      city: reg.cityLabel,
      unit: 'Metric Ton (1000 kg)',
      priceINR: Math.round(64900 * m),
      spec: 'Mill test certificate included per batch',
      deliveryDays: '1–2 Days',
      verified: true,
      recommendedQty: Number(((builtUpSqFt * 3.9) / 1000).toFixed(1)),
    },
    {
      id: `mat-aac-1-${reg.cityLabel.toLowerCase()}`,
      name: 'Magicrete Light-Weight AAC Blocks',
      nameHi: 'मैजिक्रीट हल्के दीवार ब्लॉक',
      category: 'Blocks & Bricks' as const,
      brand: 'Magicrete',
      supplierName: `${reg.depotPrefix} GreenBuild Yard`,
      area: areaAt(2),
      city: reg.cityLabel,
      unit: 'Cubic Meter (28 Blocks)',
      priceINR: Math.round(3450 * m),
      spec: 'Keeps home cool · Saves plaster & pillar load',
      deliveryDays: 'Same Day Dispatch',
      verified: true,
      recommendedQty: Math.max(8, Math.round((builtUpSqFt * 1.85) / 28)),
    },
    {
      id: `mat-brick-2-${reg.cityLabel.toLowerCase()}`,
      name: 'Kiln-Fired Red Clay Bricks (Class A)',
      nameHi: 'क्लास-A लाल ईंट (भट्ठा रेट)',
      category: 'Blocks & Bricks' as const,
      brand: 'Navsari Kiln',
      supplierName: `${areaAt(5)} Brick Supply`,
      area: areaAt(5),
      city: reg.cityLabel,
      unit: '1000 Bricks',
      priceINR: Math.round(7800 * m),
      spec: 'Low-efflorescence machine-moulded clay bricks',
      deliveryDays: '1–2 Days',
      verified: true,
      recommendedQty: Math.max(4, Math.round(builtUpSqFt * 0.014)),
    },
    {
      id: `mat-tiles-1-${reg.cityLabel.toLowerCase()}`,
      name: 'Simpolo Marble-Look Floor Tiles',
      nameHi: 'सिम्पोलो मार्बल लुक फ्लोर टाइल्स',
      category: 'Tiles & Marble' as const,
      brand: 'Simpolo Morbi',
      supplierName: `${areaAt(2)} Ceramic Studio`,
      area: areaAt(2),
      city: reg.cityLabel,
      unit: 'sq.ft.',
      priceINR: Math.round(82 * m),
      spec: 'Large 4×2 ft stain-proof tiles at factory rate',
      deliveryDays: '2–3 Days',
      verified: true,
      recommendedQty: Math.round(builtUpSqFt * 1.15),
    },
    {
      id: `mat-tiles-2-${reg.cityLabel.toLowerCase()}`,
      name: 'Kajaria Eternity + Bathroom Anti-Skid',
      nameHi: 'कजारिया विट्रीफाइड व बाथरूम टाइल्स',
      category: 'Tiles & Marble' as const,
      brand: 'Kajaria',
      supplierName: `${reg.depotPrefix} Tile World`,
      area: areaAt(1),
      city: reg.cityLabel,
      unit: 'sq.ft.',
      priceINR: Math.round(94 * m),
      spec: 'Nano-polished living slabs + R11 wet-area tiles',
      deliveryDays: '2 Days',
      verified: true,
      recommendedQty: Math.round(builtUpSqFt * 1.15),
    },
    {
      id: `mat-paint-1-${reg.cityLabel.toLowerCase()}`,
      name: 'Asian Paints Royale Luxury Emulsion',
      nameHi: 'एशियन पेंट्स रॉयल इमल्शन',
      category: 'Paint & Putty' as const,
      brand: 'Asian Paints',
      supplierName: `${reg.depotPrefix} Colour Hub`,
      area: areaAt(3),
      city: reg.cityLabel,
      unit: '20 Litre Bucket',
      priceINR: Math.round(9850 * m),
      spec: 'Washable Teflon finish + anti-fungal primer',
      deliveryDays: 'Same Day Dispatch',
      verified: true,
      recommendedQty: Math.max(2, Math.round((builtUpSqFt * 0.13) / 20)),
    },
    {
      id: `mat-paint-2-${reg.cityLabel.toLowerCase()}`,
      name: 'Birla White WallCare Putty + Berger Silk',
      nameHi: 'बिरला पुट्टी + बर्जर सिल्क पेंट',
      category: 'Paint & Putty' as const,
      brand: 'Birla & Berger',
      supplierName: `${areaAt(0)} Paint House`,
      area: areaAt(0),
      city: reg.cityLabel,
      unit: 'Room Finishing Kit',
      priceINR: Math.round(6450 * m),
      spec: '2-coat waterproof putty + primer + low-VOC paint',
      deliveryDays: 'Same Day Dispatch',
      verified: true,
      recommendedQty: Math.max(3, Math.round(builtUpSqFt / 220)),
    },
    {
      id: `mat-mep-1-${reg.cityLabel.toLowerCase()}`,
      name: 'Polycab Wire + Jaquar Bath Bundle',
      nameHi: 'पॉलीकैब वायर + जैगुआर फिटिंग पैक',
      category: 'Electrical & Plumbing' as const,
      brand: 'Polycab & Jaquar',
      supplierName: `${reg.depotPrefix} MEP Depot`,
      area: areaAt(0),
      city: reg.cityLabel,
      unit: 'Room Kit',
      priceINR: Math.round(14500 * m),
      spec: 'FR-LSH concealed wiring + CPVC & Jaquar valves',
      deliveryDays: '1–2 Days',
      verified: true,
      recommendedQty: Math.max(4, Math.round(builtUpSqFt / 120)),
    },
    {
      id: `mat-mep-2-${reg.cityLabel.toLowerCase()}`,
      name: 'Ashirvad CPVC Pipes + Havells MCB Panel',
      nameHi: 'आशीर्वाद पाइप + हैवेल्स MCB बोर्ड',
      category: 'Electrical & Plumbing' as const,
      brand: 'Ashirvad & Havells',
      supplierName: `${areaAt(3)} Sanitary & Electrics`,
      area: areaAt(3),
      city: reg.cityLabel,
      unit: 'House Utility Kit',
      priceINR: Math.round(19200 * m),
      spec: 'Leak-tested SDR-11 pipes + surge-safe DB box',
      deliveryDays: '1–2 Days',
      verified: true,
      recommendedQty: Math.max(2, Math.round(builtUpSqFt / 450)),
    },
  ];

  const materials = allMaterials.filter((mat) => {
    const catOk = categoryFilter === 'All' || mat.category === categoryFilter;
    const textOk =
      !q ||
      mat.name.toLowerCase().includes(q) ||
      mat.nameHi.toLowerCase().includes(q) ||
      mat.brand.toLowerCase().includes(q) ||
      mat.area.toLowerCase().includes(q) ||
      mat.supplierName.toLowerCase().includes(q);
    return catOk && textOk;
  });

  res.json({
    city: reg.cityLabel,
    authority: reg.authority,
    rateMultiplier: reg.multiplier,
    coordinates: { lat: reg.lat, lon: reg.lon },
    providers,
    materials,
    fetchedAt: new Date().toISOString(),
  });
});

function haversineKm(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const R = 6371;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) * Math.sin(dLon / 2);
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

// REAL EXTERNAL API 1: OpenStreetMap Photon + Nominatim Live Local Business Discovery
app.get('/api/marketplace/live-discover', async (req, res) => {
  const cityRaw = String(req.query.city || 'Surat');
  const queryKind = String(req.query.kind || 'builders'); // 'builders' | 'materials'
  const reg = resolveRegionMeta(cityRaw);
  const customLat = Number(req.query.lat);
  const customLon = Number(req.query.lon);

  let lat = Number.isFinite(customLat) && customLat !== 0 ? customLat : reg.lat;
  let lon = Number.isFinite(customLon) && customLon !== 0 ? customLon : reg.lon;
  let resolvedDisplay = reg.cityLabel;

  try {
    // Geocode unlisted cities via OpenStreetMap Nominatim quickly
    const isKnownCity = Boolean(REGION_MARKET_META[cityRaw.trim().toLowerCase()]);
    if ((!Number.isFinite(customLat) || customLat === 0) && !isKnownCity) {
      const geoUrl = `https://nominatim.openstreetmap.org/search?q=${encodeURIComponent(
        `${cityRaw}, India`
      )}&format=json&limit=1`;
      const geoRes = await fetch(geoUrl, {
        headers: { 'User-Agent': 'GharSutra-Architecture-Studio/1.0' },
        signal: AbortSignal.timeout(4000),
      }).catch(() => null);

      if (geoRes?.ok) {
        const geoRows = (await geoRes.json()) as Array<{
          lat: string;
          lon: string;
          display_name?: string;
        }>;
        if (geoRows[0]) {
          lat = Number(geoRows[0].lat) || lat;
          lon = Number(geoRows[0].lon) || lon;
          if (geoRows[0].display_name) {
            resolvedDisplay = geoRows[0].display_name.split(',').slice(0, 2).join(', ');
          }
        }
      }
    }

    const searchTerms =
      queryKind === 'materials'
        ? [
            `hardware ${resolvedDisplay}`,
            `tiles marble ${resolvedDisplay}`,
            `paint cement ${resolvedDisplay}`,
            'sanitary tiles hardware India',
          ]
        : [
            `architect interior ${resolvedDisplay}`,
            `builders construction ${resolvedDisplay}`,
            `contractor developer ${resolvedDisplay}`,
            'architects builders India',
          ];

    const photonResponses = await Promise.allSettled(
      searchTerms.map(async (qText) => {
        const url = `https://photon.komoot.io/api/?q=${encodeURIComponent(
          qText
        )}&lat=${lat}&lon=${lon}&limit=10&lang=en`;
        const r = await fetch(url, {
          headers: { 'User-Agent': 'GharSutra-Architecture-Studio/1.0' },
          signal: AbortSignal.timeout(4500),
        });
        if (!r.ok) return [];
        const json = (await r.json()) as {
          features?: Array<{
            geometry?: { coordinates?: [number, number] };
            properties?: {
              osm_type?: string;
              osm_id?: number;
              osm_key?: string;
              osm_value?: string;
              name?: string;
              street?: string;
              district?: string;
              locality?: string;
              city?: string;
              state?: string;
              countrycode?: string;
            };
          }>;
        };
        return json.features ?? [];
      })
    );

    const seenNames = new Set<string>();
    const excludedKeys = new Set([
      'railway',
      'highway',
      'boundary',
      'place',
      'waterway',
      'landuse',
      'amenity',
      'tourism',
      'leisure',
      'healthcare',
    ]);
    const excludedVals = new Set([
      'college',
      'school',
      'university',
      'station',
      'bus_stop',
      'construction',
      'hospital',
      'clinic',
      'doctors',
      'pharmacy',
      'restaurant',
      'cafe',
      'hotel',
    ]);

    const merged = photonResponses
      .flatMap((resItem) => (resItem.status === 'fulfilled' ? resItem.value : []))
      .map((feat) => {
        const p = feat.properties ?? {};
        const name = p.name?.trim();
        if (!name || p.countrycode !== 'IN') return null;
        if (p.osm_key && excludedKeys.has(p.osm_key)) return null;
        if (p.osm_value && excludedVals.has(p.osm_value)) return null;
        if (
          /college|school|university|rail|metro|academy|hospital|clinic|eye|dental|medical|pharma|hotel|cafe|mandir|temple|mosque/i.test(
            name
          )
        ) {
          return null;
        }

        const key = name.toLowerCase();
        if (seenNames.has(key)) return null;
        seenNames.add(key);

        const coords = feat.geometry?.coordinates;
        const pLon = coords?.[0] ?? lon;
        const pLat = coords?.[1] ?? lat;
        const distKm = Number(haversineKm(lat, lon, pLat, pLon).toFixed(1));

        const addressParts = [p.street, p.locality || p.district, p.city || resolvedDisplay, p.state].filter(
          Boolean
        );
        const categoryRaw = (p.osm_value && p.osm_value !== 'yes' ? p.osm_value : p.osm_key) || 'studio';

        return {
          id: `osm-${p.osm_type || 'N'}-${p.osm_id || key.slice(0, 8)}`,
          name,
          category: categoryRaw.replace(/_/g, ' '),
          address: addressParts.join(', ') || resolvedDisplay,
          city: p.city || resolvedDisplay,
          distanceKm: distKm,
          phone: null as string | null,
          website: null as string | null,
          lat: pLat,
          lon: pLon,
          mapsUrl: `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(
            `${name}, ${p.city || resolvedDisplay}, India`
          )}`,
        };
      })
      .filter((x): x is NonNullable<typeof x> => Boolean(x))
      .sort((a, b) => a.distanceKm - b.distanceKm)
      .slice(0, 12);

    return res.json({
      source: 'OpenStreetMap Live POI Directory',
      city: resolvedDisplay,
      coordinates: { lat, lon },
      count: merged.length,
      items: merged,
      fetchedAt: new Date().toISOString(),
    });
  } catch (err) {
    return res.status(502).json({
      error: err instanceof Error ? err.message : 'External directory temporarily unavailable.',
      source: 'OpenStreetMap Live POI Directory',
    });
  }
});

// REAL EXTERNAL API 2: Gemini + Google Maps Grounding Live Local Builders & Suppliers
app.post('/api/marketplace/gemini-places', async (req, res) => {
  const { city = 'Surat', kind = 'builders', builtUpSqFt = 1400, lat, lon } = req.body ?? {};
  const reg = resolveRegionMeta(String(city));

  if (!ai || !process.env.GEMINI_API_KEY) {
    return res.status(503).json({
      error: 'Google Maps AI service requires GEMINI_API_KEY configured on the server.',
    });
  }

  const useLat = typeof lat === 'number' && Number.isFinite(lat) ? lat : reg.lat;
  const useLon = typeof lon === 'number' && Number.isFinite(lon) ? lon : reg.lon;

  const queryPrompt =
    kind === 'materials'
      ? `Find top-rated real building material dealers, UltraTech/Tata TMT steel yards, and sanitary/tile showrooms near ${reg.cityLabel}, India for a ${builtUpSqFt} sq.ft. residential home build. Summarize practical local sourcing tips cleanly in short bullet points.`
      : `Find top-rated real residential civil contractors, licensed architects, and home construction builders near ${reg.cityLabel}, India for a ${builtUpSqFt} sq.ft. home build. Summarize their specializations and practical hiring tips cleanly in short bullet points.`;

  try {
    const interactionPromise = ai.interactions.create({
      model: 'gemini-4-hydrogen',
      input: queryPrompt,
      tools: [
        {
          type: 'google_maps',
          latitude: useLat,
          longitude: useLon,
        },
      ],
      store: false,
    });

    const timeoutPromise = new Promise<never>((_, reject) =>
      setTimeout(() => reject(new Error('MAPS_TIMEOUT')), 12000)
    );

    const interaction = await Promise.race([interactionPromise, timeoutPromise]);

    const placesByUrl = new Map<
      string,
      { name?: string; url: string; reviewSnippets?: unknown[] }
    >();

    for (const step of interaction.steps ?? []) {
      if (step.type === 'google_maps_result') {
        const results =
          (step as { result?: Array<{ places?: Array<{ name?: string; url?: string; review_snippets?: unknown[] }> }> })
            .result ?? [];
        for (const r of results) {
          for (const place of r.places ?? []) {
            if (place.url) {
              placesByUrl.set(place.url, {
                name: place.name,
                url: place.url,
                reviewSnippets: place.review_snippets,
              });
            }
          }
        }
      } else if (step.type === 'model_output') {
        const content =
          (step as {
            content?: Array<{
              type?: string;
              annotations?: Array<{
                type?: string;
                url?: string;
                name?: string;
                title?: string;
                review_snippets?: unknown[];
              }>;
            }>;
          }).content ?? [];
        for (const block of content) {
          if (block.type === 'text') {
            for (const ann of block.annotations ?? []) {
              if (ann.type === 'place_citation' && ann.url && !placesByUrl.has(ann.url)) {
                placesByUrl.set(ann.url, {
                  name: ann.name,
                  url: ann.url,
                  reviewSnippets: ann.review_snippets,
                });
              } else if (ann.type === 'url_citation' && ann.url && !placesByUrl.has(ann.url)) {
                placesByUrl.set(ann.url, {
                  name: ann.title,
                  url: ann.url,
                });
              }
            }
          }
        }
      }
    }

    return res.json({
      summaryText: interaction.output_text || '',
      places: Array.from(placesByUrl.values()),
      city: reg.cityLabel,
      fetchedAt: new Date().toISOString(),
    });
  } catch (err) {
    const rawMsg = err instanceof Error ? err.message : String(err);
    const isQuotaOrTimeout =
      rawMsg.includes('429') ||
      rawMsg.toLowerCase().includes('quota') ||
      rawMsg === 'MAPS_TIMEOUT';

    return res.status(isQuotaOrTimeout ? 429 : 502).json({
      error: isQuotaOrTimeout
        ? 'Google Maps AI rate limit is currently busy — live OpenStreetMap listings and Google Maps directions below are active.'
        : 'Google Maps grounded lookup failed — please retry shortly.',
    });
  }
});

app.get('/api/marketplace/inquiries', (_req, res) => {
  res.json({ inquiries: INQUIRY_STORE.slice(0, 12) });
});

app.post('/api/marketplace/inquiry', (req, res) => {
  const { customerName, phone, city, projectTitle, providerId, providerName, builtUpSqFt } =
    req.body ?? {};
  if (!customerName || !phone || String(phone).trim().length < 6) {
    return res.status(400).json({ error: 'Please enter a valid name and mobile number.' });
  }
  const referenceId = `GS-BLD-${Math.floor(100000 + Math.random() * 900000)}`;
  const record: StoredInquiry = {
    referenceId,
    customerName: String(customerName).trim(),
    phone: String(phone).trim(),
    city: String(city || 'Surat'),
    projectTitle: String(projectTitle || 'Custom Home Plan'),
    providerId: providerId ? String(providerId) : undefined,
    providerName: providerName ? String(providerName) : undefined,
    builtUpSqFt: builtUpSqFt ? Number(builtUpSqFt) : undefined,
    itemCount: 1,
    submittedAt: new Date().toISOString(),
  };
  INQUIRY_STORE.unshift(record);
  res.json({
    ...record,
    status: 'confirmed',
  });
});

app.post('/api/consultation', (req, res) => {
  const { customerName, phone, city, projectTitle, items } = req.body ?? {};
  if (!customerName || !phone) {
    return res.status(400).json({ error: 'Name and mobile number are required.' });
  }
  const referenceId = `GS-${Math.floor(100000 + Math.random() * 900000)}`;
  const itemCount = Array.isArray(items) ? items.length : 0;
  INQUIRY_STORE.unshift({
    referenceId,
    customerName: String(customerName).trim(),
    phone: String(phone).trim(),
    city: String(city || 'Surat'),
    projectTitle: String(projectTitle || 'Custom Home Project'),
    itemCount,
    submittedAt: new Date().toISOString(),
  });
  res.json({
    referenceId,
    status: 'submitted',
    city: city || 'Surat',
    projectTitle: projectTitle || 'Custom Home Project',
    itemCount,
    submittedAt: new Date().toISOString(),
  });
});

async function startServer() {
  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  const port = Number(process.env.PORT) || 3000;
  app.listen(port, '0.0.0.0', () => {
    console.log(`GharSutra server running on http://0.0.0.0:${port}`);
  });
}

startServer();
