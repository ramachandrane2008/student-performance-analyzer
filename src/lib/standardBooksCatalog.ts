import { BOARDS, STANDARDS, getStateBoardDetails } from './boards';
import { DETAILED_CHAPTERS } from './chaptersDetailBank';

export type BoardCatalogId =
  | 'CBSE'
  | 'ICSE'
  | 'STATE'
  | 'NIOS'
  | 'IB'
  | 'IGCSE'
  | 'UK_GCSE'
  | 'US_CORE'
  | 'AUS_ACARA'
  | 'SG_MOE'
  | 'EU_EB'
  | 'UNIVERSITY';

export type BookBoardFilter = 'ALL' | BoardCatalogId;
export type BookCategory = 'Core Textbook' | 'Workbook & Exemplar' | 'Reference & PYQ';
export type BookStreamTag = 'All' | 'Science' | 'Commerce' | 'Arts' | 'CS/AI';

export interface StandardBookEntry {
  id: string;
  standard: string;
  subject: string;
  partLabel?: string; // e.g. 'Part 1', 'Part 2', 'Paper 1', 'Vol 1'
  title: string;
  publisherOrAuthor: string;
  boardTag: BoardCatalogId;
  boardLabel: string;
  category: BookCategory;
  streamTag?: BookStreamTag;
  chapters: string[];
  notes: string;
}

export interface StandardBooksGroup {
  standard: string;
  stageLabel: string;
  books: StandardBookEntry[];
}

export const BOARD_CATALOG_OPTIONS: Array<{ id: BoardCatalogId; shortLabel: string; fullName: string }> = [
  { id: 'CBSE', shortLabel: 'CBSE / NCERT', fullName: 'CBSE (NCERT Curriculum)' },
  { id: 'ICSE', shortLabel: 'ICSE / ISC', fullName: 'ICSE / ISC (CISCE Council)' },
  { id: 'STATE', shortLabel: 'State Boards', fullName: 'Indian State Boards (All 28 States & 8 UTs)' },
  { id: 'NIOS', shortLabel: 'NIOS', fullName: 'NIOS (Open Schooling)' },
  { id: 'IB', shortLabel: 'IB (PYP/MYP/DP)', fullName: 'International Baccalaureate (IB)' },
  { id: 'IGCSE', shortLabel: 'Cambridge IGCSE', fullName: 'Cambridge IGCSE / O & A-Level' },
  { id: 'UK_GCSE', shortLabel: 'UK GCSE / A-Level', fullName: 'UK National Curriculum (AQA/Edexcel/OCR)' },
  { id: 'US_CORE', shortLabel: 'US Common Core & AP', fullName: 'US K-12 Common Core & AP' },
  { id: 'AUS_ACARA', shortLabel: 'Australia ACARA', fullName: 'Australia ACARA / HSC / VCE' },
  { id: 'SG_MOE', shortLabel: 'Singapore MOE', fullName: 'Singapore MOE (PSLE / GCE)' },
  { id: 'EU_EB', shortLabel: 'European / French / Abitur', fullName: 'European / French Bac / German Abitur' },
  { id: 'UNIVERSITY', shortLabel: 'University / Degree', fullName: 'University Undergraduate (BTech/BSc/BCom/BA)' },
];

function getStageLabel(standard: string): string {
  if (['Class 1', 'Class 2', 'Class 3', 'Class 4', 'Class 5'].includes(standard)) {
    return 'Primary School (Std 1–5)';
  }
  if (['Class 6', 'Class 7', 'Class 8'].includes(standard)) {
    return 'Middle School (Std 6–8)';
  }
  if (standard === 'Class 9' || standard === 'Class 10 (Board)') {
    return 'Secondary & Board Exam (Std 9–10)';
  }
  if (standard === 'Class 11' || standard === 'Class 12 (Board)') {
    return 'Senior Secondary Streams (Std 11–12)';
  }
  return 'College / Undergraduate Degree';
}

function stdNum(standard: string): number {
  const m = standard.match(/\d+/);
  return m ? Number(m[0]) : 1;
}

function getBoardDisplayLabel(boardId: BoardCatalogId, stateName?: string): string {
  if (boardId === 'STATE' && stateName) {
    const d = getStateBoardDetails(stateName);
    return `${d.shortCode} (${d.state})`;
  }
  return BOARD_CATALOG_OPTIONS.find((b) => b.id === boardId)?.shortLabel || boardId;
}

// ---------- FALLBACK CHAPTERS GENERATOR FOR INTERNATIONAL / SUPPLEMENTARY VOLUMES ----------
function getDetailedFallbackChapters(subject: string, standard: string, partLabel?: string): string[] {
  const n = stdNum(standard);
  const subj = subject.toLowerCase();
  const isPart2 = Boolean(partLabel && /part 2|book 2|vol 2|term 2|paper 2|year 2/i.test(partLabel));

  if (standard.startsWith('Undergraduate')) {
    if (subj.includes('algorithm') || subj.includes('data structure')) {
      return [
        'Unit 1: Asymptotic Complexity, Big-O & Master Theorem',
        'Unit 2: Arrays, Linked Lists, Stacks & Queues',
        'Unit 3: Trees, AVL/Red-Black Trees & Binary Heaps',
        'Unit 4: Hashing & Disjoint Set Union (Union-Find)',
        'Unit 5: Graph Traversal (BFS/DFS), Dijkstra & Bellman-Ford',
        'Unit 6: Greedy Algorithms & Minimum Spanning Trees',
        'Unit 7: Dynamic Programming & Backtracking',
        'Unit 8: NP-Completeness & Approximation Intro',
      ];
    }
    if (subj.includes('operating')) {
      return [
        'Unit 1: OS Architecture, System Calls & Dual-Mode Execution',
        'Unit 2: Processes, Threads & CPU Scheduling Algorithms',
        'Unit 3: Process Synchronization, Mutexes, Semaphores & Monitors',
        'Unit 4: Deadlocks — Prevention, Avoidance (Banker) & Detection',
        'Unit 5: Memory Management — Paging, Segmentation & Page Replacement',
        'Unit 6: File Systems, Disk Scheduling & I/O Virtualization',
      ];
    }
    if (subj.includes('database') || subj.includes('dbms')) {
      return [
        'Unit 1: ER Modeling & Relational Data Model',
        'Unit 2: Relational Algebra & Tuple Calculus',
        'Unit 3: SQL DDL, DML, Joins, Subqueries & Views',
        'Unit 4: Functional Dependencies & Normalization (1NF–BCNF)',
        'Unit 5: B+ Trees, Hashing & Query Optimization',
        'Unit 6: Transactions, ACID, Concurrency (2PL) & Recovery',
      ];
    }
    if (subj.includes('machine learning') || subj.includes('deep learning')) {
      return isPart2 || subj.includes('deep')
        ? [
            'Ch 1: Multilayer Perceptrons & Backpropagation Math',
            'Ch 2: Optimization (SGD, Adam, BatchNorm & Dropout)',
            'Ch 3: Convolutional Neural Networks (CNNs) for Vision',
            'Ch 4: Recurrent Nets, LSTMs & Attention Mechanisms',
            'Ch 5: Transformers & Large Language Models Architecture',
            'Ch 6: Generative Modeling (VAEs, GANs & Diffusion)',
          ]
        : [
            'Ch 1: ML Pipeline, Bias-Variance Tradeoff & Cross-Validation',
            'Ch 2: Linear Regression, Ridge, Lasso & Gradient Descent',
            'Ch 3: Logistic Regression, Precision-Recall & ROC Curves',
            'Ch 4: Support Vector Machines & Kernel Trick',
            'Ch 5: Decision Trees, Random Forests & Gradient Boosting',
            'Ch 6: Unsupervised Learning (K-Means, DBSCAN & PCA)',
          ];
    }
    if (subj.includes('math') || subj.includes('algebra') || subj.includes('probability')) {
      return [
        'Ch 1: Matrices, Rank, Gauss-Jordan & Eigenvalues/Eigenvectors',
        'Ch 2: Partial Differentiation, Jacobians & Taylor Series',
        'Ch 3: Multiple Integrals & Vector Calculus (Green, Stokes, Gauss)',
        'Ch 4: First & Higher-Order Ordinary Differential Equations',
        'Ch 5: Laplace Transforms & Fourier Series',
        'Ch 6: Probability Spaces, Random Variables & Distributions',
      ];
    }
    if (subj.includes('account') || subj.includes('finance') || subj.includes('econom')) {
      return [
        'Unit 1: Conceptual Accounting Standards & Financial Reporting',
        'Unit 2: Income Statement, Balance Sheet & Cash Flow Statements',
        'Unit 3: Time Value of Money, NPV, IRR & Capital Budgeting',
        'Unit 4: Risk, Return, CAPM & Cost of Capital',
        'Unit 5: Demand/Supply, Elasticity & Market Equilibrium',
        'Unit 6: Monetary Policy, Fiscal Deficit & Open Economy Macro',
      ];
    }
    return [
      'Unit 1: Core Definitions & Theoretical Framework',
      'Unit 2: Analytical Methods & Formal Proofs',
      'Unit 3: Applied Case Studies & Numerical Models',
      'Unit 4: Synthesis, Research Design & Seminar Exam Prep',
    ];
  }

  if (n <= 5) {
    if (subj.includes('math')) {
      return [
        `Ch 1: Numbers & Place Value (Class ${n} Level)`,
        'Ch 2: Addition & Subtraction Word Problems',
        'Ch 3: Multiplication & Division Facts',
        'Ch 4: Fractions, Halves, Quarters & Sharing',
        'Ch 5: Shapes, Lines, Angles & Symmetry',
        'Ch 6: Measurement — Length, Weight & Capacity',
        'Ch 7: Time, Calendar & Money Transactions',
        'Ch 8: Patterns & Pictograph Data Charts',
      ];
    }
    if (subj.includes('evs') || subj.includes('science')) {
      return isPart2
        ? [
            'Ch 1: Early Human Life & Discovery of Agriculture',
            'Ch 2: Community Helpers & Civic Rules',
            'Ch 3: Historic Forts, Heritage & Great Reformers',
            'Ch 4: State & National Festivals and Unity',
            'Ch 5: Maps, Directions & Landforms of India',
          ]
        : [
            'Ch 1: Our Body, Sense Organs & Healthy Food',
            'Ch 2: Plants Around Us, Leaves & Photosynthesis Basics',
            'Ch 3: Animal Habitats, Birds & Insects',
            'Ch 4: Water Cycle, Conservation & Clean Air',
            'Ch 5: Day, Night, Seasons & Solar System Basics',
            'Ch 6: Safety Rules, First Aid & Clean Environment',
          ];
    }
    if (subj.includes('english')) {
      return [
        'Unit 1: Reading Comprehension — Illustrated Prose Stories',
        'Unit 2: Recitation & Poetry Appreciation',
        'Unit 3: Grammar — Nouns, Pronouns, Adjectives & Verbs',
        'Unit 4: Tenses, Prepositions & Punctuation Marks',
        'Unit 5: Guided Paragraph, Picture Composition & Short Letters',
      ];
    }
    if (subj.includes('computer') || subj.includes('coding') || subj.includes('ict')) {
      return [
        'Ch 1: Parts of a Computer & Peripheral Devices',
        'Ch 2: Operating System, Desktop & File Management',
        'Ch 3: MS Paint / Tux Paint Creative Tools',
        'Ch 4: Word Processing & Typing Skills',
        'Ch 5: Visual Step-by-Step Logic (Scratch / Block Coding)',
      ];
    }
    return [
      'Unit 1: Varnamala / Script Revision & Sight Vocabulary',
      'Unit 2: Moral Prose Stories & Guided Reading',
      'Unit 3: Rhymes, Poems & Oral Expression',
      'Unit 4: Grammar (Synonyms, Antonyms, Gender & Number)',
      'Unit 5: Guided Sentences & Short Paragraph Writing',
    ];
  }

  if (n <= 8) {
    if (subj.includes('math')) {
      return [
        'Ch 1: Number Systems, Integers & Divisibility Rules',
        'Ch 2: Fractions, Decimals & Rational Numbers',
        'Ch 3: Exponents, Powers, Squares & Square Roots',
        'Ch 4: Algebraic Expressions & Linear Equations',
        'Ch 5: Ratio, Proportion, Percentage, Profit & Loss',
        'Ch 6: Lines, Angles, Triangles & Congruence',
        'Ch 7: Quadrilaterals, Circles & Geometric Constructions',
        'Ch 8: Perimeter, Area & 3D Surface Area/Volume',
        'Ch 9: Data Handling, Bar Graphs & Probability Intro',
      ];
    }
    if (subj.includes('physics')) {
      return [
        'Ch 1: Physical Quantities, Units & Measurement',
        'Ch 2: Force, Motion & Speed-Time Graphs',
        'Ch 3: Pressure in Solids, Liquids & Atmospheric Pressure',
        'Ch 4: Work, Energy & Simple Machines',
        'Ch 5: Light Reflection, Plane Mirrors & Dispersion',
        'Ch 6: Heat Transfer & Thermal Expansion',
        'Ch 7: Sound Waves & Musical Instruments',
        'Ch 8: Electricity, Simple Circuits & Magnetism',
      ];
    }
    if (subj.includes('chem')) {
      return [
        'Ch 1: Matter, Kinetic Theory & States of Matter',
        'Ch 2: Elements, Compounds & Mixtures',
        'Ch 3: Methods of Separation (Filtration, Distillation, Chromatography)',
        'Ch 4: Physical & Chemical Changes',
        'Ch 5: Atomic Structure, Symbols, Valency & Chemical Formulae',
        'Ch 6: Acids, Bases, Salts & pH Indicators',
        'Ch 7: Metals, Non-Metals & Corrosion',
        'Ch 8: Air, Water & Combustion/Flame',
      ];
    }
    if (subj.includes('bio')) {
      return [
        'Ch 1: The Cell — Structure & Organelles',
        'Ch 2: Microorganisms — Useful & Harmful',
        'Ch 3: Plant Tissue & Transportation (Xylem & Phloem)',
        'Ch 4: Photosynthesis & Plant Reproduction',
        'Ch 5: Human Nervous, Circulatory & Endocrine Basics',
        'Ch 6: Adolescence, Hygiene & First Aid',
        'Ch 7: Ecosystems, Food Webs & Conservation',
      ];
    }
    if (subj.includes('science')) {
      return [
        'Ch 1: Crop Production & Nutrition in Plants/Animals',
        'Ch 2: Microorganisms & Cell Biology',
        'Ch 3: Materials — Metals, Non-Metals, Synthetic Fibres & Plastics',
        'Ch 4: Acids, Bases, Salts & Physical/Chemical Changes',
        'Ch 5: Combustion, Flame, Coal & Petroleum',
        'Ch 6: Force, Pressure, Friction & Sound',
        'Ch 7: Heat, Light Reflection & Human Eye',
        'Ch 8: Electric Current & Chemical Effects',
        'Ch 9: Forests, Wastewater & Conservation',
      ];
    }
    if (subj.includes('history') || subj.includes('civics')) {
      return [
        'Ch 1: Sources of History & Historical Timeline',
        'Ch 2: Ancient Civilizations / Medieval Dynasties / Colonial Rule',
        'Ch 3: Social Reform Movements & Cultural Heritage',
        'Ch 4: Indian National Freedom Movement',
        'Ch 5: Our Constitution, Fundamental Rights & Duties',
        'Ch 6: Union Parliament, State Government & Judiciary',
      ];
    }
    if (subj.includes('geo')) {
      return [
        'Ch 1: Latitudes, Longitudes, Globe & Maps',
        'Ch 2: Interior of the Earth, Rocks & Landforms',
        'Ch 3: Atmosphere, Weather, Winds & Climate Zones',
        'Ch 4: Hydrosphere — Oceans, Tides & Water Resources',
        'Ch 5: Natural Vegetation, Wildlife & Soils',
        'Ch 6: Agriculture, Mineral Energy & Human Resources',
      ];
    }
    return [
      'Unit 1: Core Literature — Prose Chapters',
      'Unit 2: Poetry Reading, Appreciation & Figurative Speech',
      'Unit 3: Supplementary Reader / Rapid Stories',
      'Unit 4: Grammar — Tenses, Voice, Narration & Clauses',
      'Unit 5: Composition — Formal/Informal Letters, Notice, Email & Essay',
    ];
  }

  if (n <= 10) {
    if (subj.includes('math')) {
      return [
        'Ch 1: Number Systems & Real Numbers (Surds, HCF/LCM)',
        'Ch 2: Polynomials, Factor & Remainder Theorem',
        'Ch 3: Pair of Linear Equations & Quadratic Equations',
        'Ch 4: Ratio, Proportion & Arithmetic Progressions',
        'Ch 5: Coordinate Geometry (Distance, Section & Line)',
        'Ch 6: Triangles, Similarity & Pythagoras Theorem',
        'Ch 7: Circles, Tangents & Cyclic Quadrilaterals',
        'Ch 8: Trigonometry, Identities & Heights/Distances',
        'Ch 9: Mensuration (Cylinder, Cone, Sphere & Frustum)',
        'Ch 10: Statistics (Mean/Median/Mode/Ogive) & Probability',
      ];
    }
    if (subj.includes('physics')) {
      return [
        'Ch 1: Motion, Velocity-Time Graphs & Equations of Motion',
        'Ch 2: Newton’s Laws of Motion, Momentum & Equilibrium',
        'Ch 3: Gravitation, Free Fall & Buoyancy',
        'Ch 4: Work, Energy, Power & Simple Machines',
        'Ch 5: Heat, Calorimetry & Latent Heat',
        'Ch 6: Sound Waves, Echoes & Ultrasound',
        'Ch 7: Light — Reflection, Refraction, Lenses & Dispersion',
        'Ch 8: Current Electricity, Ohm’s Law & Household Circuits',
        'Ch 9: Electromagnetism, Motor, Generator & Radioactivity',
      ];
    }
    if (subj.includes('chem')) {
      return [
        'Ch 1: Atomic Structure & Chemical Bonding',
        'Ch 2: Periodic Table & Periodic Trends',
        'Ch 3: Chemical Equations, Reaction Types & Stoichiometry',
        'Ch 4: Acids, Bases, Salts & pH Scale',
        'Ch 5: Electrolysis & Analytical Chemistry',
        'Ch 6: Metallurgy — Reactivity Series & Extraction of Metals',
        'Ch 7: Study of Important Compounds (HCl, NH3, HNO3, H2SO4)',
        'Ch 8: Carbon Compounds & Organic Functional Groups',
      ];
    }
    if (subj.includes('bio')) {
      return [
        'Ch 1: Cell Structure, Mitosis & Meiosis',
        'Ch 2: Genetics, Mendel’s Laws & Heredity',
        'Ch 3: Plant Physiology — Absorption, Transpiration & Photosynthesis',
        'Ch 4: Life Processes — Nutrition & Respiration',
        'Ch 5: Human Circulatory & Excretory Systems',
        'Ch 6: Nervous System, Sense Organs & Endocrine Coordination',
        'Ch 7: Reproduction in Plants & Humans',
        'Ch 8: Evolution, Ecosystems & Environmental Management',
      ];
    }
    if (subj.includes('computer') || subj.includes('it') || subj.includes('ai')) {
      return [
        'Ch 1: Number Systems, Binary Arithmetic & Logic Gates',
        'Ch 2: Programming Fundamentals (OOP / Python / Java)',
        'Ch 3: Conditional Logic, Loops, Functions & Methods',
        'Ch 4: Arrays, Strings & Lists Processing',
        'Ch 5: Relational Databases & SQL Queries',
        'Ch 6: Computer Networking, HTML/Web & Cyber Ethics',
      ];
    }
    if (subj.includes('pyq') || subj.includes('digest') || subj.includes('sample')) {
      return [
        'Section 1: Chapterwise Past 10 Years Board Questions',
        'Section 2: Objective MCQs & Assertion-Reasoning Drills',
        'Section 3: Case-Study & Competency Source-Based Sets',
        'Section 4: Official Marking Scheme & Topper Answer Sheets',
        'Section 5: 5 Full-Length 3-Hour Timed Mock Board Papers',
      ];
    }
    return [
      'Ch 1: Detailed Prose Lessons & Comprehension Extracts',
      'Ch 2: Poetry Appreciation, Rhyme Scheme & Literary Devices',
      'Ch 3: Rapid Reading / Drama / Unseen Passages',
      'Ch 4: Advanced Grammar — Synthesis, Clauses & Transformation',
      'Ch 5: Board Writing — Analytical Paragraphs, Essays, Reports & Letters',
    ];
  }

  // Senior Secondary (11-12) fallback
  if (subj.includes('physics')) {
    return isPart2
      ? DETAILED_CHAPTERS['cbse_12_phy_2']
      : DETAILED_CHAPTERS['cbse_11_phy_1'];
  }
  if (subj.includes('chem')) {
    return isPart2
      ? DETAILED_CHAPTERS['cbse_12_chem_2']
      : DETAILED_CHAPTERS['cbse_11_chem_1'];
  }
  if (subj.includes('math')) {
    return isPart2
      ? DETAILED_CHAPTERS['cbse_12_math_2']
      : DETAILED_CHAPTERS['cbse_12_math_1'];
  }
  if (subj.includes('bio') || subj.includes('botany') || subj.includes('zoology')) {
    return n === 11 ? DETAILED_CHAPTERS['cbse_11_bio'] : DETAILED_CHAPTERS['cbse_12_bio'];
  }
  if (subj.includes('account') || subj.includes('book-keeping')) {
    return n === 11 ? DETAILED_CHAPTERS['cbse_11_acc_1'] : DETAILED_CHAPTERS['cbse_12_acc_2'];
  }
  if (subj.includes('econom')) {
    return n === 11 ? DETAILED_CHAPTERS['cbse_11_eco_micro'] : DETAILED_CHAPTERS['cbse_12_eco_macro'];
  }
  if (subj.includes('business') || subj.includes('ocm') || subj.includes('commerce') || subj.includes('secretarial')) {
    return subj.includes('secretarial')
      ? [
          'Ch 1: Introduction to Corporate Finance',
          'Ch 2: Sources of Corporate Finance (Shares, Debentures & Deposits)',
          'Ch 3: Issue of Shares & Allotment Procedure',
          'Ch 4: Issue of Debentures & Deposits',
          'Ch 5: Depository System (Demat & NSDL/CDSL)',
          'Ch 6: Correspondence with Members, Debentureholders & Depositors',
          'Ch 7: Dividend and Interest',
          'Ch 8: Financial Markets & Stock Exchange (SEBI)',
        ]
      : DETAILED_CHAPTERS['cbse_12_bst_1'];
  }
  if (subj.includes('computer') || subj.includes('it') || subj.includes('ai')) {
    return n === 11
      ? [
          'Ch 1: Computer Systems, Memory & Boolean Logic',
          'Ch 2: Encoding Schemes & Number Systems',
          'Ch 3: Problem Solving, Flowcharts & Pseudocode',
          'Ch 4: Getting Started with Python / Java',
          'Ch 5: Flow of Control (If-Else, Loops)',
          'Ch 6: Functions, Strings, Lists, Tuples & Dictionaries',
          'Ch 7: Societal Impacts & Cyber Ethics',
        ]
      : [
          'Ch 1: Exception Handling & File Handling (Text, Binary, CSV)',
          'Ch 2: Stacks & Queues Implementation',
          'Ch 3: Searching & Sorting Algorithms (Bubble, Insertion, Binary)',
          'Ch 4: Computer Networks, Topologies & Protocols (TCP/IP, HTTP)',
          'Ch 5: Relational Database Concepts & Normalization',
          'Ch 6: Structured Query Language (SQL Joins, Group By, Aggregate)',
          'Ch 7: Interface Python with MySQL Database',
        ];
  }
  if (subj.includes('history')) {
    return n === 11
      ? [
          'Theme 1: Writing and City Life (Mesopotamia)',
          'Theme 2: An Empire Across Three Continents (Roman Empire)',
          'Theme 3: Nomadic Empires (Mongols)',
          'Theme 4: The Three Orders (Medieval Europe)',
          'Theme 5: Changing Cultural Traditions (Renaissance)',
          'Theme 6: Displacing Indigenous Peoples',
          'Theme 7: Paths to Modernisation (Japan & China)',
        ]
      : [
          'Part I — Ch 1: Bricks, Beads and Bones (Harappan Civilisation)',
          'Part I — Ch 2: Kings, Farmers and Towns',
          'Part I — Ch 3: Kinship, Caste and Class',
          'Part I — Ch 4: Thinkers, Beliefs and Buildings (Buddhism & Jainism)',
          'Part II — Ch 5–8: Travellers, Bhakti-Sufi, Vijayanagara & Agrarian Society',
          'Part III — Ch 9–12: Colonialism, 1857 Rebels, Mahatma Gandhi & Framing the Constitution',
        ];
  }
  if (subj.includes('pol')) {
    return n === 11
      ? [
          'Book 1 — Constitution: Why & How, Rights, Election, Executive, Legislature, Judiciary, Federalism',
          'Book 2 — Political Theory: Freedom, Equality, Social Justice, Rights, Citizenship, Nationalism, Secularism',
        ]
      : [
          'Book 1 — Contemporary World Politics: End of Bipolarity, Alternative Centres, South Asia, UN, Security, Globalisation',
          'Book 2 — Politics in India Since Independence: Nation Building, Planned Dev, External Relations, Party System, Regional Aspirations',
        ];
  }
  if (subj.includes('geo')) {
    return n === 11
      ? [
          'Ch 1–3: Geography as Discipline, Origin of Earth, Interior of Earth',
          'Ch 4–6: Oceans & Continents, Geomorphic Processes, Landforms',
          'Ch 7–11: Atmosphere, Solar Radiation, Circulation, Water & World Climate',
          'Ch 12–16: Oceans & India Physical Environment (Drainage, Monsoon, Forests)',
        ]
      : [
          'Book 1: Human Geography, World Population, Human Development, Primary/Secondary/Tertiary Activities, Transport & Trade',
          'Book 2: India People & Economy — Population, Human Settlements, Land/Water/Mineral Resources, Planning & Transport',
        ];
  }
  return [
    'Unit 1: Prose Lessons & Critical Comprehension',
    'Unit 2: Poetry Analysis & Poetic Devices',
    'Unit 3: Supplementary Reader / Drama Text',
    'Unit 4: Reading Comprehension & Note-Making',
    'Unit 5: Advanced Writing (Letters, Notices, Articles, Reports & Debate)',
  ];
}

// ---------- BOARD-SPECIFIC BUILDER (100% SEPARATE BOOKS, PART 1 & PART 2 SPLIT!) ----------
interface BookBlueprint {
  subject: string;
  partLabel?: string;
  title: string;
  publisher: string;
  category?: BookCategory;
  streamTag?: BookStreamTag;
  chaptersKey?: string;
  chapters?: string[];
  notes: string;
}

function makeBook(
  boardTag: BoardCatalogId,
  standard: string,
  bp: BookBlueprint,
  idx: number,
  stateName?: string
): StandardBookEntry {
  const chapters =
    bp.chapters && bp.chapters.length > 0
      ? bp.chapters
      : bp.chaptersKey && DETAILED_CHAPTERS[bp.chaptersKey]
      ? DETAILED_CHAPTERS[bp.chaptersKey]
      : getDetailedFallbackChapters(bp.subject, standard, bp.partLabel);

  return {
    id: `${boardTag.toLowerCase()}_${standard.toLowerCase().replace(/[^a-z0-9]+/g, '')}_${idx}`,
    standard,
    subject: bp.subject,
    partLabel: bp.partLabel,
    title: bp.title,
    publisherOrAuthor: bp.publisher,
    boardTag,
    boardLabel: getBoardDisplayLabel(boardTag, stateName),
    category: bp.category || 'Core Textbook',
    streamTag: bp.streamTag,
    chapters,
    notes: bp.notes,
  };
}

function buildCbseSet(std: string): BookBlueprint[] {
  const n = stdNum(std);
  if (n === 1) {
    return [
      { subject: 'English', title: 'Mridang Class 1 English (NCERT)', publisher: 'NCERT', chaptersKey: 'cbse_1_eng', notes: 'Official NCERT Class 1 English textbook (also Marigold Book 1).' },
      { subject: 'Mathematics', title: 'Joyful Mathematics Class 1 (NCERT)', publisher: 'NCERT', chaptersKey: 'cbse_1_math', notes: 'Complete Class 1 NCERT Mathematics textbook (all 13 chapters).' },
      { subject: 'Hindi', title: 'Sarangi Class 1 Hindi (NCERT)', publisher: 'NCERT', chaptersKey: 'cbse_1_hin', notes: 'Official NCERT Class 1 Hindi textbook (all 5 units).' },
      { subject: 'EVS & Nature', title: 'CBSE Primary Environmental Awareness Book 1', publisher: 'NCERT / KV Pattern', notes: 'Body parts, family, plants, animals, and safety habits.' },
      { subject: 'Computer Basics', title: 'CBSE Primary Computer & Logic Book 1', publisher: 'Kips / Orange', notes: 'Mouse, keyboard, monitor, and beginner drawing tools.' },
    ];
  }
  if (n === 2) {
    return [
      { subject: 'English', title: 'Mridang Class 2 English (NCERT)', publisher: 'NCERT', chaptersKey: 'cbse_2_eng', notes: 'Official NCERT Class 2 English textbook (all 5 units).' },
      { subject: 'Mathematics', title: 'Joyful Mathematics Class 2 (NCERT)', publisher: 'NCERT', chaptersKey: 'cbse_2_math', notes: 'Complete NCERT Class 2 Mathematics (all 11 chapters).' },
      { subject: 'Hindi', title: 'Sarangi Class 2 Hindi (NCERT)', publisher: 'NCERT', notes: 'Matras, short stories, poems, and vocabulary.' },
      { subject: 'EVS', title: 'CBSE Primary EVS Workbook Class 2', publisher: 'NCERT / CBSE', notes: 'Seasons, neighbourhood, festivals, water, and clean living.' },
      { subject: 'Computer Basics', title: 'CBSE Primary Computer Book 2', publisher: 'Kips Learning', notes: 'Paint tools, typing skills, and hardware parts.' },
    ];
  }
  if (n === 3) {
    return [
      { subject: 'English', title: 'Santoor Class 3 English (NCERT)', publisher: 'NCERT', notes: 'Comprehension, tenses, poems, and descriptive sentences.' },
      { subject: 'Mathematics', title: 'Maths Mela Class 3 (NCERT)', publisher: 'NCERT', chaptersKey: 'cbse_3_math', notes: 'Complete 14-chapter Class 3 NCERT Mathematics.' },
      { subject: 'EVS (The World Around Us)', title: 'Our Wondrous World Class 3 (NCERT)', publisher: 'NCERT', chaptersKey: 'cbse_3_evs', notes: 'Official NCERT Class 3 EVS textbook.' },
      { subject: 'Hindi', title: 'Veena Class 3 Hindi (NCERT)', publisher: 'NCERT', notes: 'Literature, Sangya/Sarvnam grammar, and short composition.' },
      { subject: 'Computer & Reasoning', title: 'Class 3 Computer + Olympiad Reasoning Workbook', publisher: 'Kips / MTG', category: 'Workbook & Exemplar', notes: 'MS Word basics and mental logic puzzles.' },
    ];
  }
  if (n === 4) {
    return [
      { subject: 'English', title: 'Marigold Book 4 / Santoor Class 4 English', publisher: 'NCERT', notes: 'Prose, poems, active grammar, and formal letters.' },
      { subject: 'Mathematics', title: 'Math-Magic Book 4 (NCERT Class 4)', publisher: 'NCERT', chaptersKey: 'cbse_4_math', notes: 'Complete 14-chapter Class 4 NCERT Mathematics.' },
      { subject: 'EVS', title: 'Looking Around Book 4 (NCERT Class 4 EVS)', publisher: 'NCERT', chaptersKey: 'cbse_4_evs', notes: 'All 27 NCERT EVS chapters on nature, maps & communities.' },
      { subject: 'Hindi', title: 'Rimjhim Bhag 4 (NCERT Class 4 Hindi)', publisher: 'NCERT', notes: 'Hindi stories, idioms, grammar, and paragraphs.' },
      { subject: 'Computer & GK', title: 'CBSE Class 4 Computer Science Textbook', publisher: 'Kips / Oxford', category: 'Workbook & Exemplar', notes: 'PowerPoint intro, Scratch coding blocks, and internet safety.' },
    ];
  }
  if (n === 5) {
    return [
      { subject: 'English', title: 'Marigold Book 5 (NCERT Class 5)', publisher: 'NCERT', notes: 'Prose, poems, reported speech, and essay writing.' },
      { subject: 'Mathematics', title: 'Math-Magic Book 5 (NCERT Class 5)', publisher: 'NCERT', chaptersKey: 'cbse_5_math', notes: 'Complete 14-chapter Class 5 NCERT Mathematics.' },
      { subject: 'EVS', title: 'Looking Around Book 5 (NCERT Class 5 EVS)', publisher: 'NCERT', chaptersKey: 'cbse_5_evs', notes: 'All 22 NCERT Class 5 Environmental Studies chapters.' },
      { subject: 'Hindi', title: 'Rimjhim Bhag 5 (NCERT Class 5 Hindi)', publisher: 'NCERT', notes: 'Story analysis, Kriya/Visheshan grammar, and letters.' },
      { subject: 'Grammar & Entrance', title: 'Wren & Martin Junior Grammar + Navodaya / Olympiad Class 5', publisher: 'S. Chand / MTG', category: 'Reference & PYQ', notes: 'Mental ability drills and arithmetic speed practice.' },
    ];
  }
  if (n >= 6 && n <= 8) {
    const is6 = n === 6;
    const is7 = n === 7;
    return [
      { subject: 'Mathematics', title: is6 ? 'Ganita Prakash Class 6 (NCERT)' : `NCERT Mathematics Class ${n}`, publisher: 'NCERT', chaptersKey: `cbse_${n}_math`, notes: `Complete Class ${n} NCERT Mathematics textbook.` },
      { subject: 'Mathematics Exemplar', title: `NCERT Mathematics Exemplar + RD Sharma Class ${n}`, publisher: 'NCERT / Dhanpat Rai', category: 'Workbook & Exemplar', chaptersKey: `cbse_${n}_math`, notes: 'Chapterwise HOTS numericals and extra practice.' },
      { subject: 'Science', title: is6 ? 'Curiosity Class 6 Science (NCERT)' : `NCERT Science Class ${n}`, publisher: 'NCERT', chaptersKey: `cbse_${n}_sci`, notes: `Complete Class ${n} NCERT Science textbook.` },
      ...(is6
        ? [{ subject: 'Social Science', title: 'Exploring Society: India and Beyond (NCERT Class 6)', publisher: 'NCERT', chaptersKey: 'cbse_6_sst', notes: 'All 5 themes & 14 chapters integrated.' }]
        : [
            { subject: 'History', title: `Our Pasts — ${is7 ? 'II' : 'III'} (NCERT Class ${n} History)`, publisher: 'NCERT', notes: `Separate NCERT History textbook for Class ${n}.` },
            { subject: 'Geography', title: is7 ? 'Our Environment (NCERT Class 7 Geography)' : 'Resources and Development (NCERT Class 8 Geography)', publisher: 'NCERT', notes: `Separate NCERT Geography textbook for Class ${n}.` },
            { subject: 'Civics (Political Life)', title: `Social and Political Life — ${is7 ? 'II' : 'III'} (NCERT Class ${n})`, publisher: 'NCERT', notes: `Separate NCERT Civics textbook for Class ${n}.` },
          ]),
      { subject: 'English (Main Reader)', title: is6 ? 'Poorvi Class 6 / Honeysuckle' : is7 ? 'Honeycomb (NCERT Class 7)' : 'Honeydew (NCERT Class 8)', publisher: 'NCERT', notes: 'Main English literature textbook.' },
      { subject: 'English (Supplementary)', title: is6 ? 'A Pact with the Sun (Class 6)' : is7 ? 'An Alien Hand (Class 7)' : 'It So Happened (Class 8)', publisher: 'NCERT', notes: 'Separate English supplementary reader.' },
      { subject: 'Hindi', title: is6 ? 'Malhar Class 6 / Vasant Bhag 1' : `Vasant Bhag ${n - 5} (NCERT Class ${n} Hindi)`, publisher: 'NCERT', notes: `Separate Hindi textbook for Class ${n}.` },
      { subject: 'Sanskrit', title: is6 ? 'Deepakam Class 6 / Ruchira Bhag 1' : `Ruchira Bhag ${n - 5} (NCERT Class ${n} Sanskrit)`, publisher: 'NCERT', notes: `Separate Sanskrit textbook for Class ${n}.` },
    ];
  }
  if (n === 9 || n === 10) {
    const is10 = n === 10;
    return [
      { subject: 'Mathematics', title: `NCERT Mathematics Class ${n}`, publisher: 'NCERT', chaptersKey: `cbse_${n}_math`, notes: is10 ? 'All 14 chapters for Class 10 Standard & Basic Board.' : 'All 12 chapters of Class 9 Mathematics.' },
      { subject: 'Mathematics Reference', title: `NCERT Exemplar + RD Sharma Mathematics Class ${n}`, publisher: 'NCERT / Dhanpat Rai', category: 'Workbook & Exemplar', chaptersKey: `cbse_${n}_math`, notes: 'Detailed solved examples, MCQs & HOTS questions.' },
      { subject: 'Science', title: `NCERT Science Class ${n}`, publisher: 'NCERT', chaptersKey: `cbse_${n}_sci`, notes: `Complete Physics, Chemistry & Biology textbook (${is10 ? '13 chapters' : '12 chapters'}).` },
      { subject: 'Science Reference Set', title: `Lakhmir Singh Physics, Chemistry & Biology (Separate Set Class ${n})`, publisher: 'S. Chand', category: 'Reference & PYQ', chaptersKey: `cbse_${n}_sci`, notes: 'Separate detailed explanation books for Phy, Chem & Bio.' },
      { subject: 'History', title: `India and the Contemporary World — ${is10 ? 'II' : 'I'} (NCERT Class ${n})`, publisher: 'NCERT', chaptersKey: `cbse_${n}_hist`, notes: 'Separate NCERT History textbook.' },
      { subject: 'Geography', title: `Contemporary India — ${is10 ? 'II' : 'I'} (NCERT Class ${n})`, publisher: 'NCERT', chaptersKey: `cbse_${n}_geo`, notes: 'Separate NCERT Geography textbook.' },
      { subject: 'Political Science (Civics)', title: `Democratic Politics — ${is10 ? 'II' : 'I'} (NCERT Class ${n})`, publisher: 'NCERT', chaptersKey: `cbse_${n}_pol`, notes: 'Separate NCERT Political Science textbook.' },
      { subject: 'Economics', title: is10 ? 'Understanding Economic Development (NCERT Class 10)' : 'Economics (NCERT Class 9)', publisher: 'NCERT', chaptersKey: `cbse_${n}_eco`, notes: 'Separate NCERT Economics textbook.' },
      { subject: 'English (Main Reader)', title: is10 ? 'First Flight (NCERT Class 10)' : 'Beehive (NCERT Class 9)', publisher: 'NCERT', notes: 'Main English prose and poetry textbook.' },
      { subject: 'English (Supplementary)', title: is10 ? 'Footprints Without Feet (NCERT Class 10)' : 'Moments (NCERT Class 9)', publisher: 'NCERT', notes: 'Separate English supplementary reader.' },
      { subject: 'Hindi (Course A — Reader)', title: `Kshitij Part ${is10 ? '2' : '1'} (NCERT Class ${n})`, publisher: 'NCERT', notes: 'Main Hindi Course A literature textbook.' },
      { subject: 'Hindi (Course A — Supplementary)', title: `Kritika Part ${is10 ? '2' : '1'} (NCERT Class ${n})`, publisher: 'NCERT', notes: 'Separate supplementary reader (or Sparsh + Sanchayan for Course B).' },
      { subject: 'IT / AI (402 / 417)', title: `CBSE Information Technology (402) / AI Class ${n}`, publisher: 'NCERT / Sumita Arora', notes: 'Vocational skill textbook: LibreOffice, SQL, Python & AI.' },
      ...(is10
        ? [{ subject: 'Board PYQs & Sample Papers', title: 'CBSE Class 10 Last 10 Years Solved Board Papers (Oswaal / Educart)', publisher: 'Oswaal / Educart', category: 'Reference & PYQ' as BookCategory, notes: 'Chapterwise board PYQs, competency MCQs & marking schemes.' }]
        : []),
    ];
  }
  if (n === 11 || n === 12) {
    const is12 = n === 12;
    return [
      { subject: 'Physics', partLabel: 'Part 1', title: `NCERT Physics Class ${n} — Part 1`, publisher: 'NCERT', streamTag: 'Science', chaptersKey: `cbse_${n}_phy_1`, notes: is12 ? 'Chapters 1–8: Electrostatics, Current, Magnetism, EMI, AC & EM Waves.' : 'Chapters 1–7: Units, Kinematics, Laws of Motion, Work/Energy, Rotation & Gravitation.' },
      { subject: 'Physics', partLabel: 'Part 2', title: `NCERT Physics Class ${n} — Part 2`, publisher: 'NCERT', streamTag: 'Science', chaptersKey: `cbse_${n}_phy_2`, notes: is12 ? 'Chapters 9–14: Ray Optics, Wave Optics, Dual Nature, Atoms, Nuclei & Semiconductors.' : 'Chapters 8–14: Solids, Fluids, Thermal Properties, Thermodynamics, Kinetic Theory, SHM & Waves.' },
      { subject: 'Chemistry', partLabel: 'Part 1', title: `NCERT Chemistry Class ${n} — Part 1`, publisher: 'NCERT', streamTag: 'Science', chaptersKey: `cbse_${n}_chem_1`, notes: is12 ? 'Chapters 1–5: Solutions, Electrochemistry, Kinetics, d & f Block, Coordination Compounds.' : 'Chapters 1–6: Mole Concept, Atomic Structure, Periodicity, Bonding, Thermodynamics & Equilibrium.' },
      { subject: 'Chemistry', partLabel: 'Part 2', title: `NCERT Chemistry Class ${n} — Part 2`, publisher: 'NCERT', streamTag: 'Science', chaptersKey: `cbse_${n}_chem_2`, notes: is12 ? 'Chapters 6–10: Organic Chemistry (Haloalkanes to Biomolecules).' : 'Chapters 7–9: Redox Reactions, Organic GOC Principles & Hydrocarbons.' },
      ...(is12
        ? [
            { subject: 'Mathematics', partLabel: 'Part 1', title: 'NCERT Mathematics Class 12 — Part 1', publisher: 'NCERT', streamTag: 'Science' as BookStreamTag, chaptersKey: 'cbse_12_math_1', notes: 'Chapters 1–6: Relations, Inverse Trig, Matrices, Determinants, Continuity & AOD.' },
            { subject: 'Mathematics', partLabel: 'Part 2', title: 'NCERT Mathematics Class 12 — Part 2', publisher: 'NCERT', streamTag: 'Science' as BookStreamTag, chaptersKey: 'cbse_12_math_2', notes: 'Chapters 7–13: Integrals, Differential Equations, Vectors, 3D, LPP & Probability.' },
          ]
        : [{ subject: 'Mathematics', title: 'NCERT Mathematics Class 11 (Complete 14 Chapters)', publisher: 'NCERT', streamTag: 'Science' as BookStreamTag, chaptersKey: 'cbse_11_math', notes: 'Sets, Functions, Trigonometry, Complex Numbers, Conics, Limits & Probability.' }]),
      { subject: 'Biology', title: `NCERT Biology Class ${n}`, publisher: 'NCERT', streamTag: 'Science', chaptersKey: `cbse_${n}_bio`, notes: `Complete Class ${n} NCERT Biology textbook.` },
      { subject: 'Computer Science', title: `NCERT Computer Science Class ${n} (Python & SQL)`, publisher: 'NCERT / Sumita Arora', streamTag: 'CS/AI', notes: `Separate Class ${n} Computer Science textbook.` },
      { subject: 'Accountancy', partLabel: 'Part 1', title: is12 ? 'NCERT Accountancy Class 12 Part 1 (Partnership Accounts)' : 'NCERT Financial Accounting Class 11 — Part 1', publisher: 'NCERT / TS Grewal', streamTag: 'Commerce', chaptersKey: `cbse_${n}_acc_1`, notes: 'Separate Part 1 Accountancy textbook.' },
      { subject: 'Accountancy', partLabel: 'Part 2', title: is12 ? 'NCERT Accountancy Class 12 Part 2 (Company Accounts & Analysis)' : 'NCERT Financial Accounting Class 11 — Part 2', publisher: 'NCERT / TS Grewal', streamTag: 'Commerce', chaptersKey: `cbse_${n}_acc_2`, notes: 'Separate Part 2 Accountancy textbook.' },
      { subject: 'Business Studies', partLabel: 'Part 1', title: is12 ? 'NCERT Business Studies Class 12 Part 1 (Principles & Functions of Mgmt)' : 'NCERT Business Studies Class 11 (Foundations of Business)', publisher: 'NCERT / Subhash Dey', streamTag: 'Commerce', chaptersKey: is12 ? 'cbse_12_bst_1' : undefined, notes: 'Separate Business Studies Part 1 textbook.' },
      ...(is12
        ? [{ subject: 'Business Studies', partLabel: 'Part 2', title: 'NCERT Business Studies Class 12 Part 2 (Business Finance & Marketing)', publisher: 'NCERT / Subhash Dey', streamTag: 'Commerce' as BookStreamTag, chaptersKey: 'cbse_12_bst_2', notes: 'Chapters 9–12: Financial Mgmt, Financial Markets, Marketing & Consumer Protection.' }]
        : []),
      { subject: 'Economics', partLabel: 'Book 1', title: is12 ? 'Introductory Macroeconomics (NCERT Class 12)' : 'Statistics for Economics (NCERT Class 11)', publisher: 'NCERT / Sandeep Garg', streamTag: 'Commerce', chaptersKey: is12 ? 'cbse_12_eco_macro' : 'cbse_11_eco_stat', notes: 'First core NCERT Economics textbook.' },
      { subject: 'Economics', partLabel: 'Book 2', title: is12 ? 'Indian Economic Development (NCERT Class 12)' : 'Introductory Microeconomics (NCERT Class 11)', publisher: 'NCERT / Sandeep Garg', streamTag: 'Commerce', chaptersKey: is12 ? 'cbse_12_eco_ied' : 'cbse_11_eco_micro', notes: 'Second core NCERT Economics textbook.' },
      { subject: 'History', title: is12 ? 'Themes in Indian History Part I, II & III (NCERT Class 12)' : 'Themes in World History (NCERT Class 11)', publisher: 'NCERT', streamTag: 'Arts', notes: 'Complete NCERT History themes.' },
      { subject: 'Political Science', title: is12 ? 'Contemporary World Politics + Politics in India Since Independence' : 'Indian Constitution at Work + Political Theory', publisher: 'NCERT', streamTag: 'Arts', notes: 'Complete NCERT Political Science dual texts.' },
      { subject: 'Geography', title: is12 ? 'Fundamentals of Human Geography + India People and Economy' : 'Fundamentals of Physical Geography + India Physical Environment', publisher: 'NCERT', streamTag: 'Arts', notes: 'Complete NCERT Geography dual texts.' },
      { subject: 'English Core (Reader)', title: is12 ? 'Flamingo (NCERT Class 12 English Main Reader)' : 'Hornbill (NCERT Class 11 English Main Reader)', publisher: 'NCERT', streamTag: 'All', notes: 'Prose & poetry main textbook.' },
      { subject: 'English Core (Supplementary)', title: is12 ? 'Vistas (NCERT Class 12 Supplementary Reader)' : 'Snapshots (NCERT Class 11 Supplementary Reader)', publisher: 'NCERT', streamTag: 'All', notes: 'Separate English supplementary textbook.' },
      { subject: 'Physics / Maths Reference & PYQ', title: `HC Verma Concepts of Physics + RD Sharma + ${is12 ? '10-Year CBSE PYQ Bank' : 'NCERT Exemplar'}`, publisher: 'Bharati Bhawan / Oswaal', category: 'Reference & PYQ', streamTag: 'Science', notes: 'Deep numerical practice & board exam past papers.' },
    ];
  }
  return buildUniversitySet(std);
}

function buildIcseSet(std: string): BookBlueprint[] {
  const n = stdNum(std);
  if (n <= 5) {
    return [
      { subject: 'English Reader', partLabel: 'Paper 2', title: `Oxford New Broadway / Gul Mohar Reader Class ${n}`, publisher: 'Oxford / Orient BlackSwan', notes: 'ICSE primary literature prose & poetry.' },
      { subject: 'English Grammar', partLabel: 'Paper 1', title: `Wren & Martin Primary English Grammar & Composition ${n}`, publisher: 'S. Chand', notes: 'Separate grammar, tenses, comprehension & letter book.' },
      { subject: 'Mathematics', title: `ICSE Understanding Mathematics Class ${n}`, publisher: 'Avichal / Bharati Bhawan', notes: 'Arithmetic, geometry & mental maths.' },
      { subject: 'Science', title: `ICSE Primary Living Science Class ${n}`, publisher: 'Ratna Sagar / Selina', notes: 'Plants, human body, matter & energy.' },
      { subject: 'Social Studies', title: `ICSE Junior History, Civics & Geography Class ${n}`, publisher: 'Morning Star / Oxford', notes: 'Early civilizations, maps & Indian heritage.' },
      { subject: 'Hindi', title: `ICSE Hindi Reader & Saras Vyakaran Class ${n}`, publisher: 'Evergreen / Madhuban', notes: 'Hindi reading & grammar.' },
      { subject: 'Computer Studies', title: `ICSE Logix Computer Studies Class ${n}`, publisher: 'Kips / Oxford', notes: 'Computer basics & Scratch logic.' },
    ];
  }
  if (n >= 6 && n <= 8) {
    return [
      { subject: 'Mathematics', title: `Selina Concise Mathematics Class ${n}`, publisher: 'Selina Publishers', notes: 'ICSE middle-school arithmetic, algebra & geometry.' },
      { subject: 'Physics', title: `Selina Concise Physics Class ${n}`, publisher: 'Selina Publishers', notes: 'Separate Physics book: measurement, force, light & heat.' },
      { subject: 'Chemistry', title: `Selina Concise Chemistry Class ${n}`, publisher: 'Selina Publishers', notes: 'Separate Chemistry book: atoms, symbols & reactions.' },
      { subject: 'Biology', title: `Selina Concise Biology Class ${n}`, publisher: 'Selina Publishers', notes: 'Separate Biology book: cell, plants & human body.' },
      { subject: 'History & Civics', title: `Total / Transition History & Civics Class ${n}`, publisher: 'Morning Star', notes: 'Separate History & Civics textbook.' },
      { subject: 'Geography', title: `Expedition / Total Geography Class ${n}`, publisher: 'Oxford / Morning Star', notes: 'Separate Geography textbook with map work.' },
      { subject: 'English Language', partLabel: 'Paper 1', title: `Total English Class ${n}`, publisher: 'Morning Star', notes: 'Essays, letters, precis & functional grammar.' },
      { subject: 'English Literature', partLabel: 'Paper 2', title: `ICSE Middle Literature Reader Class ${n}`, publisher: 'Oxford / Evergreen', notes: 'Stories, drama extracts & poetry.' },
      { subject: 'Hindi', title: `ICSE Hindi Reader & Saras Vyakaran Class ${n}`, publisher: 'Evergreen', notes: 'Hindi prose, poetry & grammar.' },
      { subject: 'Computer Studies', title: `APC Understanding Computer Studies Class ${n}`, publisher: 'Avichal Publishing', notes: 'Flowcharts, HTML & Java/Python basics.' },
    ];
  }
  if (n === 9 || n === 10) {
    return [
      { subject: 'English Language', partLabel: 'Paper 1', title: `Total English ICSE Class ${n}`, publisher: 'Morning Star', notes: 'Composition, notice, email, comprehension & grammar.' },
      { subject: 'English Literature (Drama)', partLabel: 'Paper 2A', title: `Julius Caesar by William Shakespeare (ICSE Class ${n})`, publisher: 'Morning Star / Evergreen', notes: 'Official CISCE Act-by-Act Drama textbook.' },
      { subject: 'English Literature (Reader)', partLabel: 'Paper 2B', title: `Treasure Chest: A Collection of ICSE Poems & Short Stories (${n})`, publisher: 'Evergreen Publications', notes: 'Separate CISCE prose & poetry anthology.' },
      { subject: 'Mathematics', title: `Selina Concise Mathematics Class ${n}`, publisher: 'Selina Publishers', chaptersKey: n === 10 ? 'icse_10_math' : undefined, notes: 'All 17+ ICSE Mathematics chapters.' },
      { subject: 'Mathematics Reference', title: `ML Aggarwal Understanding ICSE Mathematics Class ${n}`, publisher: 'Avichal Publishing', category: 'Reference & PYQ', chaptersKey: n === 10 ? 'icse_10_math' : undefined, notes: 'Extensive extra numericals & board model tests.' },
      { subject: 'Physics', title: `Selina Concise Physics Class ${n}`, publisher: 'Selina Publishers', chaptersKey: n === 10 ? 'icse_10_phy' : undefined, notes: 'Complete 12-chapter ICSE Physics syllabus.' },
      { subject: 'Chemistry', title: `Selina Concise Chemistry Class ${n} + Viraf Dalal`, publisher: 'Selina / Allied', chaptersKey: n === 10 ? 'icse_10_chem' : undefined, notes: 'Complete 12-chapter ICSE Chemistry & equations.' },
      { subject: 'Biology', title: `Selina Concise Biology Class ${n}`, publisher: 'Selina Publishers', chaptersKey: n === 10 ? 'icse_10_bio' : undefined, notes: 'Complete 12-chapter ICSE Biology syllabus.' },
      { subject: 'History & Civics', title: `Total History & Civics ICSE Class ${n}`, publisher: 'Morning Star', notes: 'Union Parliament, Executive, Judiciary & National Movement.' },
      { subject: 'Geography', title: `Total Geography ICSE Class ${n}`, publisher: 'Morning Star', notes: 'Topographical maps + India climate, soils, minerals & transport.' },
      { subject: 'Hindi (Literature Reader)', partLabel: 'Book 1', title: `Sahitya Sagar (ICSE Hindi Prose & Poetry Class ${n})`, publisher: 'Evergreen', notes: 'All 10 prose stories & 10 poems.' },
      { subject: 'Hindi (One-Act Plays)', partLabel: 'Book 2', title: `Ekanki Sanchay (ICSE Hindi Plays Class ${n})`, publisher: 'Evergreen', notes: 'All 6 prescribed Hindi plays.' },
      { subject: 'Computer Applications', title: `APC Understanding Computer Applications (BlueJ Java) Class ${n}`, publisher: 'Avichal Publishing', notes: 'OOP Java classes, constructors, arrays & strings.' },
      ...(n === 10 ? [{ subject: 'ICSE 10-Year PYQs', title: 'Frank / Oswaal ICSE Class 10 Last 10 Years Solved Board Papers', publisher: 'Frank Bros / Oswaal', category: 'Reference & PYQ' as BookCategory, notes: 'All Group I, II & III past board papers.' }] : []),
    ];
  }
  if (n === 11 || n === 12) {
    return [
      { subject: 'English Language', partLabel: 'Paper 1', title: `Total English ISC Class ${n}`, publisher: 'Morning Star', streamTag: 'All', notes: 'Proposal writing, report, essays & grammar.' },
      { subject: 'English Literature (Drama)', partLabel: 'Paper 2A', title: `Macbeth by William Shakespeare (ISC Class ${n})`, publisher: 'Morning Star', streamTag: 'All', notes: 'Official ISC Act I–V Shakespeare Drama.' },
      { subject: 'English Literature (Prose & Poetry)', partLabel: 'Paper 2B', title: `Prism (Short Stories) + Rhapsody (Poems) ISC Class ${n}`, publisher: 'Evergreen', streamTag: 'All', notes: 'Official CISCE ISC prose & poetry collections.' },
      { subject: 'Mathematics', title: `ML Aggarwal / OP Malhotra ISC Mathematics Class ${n}`, publisher: 'Avichal / S. Chand', streamTag: 'Science', notes: 'Sections A, B (Vectors/3D) & C (Commerce).' },
      { subject: 'Physics', title: `Nootan ISC Physics Class ${n} (Kumar & Mittal)`, publisher: 'Nageen Prakashan', streamTag: 'Science', notes: 'Complete ISC Physics derivations & numericals.' },
      { subject: 'Chemistry', title: `Nootan ISC Chemistry Class ${n} (H.C. Srivastava)`, publisher: 'Nageen Prakashan', streamTag: 'Science', notes: 'Physical, Inorganic & Organic Chemistry.' },
      { subject: 'Biology', title: `Nootan / Balaji ISC Biology Class ${n}`, publisher: 'Nageen Prakashan', streamTag: 'Science', notes: 'Botany, Zoology, Genetics & Biotechnology.' },
      { subject: 'Accountancy', title: `TS Grewal / DK Goel ISC Accountancy Class ${n}`, publisher: 'Sultan Chand / APC', streamTag: 'Commerce', notes: 'Partnership, companies, ratios & cash flow.' },
      { subject: 'Commerce', title: `C.B. Gupta ISC Commerce Class ${n}`, publisher: 'S. Chand', streamTag: 'Commerce', notes: 'Corporate finance, management & marketing.' },
      { subject: 'Economics', title: `Frank / D.K. Sethi ISC Economics Class ${n}`, publisher: 'Frank Bros', streamTag: 'Commerce', notes: 'Micro/Macro theory, banking & national income.' },
      { subject: 'Computer Science (Java)', title: `Sumita Arora / APC Computer Science with Java (ISC ${n})`, publisher: 'Dhanpat Rai / Avichal', streamTag: 'CS/AI', notes: 'Recursion, stacks, queues, linked lists & Boolean logic.' },
      { subject: 'ISC Solved Papers', title: `Goyal / Oswaal ISC Class ${n} Chapterwise Solved Papers`, publisher: 'Goyal / Oswaal', category: 'Reference & PYQ', streamTag: 'All', notes: 'CISCE ISC specimen & past 10-year papers.' },
    ];
  }
  return buildUniversitySet(std);
}

interface StateCatalogProfile {
  regionalLang: string;
  regionalSeriesNote: string;
  englishSeriesPrimary: string;
  englishSeriesHigh: string;
  englishSeriesSenior: string;
  hindiSeries: string;
  hasSeparateEvsParts: boolean;
  hasTwoPartMaths9_10: boolean;
  hasTwoPartSci9_10: boolean;
  hasInter1A1BMaths: boolean;
  hasSeparateBotanyZoology11_12: boolean;
  mathsPart1Name9_10: string;
  mathsPart2Name9_10: string;
  sciPart1Name9_10: string;
  sciPart2Name9_10: string;
  commerceSplit: string;
  guidePublisher: string;
  boardStage9_10: string;
  boardStage11_12: string;
  entranceName: string;
}

function getStateCatalogProfile(stateName: string): StateCatalogProfile {
  const s = stateName.trim();
  if (s === 'Maharashtra' || s === 'Goa') {
    return {
      regionalLang: s === 'Goa' ? 'Konkani / Marathi' : 'Marathi',
      regionalSeriesNote: 'Balbharati / Aksharbharati / Sulabhbharati / Yuvakbharati',
      englishSeriesPrimary: 'My English Book',
      englishSeriesHigh: 'English Kumarbharati / My English Coursebook',
      englishSeriesSenior: 'English Yuvakbharati',
      hindiSeries: 'Hindi Sulabhbharati / Lokbharati / Yuvakbharati',
      hasSeparateEvsParts: true,
      hasTwoPartMaths9_10: true,
      hasTwoPartSci9_10: true,
      hasInter1A1BMaths: false,
      hasSeparateBotanyZoology11_12: false,
      mathsPart1Name9_10: 'Mathematics Part 1 (Algebra)',
      mathsPart2Name9_10: 'Mathematics Part 2 (Geometry)',
      sciPart1Name9_10: 'Science & Technology Part 1 (Physics & Chemistry)',
      sciPart2Name9_10: 'Science & Technology Part 2 (Biology & Environment)',
      commerceSplit: 'Organisation of Commerce & Management (OCM)',
      guidePublisher: 'Navneet / Target / Masterkey 21 Most Likely Sets',
      boardStage9_10: 'SSC',
      boardStage11_12: 'HSC',
      entranceName: 'MHT-CET',
    };
  }
  if (s === 'Tamil Nadu' || s === 'Puducherry') {
    return {
      regionalLang: 'Tamil',
      regionalSeriesNote: 'Samacheer Kalvi Tamil Textbook',
      englishSeriesPrimary: 'Samacheer Kalvi English (Term 1, 2 & 3)',
      englishSeriesHigh: 'Samacheer Kalvi English',
      englishSeriesSenior: 'Samacheer Kalvi Plus One / Plus Two English',
      hindiSeries: 'Hindi / French / Sanskrit (Optional 2nd Language)',
      hasSeparateEvsParts: false,
      hasTwoPartMaths9_10: false,
      hasTwoPartSci9_10: false,
      hasInter1A1BMaths: false,
      hasSeparateBotanyZoology11_12: true,
      mathsPart1Name9_10: 'Samacheer Kalvi Mathematics',
      mathsPart2Name9_10: 'Mathematics Workbook',
      sciPart1Name9_10: 'Samacheer Kalvi Science',
      sciPart2Name9_10: 'Science Practicals',
      commerceSplit: 'Commerce (Samacheer Kalvi)',
      guidePublisher: 'Sura / Surya / Konar Samacheer Kalvi Guides',
      boardStage9_10: 'SSLC',
      boardStage11_12: 'HSC (+1/+2)',
      entranceName: 'TNEA / NEET',
    };
  }
  if (s === 'Gujarat' || s === 'Dadra & Nagar Haveli and Daman & Diu') {
    return {
      regionalLang: 'Gujarati',
      regionalSeriesNote: 'GCERT Kalrav / Kuhu / Kekarav / Palash / Gujarati',
      englishSeriesPrimary: 'GCERT English Textbook',
      englishSeriesHigh: 'GSEB English Textbook',
      englishSeriesSenior: 'GSEB Std 11–12 English Core',
      hindiSeries: 'GSEB Hindi Second Language',
      hasSeparateEvsParts: false,
      hasTwoPartMaths9_10: false,
      hasTwoPartSci9_10: false,
      hasInter1A1BMaths: false,
      hasSeparateBotanyZoology11_12: false,
      mathsPart1Name9_10: 'GSEB Mathematics (Ganit)',
      mathsPart2Name9_10: 'Mathematics Practice',
      sciPart1Name9_10: 'GSEB Science & Technology (Vigyan)',
      sciPart2Name9_10: 'Science Lab Manual',
      commerceSplit: 'Organisation of Commerce & Management (BA)',
      guidePublisher: 'Navneet / Kumar Prakashan / Liberty Papers',
      boardStage9_10: 'SSC',
      boardStage11_12: 'HSC',
      entranceName: 'GUJCET',
    };
  }
  if (s === 'Karnataka') {
    return {
      regionalLang: 'Kannada',
      regionalSeriesNote: 'KTBS Savi Kannada / Siri Kannada / Tiligannada',
      englishSeriesPrimary: 'KTBS English Reader',
      englishSeriesHigh: 'KSEAB / KTBS English Textbook',
      englishSeriesSenior: 'Karnataka PUC Springs / Reflections English',
      hindiSeries: 'KTBS Hindi Vallari',
      hasSeparateEvsParts: false,
      hasTwoPartMaths9_10: true,
      hasTwoPartSci9_10: true,
      hasInter1A1BMaths: false,
      hasSeparateBotanyZoology11_12: false,
      mathsPart1Name9_10: 'KSEAB Mathematics Part 1',
      mathsPart2Name9_10: 'KSEAB Mathematics Part 2',
      sciPart1Name9_10: 'KSEAB Science Part 1',
      sciPart2Name9_10: 'KSEAB Science Part 2',
      commerceSplit: 'Business Studies (Karnataka PUC)',
      guidePublisher: 'Jeevith / Vikas / Oswaal Karnataka Guides',
      boardStage9_10: 'SSLC',
      boardStage11_12: 'PUC',
      entranceName: 'KCET',
    };
  }
  if (s === 'Kerala' || s === 'Lakshadweep') {
    return {
      regionalLang: 'Malayalam',
      regionalSeriesNote: 'SCERT Kerala Reader Malayalam',
      englishSeriesPrimary: 'SCERT Kerala Reader English',
      englishSeriesHigh: 'SCERT Kerala English Reader',
      englishSeriesSenior: 'DHSE SCERT Plus One / Plus Two English',
      hindiSeries: 'SCERT Kerala Hindi Reader',
      hasSeparateEvsParts: false,
      hasTwoPartMaths9_10: true,
      hasTwoPartSci9_10: true,
      hasInter1A1BMaths: false,
      hasSeparateBotanyZoology11_12: true,
      mathsPart1Name9_10: 'SCERT Kerala Mathematics Part 1',
      mathsPart2Name9_10: 'SCERT Kerala Mathematics Part 2',
      sciPart1Name9_10: 'SCERT Kerala Physics & Chemistry',
      sciPart2Name9_10: 'SCERT Kerala Biology',
      commerceSplit: 'Business Studies (DHSE Kerala)',
      guidePublisher: 'Labour India / SCERT Samagra Question Bank',
      boardStage9_10: 'SSLC',
      boardStage11_12: 'DHSE (+1/+2)',
      entranceName: 'KEAM',
    };
  }
  if (s === 'West Bengal') {
    return {
      regionalLang: 'Bengali',
      regionalSeriesNote: 'WBBSE Patabahar / Sahitya Mela / Sahitya Sanchayan',
      englishSeriesPrimary: 'WBBSE Butterfly / Blossoms English',
      englishSeriesHigh: 'WBBSE Bliss English',
      englishSeriesSenior: 'WBCHSE Mindscapes / Rapid Reader English',
      hindiSeries: 'Hindi / Sanskrit (2nd Language)',
      hasSeparateEvsParts: false,
      hasTwoPartMaths9_10: false,
      hasTwoPartSci9_10: true,
      hasInter1A1BMaths: false,
      hasSeparateBotanyZoology11_12: false,
      mathsPart1Name9_10: 'WBBSE Ganit Prakash',
      mathsPart2Name9_10: 'Ganit Prakash Practice',
      sciPart1Name9_10: 'Bhouto Bigyan (Physical Science)',
      sciPart2Name9_10: 'Jibon Bigyan (Life Science)',
      commerceSplit: 'Business Studies (WBCHSE)',
      guidePublisher: 'Ray & Martin / Chhaya Prakashani / ABTA Test Papers',
      boardStage9_10: 'Madhyamik',
      boardStage11_12: 'Uchcha Madhyamik',
      entranceName: 'WBJEE',
    };
  }
  if (s === 'Andhra Pradesh' || s === 'Telangana') {
    return {
      regionalLang: 'Telugu',
      regionalSeriesNote: 'SCERT Telugu Vachakam',
      englishSeriesPrimary: 'SCERT Blossoms / My English World',
      englishSeriesHigh: 'SCERT Our World Through English',
      englishSeriesSenior: 'Intermediate English Interactive Reader',
      hindiSeries: 'SCERT Hindi Textbook',
      hasSeparateEvsParts: false,
      hasTwoPartMaths9_10: false,
      hasTwoPartSci9_10: true,
      hasInter1A1BMaths: true,
      hasSeparateBotanyZoology11_12: true,
      mathsPart1Name9_10: 'SCERT Mathematics Textbook',
      mathsPart2Name9_10: 'Mathematics Workbook',
      sciPart1Name9_10: 'SCERT Physical Science (Physics & Chemistry)',
      sciPart2Name9_10: 'SCERT Biological Science',
      commerceSplit: 'Commerce (Telugu Akademi Intermediate)',
      guidePublisher: 'Telugu Akademi / Vikram / Falcon Question Banks',
      boardStage9_10: 'SSC',
      boardStage11_12: 'Intermediate (MPC/BiPC/CEC)',
      entranceName: 'EAPCET',
    };
  }
  if (s === 'Odisha') {
    return {
      regionalLang: 'Odia',
      regionalSeriesNote: 'OSEPA Sahitya Sindhu / Sahitya Dhara',
      englishSeriesPrimary: 'BSE Odisha English Reader',
      englishSeriesHigh: 'BSE Communicative English',
      englishSeriesSenior: 'CHSE Odisha Invitation to English',
      hindiSeries: 'BSE Odisha Hindi / Sanskrit',
      hasSeparateEvsParts: false,
      hasTwoPartMaths9_10: true,
      hasTwoPartSci9_10: true,
      hasInter1A1BMaths: false,
      hasSeparateBotanyZoology11_12: true,
      mathsPart1Name9_10: 'Madhyamika Bijaganita (Algebra)',
      mathsPart2Name9_10: 'Madhyamika Jyamiti (Geometry)',
      sciPart1Name9_10: 'Bhoutika Bigyan (Physical Science)',
      sciPart2Name9_10: 'Jiba Bigyan (Life Science)',
      commerceSplit: 'Business Studies & Management (CHSE Odisha)',
      guidePublisher: 'TBW / Kalyani / Odisha State Bureau',
      boardStage9_10: 'HSC (Matric)',
      boardStage11_12: '+2 CHSE',
      entranceName: 'OJEE',
    };
  }
  if (s === 'Punjab' || s === 'Chandigarh') {
    return {
      regionalLang: 'Punjabi',
      regionalSeriesNote: 'PSEB Punjabi Pustak / Sahit Mala / Vangi',
      englishSeriesPrimary: 'PSEB Rainbow English',
      englishSeriesHigh: 'PSEB English Main Course Book',
      englishSeriesSenior: 'PSEB A Panorama of Life / Rainbow of English',
      hindiSeries: 'PSEB Hindi Pustak',
      hasSeparateEvsParts: false,
      hasTwoPartMaths9_10: false,
      hasTwoPartSci9_10: false,
      hasInter1A1BMaths: false,
      hasSeparateBotanyZoology11_12: false,
      mathsPart1Name9_10: 'PSEB Mathematics (Ganit)',
      mathsPart2Name9_10: 'Maths Exemplar',
      sciPart1Name9_10: 'PSEB Science (Vigyan)',
      sciPart2Name9_10: 'Science Lab Manual',
      commerceSplit: 'Business Studies (PSEB)',
      guidePublisher: 'MBD / Sharda / Unimax Punjab Guides',
      boardStage9_10: 'Matric',
      boardStage11_12: 'Senior Secondary (10+2)',
      entranceName: 'State CET / JEE',
    };
  }
  if (s === 'Assam') {
    return {
      regionalLang: 'Assamese / Bodo',
      regionalSeriesNote: 'SCERT / SEBA Sahitya Sobha / Ankuran',
      englishSeriesPrimary: 'SCERT Beginners English',
      englishSeriesHigh: 'SEBA Sunbeams / Beehive English',
      englishSeriesSenior: 'AHSEC Hornbill / Flamingo',
      hindiSeries: 'SEBA Amber / Hindi MIL',
      hasSeparateEvsParts: false,
      hasTwoPartMaths9_10: false,
      hasTwoPartSci9_10: false,
      hasInter1A1BMaths: false,
      hasSeparateBotanyZoology11_12: false,
      mathsPart1Name9_10: 'SEBA General Mathematics',
      mathsPart2Name9_10: 'SEBA Advanced Mathematics (Elective)',
      sciPart1Name9_10: 'SEBA General Science',
      sciPart2Name9_10: 'Science Practical',
      commerceSplit: 'Business Studies (AHSEC)',
      guidePublisher: 'SEBA / AHSEC Question Bank',
      boardStage9_10: 'HSLC',
      boardStage11_12: 'HS (AHSEC)',
      entranceName: 'CEE Assam',
    };
  }
  const isBihar = s === 'Bihar';
  const isUp = s === 'Uttar Pradesh';
  return {
    regionalLang: isBihar || isUp ? 'Sanskrit / Urdu' : 'Sanskrit / Regional Language',
    regionalSeriesNote: isBihar
      ? 'BSEB BSTBPC Piyusham (Sanskrit) / Urdu'
      : isUp
      ? 'UPMSP Sanskrit / Urdu Reader'
      : `${s} Regional Language Textbook`,
    englishSeriesPrimary: isUp
      ? 'SCERT UP Petals / Spring / Rainbow English'
      : isBihar
      ? 'BSTBPC Radiance / Blossom English'
      : 'State SCERT / NCERT English Reader',
    englishSeriesHigh: isUp || s === 'Rajasthan' || s === 'Madhya Pradesh'
      ? 'State-NCERT Beehive / First Flight + Footprints'
      : 'Panorama / State Board English Reader',
    englishSeriesSenior: 'State-NCERT Hornbill / Flamingo',
    hindiSeries: isUp
      ? 'UPMSP Hindi (Kalrav / Manjari / Hindi Gadya-Padya)'
      : isBihar
      ? 'BSTBPC Kisalaya / Godhuli + Varnika'
      : 'State SCERT / NCERT Hindi',
    hasSeparateEvsParts: false,
    hasTwoPartMaths9_10: false,
    hasTwoPartSci9_10: false,
    hasInter1A1BMaths: false,
    hasSeparateBotanyZoology11_12: false,
    mathsPart1Name9_10: `${s} Board Mathematics (Ganit)`,
    mathsPart2Name9_10: 'Mathematics Practice',
    sciPart1Name9_10: `${s} Board Science (Vigyan)`,
    sciPart2Name9_10: 'Science Lab Manual',
    commerceSplit: 'Business Studies (Vyavsayik Adhyayan)',
    guidePublisher: isUp
      ? 'Vidya Question Bank / Rajeev Prakashan / Avatar'
      : isBihar
      ? 'Bharati Bhawan / Brilliant / Target'
      : 'Sanjeev / Deepak / Arihant State Board Question Bank',
    boardStage9_10: isUp ? 'High School' : isBihar ? 'Matric' : 'Secondary Board',
    boardStage11_12: isUp || isBihar ? 'Intermediate' : 'Senior Secondary',
    entranceName: 'State CET / CUET / JEE',
  };
}

function buildStateSet(std: string, stateName?: string): BookBlueprint[] {
  const details = getStateBoardDetails(stateName || 'Maharashtra');
  const prof = getStateCatalogProfile(details.state);
  const pub = details.textbookPublisher;
  const code = details.shortCode;
  const n = stdNum(std);

  if (n <= 5) {
    const evsBooks: BookBlueprint[] = prof.hasSeparateEvsParts && n >= 3
      ? [
          { subject: 'Environmental Studies (Science)', partLabel: 'Part 1', title: `${code} Std ${n} Environmental Studies — Part 1 (Science & Nature)`, publisher: pub, notes: `Separate EVS Part 1 textbook (Science, Water, Food, Health & Space).` },
          { subject: 'Environmental Studies (History)', partLabel: 'Part 2', title: `${code} Std ${n} Environmental Studies — Part 2 (History & Heritage)`, publisher: pub, notes: `Separate EVS Part 2 textbook (Regional History, Shivaji Maharaj / Ancient India).` },
        ]
      : [
          { subject: 'Environmental Studies (EVS)', title: `${code} Std ${n} Environmental Studies Textbook`, publisher: pub, notes: `Official ${details.state} Std ${n} EVS coursebook.` },
        ];

    return [
      { subject: 'English', title: `${code} Std ${n} ${prof.englishSeriesPrimary}`, publisher: pub, notes: `Official ${details.state} Std ${n} English textbook.` },
      { subject: 'Mathematics', title: `${code} Std ${n} Mathematics Textbook`, publisher: pub, notes: `${details.state} Std ${n} arithmetic, numbers, shapes & word problems.` },
      { subject: prof.regionalLang, title: `${code} Std ${n} ${prof.regionalLang} (${prof.regionalSeriesNote})`, publisher: pub, notes: `Prescribed first/regional language textbook for ${details.state}.` },
      { subject: 'Hindi', title: `${code} Std ${n} ${prof.hindiSeries}`, publisher: pub, notes: `Separate Hindi reader & grammar textbook.` },
      ...evsBooks,
      { subject: 'Digest & Scholarship Workbook', title: `${prof.guidePublisher} Std ${n} Digest & Scholarship Guide`, publisher: prof.guidePublisher, category: 'Workbook & Exemplar', notes: `Chapter Q&A solutions & Std ${n} scholarship practice.` },
    ];
  }

  if (n >= 6 && n <= 8) {
    return [
      { subject: 'Mathematics', title: `${code} Std ${n} Mathematics Textbook`, publisher: pub, notes: `Official ${details.state} Std ${n} Mathematics textbook.` },
      { subject: 'General Science', title: `${code} Std ${n} General Science Textbook`, publisher: pub, notes: `Separate ${details.state} General Science textbook.` },
      { subject: 'History & Civics', title: `${code} Std ${n} History & Civics Textbook`, publisher: pub, notes: `Separate History & Civics textbook.` },
      { subject: 'Geography', title: `${code} Std ${n} Geography Textbook`, publisher: pub, notes: `Separate Geography textbook with maps.` },
      { subject: 'English', title: `${code} Std ${n} English (${prof.englishSeriesHigh})`, publisher: pub, notes: `Separate English literature & grammar textbook.` },
      { subject: 'Hindi', title: `${code} Std ${n} ${prof.hindiSeries}`, publisher: pub, notes: `Separate Hindi textbook.` },
      { subject: prof.regionalLang, title: `${code} Std ${n} ${prof.regionalLang} (${prof.regionalSeriesNote})`, publisher: pub, notes: `Separate regional / third language textbook.` },
      { subject: 'Digest & NMMS Guide', title: `${prof.guidePublisher} Std ${n} Digest + NMMS Scholarship Guide`, publisher: prof.guidePublisher, category: 'Reference & PYQ', notes: `Full solved textual Q&A + state NMMS mental ability.` },
    ];
  }

  if (n === 9 || n === 10) {
    const mathBooks: BookBlueprint[] = prof.hasTwoPartMaths9_10
      ? [
          {
            subject: 'Mathematics (Algebra)',
            partLabel: 'Part 1',
            title: `${code} Std ${n} (${prof.boardStage9_10}) ${prof.mathsPart1Name9_10}`,
            publisher: pub,
            chaptersKey: `state_${n}_alg`,
            notes: `Separate Part 1 (Algebra) textbook with all Part 1 chapters.`,
          },
          {
            subject: 'Mathematics (Geometry)',
            partLabel: 'Part 2',
            title: `${code} Std ${n} (${prof.boardStage9_10}) ${prof.mathsPart2Name9_10}`,
            publisher: pub,
            chaptersKey: `state_${n}_geo`,
            notes: `Separate Part 2 (Geometry) textbook with all Part 2 theorems & chapters.`,
          },
        ]
      : [
          {
            subject: 'Mathematics',
            title: `${code} Std ${n} (${prof.boardStage9_10}) ${prof.mathsPart1Name9_10}`,
            publisher: pub,
            chaptersKey: `cbse_${n}_math`,
            notes: `Complete ${details.state} Class ${n} Mathematics textbook.`,
          },
        ];

    const sciBooks: BookBlueprint[] = prof.hasTwoPartSci9_10
      ? [
          {
            subject: 'Science & Technology',
            partLabel: 'Part 1',
            title: `${code} Std ${n} (${prof.boardStage9_10}) ${prof.sciPart1Name9_10}`,
            publisher: pub,
            chaptersKey: n === 10 ? 'state_10_sci_1' : undefined,
            notes: `Separate Part 1 (Physics & Chemistry) textbook with all 10 chapters.`,
          },
          {
            subject: 'Science & Technology',
            partLabel: 'Part 2',
            title: `${code} Std ${n} (${prof.boardStage9_10}) ${prof.sciPart2Name9_10}`,
            publisher: pub,
            chaptersKey: n === 10 ? 'state_10_sci_2' : undefined,
            notes: `Separate Part 2 (Biology & Environment) textbook with all 10 chapters.`,
          },
        ]
      : [
          {
            subject: 'Science & Technology',
            title: `${code} Std ${n} (${prof.boardStage9_10}) ${prof.sciPart1Name9_10}`,
            publisher: pub,
            chaptersKey: `cbse_${n}_sci`,
            notes: `Complete ${details.state} Class ${n} Science textbook.`,
          },
        ];

    return [
      ...mathBooks,
      ...sciBooks,
      { subject: 'History & Political Science', title: `${code} Std ${n} History & Political Science`, publisher: pub, notes: `Separate History & Civics board textbook.` },
      { subject: 'Geography', title: `${code} Std ${n} Geography & Map Work`, publisher: pub, notes: `Separate Geography textbook.` },
      { subject: 'English', title: `${code} Std ${n} ${prof.englishSeriesHigh}`, publisher: pub, notes: `Separate English textbook.` },
      { subject: 'Hindi', title: `${code} Std ${n} ${prof.hindiSeries}`, publisher: pub, notes: `Separate Hindi textbook.` },
      { subject: prof.regionalLang, title: `${code} Std ${n} ${prof.regionalLang} (${prof.regionalSeriesNote})`, publisher: pub, notes: `Separate regional language textbook.` },
      { subject: 'Board Digest & Question Bank', title: `${prof.guidePublisher} Class ${n} ${prof.boardStage9_10} Solved Papers`, publisher: prof.guidePublisher, category: 'Reference & PYQ', notes: `Past 10 years ${details.state} board papers & model sets.` },
    ];
  }

  if (n === 11 || n === 12) {
    const mathBooks11_12: BookBlueprint[] = prof.hasInter1A1BMaths
      ? [
          { subject: 'Mathematics', partLabel: `Paper ${n === 11 ? '1A' : '2A'}`, title: `${code} Inter ${n === 11 ? '1st' : '2nd'} Year Maths ${n === 11 ? '1A' : '2A'} (Telugu Akademi)`, publisher: pub, streamTag: 'Science', chaptersKey: `state_${n}_math_1`, notes: `Separate ${n === 11 ? '1A' : '2A'} Algebra, Vectors / Complex & Probability textbook.` },
          { subject: 'Mathematics', partLabel: `Paper ${n === 11 ? '1B' : '2B'}`, title: `${code} Inter ${n === 11 ? '1st' : '2nd'} Year Maths ${n === 11 ? '1B' : '2B'} (Telugu Akademi)`, publisher: pub, streamTag: 'Science', chaptersKey: `state_${n}_math_2`, notes: `Separate ${n === 11 ? '1B' : '2B'} Coordinate Geometry & Calculus textbook.` },
        ]
      : [
          { subject: 'Mathematics & Statistics', partLabel: 'Part 1', title: `${code} Std ${n} Mathematics & Statistics — Part 1`, publisher: pub, streamTag: 'Science', chaptersKey: `state_${n}_math_1`, notes: `Separate Part 1 Mathematics textbook with all Part 1 chapters.` },
          { subject: 'Mathematics & Statistics', partLabel: 'Part 2', title: `${code} Std ${n} Mathematics & Statistics — Part 2`, publisher: pub, streamTag: 'Science', chaptersKey: `state_${n}_math_2`, notes: `Separate Part 2 Mathematics textbook with all Part 2 chapters.` },
        ];

    const bioBooks11_12: BookBlueprint[] = prof.hasSeparateBotanyZoology11_12
      ? [
          { subject: 'Botany (Bio-Botany)', partLabel: 'Vol 1', title: `${code} Std ${n} Botany Textbook`, publisher: pub, streamTag: 'Science', notes: 'Separate Botany (Plant Kingdom, Physiology & Biotechnology) volume.' },
          { subject: 'Zoology (Bio-Zoology)', partLabel: 'Vol 2', title: `${code} Std ${n} Zoology Textbook`, publisher: pub, streamTag: 'Science', notes: 'Separate Zoology (Human Physiology, Genetics & Evolution) volume.' },
        ]
      : [
          { subject: 'Biology', title: `${code} Std ${n} Biology Textbook`, publisher: pub, streamTag: 'Science', chaptersKey: n === 12 ? 'state_12_bio_full' : 'cbse_11_bio', notes: `Complete 15-chapter Biology textbook (${prof.entranceName} / NEET aligned).` },
        ];

    return [
      { subject: 'Physics', title: `${code} Std ${n} (${prof.boardStage11_12}) Physics Textbook`, publisher: pub, streamTag: 'Science', chaptersKey: n === 12 ? 'state_12_phy_full' : 'cbse_11_phy_1', notes: `${details.state} ${prof.boardStage11_12} Physics complete 16-chapter textbook.` },
      { subject: 'Chemistry', title: `${code} Std ${n} (${prof.boardStage11_12}) Chemistry Textbook`, publisher: pub, streamTag: 'Science', chaptersKey: n === 12 ? 'state_12_chem_full' : 'cbse_11_chem_1', notes: `${details.state} ${prof.boardStage11_12} Chemistry complete 16-chapter textbook.` },
      ...mathBooks11_12,
      ...bioBooks11_12,
      { subject: 'Computer Science / IT', title: `${code} Std ${n} Information Technology (IT) / Computer Science`, publisher: pub, streamTag: 'CS/AI', notes: 'Separate IT / Computer Science textbook.' },
      { subject: 'Accountancy (BK)', title: `${code} Std ${n} Book-Keeping & Accountancy`, publisher: pub, streamTag: 'Commerce', notes: 'Separate Accountancy textbook.' },
      { subject: 'Economics', title: `${code} Std ${n} Economics Textbook`, publisher: pub, streamTag: 'Commerce', notes: 'Separate Economics textbook.' },
      { subject: 'Business Studies / OCM', title: `${code} Std ${n} ${prof.commerceSplit}`, publisher: pub, streamTag: 'Commerce', notes: 'Separate Business Studies / OCM textbook.' },
      { subject: 'Secretarial Practice (SP)', title: `${code} Std ${n} Secretarial Practice (SP)`, publisher: pub, streamTag: 'Commerce', notes: 'Separate Corporate Finance & Secretarial Practice textbook.' },
      { subject: 'History', title: `${code} Std ${n} History (${prof.boardStage11_12} Arts)`, publisher: pub, streamTag: 'Arts', notes: 'Separate History textbook.' },
      { subject: 'Political Science', title: `${code} Std ${n} Political Science (${prof.boardStage11_12} Arts)`, publisher: pub, streamTag: 'Arts', notes: 'Separate Political Science textbook.' },
      { subject: 'Geography', title: `${code} Std ${n} Geography (${prof.boardStage11_12} Arts)`, publisher: pub, streamTag: 'Arts', notes: 'Separate Geography textbook.' },
      { subject: 'English', title: `${code} Std ${n} ${prof.englishSeriesSenior}`, publisher: pub, streamTag: 'All', notes: 'Compulsory board English textbook.' },
      { subject: prof.regionalLang, title: `${code} Std ${n} ${prof.regionalLang} / Hindi`, publisher: pub, streamTag: 'All', notes: 'Compulsory second language textbook.' },
      { subject: 'Board PYQs & State CET Guide', title: `${prof.guidePublisher} Class ${n} Solved Papers + ${prof.entranceName}`, publisher: prof.guidePublisher, category: 'Reference & PYQ', streamTag: 'All', notes: `Last 10 years ${details.state} board papers + ${prof.entranceName} prep.` },
    ];
  }

  return buildUniversitySet(std);
}

function buildNiosSet(std: string): BookBlueprint[] {
  const n = stdNum(std);
  if (n <= 8) {
    const level = n <= 3 ? 'OBE Level A (Class 1–3)' : n <= 5 ? 'OBE Level B (Class 4–5)' : 'OBE Level C (Class 6–8)';
    return [
      { subject: 'English', title: `NIOS ${level} English Module`, publisher: 'NIOS', notes: 'Self-paced English literacy booklet.' },
      { subject: 'Hindi', title: `NIOS ${level} Hindi Module`, publisher: 'NIOS', notes: 'Self-paced Hindi reading & grammar.' },
      { subject: 'Mathematics', title: `NIOS ${level} Basic Mathematics Book`, publisher: 'NIOS', notes: 'Arithmetic, geometry & daily maths.' },
      { subject: 'Science & EVS', title: `NIOS ${level} Environmental Science Module`, publisher: 'NIOS', notes: 'Activity-based science & nature.' },
      { subject: 'Social Environment', title: `NIOS ${level} Social Studies Module`, publisher: 'NIOS', notes: 'Indian heritage, civics & geography.' },
    ];
  }
  if (n === 9 || n === 10) {
    return [
      { subject: 'English (202)', partLabel: 'Book 1', title: 'NIOS Secondary English (Code 202) — Book 1', publisher: 'NIOS', notes: 'Chapters 1–14: Prose, Poetry & Comprehension.' },
      { subject: 'English (202)', partLabel: 'Book 2', title: 'NIOS Secondary English (Code 202) — Book 2', publisher: 'NIOS', notes: 'Chapters 15–27: ESP, Functional Grammar & Writing.' },
      { subject: 'Hindi (201)', title: 'NIOS Secondary Hindi (Code 201) Book 1 & 2', publisher: 'NIOS', notes: 'Core Hindi prose, poetry & vyakaran.' },
      { subject: 'Mathematics (211)', partLabel: 'Book 1', title: 'NIOS Secondary Mathematics (211) — Book 1', publisher: 'NIOS', notes: 'Number Systems, Exponents, Polynomials & Geometry.' },
      { subject: 'Mathematics (211)', partLabel: 'Book 2', title: 'NIOS Secondary Mathematics (211) — Book 2', publisher: 'NIOS', notes: 'Circles, Mensuration, Trigonometry, Statistics & Probability.' },
      { subject: 'Science & Technology (212)', partLabel: 'Book 1', title: 'NIOS Secondary Science (212) — Book 1', publisher: 'NIOS', notes: 'Measurement, Force, Motion, Energy & Atomic Structure.' },
      { subject: 'Science & Technology (212)', partLabel: 'Book 2', title: 'NIOS Secondary Science (212) — Book 2', publisher: 'NIOS', notes: 'Electricity, Light, Cell Biology, Life Processes & Environment.' },
      { subject: 'Social Science (213)', title: 'NIOS Secondary Social Science (213) Book 1 & 2', publisher: 'NIOS', notes: 'History, Geography, Indian Polity & Economics.' },
      { subject: 'Data Entry Operations (229)', title: 'NIOS Secondary Data Entry Operations (229)', publisher: 'NIOS', category: 'Workbook & Exemplar', notes: 'Word, Excel, PowerPoint & TMA assignment prep.' },
    ];
  }
  if (n === 11 || n === 12) {
    return [
      { subject: 'English (302)', title: 'NIOS Senior Secondary English (Code 302) Books 1 & 2', publisher: 'NIOS', streamTag: 'All', notes: 'Reading, ESP Reception/Office & Writing.' },
      { subject: 'Physics (312)', partLabel: 'Book 1', title: 'NIOS Sr. Secondary Physics (312) — Book 1', publisher: 'NIOS', streamTag: 'Science', chaptersKey: 'cbse_11_phy_1', notes: 'Mechanics, Properties of Matter, Heat & Thermodynamics.' },
      { subject: 'Physics (312)', partLabel: 'Book 2', title: 'NIOS Sr. Secondary Physics (312) — Book 2', publisher: 'NIOS', streamTag: 'Science', chaptersKey: 'cbse_12_phy_1', notes: 'Electricity, Magnetism, Optics, Atoms & Semiconductors.' },
      { subject: 'Chemistry (313)', partLabel: 'Book 1', title: 'NIOS Sr. Secondary Chemistry (313) — Book 1', publisher: 'NIOS', streamTag: 'Science', chaptersKey: 'cbse_11_chem_1', notes: 'Atoms, Bonding, States, Thermodynamics & Equilibrium.' },
      { subject: 'Chemistry (313)', partLabel: 'Book 2', title: 'NIOS Sr. Secondary Chemistry (313) — Book 2', publisher: 'NIOS', streamTag: 'Science', chaptersKey: 'cbse_12_chem_2', notes: 'Electrochemistry, Inorganic Blocks, Organic & Biomolecules.' },
      { subject: 'Mathematics (311)', partLabel: 'Book 1', title: 'NIOS Sr. Secondary Mathematics (311) — Book 1', publisher: 'NIOS', streamTag: 'Science', chaptersKey: 'cbse_12_math_1', notes: 'Sets, Trigonometry, Matrices, Conics & Sequences.' },
      { subject: 'Mathematics (311)', partLabel: 'Book 2', title: 'NIOS Sr. Secondary Mathematics (311) — Book 2', publisher: 'NIOS', streamTag: 'Science', chaptersKey: 'cbse_12_math_2', notes: 'Calculus, Differential Equations, Vectors, 3D & Probability.' },
      { subject: 'Biology (314)', title: 'NIOS Sr. Secondary Biology (314) Book 1 & 2', publisher: 'NIOS', streamTag: 'Science', chaptersKey: 'cbse_12_bio', notes: 'Diversity, Cell Biology, Physiology, Genetics & Ecology.' },
      { subject: 'Accountancy (320)', title: 'NIOS Sr. Secondary Accountancy (320)', publisher: 'NIOS', streamTag: 'Commerce', notes: 'Financial, Partnership & Company Accounts.' },
      { subject: 'Business Studies (319)', title: 'NIOS Sr. Secondary Business Studies (319)', publisher: 'NIOS', streamTag: 'Commerce', notes: 'Business organizations, management & marketing.' },
      { subject: 'Economics (318)', title: 'NIOS Sr. Secondary Economics (318)', publisher: 'NIOS', streamTag: 'Commerce', notes: 'Statistics, Micro/Macroeconomics & Indian Economy.' },
      { subject: 'Computer Science (330)', title: 'NIOS Sr. Secondary Computer Science (330)', publisher: 'NIOS', streamTag: 'CS/AI', notes: 'C++/Python programming, OOP, DBMS & Networking.' },
      { subject: 'History & Pol Science (315 / 317)', title: 'NIOS Sr. Secondary History (315) & Pol Science (317)', publisher: 'NIOS', streamTag: 'Arts', notes: 'Humanities On-Demand & Public Exam modules.' },
    ];
  }
  return buildUniversitySet(std);
}

function buildIbSet(std: string): BookBlueprint[] {
  const n = stdNum(std);
  if (n <= 5) {
    return [
      { subject: 'IB PYP English', title: `Oxford International Primary English Book ${n}`, publisher: 'Oxford University Press', notes: 'Inquiry-led reading & writing.' },
      { subject: 'IB PYP Mathematics', title: `Oxford International Primary Maths Book ${n}`, publisher: 'Oxford University Press', notes: 'Conceptual math inquiry & number sense.' },
      { subject: 'IB PYP Science', title: `Oxford International Primary Science Book ${n}`, publisher: 'Oxford University Press', notes: 'Transdisciplinary Units of Inquiry (UOI).' },
      { subject: 'IB PYP World Language', title: `IB PYP Language Acquisition Workbook ${n}`, publisher: 'Hodder / Collins', notes: 'Second-language communication.' },
    ];
  }
  if (n >= 6 && n <= 10) {
    const mypYr = n - 5;
    return [
      { subject: 'IB MYP Mathematics', title: `Oxford IB MYP Mathematics Year ${mypYr} (Standard & Extended)`, publisher: 'Oxford / Haese', notes: 'Criterion A–D concept-driven maths.' },
      { subject: 'IB MYP Physics', title: `Hodder IB MYP Physics by Concept (Year ${mypYr})`, publisher: 'Hodder Education', notes: 'Separate Physics inquiry text.' },
      { subject: 'IB MYP Chemistry', title: `Hodder IB MYP Chemistry by Concept (Year ${mypYr})`, publisher: 'Hodder Education', notes: 'Separate Chemistry inquiry text.' },
      { subject: 'IB MYP Biology', title: `Hodder IB MYP Biology by Concept (Year ${mypYr})`, publisher: 'Hodder Education', notes: 'Separate Biology inquiry text.' },
      { subject: 'IB MYP Language & Literature', title: `Hodder IB MYP English Language & Literature Year ${mypYr}`, publisher: 'Hodder Education', notes: 'Global contexts & literary analysis.' },
      { subject: 'IB MYP Individuals & Societies', title: `Hodder IB MYP Individuals & Societies Year ${mypYr}`, publisher: 'Hodder Education', notes: 'History, geography & global politics.' },
    ];
  }
  if (n === 11 || n === 12) {
    return [
      { subject: 'Mathematics AA (HL & SL)', partLabel: 'Analysis', title: 'Haese / Oxford IB DP Mathematics: Analysis & Approaches (AA)', publisher: 'Haese & Harris / Oxford', streamTag: 'Science', notes: 'Pure algebra, functions, calculus & proof (HL/SL).' },
      { subject: 'Mathematics AI (HL & SL)', partLabel: 'Applications', title: 'Oxford IB DP Mathematics: Applications & Interpretation (AI)', publisher: 'Oxford University Press', streamTag: 'Commerce', notes: 'Modeling, statistics, Voronoi & GDC workflows.' },
      { subject: 'Physics (HL & SL)', title: 'Tsokos Cambridge IB Diploma Physics', publisher: 'Cambridge University Press', streamTag: 'Science', notes: 'Themes A–E: Space/Time, Particles, Waves, Fields & Nuclear.' },
      { subject: 'Chemistry (HL & SL)', title: 'Oxford IB Diploma Chemistry (Bylikin & Horner)', publisher: 'Oxford University Press', streamTag: 'Science', notes: 'Structure 1–3 & Reactivity 1–3 complete syllabus.' },
      { subject: 'Biology (HL & SL)', title: 'Oxford IB Diploma Biology (Allott & Mindorff)', publisher: 'Oxford University Press', streamTag: 'Science', notes: 'Molecules, Cells, Organisms & Ecosystems.' },
      { subject: 'Economics (HL & SL)', title: 'Cambridge IB Diploma Economics (Ellie Tragakes)', publisher: 'Cambridge University Press', streamTag: 'Commerce', notes: 'Micro, Macro & Global Economy + IA commentaries.' },
      { subject: 'Business Management', title: 'IB Business Management (Paul Hoang)', publisher: 'IBID Press', streamTag: 'Commerce', notes: 'HR, Finance, Marketing & Operations case studies.' },
      { subject: 'English A & History', title: 'Cambridge IB English A + Oxford IB History Authoritarian States', publisher: 'Cambridge / Oxford', streamTag: 'Arts', notes: 'HL Essay, Paper 1 & Paper 2 analysis.' },
      { subject: 'TOK & Extended Essay', title: 'Oxford Theory of Knowledge (TOK) + IB Extended Essay Guide', publisher: 'Oxford University Press', category: 'Reference & PYQ', streamTag: 'All', notes: 'TOK Exhibition, Essay & 4,000-word EE rubrics.' },
    ];
  }
  return buildUniversitySet(std);
}

function buildIgcseSet(std: string): BookBlueprint[] {
  const n = stdNum(std);
  if (n <= 6) {
    return [
      { subject: 'English', title: `Cambridge Primary English Learner's Book Stage ${n}`, publisher: 'Cambridge University Press', notes: 'Cambridge Primary reading & grammar.' },
      { subject: 'Mathematics', title: `Cambridge Primary Mathematics Learner's Book Stage ${n}`, publisher: 'Cambridge University Press', notes: 'Thinking & Working Mathematically.' },
      { subject: 'Science', title: `Cambridge Primary Science Learner's Book Stage ${n}`, publisher: 'Cambridge University Press', notes: 'Scientific enquiry, materials & forces.' },
      { subject: 'Computing', title: `Cambridge Primary Computing Learner's Book Stage ${n}`, publisher: 'Hodder Education', notes: 'Digital literacy & algorithms.' },
    ];
  }
  if (n === 7 || n === 8) {
    return [
      { subject: 'English', title: `Cambridge Lower Secondary English Stage ${n}`, publisher: 'Cambridge University Press', notes: 'Cambridge Checkpoint English prep.' },
      { subject: 'Mathematics', title: `Cambridge Lower Secondary Mathematics Stage ${n}`, publisher: 'Cambridge University Press', notes: 'Algebra, geometry & Checkpoint mastery.' },
      { subject: 'Science', title: `Cambridge Lower Secondary Science Stage ${n}`, publisher: 'Cambridge University Press', notes: 'Biology, Chemistry, Physics & Earth/Space.' },
      { subject: 'Computing', title: `Cambridge Lower Secondary Computing Stage ${n}`, publisher: 'Hodder Education', notes: 'Python programming, binary & logic.' },
    ];
  }
  if (n === 9 || n === 10) {
    return [
      { subject: 'Mathematics (0580)', title: 'Cambridge IGCSE Mathematics Core & Extended (Karen Morrison)', publisher: 'Cambridge University Press', notes: 'Full 0580 Core & Extended Papers 2 & 4.' },
      { subject: 'Additional Mathematics (0606)', title: 'Cambridge IGCSE & O Level Additional Mathematics (Sue Pemberton)', publisher: 'Cambridge University Press', category: 'Workbook & Exemplar', notes: 'Logarithms, calculus, vectors & trigonometry bridge.' },
      { subject: 'Physics (0625)', title: 'Cambridge IGCSE Physics Coursebook (David Sang)', publisher: 'Cambridge University Press', notes: 'Papers 2, 4 & 6 Alternative to Practical.' },
      { subject: 'Chemistry (0620)', title: 'Cambridge IGCSE Chemistry Coursebook (Richard Harwood)', publisher: 'Cambridge University Press', notes: 'Stoichiometry, electrolysis, energetics & organic.' },
      { subject: 'Biology (0610)', title: 'Cambridge IGCSE Biology Coursebook (Mary Jones)', publisher: 'Cambridge University Press', notes: 'Enzymes, genetics, respiration & ecology.' },
      { subject: 'First Language English (0500)', title: 'Cambridge IGCSE First Language English (Marian Cox)', publisher: 'Cambridge University Press', notes: 'Directed writing, summary & descriptive essays.' },
      { subject: 'Computer Science (0478)', title: 'Hodder Cambridge IGCSE Computer Science (Watson & Williams)', publisher: 'Hodder Education', notes: 'Binary, pseudocode, Python & SQL.' },
      { subject: 'Economics (0455)', title: 'Cambridge IGCSE & O Level Economics (Susan Grant)', publisher: 'Cambridge University Press', notes: 'Separate IGCSE Economics coursebook.' },
      { subject: 'Accounting (0452)', title: 'Cambridge IGCSE & O Level Accounting (Catherine Coucom)', publisher: 'Cambridge University Press', notes: 'Separate IGCSE Accounting coursebook.' },
      { subject: 'IGCSE Topical Past Papers', title: 'IGCSE Topical Past Papers & Mark Schemes (Papers 2, 4, 6)', publisher: 'Cambridge Assessment', category: 'Reference & PYQ', notes: 'Classified recent past exam papers.' },
    ];
  }
  if (n === 11 || n === 12) {
    return [
      { subject: 'Mathematics (9709) — Pure 1–3', partLabel: 'Pure Math', title: 'Cambridge AS & A Level Pure Mathematics 1, 2 & 3 (Sue Pemberton)', publisher: 'Cambridge University Press', streamTag: 'Science', notes: 'Separate Pure Mathematics volumes.' },
      { subject: 'Mathematics (9709) — Stats & Mech', partLabel: 'Applied', title: 'Cambridge AS & A Level Probability/Statistics & Mechanics', publisher: 'Cambridge University Press', streamTag: 'Science', notes: 'Separate Statistics 1/2 & Mechanics volumes.' },
      { subject: 'Physics (9702)', title: 'Cambridge International AS & A Level Physics (Sang & Jones)', publisher: 'Cambridge University Press', streamTag: 'Science', notes: 'Full 9702 AS & A2 theory + Paper 5 planning.' },
      { subject: 'Chemistry (9701)', title: 'Cambridge International AS & A Level Chemistry (Lawrie Ryan)', publisher: 'Cambridge University Press', streamTag: 'Science', notes: 'Separate AS & A2 Chemistry coursebook.' },
      { subject: 'Biology (9700)', title: 'Cambridge International AS & A Level Biology (Mary Jones)', publisher: 'Cambridge University Press', streamTag: 'Science', notes: 'Separate AS & A2 Biology coursebook.' },
      { subject: 'Computer Science (9618)', title: 'Cambridge AS & A Level Computer Science (Sylvia Langfield)', publisher: 'Cambridge University Press', streamTag: 'CS/AI', notes: 'Papers 1–4 theory, algorithms, recursion & OOP.' },
      { subject: 'Economics (9708)', title: 'Cambridge AS & A Level Economics (Colin Bamford)', publisher: 'Cambridge University Press', streamTag: 'Commerce', notes: 'Separate A-Level Economics coursebook.' },
      { subject: 'Accounting (9706) & Business (9609)', title: 'Cambridge AS & A Level Business & Accounting Coursebooks', publisher: 'Cambridge University Press', streamTag: 'Commerce', notes: 'Financial reporting, costing & business strategy.' },
    ];
  }
  return buildUniversitySet(std);
}

function buildUkGcseSet(std: string): BookBlueprint[] {
  const n = stdNum(std);
  if (n <= 5) {
    return [
      { subject: 'English (KS1/KS2)', title: `CGP KS1/KS2 English Comprehension & Grammar Year ${n}`, publisher: 'CGP / Collins', notes: 'UK SATs literacy & punctuation.' },
      { subject: 'Mathematics (KS1/KS2)', title: `White Rose Maths / CGP KS1-KS2 Maths Year ${n}`, publisher: 'White Rose / CGP', notes: 'Mastery arithmetic & reasoning.' },
      { subject: 'Science (KS1/KS2)', title: `CGP KS1/KS2 Science Study Book Year ${n}`, publisher: 'CGP', notes: 'Forces, habitats, light & states of matter.' },
    ];
  }
  if (n >= 6 && n <= 8) {
    return [
      { subject: 'Mathematics (KS3)', title: `CGP KS3 Maths Complete Revision & Practice Year ${n + 1}`, publisher: 'CGP', notes: 'Algebra, ratio, geometry & probability.' },
      { subject: 'Science (KS3)', title: 'Activate / CGP KS3 Science Student Book', publisher: 'Oxford / CGP', notes: 'Biology, Chemistry & Physics KS3 foundations.' },
      { subject: 'English & Humanities (KS3)', title: 'CGP KS3 English, History & Geography Study Guides', publisher: 'CGP', notes: 'Shakespeare intro & analytical writing.' },
    ];
  }
  if (n === 9 || n === 10) {
    return [
      { subject: 'GCSE Mathematics (Higher)', title: 'Pearson Edexcel GCSE (9-1) Mathematics Higher Student Book', publisher: 'Pearson / CGP', notes: 'Full GCSE Grades 4–9 syllabus.' },
      { subject: 'GCSE Biology (9-1)', title: 'AQA GCSE Biology Student Book + CGP Revision Guide', publisher: 'Oxford / CGP', notes: 'Separate GCSE Biology Triple Science text.' },
      { subject: 'GCSE Chemistry (9-1)', title: 'AQA GCSE Chemistry Student Book + CGP Revision Guide', publisher: 'Oxford / CGP', notes: 'Separate GCSE Chemistry Triple Science text.' },
      { subject: 'GCSE Physics (9-1)', title: 'AQA GCSE Physics Student Book + CGP Revision Guide', publisher: 'Oxford / CGP', notes: 'Separate GCSE Physics Triple Science text.' },
      { subject: 'GCSE English Lit & Language', title: 'AQA GCSE English Language + Macbeth & An Inspector Calls', publisher: 'CGP / York Notes', notes: 'Paper 1 & Paper 2 texts.' },
      { subject: 'GCSE Computer Science (J277)', title: 'OCR GCSE Computer Science (PG Online / CGP)', publisher: 'PG Online', notes: 'Architecture, Python algorithms, SQL & networking.' },
    ];
  }
  if (n === 11 || n === 12) {
    return [
      { subject: 'A-Level Mathematics (Pure)', partLabel: 'Year 1 & 2', title: 'Edexcel AS & A Level Pure Mathematics Year 1 & Year 2', publisher: 'Pearson', streamTag: 'Science', notes: 'Proof, vectors, calculus & differential equations.' },
      { subject: 'A-Level Stats & Mechanics', partLabel: 'Applied', title: 'Edexcel AS & A Level Statistics & Mechanics', publisher: 'Pearson', streamTag: 'Science', notes: 'Kinematics, moments, distributions & hypothesis tests.' },
      { subject: 'A-Level Physics', title: 'AQA / OCR A-Level Physics Student Book (Year 1 & 2)', publisher: 'Oxford / CGP', streamTag: 'Science', notes: 'Fields, nuclear, particles & astrophysics.' },
      { subject: 'A-Level Chemistry', title: 'AQA / OCR A-Level Chemistry Student Book (Year 1 & 2)', publisher: 'Oxford / CGP', streamTag: 'Science', notes: 'Equilibria, kinetics, transition metals & synthesis.' },
      { subject: 'A-Level Biology', title: 'AQA / OCR A-Level Biology Student Book (Year 1 & 2)', publisher: 'Oxford / CGP', streamTag: 'Science', notes: 'Genetics, immunity, ecosystems & gene tech.' },
      { subject: 'A-Level Economics', title: 'Edexcel A-Level Economics (Alain Anderton)', publisher: 'Pearson', streamTag: 'Commerce', notes: 'Micro/macro policy & 25-mark evaluation essays.' },
    ];
  }
  return buildUniversitySet(std);
}

function buildUsCoreSet(std: string): BookBlueprint[] {
  const n = stdNum(std);
  if (n <= 5) {
    return [
      { subject: 'English Language Arts (ELA)', title: `McGraw Hill Wonders Common Core ELA Grade ${n}`, publisher: 'McGraw Hill / HMH', notes: 'Reading comprehension, grammar & writing.' },
      { subject: 'Mathematics', title: `Eureka Math² / Go Math! Common Core Grade ${n}`, publisher: 'Great Minds / HMH', notes: 'Common Core arithmetic, fractions & geometry.' },
      { subject: 'Science (NGSS)', title: `Savvas Elevate Science Grade ${n}`, publisher: 'Savvas', notes: 'NGSS inquiry science experiments.' },
      { subject: 'Social Studies', title: `MyWorld Social Studies Grade ${n}`, publisher: 'Savvas / McGraw Hill', notes: 'US communities, civics & geography.' },
    ];
  }
  if (n >= 6 && n <= 8) {
    return [
      { subject: 'Mathematics', title: `Big Ideas Math / AoPS Pre-Algebra Grade ${n}`, publisher: 'Cengage / AoPS', notes: 'Ratios, linear equations & geometry.' },
      { subject: 'Science (NGSS)', title: `Inspire Science: Earth, Life & Physical Grade ${n}`, publisher: 'McGraw Hill', notes: 'NGSS middle school science modules.' },
      { subject: 'English Language Arts', title: `StudySync ELA Grade ${n}`, publisher: 'McGraw Hill', notes: 'Argumentative writing & literature.' },
      { subject: 'US History', title: `History Alive! The United States Grade ${n}`, publisher: 'TCI', notes: 'American colonial & constitutional foundations.' },
    ];
  }
  if (n === 9 || n === 10) {
    return [
      { subject: 'High School Math (Algebra / Geometry)', title: `Big Ideas Math Algebra 1 / Geometry / Algebra 2 (Grade ${n})`, publisher: 'Cengage / Savvas', notes: 'Quadratics, proofs, trigonometry & logs.' },
      { subject: 'Biology (Honors)', title: 'Miller & Levine Biology (US High School)', publisher: 'Savvas', notes: 'Separate Biology coursebook.' },
      { subject: 'Chemistry (Honors)', title: 'Zumdahl World of Chemistry', publisher: 'Cengage', notes: 'Separate Chemistry coursebook.' },
      { subject: 'ELA & World History', title: 'Holt McDougal Literature + Ways of the World History', publisher: 'HMH / Bedford', notes: 'Rhetorical analysis & World History.' },
      ...(n === 10 ? [{ subject: 'Digital SAT Prep', title: 'The Official Digital SAT Study Guide', publisher: 'College Board', category: 'Reference & PYQ' as BookCategory, notes: 'Adaptive Reading/Writing & Math modules.' }] : []),
    ];
  }
  if (n === 11 || n === 12) {
    return [
      { subject: 'AP Calculus AB / BC', title: 'Stewart Calculus (AP Edition) + Princeton Review AP Calc', publisher: 'Cengage', streamTag: 'Science', notes: 'Limits, differentiation, integration & Taylor series.' },
      { subject: 'AP Physics 1 / C', title: 'Giancoli Physics / Halliday Resnick Physics for Scientists (AP)', publisher: 'Pearson / Wiley', streamTag: 'Science', notes: 'Mechanics & Electricity/Magnetism AP C.' },
      { subject: 'AP Chemistry', title: 'Chemistry: The Central Science (Brown, LeMay — AP Edition)', publisher: 'Pearson', streamTag: 'Science', notes: 'Full AP Chemistry thermodynamics, kinetics & equilibria.' },
      { subject: 'AP Biology', title: 'Campbell Biology (AP Edition)', publisher: 'Pearson', streamTag: 'Science', notes: 'University-level AP Biology textbook.' },
      { subject: 'AP Computer Science A', title: 'Barron AP Computer Science A (Java OOP)', publisher: 'Barron', streamTag: 'CS/AI', notes: 'Classes, ArrayLists, 2D arrays & recursion.' },
      { subject: 'AP Economics (Micro & Macro)', title: 'Krugman Economics for AP', publisher: 'Bedford', streamTag: 'Commerce', notes: 'Graphs, AD/AS, monetary policy & FRQs.' },
    ];
  }
  return buildUniversitySet(std);
}

function buildAusAcaraSet(std: string): BookBlueprint[] {
  const n = stdNum(std);
  if (n <= 6) {
    return [
      { subject: 'English', title: `Oxford Grammar & Targeting English Year ${n}`, publisher: 'Oxford / Pascal', notes: 'ACARA reading & persuasive writing.' },
      { subject: 'Mathematics', title: `Oxford Maths Australian Curriculum Year ${n}`, publisher: 'Oxford University Press', notes: 'NAPLAN-aligned number, algebra & stats.' },
      { subject: 'Science & HASS', title: `ScienceWorld & Oxford HASS Year ${n}`, publisher: 'Oxford / Macmillan', notes: 'Inquiry science & Australian civics.' },
    ];
  }
  if (n >= 7 && n <= 10) {
    return [
      { subject: 'Mathematics', title: `Cambridge Essential Mathematics ACARA Year ${n}`, publisher: 'Cambridge University Press', notes: 'Pathway to VCE/HSC 10A.' },
      { subject: 'Science', title: `Jacaranda Science Quest Year ${n}`, publisher: 'Jacaranda / Wiley', notes: 'Bio, Chem, Physics & Earth science.' },
      { subject: 'English & HASS', title: `Oxford MyEnglish & Jacaranda History/Geography Alive Year ${n}`, publisher: 'Oxford / Jacaranda', notes: 'Essay analysis & humanities.' },
    ];
  }
  if (n === 11 || n === 12) {
    return [
      { subject: 'Maths Methods (ATAR)', title: `Cambridge Senior VCE Mathematical Methods Units ${n === 11 ? '1&2' : '3&4'}`, publisher: 'Cambridge University Press', streamTag: 'Science', notes: 'Calculus, functions & probability distributions.' },
      { subject: 'Specialist Maths (ATAR)', title: `Cambridge Senior VCE Specialist Mathematics Units ${n === 11 ? '1&2' : '3&4'}`, publisher: 'Cambridge University Press', streamTag: 'Science', notes: 'Vectors, complex numbers & differential equations.' },
      { subject: 'Physics (ATAR)', title: `Jacaranda Physics VCE Units ${n === 11 ? '1&2' : '3&4'}`, publisher: 'Jacaranda', streamTag: 'Science', notes: 'Separate Senior Physics text.' },
      { subject: 'Chemistry & Biology (ATAR)', title: `Heinemann Chemistry & Biology Units ${n === 11 ? '1&2' : '3&4'}`, publisher: 'Pearson Australia', streamTag: 'Science', notes: 'Senior Chemistry & Biology.' },
      { subject: 'English & Economics', title: `Insight English Year ${n} + Tim Riley Economics`, publisher: 'Insight / Tim Riley', streamTag: 'Commerce', notes: 'ATAR external exam essays.' },
    ];
  }
  return buildUniversitySet(std);
}

function buildSgMoeSet(std: string): BookBlueprint[] {
  const n = stdNum(std);
  if (n <= 6) {
    return [
      { subject: 'Mathematics (Book A)', partLabel: 'Part A', title: `My Pals Are Here! Maths Primary ${n}A`, publisher: 'Marshall Cavendish', notes: 'First half-year Singapore Bar-Model maths.' },
      { subject: 'Mathematics (Book B)', partLabel: 'Part B', title: `My Pals Are Here! Maths Primary ${n}B`, publisher: 'Marshall Cavendish', notes: 'Second half-year geometry, decimals & PSLE prep.' },
      { subject: 'Science', title: `My Pals Are Here! Science Primary ${Math.max(3, n)}`, publisher: 'Marshall Cavendish', notes: 'MOE Diversity, Cycles, Systems, Interactions & Energy.' },
      { subject: 'English (STELLAR)', title: `MOE STELLAR English Companion Primary ${n}`, publisher: 'Marshall Cavendish', notes: 'Synthesis, transformation & comprehension.' },
    ];
  }
  if (n === 7 || n === 8) {
    const sec = n - 6;
    return [
      { subject: 'Mathematics', title: `New Syllabus Mathematics (Shinglee) Secondary ${sec}`, publisher: 'Shing Lee Publishers', notes: 'Express/G3 algebra, geometry & graphs.' },
      { subject: 'Lower Secondary Science', title: `Science for Lower Secondary Express/G3 Book ${sec}`, publisher: 'Marshall Cavendish', notes: 'Integrated Physics, Chemistry & Biology.' },
      { subject: 'English & Humanities', title: `Secondary ${sec} English, History & Geography`, publisher: 'Marshall Cavendish', notes: 'Source-based O-Level foundation.' },
    ];
  }
  if (n === 9 || n === 10) {
    return [
      { subject: 'Elementary Mathematics (4052)', title: 'New Syllabus Mathematics (E-Math Sec 3 & 4)', publisher: 'Shing Lee', notes: 'Full GCE O-Level E-Math.' },
      { subject: 'Additional Mathematics (4049)', title: 'New Syllabus Additional Mathematics (A-Math Sec 3 & 4)', publisher: 'Shing Lee', notes: 'Calculus, surds, logs & trigo identities.' },
      { subject: 'Pure Physics', title: 'Physics Matters for GCE O-Level', publisher: 'Marshall Cavendish', notes: 'Separate O-Level Physics textbook.' },
      { subject: 'Pure Chemistry', title: 'Chemistry Matters for GCE O-Level', publisher: 'Marshall Cavendish', notes: 'Separate O-Level Chemistry textbook.' },
      { subject: 'Pure Biology', title: 'Biology Matters for GCE O-Level', publisher: 'Marshall Cavendish', notes: 'Separate O-Level Biology textbook.' },
      { subject: 'English & TYS Papers', title: 'O-Level English (1184) + Ten-Year Series (TYS) Past Papers', publisher: 'SAP / Marshall Cavendish', category: 'Reference & PYQ', notes: 'Official past 10-year Singapore O-Level papers.' },
    ];
  }
  if (n === 11 || n === 12) {
    return [
      { subject: 'H2 Mathematics (9758)', title: 'JC H2 Mathematics (Pure Math & Statistics) Lecture Notes + TYS', publisher: 'Shing Lee / MOE JC', streamTag: 'Science', notes: 'Vectors, Maclaurin, Integration & Hypothesis testing.' },
      { subject: 'H2 Physics', title: 'Cambridge / Marshall Cavendish H2 Physics (A-Level)', publisher: 'Marshall Cavendish', streamTag: 'Science', notes: 'Separate H2 Physics volume.' },
      { subject: 'H2 Chemistry', title: 'Cambridge / Marshall Cavendish H2 Chemistry (A-Level)', publisher: 'Marshall Cavendish', streamTag: 'Science', notes: 'Separate H2 Chemistry volume.' },
      { subject: 'H2 Biology & H2 Economics', title: 'H2 Biology + H2 Economics Case Study Compendium', publisher: 'Marshall Cavendish', streamTag: 'Commerce', notes: 'GCE A-Level essays & data response.' },
      { subject: 'H1 General Paper (GP)', title: 'GCE A-Level General Paper Essay & AQ Compendium', publisher: 'SAP', streamTag: 'All', notes: 'Argumentative essays & Application Question.' },
    ];
  }
  return buildUniversitySet(std);
}

function buildEuEbSet(std: string): BookBlueprint[] {
  const n = stdNum(std);
  if (n <= 5) {
    return [
      { subject: 'Mathematics', title: `Méthode de Singapour / Pour Comprendre les Maths (Klasse ${n})`, publisher: 'Hachette / Klett', notes: 'Primary arithmetic & geometry.' },
      { subject: 'French / German Language', title: `Lecture & Grammaire Française / Deutschbuch (${n})`, publisher: 'Nathan / Cornelsen', notes: 'Reading, grammar & orthographe.' },
      { subject: 'Science & World', title: `Questionner le Monde / Sachunterricht (${n})`, publisher: 'Nathan / Klett', notes: 'Nature, maps & European heritage.' },
    ];
  }
  if (n >= 6 && n <= 9) {
    return [
      { subject: 'Mathématiques / Mathematik', title: `Transmath (Nathan) / Lambacher Schweizer Klasse ${n}`, publisher: 'Nathan / Klett', notes: 'Collège / Gymnasium algebra & geometry.' },
      { subject: 'Physique-Chimie / Physik', title: `Physique-Chimie Microméga / Fokus Physik (${n})`, publisher: 'Hatier / Cornelsen', notes: 'Experimental Physics & Chemistry.' },
      { subject: 'SVT / Biologie', title: `SVT Cycle 4 / Natura Biologie (${n})`, publisher: 'Hatier / Klett', notes: 'Life sciences & geology.' },
      { subject: 'Histoire-Géographie & EMC', title: `Histoire-Géographie EMC (${n})`, publisher: 'Hachette / Klett', notes: 'History, geography & civic education.' },
    ];
  }
  if (n >= 10 && n <= 12) {
    return [
      { subject: 'Mathématiques Spécialité / Abitur', title: `Indice / Barbazo Maths Spécialité (${n === 12 ? 'Terminale' : '1ère'})`, publisher: 'Bordas / Hachette', streamTag: 'Science', notes: 'Analysis, matrices, diff equations & probability.' },
      { subject: 'Physique-Chimie Spécialité', title: `Sirius Physique-Chimie (${n === 12 ? 'Terminale' : '1ère'})`, publisher: 'Nathan', streamTag: 'Science', notes: 'Mechanics, waves, thermodynamics & organic synthesis.' },
      { subject: 'SVT / Biologie Spécialité', title: `Belin SVT / Natura Biologie Oberstufe`, publisher: 'Belin / Klett', streamTag: 'Science', notes: 'Genetics, neurobiology, ecology & geology.' },
      { subject: 'Philosophie & SES', title: 'Terminale Philosophie + SES Sciences Économiques & Sociales', publisher: 'Hatier / Hachette', streamTag: 'Arts', notes: 'Dissertation, Grand Oral & economics.' },
    ];
  }
  return buildUniversitySet(std);
}

function buildUniversitySet(std: string): BookBlueprint[] {
  const y = stdNum(std);
  if (y === 1) {
    return [
      { subject: 'Data Structures & Algorithms', title: 'Introduction to Algorithms (CLRS)', publisher: 'MIT Press', streamTag: 'CS/AI', notes: 'Asymptotics, trees, graphs & dynamic programming.' },
      { subject: 'Engineering & Applied Maths', title: 'Higher Engineering Mathematics (B.S. Grewal) + Linear Algebra (Strang)', publisher: 'Khanna / Wellesley', streamTag: 'Science', notes: 'Matrices, calculus & differential equations.' },
      { subject: 'University Physics', title: 'Fundamentals of Physics (Halliday, Resnick & Walker)', publisher: 'Wiley', streamTag: 'Science', notes: 'Mechanics, electromagnetism & optics.' },
      { subject: 'Financial Accounting', title: 'Intermediate Accounting (Kieso, Weygandt, Warfield)', publisher: 'Wiley', streamTag: 'Commerce', notes: 'Financial statements, IFRS & ratios.' },
      { subject: 'Microeconomics', title: 'Principles of Microeconomics (N. Gregory Mankiw)', publisher: 'Cengage', streamTag: 'Commerce', notes: 'Supply, demand, elasticity & game theory.' },
    ];
  }
  if (y === 2) {
    return [
      { subject: 'Operating Systems', title: 'Operating System Concepts (Silberschatz, Galvin)', publisher: 'Wiley', streamTag: 'CS/AI', notes: 'Processes, threads, deadlocks & virtual memory.' },
      { subject: 'Database Management (DBMS)', title: 'Database System Concepts (Korth & Sudarshan)', publisher: 'McGraw Hill', streamTag: 'CS/AI', notes: 'ER models, SQL, normalization (BCNF) & ACID.' },
      { subject: 'Discrete Maths & Probability', title: 'Discrete Mathematics (Kenneth Rosen) + Sheldon Ross Probability', publisher: 'McGraw Hill', streamTag: 'Science', notes: 'Graph theory, combinatorics & distributions.' },
      { subject: 'Macroeconomics & Corporate Law', title: 'Macroeconomics (Olivier Blanchard) + Corporate Law', publisher: 'Pearson', streamTag: 'Commerce', notes: 'IS-LM, monetary policy & company law.' },
    ];
  }
  if (y === 3) {
    return [
      { subject: 'Machine Learning', title: 'Hands-On Machine Learning (Aurélien Géron)', publisher: "O'Reilly", streamTag: 'CS/AI', notes: 'Regression, SVMs, Random Forests & Neural Nets.' },
      { subject: 'Computer Networks', title: 'Computer Networking: A Top-Down Approach (Kurose & Ross)', publisher: 'Pearson', streamTag: 'CS/AI', notes: 'HTTP, TCP/UDP, routing & security.' },
      { subject: 'Corporate Finance', title: 'Principles of Corporate Finance (Brealey, Myers, Allen)', publisher: 'McGraw Hill', streamTag: 'Commerce', notes: 'NPV, CAPM, valuation & capital structure.' },
      { subject: 'GATE / CAT / Placement Prep', title: 'GATE CS Compendium + Arun Sharma Quantitative Aptitude', publisher: 'Made Easy / McGraw Hill', category: 'Reference & PYQ', streamTag: 'All', notes: 'Year 3 placement & competitive exam banks.' },
    ];
  }
  return [
    { subject: 'Deep Learning & AI', title: 'Deep Learning (Goodfellow, Bengio & Courville)', publisher: 'MIT Press', streamTag: 'CS/AI', notes: 'Backprop, CNNs, LSTMs, Transformers & Generative AI.' },
    { subject: 'Distributed Systems', title: 'Designing Data-Intensive Applications (Martin Kleppmann)', publisher: "O'Reilly", streamTag: 'CS/AI', notes: 'Replication, partitioning, consensus & streaming.' },
    { subject: 'Research & Capstone Thesis', title: 'Research Design (Creswell) + Undergraduate Thesis Guide', publisher: 'SAGE Publications', streamTag: 'All', notes: 'Literature survey & academic publishing.' },
    { subject: 'Technical Interviews', title: 'Cracking the Coding Interview (Gayle Laakmann McDowell)', publisher: 'CareerCup', category: 'Reference & PYQ', streamTag: 'All', notes: '189 coding problems & system design.' },
  ];
}

function getBooksForBoardAndStd(
  board: BoardCatalogId,
  standard: string,
  stateName?: string
): StandardBookEntry[] {
  let list: BookBlueprint[];
  switch (board) {
    case 'CBSE':
      list = buildCbseSet(standard);
      break;
    case 'ICSE':
      list = buildIcseSet(standard);
      break;
    case 'STATE':
      list = buildStateSet(standard, stateName);
      break;
    case 'NIOS':
      list = buildNiosSet(standard);
      break;
    case 'IB':
      list = buildIbSet(standard);
      break;
    case 'IGCSE':
      list = buildIgcseSet(standard);
      break;
    case 'UK_GCSE':
      list = buildUkGcseSet(standard);
      break;
    case 'US_CORE':
      list = buildUsCoreSet(standard);
      break;
    case 'AUS_ACARA':
      list = buildAusAcaraSet(standard);
      break;
    case 'SG_MOE':
      list = buildSgMoeSet(standard);
      break;
    case 'EU_EB':
      list = buildEuEbSet(standard);
      break;
    case 'UNIVERSITY':
      list = buildUniversitySet(standard);
      break;
  }

  return list.map((bp, idx) => makeBook(board, standard, bp, idx, stateName));
}

export function buildStandardBooksDirectory(options: {
  standardFilter: string;
  boardFilter: BookBoardFilter;
  searchQuery: string;
  studentState?: string;
  streamFilter?: 'ALL' | BookStreamTag;
}): StandardBooksGroup[] {
  const { standardFilter, boardFilter, searchQuery, studentState, streamFilter = 'ALL' } = options;
  const q = searchQuery.trim().toLowerCase();

  const targetStandards =
    standardFilter === 'ALL'
      ? STANDARDS
      : STANDARDS.filter((s) => s === standardFilter);

  const targetBoards: BoardCatalogId[] =
    boardFilter === 'ALL'
      ? BOARD_CATALOG_OPTIONS.map((b) => b.id)
      : [boardFilter];

  const groups: StandardBooksGroup[] = [];

  for (const std of targetStandards) {
    const isUgStd = std.startsWith('Undergraduate');
    const booksForStd: StandardBookEntry[] = [];

    for (const boardId of targetBoards) {
      if (isUgStd && boardFilter === 'ALL' && boardId !== 'UNIVERSITY') {
        continue;
      }
      if (!isUgStd && boardId === 'UNIVERSITY') {
        continue;
      }

      const rawBooks = getBooksForBoardAndStd(boardId, std, studentState);
      for (const item of rawBooks) {
        if (streamFilter !== 'ALL' && item.streamTag && item.streamTag !== 'All' && item.streamTag !== streamFilter) {
          continue;
        }
        if (q) {
          const blob = `${item.standard} ${item.subject} ${item.partLabel || ''} ${item.title} ${item.publisherOrAuthor} ${item.boardLabel} ${item.notes} ${item.chapters.join(' ')}`.toLowerCase();
          if (!blob.includes(q)) continue;
        }
        booksForStd.push(item);
      }
    }

    if (booksForStd.length > 0) {
      groups.push({
        standard: std,
        stageLabel: getStageLabel(std),
        books: booksForStd,
      });
    }
  }

  return groups;
}

export function mapProfileBoardToCatalogFilter(profileBoard: string): BookBoardFilter {
  const valid = BOARDS.some((b) => b.id === profileBoard);
  if (!valid || profileBoard === 'CUSTOM') return 'ALL';
  return profileBoard as BoardCatalogId;
}
