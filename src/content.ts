export const problems = [
  {
    title: 'Ash pond overfill, farmland encroachment and hazardous dumping',
    description:
      'Combustion ash is stockpiled in overflowing ponds or unlined yards, forcing power plants to acquire fertile agricultural land for new containment sites. Fine fly ash causes respiratory air pollution and heavy metals leach into soil and groundwater.',
    village:
      'Windblown ash affects neighboring villages; unengineered low-lying dumps cause soil surface crusting, pH shifts and groundwater contamination.',
  },
  {
    title: 'Lack of end-to-end traceability',
    description:
      'After ash and agricultural residues leave the generation site, there is no verifiable record of origin, combustion conditions, chemical composition or chain of custody.',
    village:
      'Manufacturers and regulators cannot verify the safety, toxicity or structural compliance of materials reaching local users.',
  },
  {
    title: 'Absence of standardized waste grading and quality variability',
    description:
      'Raw ash and bagasse vary daily in moisture content, unburned carbon percentage, particle size and mineral purity. Mixing dissimilar materials degrades performance and deters distant buyers.',
    village:
      'Unclassified local feedstock cannot reliably meet the quality requirements of downstream products.',
  },
  {
    title: 'Village-level coal and ash impacts',
    description:
      'Windblown coal and ash dust causes respiratory distress and crop leaf-coating in neighboring villages.',
    village:
      'Unengineered dumping on low-lying land causes soil surface crusting, pH shifts and groundwater contamination.',
  },
  {
    title: 'Village-level bagasse stockpiling and underutilization',
    description:
      'Surplus bagasse left near villages leads to open-air burning smoke, methane-emitting rot, foul fermentation odors, pest breeding, fire hazards and acidic monsoon leachate runoff.',
    village:
      'Bagasse is left near villages instead of being combined with mineral ash as a useful feedstock.',
  },
  {
    title: 'Transport economics and community resistance',
    description:
      'High long-distance haulage costs make loose, low-value ash uneconomical to move. Unengineered village dumping triggers local opposition and loss of social license.',
    village:
      'Communities face the effects of unengineered dumping and oppose it.',
  },
  {
    title: 'High cost and resource intensity of conventional materials',
    description:
      'Construction, horticulture and water purification sectors rely heavily on virgin mined topsoil and sand, single-use plastics and expensive synthetic adsorbents despite viable circular substitutes.',
    village:
      'Local construction and horticulture remain reliant on virgin topsoil and single-use plastics.',
  },
]

export const sectors = [
  {
    sector: 'Sugar mills, agro-processing and industrial boilers',
    role: 'Waste generators',
    pain:
      'Open dumping of bagasse ash and ungraded boiler ash; moisture loss and spontaneous smouldering in loose bagasse heaps; strict SPCB compliance pressure.',
    impact:
      '500 MMT sugarcane output (2025–26) generating ~100–105 MMT of bagasse and ~3–5 MMT of bagasse ash; 340.11 MMT/yr total thermal/industrial ash generated nationwide, leaving millions of tonnes of decentralized boiler ash untracked.',
  },
  {
    sector: 'Construction and brick manufacturing',
    role: 'Grade A sink',
    pain:
      'Depletion of fertile agricultural topsoil, heavy coal consumption and lack of verified, consistent-grade pozzolanic ash for brick makers.',
    impact:
      '100,000+ brick kilns produce ~250 billion bricks/yr, consuming ~35 million tonnes of coal and stripping fertile topsoil at a rate projected to exhaust 300 mm of top soil within ~60 years.',
  },
  {
    sector: 'Agriculture, horticulture and post-harvest storage',
    role: 'Grade B and Grade C sinks',
    pain:
      'Massive post-harvest fungal/moisture spoilage in grains and horticulture; widespread reliance on non-biodegradable single-use polybags and plastic nursery pots.',
    impact:
      '₹1.53 lakh crore ($18.5B) annual post-harvest crop losses nationwide (including 19.33 MMT of fruits and vegetables valued at ₹57,004 crore); India generates ~41.4 lakh tonnes/yr of plastic waste (CPCB) with ~53% of macroplastic emissions coming from uncollected rural/semi-urban debris.',
  },
  {
    sector: 'Textile, dyeing and industrial water treatment',
    role: 'Grade C sink',
    pain:
      'High operating cost of commercial coal/coconut activated carbon to meet strict CPCB colour (≤150 Pt-Co), COD (≤250 mg/L) and Zero Liquid Discharge (ZLD) norms.',
    impact:
      '~13,468 MLD of industrial wastewater generated daily (CPCB); textile dyeing alone consumes ~200 L of water per kg of fabric with raw effluent COD of 500–10,000 mg/L, in a country where ~600 million people face high-to-extreme water stress (NITI Aayog).',
  },
  {
    sector: 'Environmental governance and circular supply chains',
    role: 'Traceability layer',
    pain:
      'Inability of regulators and B2B buyers to verify heavy-metal safety, carbon content or origin of waste-derived materials.',
    impact:
      '3,186 Grossly Polluting Industries (GPIs) under active CPCB/NMCG inspection and 65,241+ entities under EPR/circular compliance frameworks requiring auditable waste diversion records.',
  },
]

export const grades = [
  {
    id: 'A',
    name: 'Structural and construction grade',
    feedstock:
      'High-silica, low-carbon, well-oxidized mineral fly/boiler ash (70%–80%) + shredded bagasse fiber (2%–5%) + lime/gypsum binder.',
    products: 'Cold-pressed bagasse-fiber eco-bricks, paver blocks and pozzolanic substitutes.',
    performance:
      'Cured at ambient temperature without kiln firing. Bagasse fibers prevent tensile cracking despite daily ash fluctuations and reduce block weight by ~20% for economical local haulage.',
    color: 'ash',
  },
  {
    id: 'B',
    name: 'Agro-composite and remediation grade',
    feedstock:
      'Moderate-carbon, low-salinity ash (10%–25%) + fibrous sugarcane bagasse + soil/press mud compost.',
    products: 'Biodegradable nursery pots, seedling trays and pond stabilization blankets.',
    performance:
      'Self-fertilizing planters improve water retention and aeration, with slow mineral release. Vegetative slope-capping blankets stop dry-season dust and monsoon embankment erosion without acquiring new village farmland.',
    color: 'tan',
  },
  {
    id: 'C',
    name: 'Filtration and sorption grade',
    feedstock:
      'Partially combusted, high-surface-area carbon-rich ash and activated bagasse bio-char.',
    products: 'Water filtration cartridges and moisture dehydration pods.',
    performance:
      'Porous carbon-ash media for dye and heavy-metal adsorption in textile ETPs/CETPs, rural gravity water filters, and regenerable moisture-absorbing pods for grain and horticulture storage bags.',
    color: 'ember',
  },
]

export const modules = [
  {
    gap: 'Inter-plant distance and regional waste spread',
    label: 'Spatial visibility gap',
    module: 'Corridor and dual-waste heatmap engine',
    description:
      'Connects to Google Maps to display road distances and transit times between thermal power plants and surrounding sugar mills, with color-coded spatial heatmaps for ash pond/dump zones and nearby village bagasse clusters.',
  },
  {
    gap: 'Lack of end-to-end traceability',
    label: 'Chain-of-custody gap',
    module: 'Source-to-sink digital batch passport (QR ledger)',
    description:
      'Logs generator ID, combustion parameters, moisture/carbon metrics, batch weight and GPS coordinates, then tracks custody through hub processing to final Grade A, B or C delivery.',
  },
  {
    gap: 'Ash quality variability and grading',
    label: 'Inconsistent feedstock',
    module: 'AI mix-design and automated Grade A/B/C router',
    description:
      'Ingests silica/alumina ratio, unburned carbon/LOI, moisture and salinity to classify ash and calculate dynamic bagasse-fiber and binder dosages so finished product strength and sorption remain uniform.',
  },
  {
    gap: 'Transport economics and village bagasse',
    label: 'Empty hauls and open burning',
    module: 'Bio-Cart route optimizer and village pickup alert app',
    description:
      'Lets village crushers and farmers log surplus bagasse via mobile/SMS and schedules two-way Bio-Cart milk runs, collecting bagasse before fermentation or burning while delivering Grade A blocks and Grade B pots.',
  },
  {
    gap: 'Ash pond overfill, dust and monsoon leaks',
    label: 'Slope breaches and runoff',
    module: 'Pond digital twin and monsoon risk early-warning system',
    description:
      'Combines pond fill-level tracking, piezometer alerts and weather forecasts to dispatch mobile Bio-Cart units for Grade B vegetative blanket capping on high-risk pond slopes before monsoon rains.',
  },
  {
    gap: 'Soil, water safety and community resistance',
    label: 'Toxicity and trust deficit',
    module: 'Safe-dose guardrail and public Panchayat portal',
    description:
      'Enforces heavy-metal and salinity caps, locking high-metal ash into Grade A blocks/pond caps and out of Grade B agro-pots, while providing a public map of air-dust levels, stream water tests and photo-verified grievance resolution.',
  },
  {
    gap: 'Regulatory and EPR compliance',
    label: 'Audit and ESG reporting',
    module: 'SPCB/CPCB and circular credit compliance engine',
    description:
      'Generates audit-ready Fly Ash Utilization and EPR waste-diversion certificates for power plants, sugar mills and buyers, alongside automated micro-entrepreneur payouts for Bio-Cart operators.',
  },
]

export const endUsers = [
  {
    tier: 'Primary',
    label: 'Direct B2B buyers and high-volume offtakers',
    users: [
      'Fly-ash / eco-brick and paver block manufacturers (Grade A): source certified, low-carbon, high-silica ash to replace fertile topsoil and Portland cement.',
      'Commercial plant nurseries, forestry departments and agri-input distributors (Grade B): replace single-use plastic polybags with self-fertilizing biodegradable pots.',
      'SME textile dyeing, tannery and electroplating units / CETPs (Grade C, water): use porous carbon-ash cartridges for dye and heavy-metal removal.',
      'Grain warehouses, cold-storage operators and agro-exporters (Grade C, dehydration): use regenerable pods in storage bags and shipping containers to prevent fungal rot.',
    ],
  },
  {
    tier: 'Secondary',
    label: 'Upstream generators and ecosystem enablers',
    users: [
      'Sugar mills, distilleries and captive biomass boiler plants: convert bagasse and boiler ash from a landfill liability and SPCB compliance risk into a verified circular revenue stream.',
      'Packaging, footwear and electronics brands (Grade C desiccants): replace synthetic silica-gel packets with compostable, bio-based moisture-control sachets.',
      'Rural water filter manufacturers and water-sanitation NGOs (Grade C filtration): build low-cost gravity water purifiers for fluoride, odor and turbidity removal.',
    ],
  },
  {
    tier: 'Tertiary',
    label: 'Downstream beneficiaries and institutional stakeholders',
    users: [
      'Smallholder farmers and home gardeners: receive Grade B biodegradable pots and lower-cost Grade C storage pods.',
      'Real estate developers, infrastructure contractors and green-building auditors: source verified low-carbon Grade A masonry blocks with batch traceability logs.',
      'State Pollution Control Boards (SPCBs), CPCB and municipal bodies: gain auditable proof of waste diversion, reduced open ash dumping and cleaner industrial effluent discharge.',
    ],
  },
]

export const workflow = [
  {
    title: 'Source logging and spatial mapping',
    description:
      'Thermal plants log daily ash specs and dump-zone volumes while sugar mills and village crushers log bagasse stockpiles, updating corridor distances and regional waste heatmaps.',
  },
  {
    title: 'Automated grading and two-way dispatch',
    description:
      'CAB-OS classifies incoming residues into Grade A, B or C, locks in mix recipes and routes Bio-Carts to collect village bagasse while delivering finished products.',
  },
  {
    title: 'Non-combustion valorization and pond capping',
    description:
      'Hub presses produce Grade A blocks, Grade B pots and Grade C filtration/dehydration media, while mobile Bio-Cart units cap high-risk ash pond slopes with vegetative blankets.',
  },
  {
    title: 'Verified audit and zero-waste diversion',
    description:
      'Every batch carries a QR traceability passport from source to end user, giving buyers quality consistency and regulators and village panchayats auditable proof of zero-waste diversion.',
  },
]

export const plants = [
  { id: 'Kudgi', fullName: 'Kudgi Thermal Power Station', position: [16.18, 75.99] as [number, number] },
  { id: 'RTPS', fullName: 'Raichur Thermal Power Station', position: [16.29, 77.35] as [number, number] },
  { id: 'YTPS', fullName: 'Yermarus Thermal Power Station', position: [16.2, 77.33] as [number, number] },
  { id: 'BTPS', fullName: 'Ballari Thermal Power Station', position: [15.2, 76.65] as [number, number] },
  { id: 'Toranagallu', fullName: 'Toranagallu power plant', position: [15.17, 76.83] as [number, number] },
]

export const millClusterArea: [number, number][] = [
  [15.13, 75.95],
  [15.05, 77.45],
  [16.02, 77.62],
  [16.36, 76.68],
]
