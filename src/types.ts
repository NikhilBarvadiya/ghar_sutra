export type Language = 'en' | 'hi';

export type RoomType =
  | 'living'
  | 'bedroom'
  | 'kitchen'
  | 'bathroom'
  | 'dining'
  | 'balcony'
  | 'utility'
  | 'parking'
  | 'pooja'
  | 'passage';

export type FloorMaterialType =
  | 'Italian Marble'
  | 'Vitrified Matte'
  | 'Teak Wood'
  | 'Anti-Skid Ceramic'
  | 'Kota Stone';

export type AccentWallStyle = 'none' | 'fluted_wood' | 'stone_texture' | 'bold_paint';
export type CeilingStyle = 'plain' | 'cove_led' | 'wooden_beams';

export type ExteriorStyle =
  | 'Modern Villa'
  | 'Glass & Concrete'
  | 'Tropical Courtyard';

export type KitchenLayoutType = 'L-Shape' | 'Parallel' | 'Island Open';
export type KitchenCabinetFinish = 'Sage Matte' | 'Walnut Teak' | 'Ivory Gloss' | 'Navy Charcoal';
export type KitchenCountertop = 'White Quartz' | 'Black Galaxy Granite' | 'Beige Marble';

export interface KitchenConfig {
  layout: KitchenLayoutType;
  cabinetFinish: KitchenCabinetFinish;
  countertop: KitchenCountertop;
}

export type FurnitureKind =
  | 'sofa_l'
  | 'bed_double'
  | 'dining_set'
  | 'kitchen_l'
  | 'wardrobe'
  | 'tv_unit'
  | 'wc_bath'
  | 'car'
  | 'plant'
  | 'pooja_mandap'
  | 'study_desk'
  | 'center_table'
  | 'swing_jhula'
  | 'bar_counter'
  | 'bathtub_spa'
  | 'outdoor_seating';

export type FinishTier = 'Economy' | 'Standard' | 'Premium';

export type HardwareFinish = 'chrome' | 'matte_black' | 'brushed_gold';

export type BrandCategoryId =
  | 'paint'
  | 'faucets'
  | 'flooring'
  | 'kitchen'
  | 'electrical'
  | 'doors'
  | 'structure';

export type PlanBrandSelections = Record<BrandCategoryId, string>;

export type InteriorThemeName =
  | 'Warm Teak & Ivory'
  | 'Modern Marble & Walnut'
  | 'Contemporary Sage'
  | 'Minimalist Concrete';

export type LayoutStylePreset = 'vastu' | 'open' | 'courtyard';

export interface FloorRoom {
  id: string;
  name: string;
  nameHi: string;
  type: RoomType;
  floor: 0 | 1;
  xFt: number;
  yFt: number;
  widthFt: number;
  depthFt: number;
  wallColor: string;
  floorMaterial: FloorMaterialType;
  accentWall?: AccentWallStyle;
  ceilingStyle?: CeilingStyle;
}

export interface DoorOpening {
  id: string;
  floor: 0 | 1;
  xFt: number;
  yFt: number;
  orientation: 'h' | 'v';
  widthFt: number;
  isMainEntry?: boolean;
  swingSide?: 1 | -1;
  hingeEnd?: 'start' | 'end';
}

export interface WindowOpening {
  id: string;
  floor: 0 | 1;
  xFt: number;
  yFt: number;
  orientation: 'h' | 'v';
  widthFt: number;
}

export interface StaircaseBlock {
  xFt: number;
  yFt: number;
  widthFt: number;
  depthFt: number;
  floor: 0 | 1;
}

export interface FurniturePlacement {
  id: string;
  kind: FurnitureKind;
  label: string;
  floor: 0 | 1;
  xFt: number;
  yFt: number;
  widthFt: number;
  depthFt: number;
  rotationDeg: number;
  brand?: string;
  priceINR?: number;
  patternId?: string;
  patternLabel?: string;
  accentHex?: string;
}

export interface GateDesignStyle {
  designId: string;
  brand: string;
  label: string;
  labelHi: string;
  hex: string;
  variant: 'teak_ms' | 'cnc_brass' | 'slate_steel';
}

export interface StairDesignStyle {
  designId: string;
  brand: string;
  label: string;
  labelHi: string;
  hex: string;
  variant: 'mono_glass' | 'floating_marble' | 'steel_teak';
}

export interface MaterialBOQItem {
  category: string;
  item: string;
  itemHi: string;
  quantity: number;
  unit: string;
  unitHi: string;
  estimatedCostINR: number;
  qualityNote: string;
}

export interface CostBreakdown {
  civilStructureLakhs: number;
  finishingAndFlooringLakhs: number;
  electricalPlumbingLakhs: number;
  interiorWoodworkLakhs: number;
  architectAndApprovalsLakhs: number;
}

export interface HousePlan {
  id: string;
  variantKey: LayoutStylePreset;
  variantLabel: string;
  variantLabelHi: string;
  projectTitle: string;
  summary: string;
  city: string;
  plotWidthFt: number;
  plotDepthFt: number;
  floors: 1 | 2;
  bedrooms: number;
  bathrooms: number;
  hasParking: boolean;
  hasPooja: boolean;
  facingDirection: 'East' | 'North' | 'West' | 'South';
  exteriorStyle: ExteriorStyle;
  kitchenConfig: KitchenConfig;
  interiorTheme: InteriorThemeName;
  finishTier: FinishTier;
  hardwareFinish?: HardwareFinish;
  gateStyle?: GateDesignStyle;
  stairStyle?: StairDesignStyle;
  brandSelections?: PlanBrandSelections;
  budgetLakhs: number;
  totalBuiltUpSqFt: number;
  estimatedCostLakhs: number;
  vastuNote: string;
  rooms: FloorRoom[];
  doors: DoorOpening[];
  windows: WindowOpening[];
  staircase?: StaircaseBlock;
  furniture: FurniturePlacement[];
  materialsBOQ: MaterialBOQItem[];
  costBreakdown: CostBreakdown;
  disclaimer: string;
  createdAt: string;
}

export interface PlannerInputs {
  prompt: string;
  plotWidthFt: number;
  plotDepthFt: number;
  floors: 1 | 2;
  bedrooms: number;
  bathrooms: number;
  hasParking: boolean;
  hasPooja: boolean;
  budgetLakhs: number;
  facingDirection: 'East' | 'North' | 'West' | 'South';
  exteriorStyle: ExteriorStyle;
  kitchenLayout: KitchenLayoutType;
  finishTier: FinishTier;
  city: string;
}

export interface MaterialVendorItem {
  id: string;
  name: string;
  nameHi: string;
  category:
    | 'Cement'
    | 'TMT Steel'
    | 'Blocks & Bricks'
    | 'Tiles & Marble'
    | 'Paint & Putty'
    | 'Electrical & Plumbing';
  brand: string;
  supplierName: string;
  area: string;
  city: string;
  unit: string;
  priceINR: number;
  spec: string;
  deliveryDays: string;
  verified: boolean;
}

export interface ServiceProvider {
  id: string;
  name: string;
  role:
    | 'Civil Contractor'
    | 'Licensed Architect'
    | 'Structural Engineer'
    | 'Interior Designer'
    | 'MEP & Plumbing Lead';
  roleHi: string;
  firm: string;
  area: string;
  city: string;
  experienceYears: number;
  completedProjects: number;
  ratePerSqFtINR: number;
  rateLabel: string;
  consultationFeeINR: number;
  specialties: string[];
  rating: number;
  verifiedLicense: string;
  minPlotSqFt: number;
  maxBudgetLakhs: number;
}

export interface QuoteCartItem {
  id: string;
  kind: 'material' | 'service';
  title: string;
  subtitle: string;
  unitPriceINR: number;
  quantity: number;
  unitLabel: string;
}
