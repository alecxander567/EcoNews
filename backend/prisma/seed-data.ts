/**
 * Reference and local demo data for the Phase 2 article read model.
 * Categories are safe reference data; demo articles are only seeded when
 * SEED_DEMO_ARTICLES=true so production seeding never invents content.
 */

export interface SeedCategory {
  name: string;
  slug: string;
  description: string;
}

export interface SeedTag {
  name: string;
  slug: string;
}

export interface SeedArticle {
  title: string;
  summary: string;
  contentExcerpt: string;
  canonicalUrl: string;
  publisherName: string;
  publishedAt: string;
  categorySlugs: string[];
  tags: SeedTag[];
}

export const ARTICLE_CATEGORIES: SeedCategory[] = [
  { name: 'Climate', slug: 'climate', description: 'The science and politics of a warming world.' },
  {
    name: 'Sustainability',
    slug: 'sustainability',
    description: 'Everyday practices with smaller footprints.',
  },
  { name: 'Wildlife', slug: 'wildlife', description: 'Habitats, species and biodiversity.' },
  { name: 'Energy', slug: 'energy', description: 'How we power our lives.' },
  { name: 'Policy', slug: 'policy', description: 'Rules shaping the green transition.' },
  { name: 'Community', slug: 'community', description: 'Local action with global impact.' },
];

export const DEMO_SOURCE = {
  name: 'EcoNews Demo Desk',
  sourceType: 'PUBLISHER' as const,
  websiteUrl: 'https://econews.local',
};

export const DEMO_ARTICLES: SeedArticle[] = [
  {
    title: 'City forests are becoming the new climate infrastructure',
    summary:
      'Urban planners are planting micro-forests to cool neighbourhoods, absorb carbon and bring wildlife back to concrete-heavy districts.',
    contentExcerpt:
      'Across the world, cities are rethinking what counts as infrastructure. Instead of relying only on concrete and steel, planners are adding dense pockets of native trees known as micro-forests.\n\nThese small ecosystems cool surrounding streets, manage stormwater and provide habitat for birds and insects. Because they can be planted on underused plots, they are far cheaper than large parks and can be rolled out neighbourhood by neighbourhood.\n\nThe next challenge is long-term care. Successful programmes pair planting with local stewardship groups, ensuring that young trees survive their first summers and become part of the city fabric.',
    canonicalUrl: 'https://econews.local/demo/city-forests',
    publisherName: 'EcoNews Demo Desk',
    publishedAt: '2026-11-28T09:00:00.000Z',
    categorySlugs: ['climate'],
    tags: [
      { name: 'Cities', slug: 'cities' },
      { name: 'Reforestation', slug: 'reforestation' },
    ],
  },
  {
    title: 'The quiet revolution in plastic-free kitchens',
    summary:
      'Refill stations and reusable packaging are making low-waste cooking practical for ordinary households, not just zero-waste purists.',
    contentExcerpt:
      'For years, low-waste cooking meant speciality shops and a lot of extra effort. That is changing as refill stations move into mainstream supermarkets and local cooperatives.\n\nShoppers can now top up on rice, lentils, oils and cleaning products using containers they already own. The result is less packaging, lower prices per kilo and a smaller footprint per meal.\n\nRestaurants are adopting the same idea. Bulk deliveries, returnable glass and compostable takeaway containers are slowly becoming the default rather than the exception.',
    canonicalUrl: 'https://econews.local/demo/plastic-free-kitchens',
    publisherName: 'EcoNews Demo Desk',
    publishedAt: '2026-11-24T11:30:00.000Z',
    categorySlugs: ['sustainability'],
    tags: [{ name: 'Waste', slug: 'waste' }],
  },
  {
    title: 'Pollinator corridors are bringing biodiversity back to farmland',
    summary:
      'Farmers are connecting wildflower strips across fields, creating safe passage for bees, butterflies and other essential pollinators.',
    contentExcerpt:
      'Monoculture fields can be difficult places for pollinators to survive. A network of wildflower strips changes that by connecting food and shelter across otherwise isolated farmland.\n\nStudies show that farms participating in corridor projects see higher pollination rates and healthier yields. The strips also reduce soil erosion and provide habitat for beneficial insects that keep pests in check.\n\nParticipating farmers often describe the project as a practical investment rather than a charitable one: healthier ecosystems make more resilient farms.',
    canonicalUrl: 'https://econews.local/demo/pollinator-corridors',
    publisherName: 'EcoNews Demo Desk',
    publishedAt: '2026-11-19T08:15:00.000Z',
    categorySlugs: ['wildlife'],
    tags: [
      { name: 'Pollinators', slug: 'pollinators' },
      { name: 'Agriculture', slug: 'agriculture' },
    ],
  },
  {
    title: 'Community solar gives renters a seat at the energy table',
    summary:
      'Shared solar projects let households without suitable roofs buy into clean power and cut their electricity bills.',
    contentExcerpt:
      'Solar has historically favoured homeowners with the right roof and the upfront capital. Community solar flips that model by building one shared array and letting many households subscribe.\n\nSubscribers receive credits on their electricity bills without installing anything at home. For renters and apartment dwellers, this is often the first realistic way to choose clean power.\n\nDevelopers say demand is strongest where energy costs are highest, and that local ownership models keep more of the savings inside the community.',
    canonicalUrl: 'https://econews.local/demo/community-solar',
    publisherName: 'EcoNews Demo Desk',
    publishedAt: '2026-11-12T14:45:00.000Z',
    categorySlugs: ['energy'],
    tags: [{ name: 'Solar', slug: 'solar' }],
  },
  {
    title: 'Right-to-repair rules are changing how long gadgets last',
    summary:
      'New regulations require manufacturers to supply parts and repair information, giving consumers a cheaper alternative to replacement.',
    contentExcerpt:
      'For decades, many electronics were effectively disposable because parts and repair manuals were hard to obtain. Right-to-repair laws are beginning to change that balance.\n\nManufacturers in several regions are now required to provide spare parts for a defined period and to make diagnostic tools available to independent repair shops.\n\nRepair advocates argue that the biggest environmental win comes from keeping devices in use for years longer. Critics warn about complexity and safety, but the policy direction is clear.',
    canonicalUrl: 'https://econews.local/demo/right-to-repair',
    publisherName: 'EcoNews Demo Desk',
    publishedAt: '2026-11-05T10:20:00.000Z',
    categorySlugs: ['policy'],
    tags: [{ name: 'Circular economy', slug: 'circular-economy' }],
  },
  {
    title: 'Rewilding rivers proves that letting water roam can save towns',
    summary:
      'Restoring floodplains and removing obsolete barriers is reducing flood risk while reviving fish populations and riverbank habitat.',
    contentExcerpt:
      'Rivers have been straightened, dammed and squeezed for centuries. When heavy rain arrives, that engineering can turn a river into a hazard.\n\nRewilding projects take a different approach: reconnect rivers to floodplains, restore wetlands and remove barriers that no longer serve a purpose. Water spreads out, slows down and drops the sediment it carries.\n\nTowns downstream often see lower flood peaks, while anglers and conservationists welcome the return of migratory fish.',
    canonicalUrl: 'https://econews.local/demo/river-rewilding',
    publisherName: 'EcoNews Demo Desk',
    publishedAt: '2026-10-29T07:50:00.000Z',
    categorySlugs: ['community'],
    tags: [{ name: 'Rivers', slug: 'rivers' }],
  },
];
