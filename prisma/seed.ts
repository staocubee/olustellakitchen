/**
 * Seed script — run with:  npm run db:seed
 *
 * Safe to run more than once: settings, categories, dishes, packages and delivery
 * zones are matched by slug/name and updated; testimonials and gallery photos are
 * only inserted when those tables are empty. Orders and bookings are never touched.
 *
 * Everything here is SAMPLE content (stock photos, example prices, placeholder
 * bank details). Replace it from the admin dashboard before going live.
 */
import { PrismaClient, type DishStatus } from "@prisma/client";
import bcrypt from "bcryptjs";

const prisma = new PrismaClient();

/** Naira → kobo. All money is stored in minor units. */
const n = (naira: number) => Math.round(naira * 100);
const photo = (id: string, w = 1200) => `https://images.unsplash.com/photo-${id}?auto=format&fit=crop&w=${w}&q=75`;

const IMG = {
  jollof: photo("1512058564366-18510be2db19"),
  efo: photo("1604329760661-e71dc83f8f26"),
  grill: photo("1555939594-58d7cb561ad1"),
  smallChops: photo("1601050690597-df0568f70950"),
  cookies: photo("1558961363-fa8fdf82db35"),
  doughnuts: photo("1551024601-bec78aea704b"),
  bread: photo("1509440159596-0249088772ff"),
  mintDrink: photo("1513558161293-cdaf765ed2fd"),
  cocktails: photo("1544145945-f90425340c7e"),
  fish: photo("1519708227418-c8fd9a32b7a2"),
  steak: photo("1600891964092-4316c288032e"),
  salad: photo("1546069901-ba9599a7e63c"),
  table: photo("1504674900247-0877df9cc836", 1600),
  buffet: photo("1555244162-803834f70033"),
  dining: photo("1414235077428-338989a2e8c0"),
  cookingClass: photo("1556910103-1c02745aae4d"),
  prep: photo("1507048331197-7d4ac70811cf"),
  board: photo("1466637574441-749b8f19452f"),
  bowl: photo("1512621776951-a57141f2eefd"),
};

/** The next `count` Saturdays, starting at least `weeksAhead` weeks from now (noon UTC). */
function upcomingSaturdays(weeksAhead: number, count: number, everyWeeks = 4) {
  const d = new Date();
  d.setUTCHours(12, 0, 0, 0);
  d.setUTCDate(d.getUTCDate() + ((6 - d.getUTCDay() + 7) % 7) + weeksAhead * 7);
  return Array.from({ length: count }, (_, i) => new Date(d.getTime() + i * everyWeeks * 7 * 86_400_000));
}

type SeedDish = {
  name: string;
  slug: string;
  category: string;
  description: string;
  image?: string;
  leadTime: string;
  tags: string[];
  status?: DishStatus;
  featured?: boolean;
  dailySpecial?: boolean;
  variants: [string, number][];
  addOns?: [string, number][];
};

const CATEGORIES = [
  { name: "Main Dishes", slug: "main-dishes" },
  { name: "Soups & Stews", slug: "soups-stews" },
  { name: "Small Chops & Platters", slug: "small-chops-platters" },
  { name: "Pastries", slug: "pastries" },
  { name: "Drinks", slug: "drinks" },
];

const DISHES: SeedDish[] = [
  {
    name: "Party Jollof Rice",
    slug: "party-jollof-rice",
    category: "main-dishes",
    description: "Smoky, firewood-style jollof slow-cooked in a rich tomato and pepper base. The one everybody asks for.",
    image: IMG.jollof,
    leadTime: "45 mins",
    tags: ["Spicy", "Halal", "Kids' favourite"],
    featured: true,
    variants: [["Single Plate", n(3500)], ["2L Bowl", n(14000)], ["Party Tray (serves 20)", n(55000)]],
    addOns: [["Extra grilled chicken", n(1500)], ["Fried plantain", n(800)], ["Moi moi", n(1000)], ["Coleslaw", n(700)]],
  },
  {
    name: "Fried Rice & Grilled Chicken",
    slug: "fried-rice-grilled-chicken",
    category: "main-dishes",
    description: "Golden Nigerian fried rice with sweetcorn, carrots, green beans and liver, served with a quarter of grilled chicken.",
    leadTime: "45 mins",
    tags: ["Mild", "Kids' favourite"],
    variants: [["Single Plate", n(4000)], ["2L Bowl", n(15000)], ["Party Tray (serves 20)", n(60000)]],
    addOns: [["Extra grilled chicken", n(1500)], ["Fried plantain", n(800)]],
  },
  {
    name: "Peppered Steak & Chips",
    slug: "peppered-steak-chips",
    category: "main-dishes",
    description: "Tender beef seared and sliced, finished in our house pepper sauce, with hand-cut chips.",
    image: IMG.steak,
    leadTime: "35 mins",
    tags: ["Spicy"],
    variants: [["Regular", n(7500)], ["Large", n(11000)]],
    addOns: [["Extra pepper sauce", n(500)], ["Side salad", n(1200)]],
  },
  {
    name: "Grilled Fish & Vegetables",
    slug: "grilled-fish-vegetables",
    category: "main-dishes",
    description: "Whole-fillet fish marinated overnight, grilled over charcoal and served on sautéed greens.",
    image: IMG.fish,
    leadTime: "24 hrs notice",
    tags: ["Seafood", "Gluten-free"],
    status: "PREORDER",
    featured: true,
    variants: [["Single Fillet", n(9000)], ["Sharing Platter (serves 4)", n(32000)]],
    addOns: [["Fried plantain", n(800)], ["Yam chips", n(1500)]],
  },
  {
    name: "Efo Riro & Pounded Yam",
    slug: "efo-riro-pounded-yam",
    category: "soups-stews",
    description: "Rich spinach stew with assorted meat, stockfish and locust beans, served with soft pounded yam.",
    image: IMG.efo,
    leadTime: "40 mins",
    tags: ["Spicy", "Gluten-free"],
    featured: true,
    dailySpecial: true,
    variants: [["Single Plate", n(5000)], ["2L Bowl (soup only)", n(18000)], ["4L Bowl (soup only)", n(34000)]],
    addOns: [["Extra pounded yam", n(1000)], ["Extra assorted meat", n(2000)]],
  },
  {
    name: "Egusi Soup",
    slug: "egusi-soup",
    category: "soups-stews",
    description: "Ground melon seed soup with pumpkin leaves, beef and smoked fish. Thick, nutty and deeply comforting.",
    leadTime: "40 mins",
    tags: ["Gluten-free"],
    variants: [["Single Plate with swallow", n(4500)], ["2L Bowl", n(17000)], ["4L Bowl", n(32000)]],
    addOns: [["Extra swallow", n(1000)], ["Extra assorted meat", n(2000)]],
  },
  {
    name: "Chicken Pepper Soup",
    slug: "chicken-pepper-soup",
    category: "soups-stews",
    description: "Light, fragrant broth with tender chicken, scent leaf and a proper kick of pepper.",
    leadTime: "30 mins",
    tags: ["Spicy", "Gluten-free", "Halal"],
    dailySpecial: true,
    variants: [["Bowl", n(4000)], ["2L Bowl", n(15000)]],
    addOns: [["Boiled yam", n(1000)], ["White rice", n(800)]],
  },
  {
    name: "Small Chops Platter",
    slug: "small-chops-platter",
    category: "small-chops-platters",
    description: "Samosas, spring rolls, puff-puff, peppered gizzard and mini meat pies. Made for sharing.",
    image: IMG.smallChops,
    leadTime: "1 hr",
    tags: ["Kids' favourite"],
    featured: true,
    variants: [["Box of 20", n(8000)], ["Box of 50", n(18500)], ["Party Tray (150 pieces)", n(52000)]],
    addOns: [["Sweet chilli dip", n(500)], ["Extra peppered gizzard", n(2500)]],
  },
  {
    name: "Suya & Grill Platter",
    slug: "suya-grill-platter",
    category: "small-chops-platters",
    description: "Beef suya, chicken skewers and grilled sausage dusted in yaji spice, with onions, tomatoes and dips.",
    image: IMG.grill,
    leadTime: "1 hr",
    tags: ["Spicy", "Contains nuts"],
    featured: true,
    variants: [["Platter for 2", n(12000)], ["Platter for 6", n(33000)]],
    addOns: [["Extra yaji spice", n(300)], ["Masa (rice cakes)", n(1500)]],
  },
  {
    name: "Garden Salad Bowl",
    slug: "garden-salad-bowl",
    category: "small-chops-platters",
    description: "Crisp greens, sweetcorn, boiled egg, red cabbage and a creamy house dressing.",
    image: IMG.salad,
    leadTime: "20 mins",
    tags: ["Vegetarian", "Mild"],
    variants: [["Regular", n(3000)], ["Family Bowl", n(9000)]],
    addOns: [["Grilled chicken strips", n(1500)]],
  },
  {
    name: "Glazed Doughnuts",
    slug: "glazed-doughnuts",
    category: "pastries",
    description: "Soft, pillowy doughnuts with chocolate glaze and sprinkles. Baked fresh each morning.",
    image: IMG.doughnuts,
    leadTime: "Same day",
    tags: ["Vegetarian", "Kids' favourite"],
    variants: [["Box of 4", n(3000)], ["Box of 12", n(8000)]],
  },
  {
    name: "Chocolate Chip Cookies",
    slug: "chocolate-chip-cookies",
    category: "pastries",
    description: "Chunky, chewy-in-the-middle cookies loaded with dark chocolate chips.",
    image: IMG.cookies,
    leadTime: "Same day",
    tags: ["Vegetarian"],
    variants: [["Pack of 6", n(3500)], ["Jar of 20", n(10000)]],
  },
  {
    name: "Country Loaf",
    slug: "country-loaf",
    category: "pastries",
    description: "Crusty, slow-proved loaf with a soft crumb. Limited batch — it goes quickly.",
    image: IMG.bread,
    leadTime: "24 hrs notice",
    tags: ["Vegan"],
    status: "SOLD_OUT",
    variants: [["Whole Loaf", n(2500)]],
  },
  {
    name: "Chapman",
    slug: "chapman",
    category: "drinks",
    description: "The classic Nigerian mocktail — citrus, grenadine, a dash of bitters, cucumber and lots of ice.",
    image: IMG.cocktails,
    leadTime: "10 mins",
    tags: ["Vegan"],
    variants: [["Glass (35cl)", n(1500)], ["1L Bottle", n(4000)], ["Party Dispenser (10L)", n(35000)]],
  },
  {
    name: "Mint Lemonade",
    slug: "mint-lemonade",
    category: "drinks",
    description: "Fresh-squeezed lemons, garden mint and just enough sweetness. Very cold.",
    image: IMG.mintDrink,
    leadTime: "10 mins",
    tags: ["Vegan"],
    variants: [["Glass (35cl)", n(1200)], ["1L Bottle", n(3500)]],
  },
  {
    name: "Zobo",
    slug: "zobo",
    category: "drinks",
    description: "Chilled hibiscus drink infused with ginger, pineapple and cloves.",
    leadTime: "10 mins",
    tags: ["Vegan", "Gluten-free"],
    variants: [["Bottle (50cl)", n(1000)], ["1L Bottle", n(1800)], ["Party Keg (10L)", n(16000)]],
  },
];

const PACKAGES = [
  {
    type: "TRAINING" as const,
    slug: "one-on-one-intensive",
    title: "1-on-1 Intensive",
    summary: "Five private days in the kitchen with the chef, built entirely around what you want to master.",
    image: IMG.prep,
    price: n(250000),
    priceNote: "per person",
    duration: "5 days · 4 hrs a day",
    skillLevel: "Any level",
    format: "In person",
    items: [
      "Knife skills, kitchen hygiene and mise en place",
      "Rice mastery: party jollof, fried rice and coconut rice",
      "Soups and stews: egusi, efo riro, ogbono and ofada sauce",
      "Proteins: grilling, peppered meats and fish",
      "Small chops: samosa, spring rolls and puff-puff",
      "Costing, portioning and packaging for sale",
    ],
    cohortDates: [] as Date[],
  },
  {
    type: "TRAINING" as const,
    slug: "group-weekend-class",
    title: "Group Weekend Class",
    summary: "A lively, hands-on class over four Saturdays. Small groups, so everyone cooks every dish.",
    image: IMG.cookingClass,
    price: n(85000),
    priceNote: "per person",
    duration: "4 Saturdays · 10am–3pm",
    skillLevel: "Beginner to intermediate",
    format: "In person · max 8 people",
    items: [
      "Week 1 — Foundations: stocks, pepper base and party jollof",
      "Week 2 — Soups and swallows from scratch",
      "Week 3 — Small chops and finger food for events",
      "Week 4 — Pastries: meat pie, doughnuts and chin-chin",
      "Recipe booklet and certificate of completion",
    ],
    cohortDates: upcomingSaturdays(3, 3),
  },
  {
    type: "TRAINING" as const,
    slug: "online-masterclass",
    title: "Online Masterclass",
    summary: "Cook along live from your own kitchen. Recordings included, so you can revisit every step.",
    image: IMG.board,
    price: n(35000),
    priceNote: "per person",
    duration: "3 live sessions · 2 hrs each",
    skillLevel: "Beginner friendly",
    format: "Online (live video)",
    items: [
      "Session 1 — The perfect pot of jollof, every time",
      "Session 2 — Two soups and how to store them",
      "Session 3 — Starting a home food business: pricing and packaging",
      "Shopping lists sent ahead of each session",
      "Lifetime access to the recordings",
    ],
    cohortDates: upcomingSaturdays(2, 2),
  },
  {
    type: "CATERING" as const,
    slug: "event-catering",
    title: "Event Catering",
    summary: "Weddings, birthdays and corporate events from 50 to 1,000 guests — buffet or plated.",
    image: IMG.buffet,
    price: n(8500),
    priceNote: "per guest, from",
    duration: "Full-day service",
    skillLevel: "50–1,000 guests",
    format: "At your venue",
    items: [
      "Menu tasting and planning session",
      "Two rice dishes, two proteins and a swallow station",
      "Small chops on arrival",
      "Uniformed servers and buffet set-up",
      "Chafing dishes, cutlery and clean-up",
    ],
    cohortDates: [] as Date[],
  },
  {
    type: "CATERING" as const,
    slug: "private-chef-experience",
    title: "Private Chef Experience",
    summary: "A restaurant-quality dinner cooked and served in your home, for 2 to 20 guests.",
    image: IMG.dining,
    price: n(120000),
    priceNote: "from, for two",
    duration: "One evening",
    skillLevel: "2–20 guests",
    format: "In your home",
    items: [
      "Bespoke three- or five-course menu",
      "All shopping and ingredients",
      "Cooking, plating and table service",
      "Kitchen left spotless",
    ],
    cohortDates: [] as Date[],
  },
  {
    type: "CATERING" as const,
    slug: "weekly-meal-prep",
    title: "Weekly Meal Prep",
    summary: "Your soups, stews and rice for the week — cooked fresh, portioned, labelled and delivered.",
    image: IMG.bowl,
    price: n(65000),
    priceNote: "per week, from",
    duration: "Weekly or monthly contract",
    skillLevel: "Individuals & families",
    format: "Delivered to you",
    items: [
      "Menu agreed with you every week",
      "Three soups or stews and two rice dishes",
      "Portioned in freezer-safe, labelled containers",
      "One scheduled delivery each week",
    ],
    cohortDates: [] as Date[],
  },
];

async function main() {
  // ── Admin user ──────────────────────────────────────────────
  const email = process.env.ADMIN_EMAIL?.trim().toLowerCase();
  const password = process.env.ADMIN_PASSWORD;
  if (!email || !password) {
    throw new Error("Set ADMIN_EMAIL and ADMIN_PASSWORD in your .env file before seeding.");
  }
  if (password.length < 10) {
    throw new Error("ADMIN_PASSWORD must be at least 10 characters.");
  }
  const passwordHash = await bcrypt.hash(password, 12);
  await prisma.user.upsert({
    where: { email },
    update: { passwordHash, role: "ADMIN" },
    create: { email, name: "Kitchen Admin", passwordHash, role: "ADMIN" },
  });
  console.log(`✓ Admin user ready: ${email}`);

  // ── Site settings ───────────────────────────────────────────
  const whatsappNumber = (process.env.NEXT_PUBLIC_WHATSAPP_NUMBER ?? "").replace(/\D/g, "") || "2348000000000";
  const settings = {
    brandName: "Olustella's Kitchen",
    tagline: "Home-style Nigerian cooking, made with care.",
    heroEyebrow: "Freshly cooked · Made to order",
    heroHeadline: "Food that tastes like someone who loves you made it.",
    heroSubheadline:
      "Party jollof, rich soups, small chops and fresh pastries — cooked to order and delivered warm. Planning an event or want to learn? We cater and we teach, too.",
    heroImage: "/brand/chef.jpg",
    chefName: "Chef Stella",
    chefTitle: "Founder & Head Chef",
    chefImage: "/brand/chef.jpg",
    aboutTitle: "From my kitchen to your table",
    aboutBody:
      "I learned to cook standing beside my mother's pot, tasting and adjusting until it was right. Olustella's Kitchen started with a few trays of jollof for friends' parties — and the orders have not stopped since.\n\nToday we cook daily meals, cater weddings and corporate events, and teach the next set of home cooks and food entrepreneurs. The kitchen is bigger, but the rule is the same: if I would not serve it to my own family, it does not leave the kitchen.",
    philosophy: "Fresh ingredients, patient cooking, generous portions. No shortcuts.",
    badges: ["Cooked fresh to order", "Food-hygiene trained team", "Quality ingredients, sourced daily", "Sealed, tamper-evident packaging"],
    whatsappNumber,
    countryCode: "234",
    phone: "0706 528 5890",
    email: "info@olustellakitchen.com.ng",
    address: "Abeokuta, Ogun State (nationwide service & delivery)",
    openingHours: "Mon–Sat · 9am–7pm",
    instagram: "@olustellakitchen",
    tiktok: "@olustellakitchen",
    pickupAddress: "Our kitchen in Abeokuta — exact address sent on WhatsApp",
    orderNotice: "Party trays and pre-order dishes need 24 hours' notice.",
    bankName: "Zenith Bank",
    bankAccountName: "Olustella Kitchen",
    bankAccountNumber: "1312711408",
    bookingDepositNote:
      "A 50% deposit secures your date once we have confirmed availability. Please wait for our confirmation on WhatsApp before paying.",
  };
  // Existing settings are left alone so re-seeding never overwrites the vendor's edits.
  // The one exception: the site creates a bare settings row by itself the first time a
  // page is opened. If that row has clearly never been filled in, load the content into it.
  const current = await prisma.siteSettings.findUnique({ where: { id: "site" } });
  const untouched = Boolean(current) && !current?.phone && !current?.address && !current?.heroImage && !current?.chefImage && !current?.bankAccountNumber;
  await prisma.siteSettings.upsert({ where: { id: "site" }, update: untouched ? settings : {}, create: { id: "site", ...settings } });
  console.log("✓ Site settings");

  // ── Delivery zones ──────────────────────────────────────────
  if ((await prisma.deliveryZone.count()) === 0) {
    await prisma.deliveryZone.createMany({
      data: [
        { name: "Abeokuta", fee: 0, feeNote: "₦1,500 – ₦3,000", sortOrder: 1 },
        { name: "Outside Abeokuta (nationwide)", fee: 0, feeNote: "Depends on destination", sortOrder: 2 },
      ],
    });
    console.log("✓ Delivery zones");
  }

  // ── Categories ──────────────────────────────────────────────
  const categoryIds = new Map<string, string>();
  for (const [i, c] of CATEGORIES.entries()) {
    const row = await prisma.category.upsert({
      where: { slug: c.slug },
      update: {},
      create: { ...c, sortOrder: i + 1 },
    });
    categoryIds.set(c.slug, row.id);
  }
  console.log(`✓ ${CATEGORIES.length} categories`);

  // ── Dishes (only created if missing, so edits in the admin survive a re-seed) ──
  let createdDishes = 0;
  for (const [i, d] of DISHES.entries()) {
    const exists = await prisma.dish.findUnique({ where: { slug: d.slug }, select: { id: true } });
    if (exists) continue;
    await prisma.dish.create({
      data: {
        name: d.name,
        slug: d.slug,
        description: d.description,
        image: d.image ?? null,
        leadTime: d.leadTime,
        dietaryTags: d.tags,
        status: d.status ?? "AVAILABLE",
        featured: d.featured ?? false,
        dailySpecial: d.dailySpecial ?? false,
        sortOrder: i + 1,
        categoryId: categoryIds.get(d.category)!,
        variants: { create: d.variants.map(([name, price], idx) => ({ name, price, sortOrder: idx })) },
        addOns: { create: (d.addOns ?? []).map(([name, price], idx) => ({ name, price, sortOrder: idx })) },
      },
    });
    createdDishes++;
  }
  console.log(`✓ ${createdDishes} dishes added (${DISHES.length - createdDishes} already existed)`);

  // ── Training & catering packages ────────────────────────────
  let createdPackages = 0;
  for (const [i, p] of PACKAGES.entries()) {
    const exists = await prisma.servicePackage.findUnique({ where: { slug: p.slug }, select: { id: true } });
    if (exists) continue;
    await prisma.servicePackage.create({ data: { ...p, sortOrder: i + 1 } });
    createdPackages++;
  }
  console.log(`✓ ${createdPackages} service packages added`);

  // ── Testimonials (clearly labelled as samples) ──────────────
  if ((await prisma.testimonial.count()) === 0) {
    await prisma.testimonial.createMany({
      data: [
        {
          name: "Sample review",
          role: "Replace me in Admin → Content",
          quote: "The jollof finished before the DJ even started. Three guests asked for the caterer's number before they left.",
          rating: 5,
          sortOrder: 1,
        },
        {
          name: "Sample review",
          role: "Replace me in Admin → Content",
          quote: "Weekly meal prep has given me my Sundays back. Everything arrives labelled, and it actually tastes home-made.",
          rating: 5,
          sortOrder: 2,
        },
        {
          name: "Sample review",
          role: "Replace me in Admin → Content",
          quote: "I joined the weekend class barely able to fry an egg. I now take small chops orders from my colleagues.",
          rating: 5,
          sortOrder: 3,
        },
      ],
    });
    console.log("✓ Sample testimonials");
  }

  // ── Gallery ─────────────────────────────────────────────────
  if ((await prisma.galleryImage.count()) === 0) {
    await prisma.galleryImage.createMany({
      data: [
        { url: IMG.buffet, caption: "Buffet service for a reception", tag: "Events", sortOrder: 1 },
        { url: IMG.jollof, caption: "Party jollof, straight off the fire", tag: "Dishes", sortOrder: 2 },
        { url: IMG.cookingClass, caption: "Weekend class in session", tag: "Training", sortOrder: 3 },
        { url: IMG.dining, caption: "Private dinner, plated", tag: "Events", sortOrder: 4 },
        { url: IMG.grill, caption: "Suya and grill platter", tag: "Dishes", sortOrder: 5 },
        { url: IMG.board, caption: "Prep for the online masterclass", tag: "Training", sortOrder: 6 },
        { url: IMG.table, caption: "A table for sharing", tag: "Dishes", sortOrder: 7 },
        { url: IMG.smallChops, caption: "Small chops, hot and crisp", tag: "Dishes", sortOrder: 8 },
        { url: IMG.efo, caption: "Efo riro with pounded yam", tag: "Dishes", sortOrder: 9 },
      ],
    });
    console.log("✓ Gallery");
  }

  console.log("\nDone. Sign in at /login with your ADMIN_EMAIL and ADMIN_PASSWORD.");
}

main()
  .catch((error) => {
    console.error(error);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
