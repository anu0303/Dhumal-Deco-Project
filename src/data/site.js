// ✅ Business details and home-page photos in one place
export const BUSINESS = {
  name: "DhumalDeco",
  owner: "Satish Dhumal",
  legalName: "Dhumal Decorator",
  address: "Dhargal, Pernem, Goa",
  // ⚠️ TEST NUMBERS — replace with Satish's real numbers before the site goes live
  phone: "9000000000", // calls (10 digits, no +91)
  whatsapp: "9000000000", // WhatsApp chat (10 digits, no +91)
  hours: "Mon–Sun, 9 am – 8 pm",
};

// "9000000000" -> "+91 90000 00000"
export const prettyPhone = (n) => `+91 ${String(n).slice(0, 5)} ${String(n).slice(5)}`;

// Opens WhatsApp (app on phones, WhatsApp Web on computers) with a ready message
export const whatsappLink = (text = "Hi Dhumal Decorator, I'd like to ask about a decoration.") =>
  `https://wa.me/91${BUSINESS.whatsapp}?text=${encodeURIComponent(text)}`;

// ✅ Home-page slider (photos in src/assets). Clicking a slide opens that event's designs.
// slug = event page (/package/<slug>); no slug = the first "welcome" slide.
export const HERO_SLIDES = [
  {
    file: "hero-1.jpg",
    eyebrow: "Dhumal Decorator · Dhargal, Pernem, Goa",
    title: "Décor that turns moments into",
    accent: "memories",
    text: "Hindu weddings, birthdays, anniversaries, baby showers and more — choose a design, book online and we'll take care of the rest.",
  },
  {
    file: "wed-hindu-1.jpg",
    slug: "marriage",
    eyebrow: "Hindu weddings",
    title: "From haldi to mandap,",
    accent: "every function",
    text: "Engagement, haldi, mehendi, mandap and reception — book one function or the full wedding, each with its own date and design.",
  },
  {
    file: "bday-1st-1.jpg",
    slug: "birthday",
    eyebrow: "Birthdays",
    title: "First birthdays to",
    accent: "golden sixties",
    text: "Balloon walls, neon backdrops and floral stages for every age.",
  },
  {
    file: "baby-theme-4.jpg",
    slug: "baby-shower",
    eyebrow: "Baby shower & naming",
    title: "Godh bharai and barsa,",
    accent: "made beautiful",
    text: "Traditional swings, pastel themes and cradle décor for your little one's first celebrations.",
  },
  {
    file: "anniv-1st-1.jpg",
    slug: "anniversary",
    eyebrow: "Anniversaries",
    title: "Candlelight dinners to",
    accent: "golden jubilees",
    text: "Romantic setups for two or grand stages for the whole family.",
  },
];
