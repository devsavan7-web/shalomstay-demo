export const CONFIG = Object.freeze({
  brandName: 'ShalomStay',
  currency: 'USD',
  serviceFeeRate: 0.12,
  cleaningFee: 85,
  weeklyDiscountRate: 0.1
});

export const SEED_LISTINGS = [
  {
    id: 'miami-ocean-breeze', title: 'Ocean Breeze Villa', location: 'Miami Beach, Florida', region: 'Miami Beach FL',
    shul: 'Young Israel of Miami Beach', walkMinutes: 4, price: 385, rating: 4.96, reviews: 42, bedrooms: 4, bathrooms: 3, beds: 6, capacity: 10,
    kosher: true, strict: true, shabbat: true, pool: true, available: true,
    image: 'https://images.unsplash.com/photo-1613490493576-7fde63acd811?auto=format&fit=crop&w=1000&q=85',
    description: 'A bright, breezy retreat a short stroll from the ocean and local shuls. Gather around the generous dining table, cool off in your private pool, and enjoy an easygoing South Florida stay.',
    host: 'Rachel L.', hostSince: 'Hosting since 2019', hostInitials: 'RL', amenities: ['Separate meat and dairy sinks', 'Hotplate and urn', 'Shabbat timer', 'Eruv in the neighborhood', 'Private pool', 'Walk to the beach']
  },
  {
    id: 'boca-garden-house', title: 'The Garden House', location: 'Boca Raton, Florida', region: 'Boca Raton FL',
    shul: 'Boca Raton Synagogue', walkMinutes: 3, price: 295, rating: 4.91, reviews: 31, bedrooms: 3, bathrooms: 2, beds: 4, capacity: 8,
    kosher: true, strict: true, shabbat: true, pool: true, available: true,
    image: 'https://images.unsplash.com/photo-1600607687939-ce8a6c25118c?auto=format&fit=crop&w=1000&q=85',
    description: 'Set on a leafy, quiet street near the heart of the Boca Jewish community. This welcoming home has a sunny garden, a fully equipped kosher kitchen, and room for the whole family.',
    host: 'David M.', hostSince: 'Hosting since 2021', hostInitials: 'DM', amenities: ['Separate meat and dairy sinks', 'Hotplate and urn', 'Shabbat timer', 'Eruv in the neighborhood', 'Private pool', 'Garden patio']
  },
  {
    id: 'lakewood-family-retreat', title: 'Family Shabbat Retreat', location: 'Lakewood, New Jersey', region: 'Lakewood NJ',
    shul: 'Bais Medrash Govoha', walkMinutes: 5, price: 245, rating: 4.88, reviews: 27, bedrooms: 4, bathrooms: 2, beds: 7, capacity: 12,
    kosher: true, strict: true, shabbat: true, pool: false, available: true,
    image: 'https://images.unsplash.com/photo-1600047509807-ba8f99d2cdde?auto=format&fit=crop&w=1000&q=85',
    description: 'A comfortable, spacious home designed for families and Shabbat gatherings. Enjoy a generous dining area, a peaceful garden, and the convenience of being close to the community.',
    host: 'Miriam K.', hostSince: 'Hosting since 2020', hostInitials: 'MK', amenities: ['Separate meat and dairy sinks', 'Hotplate and urn', 'Shabbat timer', 'Eruv information provided', 'Large dining table', 'High chair']
  },
  {
    id: 'brooklyn-brownstone', title: 'Park Slope Brownstone', location: 'Brooklyn, New York', region: 'Brooklyn NY',
    shul: 'Young Israel of Park Slope', walkMinutes: 4, price: 275, rating: 4.94, reviews: 36, bedrooms: 3, bathrooms: 2, beds: 4, capacity: 7,
    kosher: true, strict: true, shabbat: true, pool: false, available: true,
    image: 'https://images.unsplash.com/photo-1600607687920-4e2a09cf159d?auto=format&fit=crop&w=1000&q=85',
    description: 'A character-filled Brooklyn brownstone in a walkable, family-friendly neighborhood. Find thoughtful Shabbat amenities, cozy living spaces, and a favorite local bakery just around the corner.',
    host: 'Ari S.', hostSince: 'Hosting since 2018', hostInitials: 'AS', amenities: ['Separate meat and dairy sinks', 'Hotplate and urn', 'Shabbat timer', 'Eruv information provided', 'Washer and dryer', 'Stroller available']
  },
  {
    id: 'la-hillside-home', title: 'Hillside Hideaway', location: 'Los Angeles, California', region: 'Los Angeles CA',
    shul: 'Young Israel of Century City', walkMinutes: 8, price: 340, rating: 4.89, reviews: 24, bedrooms: 3, bathrooms: 2, beds: 4, capacity: 8,
    kosher: true, strict: false, shabbat: true, pool: true, available: true,
    image: 'https://images.unsplash.com/photo-1600566753086-00f18fb6b3ea?auto=format&fit=crop&w=1000&q=85',
    description: 'Relax in a sunny hillside home with an inviting pool and views across the city. A calm base for exploring Los Angeles, with a kosher-friendly kitchen and Shabbat essentials ready.',
    host: 'Noah T.', hostSince: 'Hosting since 2022', hostInitials: 'NT', amenities: ['Kosher-friendly kitchen', 'Hotplate and urn', 'Shabbat timer', 'Eruv details on request', 'Private pool', 'Outdoor dining']
  },
  {
    id: 'jerusalem-stone-suite', title: 'Old City Stone Suite', location: 'Jerusalem, Israel', region: 'Jerusalem',
    shul: 'Hurva Synagogue', walkMinutes: 6, price: 310, rating: 4.98, reviews: 53, bedrooms: 2, bathrooms: 2, beds: 3, capacity: 6,
    kosher: true, strict: true, shabbat: true, pool: false, available: true,
    image: 'https://images.unsplash.com/photo-1600596542815-ffad4c1539a9?auto=format&fit=crop&w=1000&q=85',
    description: 'Wake up among Jerusalem stone in a serene, beautifully restored suite. The Old City, historic sites, and welcoming synagogues are all within a lovely walk.',
    host: 'Leah R.', hostSince: 'Hosting since 2017', hostInitials: 'LR', amenities: ['Separate meat and dairy dishes', 'Hotplate and urn', 'Shabbat timer', 'Eruv information provided', 'Stone terrace', 'Elevator access']
  },
  {
    id: 'miami-palm-estate', title: 'Palm & Pearl Estate', location: 'Miami Beach, Florida', region: 'Miami Beach FL',
    shul: 'Temple Emanu-El', walkMinutes: 3, price: 520, rating: 4.93, reviews: 19, bedrooms: 5, bathrooms: 4, beds: 7, capacity: 12,
    kosher: true, strict: true, shabbat: true, pool: true, available: true,
    image: 'https://images.unsplash.com/photo-1613977257363-707ba9348227?auto=format&fit=crop&w=1000&q=85',
    description: 'A spacious tropical estate made for memorable family getaways. Enjoy a secluded pool, generous indoor-outdoor living, and a full kosher kitchen close to the beach.',
    host: 'Esther B.', hostSince: 'Hosting since 2016', hostInitials: 'EB', amenities: ['Separate meat and dairy sinks', 'Hotplate and urn', 'Shabbat timer', 'Eruv in the neighborhood', 'Private pool', 'Outdoor lounge']
  },
  {
    id: 'jerusalem-garden-apartment', title: 'Rehavia Garden Apartment', location: 'Jerusalem, Israel', region: 'Jerusalem',
    shul: 'Great Synagogue of Jerusalem', walkMinutes: 5, price: 225, rating: 4.9, reviews: 28, bedrooms: 2, bathrooms: 1, beds: 3, capacity: 5,
    kosher: true, strict: true, shabbat: true, pool: false, available: true,
    image: 'https://images.unsplash.com/photo-1600210492486-724fe5c67fb0?auto=format&fit=crop&w=1000&q=85',
    description: 'A peaceful, light-filled apartment in leafy Rehavia. Thoughtfully equipped for Shabbat, with a private garden and a relaxed walk to the city center.',
    host: 'Yosef A.', hostSince: 'Hosting since 2020', hostInitials: 'YA', amenities: ['Separate meat and dairy sinks', 'Hotplate and urn', 'Shabbat timer', 'Eruv information provided', 'Private garden', 'Crib on request']
  }
];
