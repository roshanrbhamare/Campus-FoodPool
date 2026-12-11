/**
 * DEMO SEED DATA. Restaurants, ratings, delivery times and prices are fictional and illustrative.
 * Images are hot-linked from Unsplash for the demo; the UI falls back to a placeholder if they fail.
 */
export const DEMO_PASSWORD = 'Demo@1234';

export const CAMPUSES = [
  {
    name: 'IIIT Sri City',
    locations: ['Hostel Block A', 'Hostel Block B', 'Hostel Block C', 'Girls Hostel 1', 'Girls Hostel 2', 'Academic Block Gate', 'Main Gate'],
  },
  { name: 'IIT Tirupati', locations: ['Hostel 1', 'Hostel 2', 'Hostel 3', 'Main Gate'] },
  { name: 'SRM University AP', locations: ['Boys Hostel', 'Girls Hostel', 'Main Gate'] },
  { name: 'VIT-AP University', locations: ['MH-1', 'MH-2', 'LH-1', 'Main Gate'] },
];

export const DEMO_PERSONAS = {
  student: 'aarav@iiits.in',
  organizer: 'priya@iiits.in',
  friend: 'rohan@iiits.in',
  admin: 'admin@campusfoodpool.demo',
} as const;

const u = (id: string) => `https://images.unsplash.com/photo-${id}?auto=format&fit=crop&w=640&q=70`;

export const IMG = {
  pizza: u('1513104890138-7c749659a591'),
  pizza2: u('1565299624946-b28f40a0ae38'),
  burger: u('1568901346375-23c9450c58cd'),
  burger2: u('1571091718767-18b5b1457add'),
  biryani: u('1563379091339-03b21ab4a4f8'),
  curry: u('1585937421612-70a008356fbe'),
  thali: u('1546833999-b9f581a1996d'),
  dosa: u('1589301760014-d929f3979dbc'),
  noodles: u('1585032226651-759b368d7246'),
  friedrice: u('1512058564366-18510be2db19'),
  momos: u('1534422298391-e4f8c172dddb'),
  salad: u('1546069901-ba9599a7e63c'),
  bowl: u('1512621776951-a57141f2eefd'),
  wrap: u('1626700051175-6818013e1d4f'),
  dessert: u('1551024506-0bccd828d307'),
  icecream: u('1563805042-7684c019e1cb'),
  cake: u('1578985545062-69928b1d9587'),
  coffee: u('1509042239860-f550ce710b93'),
  shake: u('1572490122747-3968b75cc699'),
  fries: u('1573080496219-bb080dd4f877'),
  sandwich: u('1528735602780-2552fd46c7af'),
  bbq: u('1555939594-58d7cb561ad1'),
  paneer: u('1631452180519-c014fe946bc7'),
  rolls: u('1601050690597-df0568f70950'),
};

type MenuSeed = [name: string, category: string, rupees: number, isVeg: boolean, image: string, bestseller?: boolean, description?: string];

export interface RestaurantSeed {
  name: string;
  slug: string;
  description: string;
  image: string;
  cuisines: string[];
  rating: number;
  ratingCount: number;
  deliveryEstimateMins: number;
  costForTwo: number; // rupees
  isPureVeg?: boolean;
  menu: MenuSeed[];
}

export const RESTAURANTS: RestaurantSeed[] = [
  {
    name: 'Slice Republic', slug: 'slice-republic', description: 'Wood-fired pizzas and garlic bread, built for sharing.',
    image: IMG.pizza, cuisines: ['Pizza', 'Italian', 'Fast Food'], rating: 4.3, ratingCount: 1820, deliveryEstimateMins: 35, costForTwo: 450,
    menu: [
      ['Margherita Pizza (Medium)', 'Pizzas', 249, true, IMG.pizza, true, 'Classic tomato, mozzarella and basil'],
      ['Farmhouse Pizza (Medium)', 'Pizzas', 329, true, IMG.pizza2, false, 'Onion, capsicum, mushroom, tomato'],
      ['Chicken Tikka Pizza (Medium)', 'Pizzas', 379, false, IMG.pizza2, true, 'Tandoori chicken, onion, mint mayo'],
      ['Paneer Makhani Pizza (Medium)', 'Pizzas', 359, true, IMG.pizza, false],
      ['Cheesy Garlic Bread', 'Sides', 149, true, IMG.sandwich, true],
      ['Peri Peri Fries', 'Sides', 119, true, IMG.fries],
      ['Choco Lava Cake', 'Desserts', 99, true, IMG.cake],
      ['Cold Coffee', 'Beverages', 89, true, IMG.coffee],
    ],
  },
  {
    name: 'Biryani Junction', slug: 'biryani-junction', description: 'Dum biryanis cooked in handi, Hyderabad style.',
    image: IMG.biryani, cuisines: ['Biryani', 'North Indian', 'Mughlai'], rating: 4.5, ratingCount: 3410, deliveryEstimateMins: 40, costForTwo: 500,
    menu: [
      ['Chicken Dum Biryani', 'Biryani', 279, false, IMG.biryani, true, 'Serves 1, with salan and raita'],
      ['Mutton Dum Biryani', 'Biryani', 379, false, IMG.biryani, false],
      ['Veg Dum Biryani', 'Biryani', 219, true, IMG.biryani],
      ['Paneer Biryani', 'Biryani', 249, true, IMG.biryani],
      ['Chicken 65', 'Starters', 229, false, IMG.bbq, true],
      ['Double Ka Meetha', 'Desserts', 89, true, IMG.dessert],
      ['Family Pack Chicken Biryani (4)', 'Combos', 899, false, IMG.biryani, false, 'Great for a FoodPool'],
    ],
  },
  {
    name: 'Burger Barn', slug: 'burger-barn', description: 'Smash burgers, loaded fries and thick shakes.',
    image: IMG.burger, cuisines: ['Burgers', 'American', 'Fast Food'], rating: 4.1, ratingCount: 960, deliveryEstimateMins: 30, costForTwo: 400,
    menu: [
      ['Classic Veg Burger', 'Burgers', 129, true, IMG.burger2],
      ['Crispy Chicken Burger', 'Burgers', 179, false, IMG.burger, true],
      ['Double Smash Burger', 'Burgers', 249, false, IMG.burger, true],
      ['Paneer Tikka Burger', 'Burgers', 169, true, IMG.burger2],
      ['Loaded Cheese Fries', 'Sides', 149, true, IMG.fries],
      ['Oreo Shake', 'Shakes', 139, true, IMG.shake, true],
    ],
  },
  {
    name: 'Dosa Plaza Express', slug: 'dosa-plaza-express', description: 'Crisp dosas, idli and filter coffee from the south.',
    image: IMG.dosa, cuisines: ['South Indian', 'Breakfast'], rating: 4.4, ratingCount: 2210, deliveryEstimateMins: 25, costForTwo: 250, isPureVeg: true,
    menu: [
      ['Masala Dosa', 'Dosas', 99, true, IMG.dosa, true],
      ['Ghee Podi Dosa', 'Dosas', 119, true, IMG.dosa],
      ['Mysore Masala Dosa', 'Dosas', 129, true, IMG.dosa],
      ['Idli Vada Combo', 'Combos', 89, true, IMG.thali, true],
      ['Mini Meals', 'Meals', 149, true, IMG.thali],
      ['Filter Coffee', 'Beverages', 39, true, IMG.coffee],
    ],
  },
  {
    name: 'Wok This Way', slug: 'wok-this-way', description: 'Indo-Chinese noodles, fried rice and momos.',
    image: IMG.noodles, cuisines: ['Chinese', 'Asian', 'Momos'], rating: 4.0, ratingCount: 1340, deliveryEstimateMins: 35, costForTwo: 350,
    menu: [
      ['Veg Hakka Noodles', 'Noodles', 149, true, IMG.noodles, true],
      ['Chicken Schezwan Noodles', 'Noodles', 189, false, IMG.noodles],
      ['Egg Fried Rice', 'Rice', 159, false, IMG.friedrice],
      ['Veg Fried Rice', 'Rice', 139, true, IMG.friedrice],
      ['Chilli Chicken (Dry)', 'Starters', 219, false, IMG.bbq, true],
      ['Veg Steamed Momos (8)', 'Momos', 119, true, IMG.momos, true],
      ['Chicken Fried Momos (8)', 'Momos', 149, false, IMG.momos],
    ],
  },
  {
    name: 'The Punjabi Dhaba', slug: 'the-punjabi-dhaba', description: 'Butter chicken, dal makhani and tandoori breads.',
    image: IMG.curry, cuisines: ['North Indian', 'Punjabi', 'Tandoor'], rating: 4.2, ratingCount: 1780, deliveryEstimateMins: 45, costForTwo: 550,
    menu: [
      ['Butter Chicken', 'Mains', 299, false, IMG.curry, true],
      ['Dal Makhani', 'Mains', 199, true, IMG.curry, true],
      ['Paneer Butter Masala', 'Mains', 249, true, IMG.paneer],
      ['Butter Naan', 'Breads', 45, true, IMG.wrap],
      ['Jeera Rice', 'Rice', 129, true, IMG.friedrice],
      ['Veg Thali', 'Thalis', 199, true, IMG.thali],
      ['Tandoori Chicken (Half)', 'Tandoor', 279, false, IMG.bbq],
    ],
  },
  {
    name: 'Roll Call', slug: 'roll-call', description: 'Kathi rolls and wraps made fresh on the tawa.',
    image: IMG.rolls, cuisines: ['Rolls', 'Fast Food', 'Street Food'], rating: 4.2, ratingCount: 870, deliveryEstimateMins: 25, costForTwo: 300,
    menu: [
      ['Paneer Tikka Roll', 'Rolls', 129, true, IMG.wrap, true],
      ['Chicken Tikka Roll', 'Rolls', 149, false, IMG.wrap, true],
      ['Egg Roll', 'Rolls', 99, false, IMG.wrap],
      ['Aloo Tikki Roll', 'Rolls', 89, true, IMG.wrap],
      ['Masala Fries', 'Sides', 89, true, IMG.fries],
    ],
  },
  {
    name: 'Green Bowl Co.', slug: 'green-bowl-co', description: 'Protein bowls, salads and smoothies for exam week.',
    image: IMG.bowl, cuisines: ['Healthy', 'Salads', 'Bowls'], rating: 4.3, ratingCount: 540, deliveryEstimateMins: 30, costForTwo: 450,
    menu: [
      ['Paneer Protein Bowl', 'Bowls', 229, true, IMG.bowl, true],
      ['Grilled Chicken Bowl', 'Bowls', 259, false, IMG.bowl, true],
      ['Greek Salad', 'Salads', 199, true, IMG.salad],
      ['Mango Smoothie', 'Smoothies', 129, true, IMG.shake],
      ['Peanut Butter Banana Smoothie', 'Smoothies', 149, true, IMG.shake],
    ],
  },
  {
    name: 'Sweet Tooth Desserts', slug: 'sweet-tooth-desserts', description: 'Brownies, sundaes and cakes for late-night cravings.',
    image: IMG.dessert, cuisines: ['Desserts', 'Bakery', 'Ice Cream'], rating: 4.6, ratingCount: 1290, deliveryEstimateMins: 30, costForTwo: 300, isPureVeg: true,
    menu: [
      ['Walnut Brownie', 'Brownies', 99, true, IMG.dessert, true],
      ['Hot Fudge Sundae', 'Ice Cream', 149, true, IMG.icecream, true],
      ['Red Velvet Pastry', 'Cakes', 119, true, IMG.cake],
      ['Chocolate Truffle Cake (500g)', 'Cakes', 549, true, IMG.cake, false, 'Birthday ready'],
      ['Belgian Chocolate Shake', 'Shakes', 159, true, IMG.shake],
    ],
  },
  {
    name: 'Campus Café', slug: 'campus-cafe', description: 'Sandwiches, maggi and coffee, the late-night study fuel.',
    image: IMG.coffee, cuisines: ['Cafe', 'Snacks', 'Beverages'], rating: 3.9, ratingCount: 650, deliveryEstimateMins: 20, costForTwo: 200,
    menu: [
      ['Veg Grilled Sandwich', 'Sandwiches', 89, true, IMG.sandwich, true],
      ['Chicken Club Sandwich', 'Sandwiches', 139, false, IMG.sandwich],
      ['Masala Maggi', 'Snacks', 69, true, IMG.noodles, true],
      ['Cappuccino', 'Beverages', 79, true, IMG.coffee],
      ['Cold Coffee with Ice Cream', 'Beverages', 109, true, IMG.shake],
    ],
  },
  {
    name: 'Andhra Spice Kitchen', slug: 'andhra-spice-kitchen', description: 'Fiery Andhra meals, pulao and Guntur chicken.',
    image: IMG.thali, cuisines: ['Andhra', 'South Indian', 'Biryani'], rating: 4.4, ratingCount: 1990, deliveryEstimateMins: 35, costForTwo: 400,
    menu: [
      ['Andhra Veg Meals', 'Meals', 169, true, IMG.thali, true],
      ['Guntur Chicken Curry', 'Curries', 249, false, IMG.curry, true],
      ['Gongura Mutton', 'Curries', 329, false, IMG.curry],
      ['Chicken Pulao', 'Rice', 219, false, IMG.biryani],
      ['Curd Rice', 'Rice', 99, true, IMG.friedrice],
    ],
  },
];

export interface StudentSeed {
  name: string;
  email: string;
  hostel: string;
  diet: 'veg' | 'non-veg' | 'any';
  cuisines: string[];
  color: string;
}

export const STUDENTS: StudentSeed[] = [
  { name: 'Aarav Sharma', email: 'aarav@iiits.in', hostel: 'Hostel Block A', diet: 'any', cuisines: ['Pizza', 'Biryani'], color: '#FC8019' },
  { name: 'Priya Reddy', email: 'priya@iiits.in', hostel: 'Hostel Block A', diet: 'any', cuisines: ['Biryani', 'Andhra'], color: '#E23744' },
  { name: 'Rohan Verma', email: 'rohan@iiits.in', hostel: 'Hostel Block A', diet: 'non-veg', cuisines: ['Burgers', 'Chinese'], color: '#5B5BD6' },
  { name: 'Sneha Iyer', email: 'sneha@iiits.in', hostel: 'Girls Hostel 1', diet: 'veg', cuisines: ['South Indian', 'Desserts'], color: '#1BA672' },
  { name: 'Karthik Nair', email: 'karthik@iiits.in', hostel: 'Hostel Block B', diet: 'any', cuisines: ['Chinese', 'Pizza'], color: '#0EA5E9' },
  { name: 'Ananya Gupta', email: 'ananya@iiits.in', hostel: 'Girls Hostel 1', diet: 'veg', cuisines: ['Healthy', 'Desserts'], color: '#DB2777' },
  { name: 'Vikram Singh', email: 'vikram@iiits.in', hostel: 'Hostel Block B', diet: 'non-veg', cuisines: ['North Indian', 'Biryani'], color: '#D97706' },
  { name: 'Meera Joshi', email: 'meera@iiits.in', hostel: 'Girls Hostel 2', diet: 'veg', cuisines: ['Pizza', 'Cafe'], color: '#7C3AED' },
  { name: 'Aditya Rao', email: 'aditya@iiits.in', hostel: 'Hostel Block C', diet: 'any', cuisines: ['Rolls', 'Burgers'], color: '#0D9488' },
  { name: 'Ishita Das', email: 'ishita@iiits.in', hostel: 'Girls Hostel 2', diet: 'any', cuisines: ['Chinese', 'Desserts'], color: '#E11D48' },
  { name: 'Rahul Menon', email: 'rahul@iiits.in', hostel: 'Hostel Block C', diet: 'non-veg', cuisines: ['Andhra', 'Biryani'], color: '#2563EB' },
  { name: 'Divya Krishnan', email: 'divya@iiits.in', hostel: 'Girls Hostel 1', diet: 'veg', cuisines: ['South Indian', 'Healthy'], color: '#16A34A' },
  { name: 'Arjun Patel', email: 'arjun@iiits.in', hostel: 'Hostel Block A', diet: 'any', cuisines: ['North Indian', 'Rolls'], color: '#EA580C' },
  { name: 'Kavya Shetty', email: 'kavya@iiits.in', hostel: 'Girls Hostel 2', diet: 'any', cuisines: ['Pizza', 'Desserts'], color: '#9333EA' },
  { name: 'Nikhil Kumar', email: 'nikhil@iiits.in', hostel: 'Hostel Block B', diet: 'non-veg', cuisines: ['Burgers', 'Biryani'], color: '#0891B2' },
  { name: 'Sanya Malhotra', email: 'sanya@iiits.in', hostel: 'Hostel Block C', diet: 'veg', cuisines: ['Healthy', 'Cafe'], color: '#65A30D' },
  { name: 'Farhan Ali', email: 'farhan@iiits.in', hostel: 'Hostel Block B', diet: 'non-veg', cuisines: ['Biryani', 'Chinese'], color: '#B45309' },
];
