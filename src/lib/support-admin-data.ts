export type FaqCategory =
  | "Orders"
  | "Shipping and delivery"
  | "Payments"
  | "Returns and refunds"
  | "Books and stock"
  | "Account";

export type FaqItem = {
  id: string;
  category: FaqCategory;
  question: string;
  answer: string;
  link?: { label: string; to: "/policies/$slug" | "/account/orders" | "/search" | "/contact"; slug?: string };
  helpfulYes: number;
  helpfulNo: number;
};

export const FAQ_CATEGORIES: FaqCategory[] = [
  "Orders",
  "Shipping and delivery",
  "Payments",
  "Returns and refunds",
  "Books and stock",
  "Account",
];

export const FAQ_ITEMS: FaqItem[] = [
  { id: "cod", category: "Payments", question: "Do you offer Cash on Delivery (COD)?", answer: "Yes, Cash on Delivery is available across Pakistan on orders up to Rs. 15,000. Please have the exact amount ready when the courier arrives.", helpfulYes: 42, helpfulNo: 2 },
  { id: "payment-methods", category: "Payments", question: "Which payment methods do you accept?", answer: "We accept Cash on Delivery, Visa/Mastercard debit and credit cards, and direct bank transfer (IBFT) for larger or special-order parcels.", helpfulYes: 29, helpfulNo: 1 },
  { id: "delivery-times", category: "Shipping and delivery", question: "How long does delivery take?", answer: "In-stock titles dispatch within 24 hours. Delivery takes 1–2 working days in Lahore, 2–4 days to Karachi and Islamabad, and 3–5 days nationwide.", link: { label: "Read Shipping Policy", to: "/policies/$slug", slug: "shipping" }, helpfulYes: 51, helpfulNo: 3 },
  { id: "free-shipping", category: "Shipping and delivery", question: "When do I get free delivery?", answer: "Orders over Rs. 3,500 qualify for free standard delivery anywhere in Pakistan. Below that, a flat delivery fee applies at checkout.", helpfulYes: 34, helpfulNo: 0 },
  { id: "track-order", category: "Orders", question: "How do I track my order?", answer: "As soon as your parcel leaves our stockroom, we email and SMS your tracking number. You can also check live status inside your account.", link: { label: "Go to Your Orders", to: "/account/orders" }, helpfulYes: 38, helpfulNo: 1 },
  { id: "cancel-order", category: "Orders", question: "Can I cancel or change my order?", answer: "You can cancel directly from your order detail page while the status is Received or Confirmed. Once packed, please message us on WhatsApp.", helpfulYes: 19, helpfulNo: 2 },
  { id: "returns-window", category: "Returns and refunds", question: "What is your return and exchange policy?", answer: "Unread books in their original condition can be returned or exchanged within 14 days of delivery. Damaged or misprinted copies are replaced free of charge.", link: { label: "Read Returns Policy", to: "/policies/$slug", slug: "returns" }, helpfulYes: 27, helpfulNo: 1 },
  { id: "refund-time", category: "Returns and refunds", question: "How long do refunds take?", answer: "Once we receive and inspect the returned book, card refunds process within 5–7 working days and COD refunds are sent via bank transfer or store credit within 3 days.", helpfulYes: 16, helpfulNo: 0 },
  { id: "authentic-editions", category: "Books and stock", question: "Are all your books original publisher editions?", answer: "Every book we sell is an authentic publisher edition — never pirated prints. Each product page lists the exact ISBN-13, publisher, and binding.", helpfulYes: 63, helpfulNo: 0 },
  { id: "isbn-check", category: "Books and stock", question: "Can I search by ISBN or specific edition?", answer: "Yes. Paste any 10- or 13-digit ISBN into the search bar to jump straight to that exact edition.", link: { label: "Try ISBN Search", to: "/search" }, helpfulYes: 21, helpfulNo: 1 },
  { id: "out-of-stock", category: "Books and stock", question: "What if a book I want is out of stock?", answer: "Use the 'Notify me when back in stock' box on the book or wishlist card, or submit a Book Request and our buyers will source it from our partner shops.", link: { label: "Contact our booksellers", to: "/contact" }, helpfulYes: 31, helpfulNo: 1 },
  { id: "packing", category: "Shipping and delivery", question: "How are books packed for transit?", answer: "Every parcel is wrapped in kraft paper with corner protection and a moisture barrier so spines arrive crisp even in monsoon weather.", helpfulYes: 44, helpfulNo: 0 },
  { id: "guest-checkout", category: "Account", question: "Do I need an account to place an order?", answer: "No — you can check out as a guest. Creating an account lets you sync your reading list across devices and view your full order history.", helpfulYes: 25, helpfulNo: 1 },
  { id: "wholesale", category: "Orders", question: "Do you supply schools, libraries, or book clubs?", answer: "Yes, we offer institutional and book-club discounts on orders of 10+ copies. Choose 'Wholesale' on our Contact page for a quote.", link: { label: "Request a quote", to: "/contact" }, helpfulYes: 14, helpfulNo: 0 },
];

export type PolicySlug = "shipping" | "returns" | "privacy" | "terms";

export type PolicyDoc = {
  slug: PolicySlug;
  title: string;
  shortTitle: string;
  updatedAt: string;
  summary: string;
  sections: { id: string; heading: string; paragraphs: string[] }[];
};

export const POLICIES: Record<PolicySlug, PolicyDoc> = {
  shipping: {
    slug: "shipping",
    title: "Shipping & Delivery Policy",
    shortTitle: "Shipping",
    updatedAt: "15 November 2026",
    summary: "Delivery areas, dispatch times, shipping costs, Cash on Delivery rules, and parcel tracking.",
    sections: [
      { id: "areas", heading: "1. Delivery Areas", paragraphs: ["[Placeholder text — have reviewed before launch] Hearth & Quill ships nationwide across Pakistan via our courier partners, covering major cities and regional towns."] },
      { id: "times", heading: "2. Dispatch & Delivery Times", paragraphs: ["In-stock titles are packed and dispatched within 24 working hours. Estimated transit is 1–2 working days within Lahore, 2–4 working days to Karachi and Islamabad, and 3–5 working days elsewhere."] },
      { id: "costs", heading: "3. Shipping Costs & Free Delivery", paragraphs: ["Orders above Rs. 3,500 qualify for free standard delivery. Orders below the threshold carry a flat shipping fee shown clearly at checkout before payment."] },
      { id: "cod", heading: "4. Cash on Delivery (COD) Rules", paragraphs: ["COD is available on orders up to Rs. 15,000. Couriers may call to confirm your address prior to delivery. Repeated refused COD parcels may require advance payment on future orders."] },
      { id: "tracking", heading: "5. Order Tracking", paragraphs: ["Once dispatched, you will receive a tracking link by email and SMS. You can also view live status updates in Your Account → Orders."] },
    ],
  },
  returns: {
    slug: "returns",
    title: "Returns & Refunds Policy",
    shortTitle: "Returns",
    updatedAt: "15 November 2026",
    summary: "Eligibility window, book condition requirements, refund timelines, and how to start a return.",
    sections: [
      { id: "eligibility", heading: "1. Return Window", paragraphs: ["[Placeholder text — have reviewed before launch] You may request a return or exchange within 14 calendar days of receiving your parcel."] },
      { id: "condition", heading: "2. Condition Requirements", paragraphs: ["Returned books must be unread, free of creases, annotations, or water damage, and include any dust jacket or slipcase originally supplied."] },
      { id: "refunds", heading: "3. Refund Method & Timeline", paragraphs: ["Approved refunds are issued within 5–7 working days to your original card, or within 3 working days via bank transfer / store credit for Cash on Delivery orders."] },
      { id: "non-returnable", heading: "4. Non-Returnable Items", paragraphs: ["Special-order imports, gift cards, and clearance items marked 'Final Sale' cannot be returned unless they arrive damaged or misprinted."] },
      { id: "how-to", heading: "5. How to Start a Return", paragraphs: ["Email or message us with your order number and a quick photo if the book arrived damaged. We will arrange a courier pickup or drop-off label."] },
    ],
  },
  privacy: {
    slug: "privacy",
    title: "Privacy Policy",
    shortTitle: "Privacy",
    updatedAt: "15 November 2026",
    summary: "What data we collect, how we use it, third-party processors, retention, and your rights.",
    sections: [
      { id: "collected", heading: "1. Data We Collect", paragraphs: ["[Placeholder text — have a qualified lawyer review before launch] We collect your name, email address, phone number, delivery address, and order history when you place an order or create an account."] },
      { id: "purposes", heading: "2. How We Use Your Data", paragraphs: ["We use your information to fulfil orders, send dispatch notifications, answer customer support inquiries, and — only if you opt in — send our weekly reading letter."] },
      { id: "cookies", heading: "3. Cookies & Local Storage", paragraphs: ["We use essential cookies for sign-in sessions and cart state, and local storage for guest reading lists and recent search history."] },
      { id: "third-parties", heading: "4. Third-Party Services", paragraphs: ["We share only the minimum details required with our payment gateway, courier partners, and transactional email provider. We never sell customer lists."] },
      { id: "rights", heading: "5. Retention & Your Rights", paragraphs: ["You may request access to, correction of, or deletion of your personal data at any time via Account → Security or our Contact page."] },
    ],
  },
  terms: {
    slug: "terms",
    title: "Terms of Service",
    shortTitle: "Terms",
    updatedAt: "15 November 2026",
    summary: "Ordering, pricing accuracy, payment terms, liability, and governing law.",
    sections: [
      { id: "ordering", heading: "1. Ordering & Contract", paragraphs: ["[Placeholder text — have a qualified lawyer review before launch] Placing an order constitutes an offer to purchase. An order is accepted once we send your dispatch confirmation."] },
      { id: "pricing", heading: "2. Pricing & Stock Errors", paragraphs: ["While we take care to keep prices and stock accurate, occasional errors happen. If a book is mispriced or out of stock, we will contact you before charging or shipping."] },
      { id: "payment", heading: "3. Payment", paragraphs: ["All prices are listed in Pakistani Rupees (Rs.) inclusive of applicable taxes unless stated otherwise. Payment is due at checkout or upon delivery for COD orders."] },
      { id: "liability", heading: "4. Limitation of Liability", paragraphs: ["Hearth & Quill is not liable for indirect or consequential losses beyond the value of the books purchased, except where prohibited by law."] },
      { id: "law", heading: "5. Governing Law", paragraphs: ["These terms are governed by the laws of Pakistan, and any disputes shall be subject to the courts of Lahore."] },
    ],
  },
};

export const ADMIN_SALES_SERIES = {
  "7d": [
    { label: "Mon", value: 420 },
    { label: "Tue", value: 580 },
    { label: "Wed", value: 495 },
    { label: "Thu", value: 710 },
    { label: "Fri", value: 860 },
    { label: "Sat", value: 940 },
    { label: "Sun", value: 650 },
  ],
  "30d": [
    { label: "Wk 1", value: 3200 },
    { label: "Wk 2", value: 4100 },
    { label: "Wk 3", value: 3850 },
    { label: "Wk 4", value: 4920 },
  ],
  "90d": [
    { label: "Sep", value: 11400 },
    { label: "Oct", value: 14200 },
    { label: "Nov", value: 16070 },
  ],
};

export const ADMIN_CUSTOMERS = [
  { id: "c1", name: "Amina Tariq", email: "amina.tariq@example.com", orders: 6, spent: 284, note: "Prefers sewn paperbacks" },
  { id: "c2", name: "Daniel K.", email: "daniel.k@example.com", orders: 4, spent: 196, note: "Collects out-of-print travelogues" },
  { id: "c3", name: "Harriet P.", email: "harriet.p@example.com", orders: 9, spent: 430, note: "Gift wrap requested" },
  { id: "c4", name: "Sana Mirza", email: "sana.m@example.com", orders: 2, spent: 74, note: "—" },
];

export const ADMIN_COUPONS = [
  { code: "AUTUMN15", type: "Percent", value: "15%", minSpend: 40, uses: "48 / 200", expiry: "30 Nov 2026", active: true },
  { code: "WELCOME10", type: "Fixed", value: "Rs. 10", minSpend: 25, uses: "112 / ∞", expiry: "31 Dec 2026", active: true },
  { code: "BOOKCLUB20", type: "Percent", value: "20%", minSpend: 100, uses: "14 / 50", expiry: "15 Jan 2027", active: false },
];

export const ADMIN_REVIEWS = [
  { id: "r1", book: "The Salt Orchard", reader: "Harriet P.", rating: 5, text: "Luminous prose. Arrived in perfect condition.", status: "Approved" as "Approved" | "Pending" | "Hidden" },
  { id: "r2", book: "Lanterns at Low Tide", reader: "Usman R.", rating: 4, text: "Atmospheric mystery, slow start but worth it.", status: "Pending" as "Approved" | "Pending" | "Hidden" },
  { id: "r3", book: "An Atlas of Small Rooms", reader: "Maya S.", rating: 5, text: "My favourite essay collection of the year.", status: "Approved" as "Approved" | "Pending" | "Hidden" },
];

export const ADMIN_MESSAGES = [
  { id: "m1", kind: "Book request", from: "Zainab A.", subject: "The Rings of Saturn (ISBN 9780811214131)", date: "26 Nov", status: "Sourcing" as "New" | "Sourcing" | "Done" },
  { id: "m2", kind: "Order help", from: "Amina Tariq", subject: "HQ-2026-4108 delivery time window", date: "25 Nov", status: "New" as "New" | "Sourcing" | "Done" },
  { id: "m3", kind: "Wholesale", from: "Lahore Reading Circle", subject: "15 copies of Field Notes on Wonder", date: "23 Nov", status: "Done" as "New" | "Sourcing" | "Done" },
];