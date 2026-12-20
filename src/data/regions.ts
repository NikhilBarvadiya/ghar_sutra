export interface RegionMeta {
  city: string;
  cityHi: string;
  authority: string;
  rateMultiplier: number;
  landUnit: string;
  landUnitHi: string;
}

export const INDIAN_REGIONS: RegionMeta[] = [
  { city: 'Surat, Gujarat', cityHi: 'सूरत, गुजरात', authority: 'SMC', rateMultiplier: 1.0, landUnit: 'Vaar', landUnitHi: 'वार' },
  { city: 'Ahmedabad, Gujarat', cityHi: 'अहमदाबाद, गुजरात', authority: 'AMC / AUDA', rateMultiplier: 1.04, landUnit: 'Vaar', landUnitHi: 'वार' },
  { city: 'Rajkot, Gujarat', cityHi: 'राजकोट, गुजरात', authority: 'RMC / RUDA', rateMultiplier: 0.94, landUnit: 'Vaar', landUnitHi: 'वार' },
  { city: 'Vadodara, Gujarat', cityHi: 'वडोदरा, गुजरात', authority: 'VMC / VUDA', rateMultiplier: 0.97, landUnit: 'Vaar', landUnitHi: 'वार' },
  { city: 'Pune, Maharashtra', cityHi: 'पुणे, महाराष्ट्र', authority: 'PMC / PMRDA', rateMultiplier: 1.12, landUnit: 'sq.yd.', landUnitHi: 'वर्ग गज' },
  { city: 'Mumbai, Maharashtra', cityHi: 'मुंबई, महाराष्ट्र', authority: 'BMC', rateMultiplier: 1.32, landUnit: 'sq.yd.', landUnitHi: 'वर्ग गज' },
  { city: 'Jaipur, Rajasthan', cityHi: 'जयपुर, राजस्थान', authority: 'JDA', rateMultiplier: 0.95, landUnit: 'Gaj', landUnitHi: 'गज' },
  { city: 'Delhi NCR', cityHi: 'दिल्ली NCR', authority: 'MCD / DDA', rateMultiplier: 1.18, landUnit: 'Gaj', landUnitHi: 'गज' },
  { city: 'Bengaluru, Karnataka', cityHi: 'बेंगलुरु, कर्नाटक', authority: 'BBMP', rateMultiplier: 1.16, landUnit: 'sq.yd.', landUnitHi: 'वर्ग गज' },
];

export function getRegionInfo(cityName: string): RegionMeta {
  const lower = (cityName || '').toLowerCase();
  return (
    INDIAN_REGIONS.find(
      (r) => r.city.toLowerCase() === lower || lower.includes(r.city.split(',')[0].toLowerCase())
    ) ?? INDIAN_REGIONS[0]
  );
}
