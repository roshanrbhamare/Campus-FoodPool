export type Role = 'student' | 'admin';

export interface User {
  id: string;
  name: string;
  email: string;
  college: string;
  hostel: string;
  phone: string;
  avatarColor: string;
  role: Role;
  preferences: { diet: 'veg' | 'non-veg' | 'any'; cuisines: string[]; budgetPerOrder: number };
  verification?: { status: 'unverified' | 'simulated_verified'; verifiedAt?: string };
  createdAt: string;
}

export interface Milestone {
  threshold: number;
  label: string;
  percentOff: number;
  maxDiscount: number;
  reached?: boolean;
}

export interface RestaurantCard {
  id: string;
  name: string;
  slug: string;
  description: string;
  image: string;
  cuisines: string[];
  rating: number;
  ratingCount: number;
  deliveryEstimateMins: number;
  costForTwo: number;
  isPureVeg: boolean;
  source: 'demo' | 'swiggy_mcp';
  bestsellers: string[];
  isDemoData: boolean;
}

export interface MenuItem {
  id: string;
  name: string;
  description: string;
  category: string;
  price: number;
  isVeg: boolean;
  image: string;
  isAvailable: boolean;
  isBestseller: boolean;
}

export interface RestaurantDetail extends RestaurantCard {
  menu: { category: string; items: MenuItem[] }[];
}

export type PoolStatus = 'open' | 'locked' | 'ordered' | 'completed' | 'cancelled';

export interface PoolMember {
  id: string;
  name: string;
  hostel: string;
  avatarColor: string;
  joinedAt: string;
  isOrganizer: boolean;
}

export interface Pool {
  id: string;
  name: string;
  inviteCode: string;
  restaurant: Pick<RestaurantCard, 'id' | 'name' | 'image' | 'cuisines' | 'rating' | 'deliveryEstimateMins' | 'costForTwo' | 'isPureVeg'>;
  creator: { id: string; name: string; hostel: string; avatarColor: string };
  campus: string;
  location: string;
  members: PoolMember[];
  memberCount: number;
  maxMembers: number;
  spotsLeft: number;
  targetValue: number;
  targetDiscountPercent: number | null;
  currentValue: number;
  itemCount: number;
  progressPercent: number;
  joinDeadline: string;
  pickupTime: string;
  instructions: string;
  status: PoolStatus;
  milestones: Milestone[];
  orderId: string | null;
  createdAt: string;
  deadlinePassed: boolean;
  joinable: boolean;
  viewer: { isMember: boolean; isOrganizer: boolean; canEditCart: boolean } | null;
}

export interface Recommendation {
  pool: Pool;
  score: number;
  reasons: string[];
  headline: string;
}

export interface CartLine {
  id: string;
  menuItemId: string;
  name: string;
  isVeg: boolean;
  image: string;
  quantity: number;
  price: number;
  subtotal: number;
  note: string;
  addedBy: { id: string; name: string };
  isMine: boolean;
}

export interface MemberBreakdown {
  userId: string;
  name: string;
  avatarColor?: string;
  isOrganizer: boolean;
  isMe: boolean;
  itemCount: number;
  foodValue: number;
  discountShare: number;
  taxShare: number;
  deliveryShare: number;
  total: number;
  soloEstimate: number;
  savings: number;
  items: CartLine[];
}

export interface Pricing {
  foodValue: number;
  itemCount: number;
  discount: number;
  tax: number;
  deliveryFee: number;
  total: number;
  soloTotal: number;
  savings: number;
  targetValue: number;
  progressPercent: number;
  amountToTarget: number;
  currentMilestone: Milestone | null;
  nextMilestone: Milestone | null;
  amountToNextMilestone: number;
  milestones: Milestone[];
  assumptions: string[];
}

export interface Cart {
  poolId: string;
  status: PoolStatus;
  lines: CartLine[];
  participants: MemberBreakdown[];
  pricing: Pricing;
  optimizer: { message: string; suggestions: { id: string; name: string; price: number; isVeg: boolean; image: string; qty: number; total: number; unlocks?: string }[] };
  me: MemberBreakdown | null;
}

export type OrderStatus = 'awaiting_payment' | 'placed' | 'preparing' | 'ready' | 'completed' | 'cancelled';

export interface Payment {
  _id: string;
  amount: number;
  status: 'pending' | 'success' | 'failed';
  simulatedTransactionId?: string;
  method: string;
  attempts: number;
  updatedAt: string;
}

export interface Contribution {
  user: string;
  name: string;
  isMe: boolean;
  itemCount: number;
  foodValue: number;
  discountShare: number;
  taxShare: number;
  deliveryShare: number;
  total: number;
  soloEstimate: number;
  savings: number;
  paymentStatus: 'pending' | 'success' | 'failed';
  payment: Payment | null;
}

export interface Order {
  id: string;
  status: OrderStatus;
  statusLabel: string;
  paymentStatus: 'pending' | 'partial' | 'paid' | 'failed';
  mode: 'simulated';
  restaurant: { _id: string; name: string; image: string; cuisines: string[]; deliveryEstimateMins: number };
  foodPool: { _id: string; name: string; location: string; pickupTime: string; inviteCode: string };
  organizer: { id: string; name: string };
  pickupPoint: string;
  pricing: { foodValue: number; discount: number; tax: number; deliveryFee: number; total: number; soloTotal: number; savings: number; milestoneLabel?: string };
  items: { user: string; userName: string; name: string; isVeg: boolean; quantity: number; price: number; subtotal: number }[];
  contributions: Contribution[];
  timeline: { status: OrderStatus; label: string; done: boolean; current: boolean; at: string | null }[];
  viewer: { isOrganizer: boolean; canAdvance: boolean; myContribution: Contribution | null };
  createdAt: string;
  updatedAt: string;
}

export interface OrderSummary {
  id: string;
  status: OrderStatus;
  statusLabel: string;
  paymentStatus: string;
  restaurant: { _id: string; name: string; image: string; cuisines: string[] };
  foodPool: { _id: string; name: string; location: string };
  participantCount: number;
  groupTotal: number;
  myTotal: number;
  mySavings: number;
  myItems: string[];
  myPaymentStatus: 'pending' | 'success' | 'failed';
  createdAt: string;
}

export interface AppMeta {
  campuses: { name: string; locations: string[] }[];
  milestones: Milestone[];
  pricing: Record<string, number>;
  demoMode: boolean;
  assistantMode: 'llm' | 'rules';
  swiggyProvider: 'mock' | 'mcp';
  disclaimers: string[];
}
