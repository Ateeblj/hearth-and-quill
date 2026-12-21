import type { BookTone } from "./bookstore-data";

export type OrderStatus = "Received" | "Confirmed" | "Packed" | "Shipped" | "Delivered" | "Cancelled";

export type OrderLine = {
  title: string;
  author: string;
  tone: BookTone;
  format: "Paperback" | "Hardcover";
  qty: number;
  price: number;
};

export type AccountOrder = {
  orderNumber: string;
  date: string;
  status: OrderStatus;
  total: number;
  subtotal: number;
  shipping: number;
  paymentMethod: string;
  shippingAddress: string;
  billingAddress: string;
  items: OrderLine[];
  timeline: { step: OrderStatus; date?: string; done: boolean }[];
};

export type SavedAddress = {
  id: string;
  label: string;
  fullName: string;
  phone: string;
  street: string;
  area: string;
  city: string;
  postalCode: string;
  isDefault: boolean;
};

export type WishlistEntry = {
  bookId: string;
  savedAt: string;
  savedPrice: number;
};

export const MOCK_USER = {
  name: "Amina Tariq",
  email: "amina.tariq@example.com",
  phone: "+92 300 4821930",
  emailVerified: false,
  newsletter: true,
};

export const MOCK_ORDERS: AccountOrder[] = [
  {
    orderNumber: "HQ-2026-4108",
    date: "22 Nov 2026",
    status: "Shipped",
    subtotal: 52,
    shipping: 0,
    total: 52,
    paymentMethod: "Cash on Delivery",
    shippingAddress: "House 14-B, Street 7, Gulberg III, Lahore 54660",
    billingAddress: "House 14-B, Street 7, Gulberg III, Lahore 54660",
    items: [
      { title: "The Salt Orchard", author: "Mira Calloway", tone: 2, format: "Hardcover", qty: 1, price: 24 },
      { title: "An Atlas of Small Rooms", author: "Theo Lindqvist", tone: 1, format: "Paperback", qty: 1, price: 28 },
    ],
    timeline: [
      { step: "Received", date: "22 Nov, 10:14", done: true },
      { step: "Confirmed", date: "22 Nov, 11:02", done: true },
      { step: "Packed", date: "23 Nov, 09:30", done: true },
      { step: "Shipped", date: "23 Nov, 16:45", done: true },
      { step: "Delivered", done: false },
    ],
  },
  {
    orderNumber: "HQ-2026-3942",
    date: "04 Nov 2026",
    status: "Delivered",
    subtotal: 45,
    shipping: 0,
    total: 45,
    paymentMethod: "Card ending 4242",
    shippingAddress: "House 14-B, Street 7, Gulberg III, Lahore 54660",
    billingAddress: "House 14-B, Street 7, Gulberg III, Lahore 54660",
    items: [
      { title: "Lanterns at Low Tide", author: "Ines Okafor", tone: 3, format: "Paperback", qty: 1, price: 19 },
      { title: "The Quiet Cartographer", author: "Hollis Grey", tone: 4, format: "Hardcover", qty: 1, price: 26 },
    ],
    timeline: [
      { step: "Received", date: "04 Nov, 14:20", done: true },
      { step: "Confirmed", date: "04 Nov, 15:05", done: true },
      { step: "Packed", date: "05 Nov, 10:00", done: true },
      { step: "Shipped", date: "05 Nov, 17:15", done: true },
      { step: "Delivered", date: "07 Nov, 13:40", done: true },
    ],
  },
  {
    orderNumber: "HQ-2026-3810",
    date: "19 Oct 2026",
    status: "Confirmed",
    subtotal: 22,
    shipping: 5,
    total: 27,
    paymentMethod: "Cash on Delivery",
    shippingAddress: "Flat 9, Clifton Block 4, Karachi 75600",
    billingAddress: "Flat 9, Clifton Block 4, Karachi 75600",
    items: [
      { title: "Field Notes on Wonder", author: "Ada Brennan", tone: 7, format: "Paperback", qty: 1, price: 22 },
    ],
    timeline: [
      { step: "Received", date: "19 Oct, 18:10", done: true },
      { step: "Confirmed", date: "19 Oct, 19:00", done: true },
      { step: "Packed", done: false },
      { step: "Shipped", done: false },
      { step: "Delivered", done: false },
    ],
  },
  {
    orderNumber: "HQ-2026-3501",
    date: "28 Sep 2026",
    status: "Cancelled",
    subtotal: 18,
    shipping: 5,
    total: 23,
    paymentMethod: "Cash on Delivery",
    shippingAddress: "House 14-B, Street 7, Gulberg III, Lahore 54660",
    billingAddress: "House 14-B, Street 7, Gulberg III, Lahore 54660",
    items: [
      { title: "The Long Afternoon", author: "June Harlow", tone: 8, format: "Paperback", qty: 1, price: 18 },
    ],
    timeline: [
      { step: "Received", date: "28 Sep, 09:12", done: true },
      { step: "Cancelled", date: "28 Sep, 10:05", done: true },
    ],
  },
];

export const INITIAL_ADDRESSES: SavedAddress[] = [
  {
    id: "addr-1",
    label: "Home",
    fullName: "Amina Tariq",
    phone: "+92 300 4821930",
    street: "House 14-B, Street 7",
    area: "Gulberg III",
    city: "Lahore",
    postalCode: "54660",
    isDefault: true,
  },
  {
    id: "addr-2",
    label: "Studio",
    fullName: "Amina Tariq",
    phone: "+92 321 9041122",
    street: "Flat 9, Sea View Terrace",
    area: "Clifton Block 4",
    city: "Karachi",
    postalCode: "75600",
    isDefault: false,
  },
];

export const INITIAL_WISHLIST: WishlistEntry[] = [
  { bookId: "b1", savedAt: "2026-11-24", savedPrice: 28 }, // price dropped from 28 -> 24
  { bookId: "b2", savedAt: "2026-11-20", savedPrice: 34 }, // price dropped from 34 -> 28
  { bookId: "b5", savedAt: "2026-11-18", savedPrice: 22 },
  { bookId: "g0", savedAt: "2026-11-12", savedPrice: 14 }, // out of stock or pre-order item
];

export const ABOUT_CONFIG = {
  eyebrow: "Est. 2019 · Independent Bookshop",
  headline: "A quiet room for stories worth keeping.",
  subhead:
    "Placeholder copy — replace with your shop's own voice. Hearth & Quill began as two wooden shelves and a ledger of reader recommendations.",
  storyParagraphs: [
    "We opened Hearth & Quill because we missed the feeling of wandering into a bookshop where every table had been chosen by a real person rather than an algorithm.",
    "What started with four hundred hand-picked paperbacks in a sunlit corner room has grown into a nationwide reading room — still wrapped in kraft paper, still accompanied by a handwritten bookmark.",
  ],
  values: [
    { title: "Authentic editions", text: "Only original publisher editions — never pirated prints or flimsy photocopies." },
    { title: "Fair prices", text: "Honest pricing with transparent delivery and no inflated list-price markdowns." },
    { title: "Careful packing", text: "Corner-protected kraft wrap so every spine arrives crisp on your doorstep." },
    { title: "Local readers", text: "Curated for readers across Pakistan, with special orders sourced on request." },
  ],
  stats: [
    { value: "4,200+", label: "Books in stock" },
    { value: "18,400+", label: "Orders delivered" },
    { value: "64", label: "Cities served" },
  ],
  team: [
    { name: "Nadia Qureshi", role: "Founder & Head Buyer", initials: "NQ", favourite: "The Salt Orchard by Mira Calloway" },
    { name: "Bilal Siddiqui", role: "Fiction & Poetry", initials: "BS", favourite: "The Long Afternoon by June Harlow" },
    { name: "Hira Mansoor", role: "Packing & Reader Care", initials: "HM", favourite: "Field Notes on Wonder by Ada Brennan" },
  ],
  sourcing:
    "We keep our core catalogue in our own Lahore stockroom for same-day dispatch. For rare, academic, or small-press editions, we work directly with trusted UK and local partner bookshops — so if a title isn't on our shelf today, we can usually source it within ten days.",
  testimonials: [
    { name: "Harriet P.", city: "Lahore", text: "Every parcel arrives wrapped like a gift. The staff picks have never once steered me wrong." },
    { name: "Daniel K.", city: "Islamabad", text: "Found an out-of-print edition I'd been hunting for six years. Shipped in two days." },
    { name: "Amara O.", city: "Karachi", text: "A shop with real taste. The reading lists alone have doubled my bedside stack." },
  ],
  visit: {
    enabled: true,
    address: "24-C, Main Boulevard, Gulberg II, Lahore",
    hours: "Tue – Sun · 11:00 AM – 8:30 PM (Closed Mondays)",
    mapsUrl: "https://maps.google.com/?q=Gulberg+Lahore",
  },
};