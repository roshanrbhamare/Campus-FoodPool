/** Provider-neutral catalogue shapes. Both the demo adapter and the Swiggy MCP adapter return these. */
export interface CatalogRestaurant {
  id: string;
  name: string;
  cuisines: string[];
  rating: number | null;
  ratingCount?: number | null;
  deliveryEstimateMins: number | null;
  costForTwo: number | null; // paise
  image: string;
  isPureVeg: boolean;
  areaName?: string;
  offer?: string;
  isOpen: boolean;
  source: 'demo' | 'swiggy_mcp';
}

export interface CatalogDish {
  id: string;
  name: string;
  price: number; // paise
  isVeg: boolean;
  image: string;
  restaurantId: string;
  restaurantName: string;
  inStock: boolean;
  source: 'demo' | 'swiggy_mcp';
}

export interface SwiggyIntegrationStatus {
  provider: 'mock' | 'mcp';
  configured: boolean;
  connected: boolean;
  endpoint: string;
  discoveredTools: string[];
  usedTools: string[];
  message: string;
}
