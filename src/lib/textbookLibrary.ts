import * as pdfjsLib from 'pdfjs-dist';
import { StudentProfile } from './boards';

pdfjsLib.GlobalWorkerOptions.workerSrc = new URL(
  'pdfjs-dist/build/pdf.worker.min.mjs',
  import.meta.url
).toString();

export type GradeBand =
  | 'Primary (1-5)'
  | 'Middle (6-8)'
  | 'Secondary (9-10)'
  | 'Senior Secondary (11-12)'
  | 'Undergraduate';

export interface ChapterDoc {
  id: string;
  boardTag: string; // e.g. 'CBSE', 'ICSE', 'STATE', 'IB', 'IGCSE', 'ALL'
  stateTag?: string; // e.g. 'Maharashtra', 'Uttar Pradesh', etc.
  gradeBand: GradeBand;
  subject: string;
  chapter: string;
  summary: string;
  content: string;
  sourceType: 'preloaded' | 'uploaded' | 'ai-generated';
  imageBase64?: string;
  imageMimeType?: string;
  pdfPageCount?: number;
  createdAt?: string;
}

export const BUILTIN_CHAPTERS: ChapterDoc[] = [
  // ---------- CBSE (Common Nationwide NCERT Curriculum) ----------
  {
    id: 'cbse_1_5_math',
    boardTag: 'CBSE',
    gradeBand: 'Primary (1-5)',
    subject: 'Mathematics',
    chapter: 'NCERT Fractions, Place Value & Perimeter',
    summary: 'Fractions as equal parts of a whole, equivalent fractions, and perimeter formulas.',
    content:
      'A fraction represents equal parts of a whole: the Numerator (top) counts selected parts, and the Denominator (bottom) counts total equal parts. Equivalent fractions come from multiplying or dividing both numerator and denominator by the same non-zero number (1/2 = 2/4 = 3/6). To add like fractions, keep the denominator unchanged and add numerators. Perimeter of a rectangle = 2 × (Length + Breadth). Perimeter of a square = 4 × Side.',
    sourceType: 'preloaded',
  },
  {
    id: 'cbse_1_5_evs',
    boardTag: 'CBSE',
    gradeBand: 'Primary (1-5)',
    subject: 'EVS / Science',
    chapter: 'NCERT Plants, Photosynthesis & Water Cycle',
    summary: 'How green leaves prepare food and how evaporation, condensation, and precipitation circulate water.',
    content:
      'Plants prepare food in green leaves using sunlight, water, and carbon dioxide with chlorophyll—this process is called Photosynthesis, and oxygen is released. In the Water Cycle: (1) Evaporation turns surface water into vapor using solar heat; (2) Condensation cools vapor in the upper atmosphere to form clouds; (3) Precipitation returns water as rain or snow.',
    sourceType: 'preloaded',
  },
  {
    id: 'cbse_6_8_math',
    boardTag: 'CBSE',
    gradeBand: 'Middle (6-8)',
    subject: 'Mathematics',
    chapter: 'NCERT Linear Equations in One Variable',
    summary: 'Balancing LHS = RHS, transposing terms, and verifying algebraic solutions.',
    content:
      'A linear equation in one variable has highest variable exponent 1, e.g., 3x + 5 = 20. Balance Principle: perform the exact same operation on both LHS and RHS. When transposing a term across =, addition becomes subtraction, multiplication becomes division, and vice versa. Always substitute your value back into the original equation to confirm LHS = RHS.',
    sourceType: 'preloaded',
  },
  {
    id: 'cbse_6_8_sci',
    boardTag: 'CBSE',
    gradeBand: 'Middle (6-8)',
    subject: 'Science',
    chapter: 'NCERT Force, Pressure & Friction',
    summary: 'Effects of force, Pressure = Force / Area, and comparing static, sliding, and rolling friction.',
    content:
      'Force is a push or pull measured in Newtons (N). Pressure = Force / Area (Pascal, N/m²). Smaller contact area yields higher pressure (sharp blades cut cleanly; wide backpack straps reduce shoulder pressure). Friction opposes motion: Static friction > Sliding friction > Rolling friction.',
    sourceType: 'preloaded',
  },
  {
    id: 'cbse_9_10_quad',
    boardTag: 'CBSE',
    gradeBand: 'Secondary (9-10)',
    subject: 'Mathematics',
    chapter: 'NCERT Ch. 4: Quadratic Equations & Discriminant',
    summary: 'Standard form ax² + bx + c = 0, Quadratic Formula, and Discriminant D = b² - 4ac.',
    content:
      'Standard quadratic form is ax² + bx + c = 0 with a ≠ 0. Roots are found via the Quadratic Formula: x = (-b ± √(b² - 4ac)) / (2a). The Discriminant D = b² - 4ac determines the nature of roots: (1) D > 0 gives two distinct real roots; (2) D = 0 gives two equal real roots (x = -b / 2a); (3) D < 0 means no real roots exist because the square root of a negative number is non-real. Sum of roots α + β = -b/a and product αβ = c/a.',
    sourceType: 'preloaded',
  },
  {
    id: 'cbse_9_10_trig',
    boardTag: 'CBSE',
    gradeBand: 'Secondary (9-10)',
    subject: 'Mathematics',
    chapter: 'NCERT Ch. 8: Introduction to Trigonometry',
    summary: 'Right-triangle ratios, standard angles 0°–90°, and Pythagorean identities.',
    content:
      'In a right triangle for acute angle θ: sin θ = Opposite / Hypotenuse, cos θ = Adjacent / Hypotenuse, tan θ = Opposite / Adjacent = sin θ / cos θ. Reciprocals: cosec θ = 1/sin θ, sec θ = 1/cos θ, cot θ = 1/tan θ. Key identities: sin²θ + cos²θ = 1, 1 + tan²θ = sec²θ, and 1 + cot²θ = cosec²θ. Standard angles: sin 30° = 1/2, sin 45° = 1/√2, sin 60° = √3/2.',
    sourceType: 'preloaded',
  },
  {
    id: 'cbse_9_10_elec',
    boardTag: 'CBSE',
    gradeBand: 'Secondary (9-10)',
    subject: 'Science',
    chapter: "NCERT Ch. 11: Electricity & Ohm's Law",
    summary: 'Current I = Q/t, V = IR, series vs parallel resistors, and Joule heating H = I²Rt.',
    content:
      "Electric Current I = Q / t (Ampere). Potential difference V = W / Q (Volt). Ohm's Law states V = I × R at constant temperature. Resistance R = ρ L / A. Series circuit: identical current flows through every resistor and R_total = R1 + R2 + R3. Parallel circuit: identical voltage across branches and 1/R_total = 1/R1 + 1/R2. Electric Power P = VI = I²R = V²/R. Joule's Law of Heating: H = I²Rt.",
    sourceType: 'preloaded',
  },
  {
    id: 'cbse_9_10_chem',
    boardTag: 'CBSE',
    gradeBand: 'Secondary (9-10)',
    subject: 'Science',
    chapter: 'NCERT Ch. 1 & 2: Chemical Reactions, Acids & Bases',
    summary: 'Conservation of mass balancing, Redox (OIL RIG), pH scale 0–14, and neutralization.',
    content:
      'Equations are balanced to uphold Conservation of Mass. Reaction types: Combination, Decomposition, Displacement, Double Displacement, and Redox. OIL RIG: Oxidation Is Loss of electrons (or gain of oxygen); Reduction Is Gain of electrons (or loss of oxygen). pH < 7 is acidic (blue litmus turns red), pH = 7 is neutral, pH > 7 is basic (red litmus turns blue). Acid + Base -> Salt + Water.',
    sourceType: 'preloaded',
  },
  {
    id: 'cbse_9_10_bio',
    boardTag: 'CBSE',
    gradeBand: 'Secondary (9-10)',
    subject: 'Science',
    chapter: 'NCERT Ch. 5: Life Processes & Double Circulation',
    summary: 'Autotrophic nutrition, aerobic vs anaerobic respiration, and 4-chambered heart circulation.',
    content:
      'Aerobic respiration in mitochondria uses oxygen to yield 38 ATP (CO₂ + H₂O + high energy). Anaerobic respiration occurs without oxygen (yeast yields ethanol + CO₂; human muscles during heavy exercise yield lactic acid). The human heart uses double circulation through four chambers: right side sends deoxygenated blood to lungs, left side pumps oxygenated blood to the body.',
    sourceType: 'preloaded',
  },
  {
    id: 'cbse_9_10_sst',
    boardTag: 'CBSE',
    gradeBand: 'Secondary (9-10)',
    subject: 'Social Science',
    chapter: 'NCERT Nationalism in India & Federalism',
    summary: 'Non-Cooperation and Civil Disobedience movements, and three-tier federal power sharing.',
    content:
      'Non-Cooperation Movement (1920–22) promoted boycott of foreign cloth, schools, and courts; Civil Disobedience Movement (1930) began with the Dandi Salt March breaking colonial salt laws. Federalism divides legislative power across Union List (defense, currency), State List (police, agriculture), and Concurrent List (education, forests) under an independent judiciary.',
    sourceType: 'preloaded',
  },
  {
    id: 'cbse_11_12_phys',
    boardTag: 'CBSE',
    gradeBand: 'Senior Secondary (11-12)',
    subject: 'Physics',
    chapter: "NCERT Electrostatics, Gauss's Law & Ray Optics",
    summary: "Coulomb's law, electric flux Φ = q/ε₀, mirror/lens formulas, and Total Internal Reflection.",
    content:
      "Coulomb's Law: F = (1 / 4πε₀) × (q1 q2 / r²). Electric Field E = F / q. Gauss's Law: Φ = ∫ E·dA = q_enclosed / ε₀. Mirror formula: 1/f = 1/v + 1/u with m = -v/u. Lens formula: 1/f = 1/v - 1/u with m = v/u. Snell's Law: n₁ sin i = n₂ sin r. Total Internal Reflection occurs from denser to rarer medium when incidence angle exceeds the critical angle.",
    sourceType: 'preloaded',
  },
  {
    id: 'cbse_11_12_math',
    boardTag: 'CBSE',
    gradeBand: 'Senior Secondary (11-12)',
    subject: 'Mathematics',
    chapter: 'NCERT Limits, Derivatives & Maxima/Minima',
    summary: 'Power, product, quotient, and chain rules plus second-derivative extrema test.',
    content:
      "Derivative f'(x) is the instantaneous rate of change (tangent slope). Rules: d/dx(xⁿ) = n·xⁿ⁻¹; Product rule (uv)' = u'v + uv'; Quotient rule (u/v)' = (u'v - uv') / v²; Chain rule d/dx[f(g(x))] = f'(g(x))·g'(x). For Maxima/Minima: solve f'(x) = 0; f''(x) < 0 indicates a local maximum and f''(x) > 0 indicates a local minimum.",
    sourceType: 'preloaded',
  },
  {
    id: 'cbse_11_12_acc',
    boardTag: 'CBSE',
    gradeBand: 'Senior Secondary (11-12)',
    subject: 'Accountancy & Economics',
    chapter: 'NCERT Accounting Equation & Price Elasticity',
    summary: 'Assets = Liabilities + Capital, Golden Rules of Accounting, and Elasticity of Demand.',
    content:
      'Accounting Equation: Assets = Liabilities + Capital. Golden Rules: Personal (Debit receiver, Credit giver), Real (Debit what comes in, Credit what goes out), Nominal (Debit expenses/losses, Credit incomes/gains). Price Elasticity of Demand Ed = (% change in Quantity Demanded) / (% change in Price).',
    sourceType: 'preloaded',
  },

  // ---------- ICSE / ISC (CISCE) ----------
  {
    id: 'icse_9_10_math',
    boardTag: 'ICSE',
    gradeBand: 'Secondary (9-10)',
    subject: 'Mathematics',
    chapter: 'ICSE Banking, GST & Shares/Dividends',
    summary: 'Recurring Deposit maturity formula, CGST/SGST vs IGST, and dividend yield.',
    content:
      'ICSE Recurring Deposit Interest: I = P × [n(n+1) / (2×12)] × (r / 100), and Maturity Value = P×n + I. Goods and Services Tax (GST): Intra-state sales split tax equally into CGST and SGST; inter-state sales charge full IGST. Dividend is always calculated on Nominal Value (Face Value), whereas Return % = (Annual Income / Total Investment) × 100.',
    sourceType: 'preloaded',
  },
  {
    id: 'icse_9_10_phys',
    boardTag: 'ICSE',
    gradeBand: 'Secondary (9-10)',
    subject: 'Physics',
    chapter: 'ICSE Force, Torque, Work & Simple Machines',
    summary: 'Moment of force, principle of moments, Mechanical Advantage, Velocity Ratio, and Efficiency.',
    content:
      'Moment of Force (Torque) τ = Force × Perpendicular distance from pivot (N·m). Principle of Moments: sum of clockwise moments = sum of anticlockwise moments in equilibrium. For simple machines: Mechanical Advantage (MA) = Load / Effort; Velocity Ratio (VR) = d_Effort / d_Load; Efficiency η = (MA / VR) × 100%.',
    sourceType: 'preloaded',
  },

  // ---------- STATE-SPECIFIC PRE-INSTALLED BOOKS (ALL INDIAN STATES) ----------
  {
    id: 'mh_mid_math',
    boardTag: 'STATE',
    stateTag: 'Maharashtra',
    gradeBand: 'Middle (6-8)',
    subject: 'Mathematics',
    chapter: 'Maharashtra Balbharati Std 6–8: Algebraic Expressions, Indices & Congruence',
    summary: 'Laws of indices aᵐ × aⁿ = aᵐ⁺ⁿ, expansion formulas (a+b)², and triangle congruence tests.',
    content:
      'Maharashtra State Board (Balbharati) Middle School Mathematics: Laws of Indices: aᵐ × aⁿ = aᵐ⁺ⁿ, aᵐ ÷ aⁿ = aᵐ⁻ⁿ, (aᵐ)ⁿ = aᵐⁿ, and a⁰ = 1 (a ≠ 0). Expansion Formulae: (a + b)² = a² + 2ab + b², (a - b)² = a² - 2ab + b², and (a + b)(a - b) = a² - b². Triangle Congruence Tests: SSS (Side-Side-Side), SAS (Side-Angle-Side), ASA (Angle-Side-Angle), and Hypotenuse-Side test for right-angled triangles.',
    sourceType: 'preloaded',
  },
  {
    id: 'mh_ssc_alg',
    boardTag: 'STATE',
    stateTag: 'Maharashtra',
    gradeBand: 'Secondary (9-10)',
    subject: 'Mathematics',
    chapter: "Maharashtra Balbharati SSC Algebra: Cramer's Rule, AP & Financial Planning",
    summary: "Solving simultaneous equations via determinants (D, Dx, Dy), GSTIN, Input Tax Credit, and Arithmetic Progression.",
    content:
      "Maharashtra State Board (MSBSHSE / Balbharati) SSC Mathematics Part 1: For linear equations a₁x + b₁y = c₁ and a₂x + b₂y = c₂, Determinant D = a₁b₂ - a₂b₁, Dx = c₁b₂ - c₂b₁, Dy = a₁c₂ - a₂c₁. By Cramer's Rule, x = Dx / D and y = Dy / D (provided D ≠ 0). Arithmetic Progression: tₙ = a + (n - 1)d and Sₙ = (n/2)[2a + (n - 1)d]. In Financial Planning, GSTIN is a 15-character alphanumeric ID, and GST Payable = Output Tax - Input Tax Credit (ITC).",
    sourceType: 'preloaded',
  },
  {
    id: 'mh_ssc_geom',
    boardTag: 'STATE',
    stateTag: 'Maharashtra',
    gradeBand: 'Secondary (9-10)',
    subject: 'Mathematics',
    chapter: 'Maharashtra Balbharati SSC Geometry: Similarity, Pythagoras & Circle Theorems',
    summary: 'BPT, similarity tests (AAA, SAS, SSS), geometric mean in right triangles, and tangent-secant theorem.',
    content:
      'Maharashtra SSC Mathematics Part 2 (Balbharati): Ratio of areas of two similar triangles equals the ratio of squares of their corresponding sides: A(ΔABC)/A(ΔPQR) = AB²/PQ². In a right-angled triangle, altitude to the hypotenuse forms similar triangles; by Geometric Mean Theorem, QS² = PS × SR. Tangent Theorem: tangent at any point of a circle is perpendicular to the radius through the point of contact. Cyclic Quadrilateral opposite angles are supplementary (sum = 180°).',
    sourceType: 'preloaded',
  },
  {
    id: 'mh_ssc_sci',
    boardTag: 'STATE',
    stateTag: 'Maharashtra',
    gradeBand: 'Secondary (9-10)',
    subject: 'Science',
    chapter: 'Maharashtra Balbharati SSC Science 1 & 2: Gravitation, Metallurgy & Heredity',
    summary: "Kepler's planetary laws, g = GM/R², escape velocity, froth flotation, and Mendel/Darwin evolution.",
    content:
      "Maharashtra SSC Science & Technology (Balbharati): Kepler's Laws: (1) Orbits are ellipses with Sun at one focus; (2) Equal areas swept in equal times; (3) T² ∝ r³. Acceleration due to gravity g = GM/R² ≈ 9.8 m/s² on Earth's surface and decreases with altitude and depth. Escape velocity v_esc = √(2GM/R) ≈ 11.2 km/s. Metallurgy concentrates sulphide ores via Froth Flotation (pine oil + air). In Science 2, transcription builds mRNA from DNA, while translation builds protein chains on ribosomes using tRNA anticodons.",
    sourceType: 'preloaded',
  },
  {
    id: 'mh_ssc_hist',
    boardTag: 'STATE',
    stateTag: 'Maharashtra',
    gradeBand: 'Secondary (9-10)',
    subject: 'Social Science',
    chapter: 'Maharashtra SSC History & Political Science: Historiography & Constitution',
    summary: 'Annales School, Samyukta Maharashtra Movement context, and Election Commission structure.',
    content:
      'Maharashtra SSC History & Political Science (Balbharati): Modern historiography examines evidence critically across political, economic, and social life (Annales School in France expanded history beyond kings to climate, trade, and everyday people). Under the Indian Constitution, the Election Commission (Article 324) ensures free and fair elections, conducts voter registration, allots symbols, and enforces the Model Code of Conduct.',
    sourceType: 'preloaded',
  },
  {
    id: 'mh_hsc_phys',
    boardTag: 'STATE',
    stateTag: 'Maharashtra',
    gradeBand: 'Senior Secondary (11-12)',
    subject: 'Physics',
    chapter: 'Maharashtra HSC Class 12 Physics: Rotational Dynamics & Thermodynamics',
    summary: 'Banking of roads, moment of inertia I = Σmᵢrᵢ², parallel/perpendicular axes theorems, and Carnot efficiency.',
    content:
      'Maharashtra HSC (MSBSHSE / Balbharati) Class 12 Physics: Maximum safe speed on a horizontal curved road v_max = √(μₛrg). On a banked road with angle θ and friction μₛ, v_max = √[rg (μₛ + tanθ)/(1 - μₛtanθ)]. Moment of Inertia I = Σmᵢrᵢ²; Parallel Axes Theorem I₀ = Ic + Mh²; Perpendicular Axes Theorem Iz = Ix + Iy. Kinetic Energy of rolling body = (1/2)Mv²(1 + K²/R²). First Law of Thermodynamics: Q = ΔU + W.',
    sourceType: 'preloaded',
  },
  {
    id: 'up_10_math',
    boardTag: 'STATE',
    stateTag: 'Uttar Pradesh',
    gradeBand: 'Secondary (9-10)',
    subject: 'Mathematics',
    chapter: 'UPMSP UP Board Class 10: Coordinate Geometry & Mensuration',
    summary: 'Distance formula, section formula, and surface area/volume of combined solids.',
    content:
      'UPMSP UP Board Class 10 Mathematics: Distance between A(x₁, y₁) and B(x₂, y₂) is √[(x₂ - x₁)² + (y₂ - y₁)²]. Section formula dividing AB in ratio m₁:m₂ is ((m₁x₂ + m₂x₁)/(m₁+m₂), (m₁y₂ + m₂y₁)/(m₁+m₂)). Volume of Cylinder = πr²h, Cone = (1/3)πr²h, Sphere = (4/3)πr³, Frustum of Cone = (1/3)πh(R² + r² + Rr).',
    sourceType: 'preloaded',
  },
  {
    id: 'up_10_sci',
    boardTag: 'STATE',
    stateTag: 'Uttar Pradesh',
    gradeBand: 'Secondary (9-10)',
    subject: 'Science',
    chapter: 'UPMSP UP Board Class 10: Human Eye, Myopia/Hypermetropia & Carbon Compounds',
    summary: 'Eye defects and corrective lenses, covalent bonding, and homologous series.',
    content:
      'UPMSP UP Board Class 10 Science: Myopia (near-sightedness: distant objects blurry, image forms before retina) is corrected with a concave lens. Hypermetropia (far-sightedness: nearby objects blurry, image forms behind retina) is corrected with a convex lens. Carbon forms covalent bonds via tetravalency and catenation; alkanes follow CₙH₂ₙ₊₂, alkenes CₙH₂ₙ, and alkynes CₙH₂ₙ₋₂.',
    sourceType: 'preloaded',
  },
  {
    id: 'bihar_10_math',
    boardTag: 'STATE',
    stateTag: 'Bihar',
    gradeBand: 'Secondary (9-10)',
    subject: 'Mathematics',
    chapter: 'BSEB Bihar Board Class 10: Real Numbers, Euclid Division & Polynomials',
    summary: "Euclid's division lemma a = bq + r, HCF × LCM = a × b, and zeroes of polynomials.",
    content:
      "BSEB Bihar Board Class 10 Mathematics (SCERT Bihar): Euclid's Division Lemma: for positive integers a and b, there exist unique integers q and r such that a = bq + r with 0 ≤ r < b. For two integers, HCF(a,b) × LCM(a,b) = a × b. For a quadratic polynomial p(x) = ax² + bx + c, sum of zeroes = -b/a and product of zeroes = c/a.",
    sourceType: 'preloaded',
  },
  {
    id: 'raj_10_sci',
    boardTag: 'STATE',
    stateTag: 'Rajasthan',
    gradeBand: 'Secondary (9-10)',
    subject: 'Science',
    chapter: 'RBSE Rajasthan Board Class 10: Control & Coordination and Heredity',
    summary: 'Neuron synapse, reflex arc, endocrine hormones, and Mendelian inheritance.',
    content:
      'RBSE Rajasthan Board Class 10 Science: A reflex arc bypasses conscious brain processing via sensory neuron -> spinal cord relay neuron -> motor neuron -> effector muscle for rapid protection. Key hormones: Insulin (pancreas) lowers blood glucose; Adrenaline prepares fight-or-flight response; Thyroxine regulates metabolism. Mendel monohybrid phenotypic ratio is 3:1 and genotypic ratio is 1:2:1.',
    sourceType: 'preloaded',
  },
  {
    id: 'guj_10_sci',
    boardTag: 'STATE',
    stateTag: 'Gujarat',
    gradeBand: 'Secondary (9-10)',
    subject: 'Science',
    chapter: 'GSEB Gujarat Board Class 10: Magnetic Effects & Electromagnetism',
    summary: "Right-hand thumb rule, Fleming's left/right-hand rules, and domestic AC circuits.",
    content:
      "GSEB / GCERT Gujarat Board Class 10 Science: Right-Hand Thumb Rule gives magnetic field direction around a straight current-carrying wire. Fleming's Left-Hand Rule gives Force direction on a current in a magnetic field (used in Electric Motors). Electromagnetic Induction (Faraday) induces current from changing magnetic flux; Fleming's Right-Hand Rule gives induced current direction (Generators).",
    sourceType: 'preloaded',
  },
  {
    id: 'guj_10_math',
    boardTag: 'STATE',
    stateTag: 'Gujarat',
    gradeBand: 'Secondary (9-10)',
    subject: 'Mathematics',
    chapter: 'GSEB Gujarat Board Class 10: Statistics (Mean, Median, Mode of Grouped Data)',
    summary: 'Step-deviation mean, cumulative frequency median formula, and modal class formula.',
    content:
      'GSEB Gujarat Board Class 10 Mathematics: Mean by Step-Deviation = a + [Σ(fᵢuᵢ)/Σfᵢ] × h. Median = l + [((n/2) - cf) / f] × h where l is lower limit of median class and cf is cumulative frequency of preceding class. Mode = l + [(f₁ - f₀) / (2f₁ - f₀ - f₂)] × h. Empirical relation: 3 Median = Mode + 2 Mean.',
    sourceType: 'preloaded',
  },
  {
    id: 'tn_10_math',
    boardTag: 'STATE',
    stateTag: 'Tamil Nadu',
    gradeBand: 'Secondary (9-10)',
    subject: 'Mathematics',
    chapter: 'TN Samacheer Kalvi Class 10: Relations, Functions & Matrices',
    summary: 'Cartesian product A × B, types of functions (one-to-one, onto), and matrix multiplication.',
    content:
      'Tamil Nadu Samacheer Kalvi Class 10 Mathematics: Cartesian product A × B = {(a,b) | a ∈ A, b ∈ B}. A function f: A -> B assigns each element of domain A a unique image in codomain B. f is one-to-one (injective) if distinct inputs have distinct outputs; onto (surjective) if Range = Codomain. Matrix multiplication A(m×n) × B(n×p) is valid only when inner dimensions match (n = n) and yields an m×p matrix.',
    sourceType: 'preloaded',
  },
  {
    id: 'ka_10_math',
    boardTag: 'STATE',
    stateTag: 'Karnataka',
    gradeBand: 'Secondary (9-10)',
    subject: 'Mathematics',
    chapter: 'KSEAB Karnataka SSLC: Arithmetic Progressions & Triangles',
    summary: 'nth term an = a + (n-1)d, sum Sn, and Thales Basic Proportionality Theorem.',
    content:
      'KSEAB Karnataka SSLC Mathematics (KTBS): In an Arithmetic Progression (AP) with first term a and common difference d: nth term aₙ = a + (n - 1)d; sum of first n terms Sₙ = (n/2)[2a + (n - 1)d] = (n/2)(a + l). Basic Proportionality Theorem (Thales): a line drawn parallel to one side of a triangle divides the other two sides in the same ratio.',
    sourceType: 'preloaded',
  },
  {
    id: 'wb_10_math',
    boardTag: 'STATE',
    stateTag: 'West Bengal',
    gradeBand: 'Secondary (9-10)',
    subject: 'Mathematics',
    chapter: 'WBBSE Madhyamik Class 10: Simple/Compound Interest & Partnership',
    summary: 'I = PRT/100, compound amount A = P(1 + r/100)ⁿ, and profit sharing ratios.',
    content:
      'WBBSE Madhyamik Mathematics: Simple Interest I = (P × r × t) / 100. Compound Interest Amount A = P(1 + r/100)ⁿ for annual compounding (use r/2 and 2n for half-yearly). In Partnership Business, profit is divided strictly in proportion to (Capital Invested × Time Duration) when investment periods differ.',
    sourceType: 'preloaded',
  },
  {
    id: 'kl_10_math',
    boardTag: 'STATE',
    stateTag: 'Kerala',
    gradeBand: 'Secondary (9-10)',
    subject: 'Mathematics',
    chapter: 'Kerala SCERT Class 10: Circles, Tangents & Geometric Mean',
    summary: 'Angle in a semicircle is 90°, cyclic quadrilaterals, and intersecting chords theorem.',
    content:
      'Kerala SCERT SSLC Mathematics: Angle subtended by an arc at the centre is double the angle subtended at the remaining circle; hence angle in a semicircle is always 90°. Opposite angles of a cyclic quadrilateral sum to 180°. If two chords AB and CD intersect at P, then PA × PB = PC × PD. Radius drawn to point of contact is perpendicular to the tangent.',
    sourceType: 'preloaded',
  },
  {
    id: 'ts_10_sci',
    boardTag: 'STATE',
    stateTag: 'Telangana',
    gradeBand: 'Secondary (9-10)',
    subject: 'Science',
    chapter: 'TS SCERT Telangana Physical Science: Heat, Latent Heat & Refraction',
    summary: 'Specific heat Q = msΔT, latent heat Q = mL, and curved surface refraction.',
    content:
      'Telangana SCERT Physical Science: Specific Heat equation Q = m · s · ΔT, where s for water is 1 cal/g°C (4186 J/kg·K). Principle of Method of Mixtures: Net heat lost by hot body = Net heat gained by cold body. Latent heat of fusion (ice -> water at 0°C) is 80 cal/g; latent heat of vaporization (water -> steam at 100°C) is 540 cal/g.',
    sourceType: 'preloaded',
  },
  {
    id: 'ap_10_sci',
    boardTag: 'STATE',
    stateTag: 'Andhra Pradesh',
    gradeBand: 'Secondary (9-10)',
    subject: 'Science',
    chapter: 'AP SCERT Physical Science: Refraction of Light at Curved Surfaces',
    summary: 'Lens maker formula, concave/convex ray diagrams, and Snell refraction.',
    content:
      'Andhra Pradesh SCERT Class 10 Physical Science: Refraction across a spherical interface obeys n₂/v - n₁/u = (n₂ - n₁)/R. Lens Maker Formula: 1/f = (n - 1)(1/R₁ - 1/R₂). Power of lens P = 1/f (in Dioptres when f is in metres); convex lenses have positive power, concave lenses have negative power.',
    sourceType: 'preloaded',
  },
  {
    id: 'mp_10_math',
    boardTag: 'STATE',
    stateTag: 'Madhya Pradesh',
    gradeBand: 'Secondary (9-10)',
    subject: 'Mathematics',
    chapter: 'MPBSE Madhya Pradesh Board: Pair of Linear Equations & Consistency',
    summary: 'Unique solution, infinite solutions, and parallel lines ratio tests (a₁/a₂, b₁/b₂, c₁/c₂).',
    content:
      'MPBSE Class 10 Mathematics: For a₁x + b₁y + c₁ = 0 and a₂x + b₂y + c₂ = 0: (1) If a₁/a₂ ≠ b₁/b₂ -> intersecting lines, unique solution (consistent); (2) If a₁/a₂ = b₁/b₂ = c₁/c₂ -> coincident lines, infinitely many solutions; (3) If a₁/a₂ = b₁/b₂ ≠ c₁/c₂ -> parallel lines, no solution (inconsistent).',
    sourceType: 'preloaded',
  },
  {
    id: 'pb_10_sci',
    boardTag: 'STATE',
    stateTag: 'Punjab',
    gradeBand: 'Secondary (9-10)',
    subject: 'Science',
    chapter: 'PSEB Punjab Board Class 10: Metals, Non-Metals & Reactivity Series',
    summary: 'Amphoteric oxides, ionic bonding, calcination vs roasting, and corrosion prevention.',
    content:
      'PSEB Class 10 Science: Metals donate valence electrons to form cations; Aluminium oxide (Al₂O₃) and Zinc oxide (ZnO) are amphoteric (react with both acids and bases). Roasting heats sulphide ores in excess air (2ZnS + 3O₂ -> 2ZnO + 2SO₂), whereas Calcination heats carbonate ores in limited air (ZnCO₃ -> ZnO + CO₂). Galvanisation coats iron with zinc to prevent rusting.',
    sourceType: 'preloaded',
  },
  {
    id: 'hr_10_math',
    boardTag: 'STATE',
    stateTag: 'Haryana',
    gradeBand: 'Secondary (9-10)',
    subject: 'Mathematics',
    chapter: 'HBSE Haryana Board Class 10: Heights, Distances & Trigonometry Applications',
    summary: 'Angle of elevation vs depression, standard tan 30°/45°/60° right-triangle modeling.',
    content:
      'HBSE Class 10 Mathematics: Angle of elevation is formed above the horizontal line of sight when looking up; angle of depression is formed below the horizontal when looking down (equal by alternate interior angles). Key ratios: tan 30° = 1/√3, tan 45° = 1, tan 60° = √3. Always sketch the right triangle first and mark known height or horizontal base.',
    sourceType: 'preloaded',
  },
  {
    id: 'od_10_math',
    boardTag: 'STATE',
    stateTag: 'Odisha',
    gradeBand: 'Secondary (9-10)',
    subject: 'Mathematics',
    chapter: 'BSE Odisha Madhyama Class 10: Quadratic Equations & Probability',
    summary: 'Factorisation, Sridharacharya formula, and classical sample space probability.',
    content:
      'BSE Odisha Class 10 Algebra: By Sridharacharya formula, roots of ax² + bx + c = 0 are x = (-b ± √(b² - 4ac)) / 2a. Probability of an event E is P(E) = (Favourable Outcomes) / (Total Equally Likely Outcomes), with 0 ≤ P(E) ≤ 1 and P(E) + P(not E) = 1.',
    sourceType: 'preloaded',
  },
  {
    id: 'as_10_sci',
    boardTag: 'STATE',
    stateTag: 'Assam',
    gradeBand: 'Secondary (9-10)',
    subject: 'Science',
    chapter: 'SEBA Assam HSLC Class 10: Periodic Classification & Biodiversity',
    summary: 'Modern periodic law, atomic radius/valency trends, and North-East sustainable conservation.',
    content:
      'SEBA Assam Class 10 General Science: Modern Periodic Law states that properties of elements are a periodic function of their atomic numbers. Across a period (left to right), atomic radius decreases due to higher nuclear charge while non-metallic character increases; down a group, atomic radius increases as new electron shells are added.',
    sourceType: 'preloaded',
  },
  {
    id: 'jh_10_math',
    boardTag: 'STATE',
    stateTag: 'Jharkhand',
    gradeBand: 'Secondary (9-10)',
    subject: 'Mathematics',
    chapter: 'JAC Jharkhand Board Class 10: Areas Related to Circles & Sectors',
    summary: 'Sector area (θ/360)πr², arc length (θ/360)2πr, and segment area.',
    content:
      'JAC Class 10 Mathematics: For a circle of radius r and central angle θ (degrees): Length of arc = (θ/360) × 2πr. Area of sector = (θ/360) × πr². Area of minor segment = Area of sector - Area of corresponding triangle. Area of ring between concentric circles = π(R² - r²).',
    sourceType: 'preloaded',
  },
  {
    id: 'cg_10_sci',
    boardTag: 'STATE',
    stateTag: 'Chhattisgarh',
    gradeBand: 'Secondary (9-10)',
    subject: 'Science',
    chapter: 'CGBSE Chhattisgarh Board Class 10: Acid-Base Chemistry & Energy Sources',
    summary: 'Strong vs weak acids, chlor-alkali process, and thermal vs solar power conversion.',
    content:
      'CGBSE Class 10 Science: Strong acids (HCl, H₂SO₄) ionise completely in water producing high H⁺(aq) concentration; weak acids (CH₃COOH) ionise partially. Chlor-Alkali Process electrolyses brine (NaCl + H₂O) to yield NaOH, Cl₂ at anode, and H₂ at cathode. Renewable solar cells convert sunlight directly into DC electricity via silicon p-n junctions.',
    sourceType: 'preloaded',
  },
  {
    id: 'uk_10_math',
    boardTag: 'STATE',
    stateTag: 'Uttarakhand',
    gradeBand: 'Secondary (9-10)',
    subject: 'Mathematics',
    chapter: 'UBSE Uttarakhand Board Class 10: Surface Areas & Volumes',
    summary: 'Combination solids (hemisphere on cone/cylinder) and conversion of solids.',
    content:
      'UBSE Class 10 Mathematics: When combining solids (e.g., hemisphere mounted on a cylinder), compute Total Surface Area using only visible curved surfaces—do not double-count hidden circular bases. When melting and recasting one metallic solid into another, total Volume remains conserved.',
    sourceType: 'preloaded',
  },
  {
    id: 'hp_10_sci',
    boardTag: 'STATE',
    stateTag: 'Himachal Pradesh',
    gradeBand: 'Secondary (9-10)',
    subject: 'Science',
    chapter: 'HPBOSE Class 10: Reflection, Spherical Mirrors & Magnification',
    summary: 'Sign convention (New Cartesian), mirror equation 1/f = 1/v + 1/u, and real vs virtual images.',
    content:
      'HPBOSE Class 10 Science: New Cartesian Sign Convention places the pole at the origin, object always to the left (u < 0), heights above principal axis positive. Mirror Formula: 1/f = 1/v + 1/u. Magnification m = hᵢ/hₒ = -v/u (negative m = real & inverted image; positive m = virtual & erect image).',
    sourceType: 'preloaded',
  },
  {
    id: 'ga_10_math',
    boardTag: 'STATE',
    stateTag: 'Goa',
    gradeBand: 'Secondary (9-10)',
    subject: 'Mathematics',
    chapter: 'GBSHSE Goa SSC Class 10: Trigonometry Identities & Circles',
    summary: 'Complementary angles, sin²θ + cos²θ = 1 proofs, and equal tangents theorem.',
    content:
      'GBSHSE Goa SSC Mathematics: Lengths of tangents drawn from an external point to a circle are always equal (PA = PB), and the line joining the centre to the external point bisects the angle between the tangents. Fundamental Identity: sin²θ + cos²θ = 1, from which sec²θ - tan²θ = 1 and cosec²θ - cot²θ = 1 follow directly.',
    sourceType: 'preloaded',
  },
  {
    id: 'dl_10_math',
    boardTag: 'STATE',
    stateTag: 'Delhi (NCT)',
    gradeBand: 'Secondary (9-10)',
    subject: 'Mathematics',
    chapter: 'DBSE / DoE Delhi Class 10: Case-Study Quadratic & AP Applications',
    summary: 'Competency-based word problem translation into quadratic equations and AP sums.',
    content:
      'DBSE / DoE Delhi Class 10 Mathematics: To solve competency case-study problems: (1) Define unknown x clearly with units; (2) Translate speed/time (t = d/v) or area statements into ax² + bx + c = 0; (3) Discard negative roots when quantity represents length, speed, or time; (4) Verify against the original scenario.',
    sourceType: 'preloaded',
  },
  {
    id: 'jk_10_sci',
    boardTag: 'STATE',
    stateTag: 'Jammu & Kashmir',
    gradeBand: 'Secondary (9-10)',
    subject: 'Science',
    chapter: 'JKBOSE Class 10: Atmospheric Refraction, Tyndall Effect & Ecology',
    summary: 'Twinkling of stars, scattering of blue sky vs red sunset, and food-web 10% energy law.',
    content:
      'JKBOSE Class 10 Science: Twinkling of stars occurs due to continuous atmospheric refraction of starlight through air layers of varying refractive index. Rayleigh scattering scatters shorter blue wavelengths more strongly than longer red wavelengths. In ecosystems, Lindeman 10% Law states only ~10% of chemical energy transfers from one trophic level to the next.',
    sourceType: 'preloaded',
  },

  // ---------- GLOBAL BOARDS & UNDERGRADUATE ----------
  {
    id: 'ib_igcse_math',
    boardTag: 'IB',
    gradeBand: 'Senior Secondary (11-12)',
    subject: 'Mathematics',
    chapter: 'IB / IGCSE Functions, Vectors & Integration',
    summary: 'Inverse functions, dot product a·b = |a||b|cosθ, and definite integrals for area.',
    content:
      'To find an inverse function f⁻¹(x), swap x and y in y = f(x) and solve for y (graph reflects across line y = x). Vector Dot Product a · b = |a||b|cosθ = a₁b₁ + a₂b₂ + a₃b₃; perpendicular vectors have dot product = 0. Definite integral ∫ₐᵇ f(x)dx gives signed area between f(x) and the x-axis from x = a to b.',
    sourceType: 'preloaded',
  },
  {
    id: 'ug_ml_core',
    boardTag: 'UNIVERSITY',
    gradeBand: 'Undergraduate',
    subject: 'Machine Learning & AI',
    chapter: 'Supervised Learning, Cross-Validation & Zero Data Leakage',
    summary: 'Train/test split, bias-variance tradeoff, k-fold CV, and leakage-free preprocessing.',
    content:
      'Data leakage occurs when test-set statistics (mean, scaling, or target-derived features) leak into training, inflating validation scores. Always split data first (or fit preprocessing strictly inside each fold of k-fold cross-validation). Random Forests average bootstrapped CART trees trained on random feature subsets to reduce variance. Compare models against simple baselines using MAE, RMSE, R², and minority-class recall.',
    sourceType: 'preloaded',
  },

  // ---------- EXPANDED CORE SUBJECTS (ENGLISH, LANGUAGES, CHEM, BIO, CS, GEOGRAPHY) ----------
  {
    id: 'cbse_1_5_eng',
    boardTag: 'CBSE',
    gradeBand: 'Primary (1-5)',
    subject: 'English',
    chapter: 'Primary Grammar: Nouns, Verbs, Tenses & Picture Comprehension',
    summary: 'Parts of speech basics, simple present/past/future sentences, and reading comprehension.',
    content:
      'A Noun names a person, place, animal, or thing (Common vs Proper nouns always begin with capital letters for specific names). A Verb shows action or state of being. Simple Present describes habits (She reads every evening), Simple Past describes completed actions (He solved the puzzle yesterday), and Simple Future uses will/shall (We will revise tomorrow). Always check subject-verb agreement: singular nouns take singular verbs.',
    sourceType: 'preloaded',
  },
  {
    id: 'cbse_6_8_eng',
    boardTag: 'CBSE',
    gradeBand: 'Middle (6-8)',
    subject: 'English',
    chapter: 'Middle English: Active & Passive Voice, Clauses & Formal Letters',
    summary: 'Voice transformation rules, main vs subordinate clauses, and crisp formal letter structure.',
    content:
      'In Active Voice, the subject performs the action (Riya wrote a poem). In Passive Voice, the object becomes the focus (A poem was written by Riya — use appropriate form of "be" + past participle V3). A clause contains a subject and finite verb: independent clauses stand alone while dependent clauses start with subordinating conjunctions (because, although, when). Formal letters include Sender Address, Date, Receiver Address, Subject, Salutation, Body, and Complimentary Close.',
    sourceType: 'preloaded',
  },
  {
    id: 'cbse_6_8_sst',
    boardTag: 'CBSE',
    gradeBand: 'Middle (6-8)',
    subject: 'Social Science',
    chapter: 'Middle Civics & Geography: Constitution, Resources & Climate',
    summary: 'Fundamental Rights, renewable vs non-renewable resources, and monsoon/climate factors.',
    content:
      'Resources are classified as Natural (renewable like solar/wind vs non-renewable like coal/petroleum), Human-made, and Human resources. Sustainable development balances present needs without depleting future capacity. In Civics, the Indian Constitution guarantees Fundamental Rights (Equality, Freedom, Against Exploitation, Religion, Culture & Education, Constitutional Remedies) upheld by an independent Judiciary.',
    sourceType: 'preloaded',
  },
  {
    id: 'cbse_6_8_cs',
    boardTag: 'CBSE',
    gradeBand: 'Middle (6-8)',
    subject: 'Computer Science',
    chapter: 'Algorithms, Flowcharts, Variables & Loop Logic',
    summary: 'Step-by-step problem decomposition, flowchart symbols, conditionals, and loops.',
    content:
      'An Algorithm is a finite, clear step-by-step procedure to solve a problem. Flowcharts visualize algorithms using Ovals (Start/Stop), Parallelograms (Input/Output), Rectangles (Process), and Diamonds (Decision yes/no). Variables store named data values in memory. Conditionals (if/else) choose branches based on Boolean tests, while Loops (for, while) repeat instructions efficiently until a stopping condition becomes false.',
    sourceType: 'preloaded',
  },
  {
    id: 'cbse_9_10_eng',
    boardTag: 'CBSE',
    gradeBand: 'Secondary (9-10)',
    subject: 'English',
    chapter: 'Secondary English: Reported Speech, Modals, Determiners & Analytical Paragraphs',
    summary: 'Direct-to-indirect speech tense backshift, modal auxiliaries, and data-driven writing.',
    content:
      'In Reported Speech: when the reporting verb is past ("said"), present tenses backshift one step to past ("is" -> "was", "will" -> "would", "today" -> "that day"); universal truths keep their original tense. Modals express ability (can/could), obligation (must/should), or possibility (may/might) and always take base verb V1. An Analytical Paragraph summarizes chart or table trends in 100–120 words using comparative connectors without personal opinion.',
    sourceType: 'preloaded',
  },
  {
    id: 'cbse_9_10_lang',
    boardTag: 'CBSE',
    gradeBand: 'Secondary (9-10)',
    subject: 'Hindi / Second Language',
    chapter: 'Vyakaran Core: Sandhi, Samas, Pad Parichay & Unseen Passage',
    summary: 'Word joining (Sandhi), compound reduction (Samas), and structured unseen passage answers.',
    content:
      'Sandhi joins two neighboring sounds (Swar, Vyanjan, Visarga Sandhi — e.g. Vidya + Alaya = Vidyalaya). Samas combines two or more words into a compact compound (Tatpurush, Dwandwa, Bahuvrihi, Avyayibhav). For Unseen Passage comprehension: underline clue phrases, answer in full sentences in your own clear words rather than copying whole paragraphs, and verify exact tense.',
    sourceType: 'preloaded',
  },
  {
    id: 'cbse_9_10_cs',
    boardTag: 'CBSE',
    gradeBand: 'Secondary (9-10)',
    subject: 'Computer Science',
    chapter: 'Python Foundations, HTML Semantics & Digital Safety',
    summary: 'Python data types, conditionals/loops, HTML structure tags, and safe cyber habits.',
    content:
      'Python Core: int, float, str, list (mutable [...]), and tuple (immutable (...)). Indentation defines code blocks inside if/elif/else and for/while loops. HTML5 organizes pages semantically with <header>, <main>, <section>, <article>, and <footer>. Digital Safety: use strong unique passwords with two-factor authentication, verify HTTPS links before login, and never share OTPs.',
    sourceType: 'preloaded',
  },
  {
    id: 'cbse_11_12_chem',
    boardTag: 'CBSE',
    gradeBand: 'Senior Secondary (11-12)',
    subject: 'Chemistry',
    chapter: 'Chemical Bonding, Thermodynamics & Organic IUPAC Basics',
    summary: 'VSEPR geometry, hybridization, Gibbs energy ΔG = ΔH - TΔS, and functional group priority.',
    content:
      'VSEPR Theory predicts molecular geometry by minimizing electron-pair repulsion (CH4 tetrahedral 109.5°, NH3 trigonal pyramidal 107°, H2O bent 104.5°). First Law of Thermodynamics: ΔU = q + w. Spontaneity depends on Gibbs Free Energy ΔG = ΔH - TΔS: a reaction is spontaneous at constant T, P when ΔG < 0. In Organic IUPAC naming: choose the longest continuous carbon chain containing the principal functional group and number from the end giving it the lowest locant.',
    sourceType: 'preloaded',
  },
  {
    id: 'cbse_11_12_bio',
    boardTag: 'CBSE',
    gradeBand: 'Senior Secondary (11-12)',
    subject: 'Biology',
    chapter: 'Cell Cycle, Molecular Genetics (DNA -> RNA -> Protein) & Ecology',
    summary: 'Mitosis vs meiosis stages, Central Dogma transcription/translation, and ecological pyramids.',
    content:
      'Mitosis produces two genetically identical diploid daughter cells for growth/repair; Meiosis halves chromosome number (2n -> n) across two divisions with crossing-over in Prophase I for genetic variation. Central Dogma: DNA replicates semi-conservatively (DNA polymerase 5\'->3\'), transcribes into mRNA via RNA polymerase, and translates codons into polypeptides on ribosomes. Ecological energy pyramids are always upright because only ~10% energy transfers upward per trophic level.',
    sourceType: 'preloaded',
  },
  {
    id: 'cbse_11_12_eng',
    boardTag: 'CBSE',
    gradeBand: 'Senior Secondary (11-12)',
    subject: 'English',
    chapter: 'Senior English: Note-Making, Precis, Report Writing & Literary Analysis',
    summary: 'Hierarchical decimal outline note-making, objective press/school reports, and theme quotes.',
    content:
      'Note-Making uses numbered headings (1, 1.1, 1.2) with crisp phrases (no full sentences) plus a key box listing 4–6 recognizable abbreviations, followed by an 80-word Summary. Report Writing records who, what, when, where, and outcomes objectively in past tense and third person. When answering literature extract questions, link literary devices (metaphor, irony, symbolism) directly to character motivation and central theme.',
    sourceType: 'preloaded',
  },
  {
    id: 'cbse_11_12_cs',
    boardTag: 'CBSE',
    gradeBand: 'Senior Secondary (11-12)',
    subject: 'Computer Science',
    chapter: 'Python Recursion, Stack/Queue Data Structures & SQL Queries',
    summary: 'Base vs recursive cases, LIFO Stack vs FIFO Queue, and SELECT/GROUP BY/JOIN SQL syntax.',
    content:
      'Every recursive function requires a clear Base Case (termination) and Recursive Step moving toward it. Stack follows LIFO (Last-In First-Out: push/pop at top); Queue follows FIFO (First-In First-Out: enqueue rear, dequeue front). SQL Query Order: SELECT columns FROM table WHERE row_filter GROUP BY group_col HAVING group_filter ORDER BY sort_col DESC; never confuse WHERE (filters rows before grouping) with HAVING (filters aggregated groups).',
    sourceType: 'preloaded',
  },
];

const CUSTOM_BOOKS_KEY = 'spa_custom_textbooks_v1';
const IDB_NAME = 'spa_textbook_library_db';
const IDB_STORE = 'chapters';
const IDB_VERSION = 1;

function openTextbookDb(): Promise<IDBDatabase | null> {
  if (typeof window === 'undefined' || !('indexedDB' in window)) {
    return Promise.resolve(null);
  }
  return new Promise((resolve) => {
    try {
      const req = window.indexedDB.open(IDB_NAME, IDB_VERSION);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(IDB_STORE)) {
          db.createObjectStore(IDB_STORE, { keyPath: 'id' });
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

function sortByCreatedDesc(items: ChapterDoc[]): ChapterDoc[] {
  return [...items].sort((a, b) => {
    const tA = a.createdAt ? new Date(a.createdAt).getTime() : 0;
    const tB = b.createdAt ? new Date(b.createdAt).getTime() : 0;
    return tB - tA;
  });
}

export function loadCustomChapters(): ChapterDoc[] {
  try {
    const raw = localStorage.getItem(CUSTOM_BOOKS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export async function loadCustomChaptersAsync(): Promise<ChapterDoc[]> {
  const localItems = loadCustomChapters();
  const db = await openTextbookDb();
  if (!db) return sortByCreatedDesc(localItems);

  try {
    const idbItems = await new Promise<ChapterDoc[]>((resolve) => {
      const tx = db.transaction(IDB_STORE, 'readonly');
      const store = tx.objectStore(IDB_STORE);
      const req = store.getAll();
      req.onsuccess = () => resolve(Array.isArray(req.result) ? (req.result as ChapterDoc[]) : []);
      req.onerror = () => resolve([]);
    });

    // Migrate any legacy localStorage items seamlessly into IndexedDB
    const mergedMap = new Map<string, ChapterDoc>();
    for (const item of idbItems) mergedMap.set(item.id, item);
    if (localItems.length > 0) {
      const writeTx = db.transaction(IDB_STORE, 'readwrite');
      const writeStore = writeTx.objectStore(IDB_STORE);
      for (const item of localItems) {
        if (!mergedMap.has(item.id)) {
          mergedMap.set(item.id, item);
          writeStore.put(item);
        }
      }
      // Keep only compact backup or clear oversized localStorage cache once migrated
      try {
        localStorage.removeItem(CUSTOM_BOOKS_KEY);
      } catch {
        // Ignore storage errors
      }
    }
    return sortByCreatedDesc(Array.from(mergedMap.values()));
  } catch {
    return sortByCreatedDesc(localItems);
  }
}

export function saveCustomChapter(doc: ChapterDoc): ChapterDoc[] {
  const existing = loadCustomChapters();
  const next = [doc, ...existing.filter((d) => d.id !== doc.id)];
  try {
    localStorage.setItem(CUSTOM_BOOKS_KEY, JSON.stringify(next));
  } catch {
    // Fallback handled by saveCustomChapterAsync (IndexedDB)
  }
  return next;
}

export async function saveCustomChapterAsync(
  doc: ChapterDoc
): Promise<{ chapters: ChapterDoc[]; storageWarning?: string }> {
  const db = await openTextbookDb();
  if (db) {
    try {
      await new Promise<void>((resolve, reject) => {
        const tx = db.transaction(IDB_STORE, 'readwrite');
        tx.objectStore(IDB_STORE).put(doc);
        tx.oncomplete = () => resolve();
        tx.onerror = () => reject(tx.error);
      });
      const chapters = await loadCustomChaptersAsync();
      return { chapters };
    } catch {
      // Fall back to localStorage below
    }
  }

  const existing = loadCustomChapters();
  const next = sortByCreatedDesc([doc, ...existing.filter((d) => d.id !== doc.id)]);
  try {
    localStorage.setItem(CUSTOM_BOOKS_KEY, JSON.stringify(next));
    return { chapters: next };
  } catch {
    // Strip large image binary from localStorage fallback if browser blocks IndexedDB and quota is full
    const lightDoc: ChapterDoc = { ...doc, imageBase64: undefined, imageMimeType: undefined };
    const lightNext = sortByCreatedDesc([lightDoc, ...existing.filter((d) => d.id !== doc.id)]);
    try {
      localStorage.setItem(CUSTOM_BOOKS_KEY, JSON.stringify(lightNext));
    } catch {
      // Ignore
    }
    return {
      chapters: next,
      storageWarning: 'Saved for this session (browser storage quota is nearly full).',
    };
  }
}

export function deleteCustomChapter(id: string): ChapterDoc[] {
  const next = loadCustomChapters().filter((d) => d.id !== id);
  try {
    localStorage.setItem(CUSTOM_BOOKS_KEY, JSON.stringify(next));
  } catch {
    // Ignore
  }
  return next;
}

export async function deleteCustomChapterAsync(id: string): Promise<ChapterDoc[]> {
  deleteCustomChapter(id);
  const db = await openTextbookDb();
  if (db) {
    try {
      await new Promise<void>((resolve) => {
        const tx = db.transaction(IDB_STORE, 'readwrite');
        tx.objectStore(IDB_STORE).delete(id);
        tx.oncomplete = () => resolve();
        tx.onerror = () => resolve();
      });
    } catch {
      // Ignore
    }
  }
  return loadCustomChaptersAsync();
}

export async function compressDataUrl(
  dataUrl: string,
  maxWidth = 1400,
  quality = 0.82
): Promise<{ base64: string; mimeType: string }> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => {
      const scale = img.width > maxWidth ? maxWidth / img.width : 1;
      const w = Math.max(1, Math.round(img.width * scale));
      const h = Math.max(1, Math.round(img.height * scale));
      const canvas = document.createElement('canvas');
      canvas.width = w;
      canvas.height = h;
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        const comma = dataUrl.indexOf(',');
        resolve({ base64: comma > -1 ? dataUrl.slice(comma + 1) : dataUrl, mimeType: 'image/jpeg' });
        return;
      }
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, w, h);
      ctx.drawImage(img, 0, 0, w, h);
      const outUrl = canvas.toDataURL('image/jpeg', quality);
      const comma = outUrl.indexOf(',');
      resolve({
        base64: comma > -1 ? outUrl.slice(comma + 1) : outUrl,
        mimeType: 'image/jpeg',
      });
    };
    img.onerror = () => reject(new Error('Could not process image file.'));
    img.src = dataUrl;
  });
}

export async function compressImageFile(
  file: File,
  maxWidth = 1400,
  quality = 0.82
): Promise<{ base64: string; mimeType: string }> {
  const dataUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(new Error('Failed to read selected image.'));
    reader.readAsDataURL(file);
  });
  return compressDataUrl(dataUrl, maxWidth, quality);
}

export function mapStandardToGradeBand(standard: string): GradeBand {
  if (standard.startsWith('Undergraduate')) return 'Undergraduate';
  if (standard.startsWith('Class 11') || standard.startsWith('Class 12')) {
    return 'Senior Secondary (11-12)';
  }
  if (standard.startsWith('Class 9') || standard.startsWith('Class 10')) {
    return 'Secondary (9-10)';
  }
  if (
    standard.startsWith('Class 6') ||
    standard.startsWith('Class 7') ||
    standard.startsWith('Class 8')
  ) {
    return 'Middle (6-8)';
  }
  return 'Primary (1-5)';
}

function isSameStateOrRegionalCompanion(stateTag: string | undefined, profileState: string): boolean {
  if (!stateTag) return false;
  if (stateTag === profileState) return true;
  if (profileState === 'Dadra & Nagar Haveli and Daman & Diu' && stateTag === 'Gujarat') return true;
  if (profileState === 'Lakshadweep' && stateTag === 'Kerala') return true;
  if (profileState === 'Ladakh' && stateTag === 'Jammu & Kashmir') return true;
  if (profileState === 'Puducherry' && stateTag === 'Tamil Nadu') return true;
  return false;
}

export function filterChaptersForProfile(
  allChapters: ChapterDoc[],
  profile: StudentProfile,
  includeAllBoards = false
): ChapterDoc[] {
  if (includeAllBoards) return allChapters;
  const band = mapStandardToGradeBand(profile.standard);

  // User-saved (uploaded + AI-generated) + State-specific chapters first, followed by grade-band core companions
  const userSaved: ChapterDoc[] = [];
  const stateExact: ChapterDoc[] = [];
  const boardExact: ChapterDoc[] = [];
  const companionNcert: ChapterDoc[] = [];

  for (const doc of allChapters) {
    if (doc.sourceType === 'uploaded' || doc.sourceType === 'ai-generated') {
      userSaved.push(doc);
      continue;
    }

    if (profile.board === 'STATE') {
      if (doc.boardTag === 'STATE' && isSameStateOrRegionalCompanion(doc.stateTag, profile.state)) {
        stateExact.push(doc);
        continue;
      }
      if (doc.boardTag === 'CBSE' && doc.gradeBand === band) {
        companionNcert.push(doc);
      }
      continue;
    }

    if (doc.gradeBand !== band) continue;

    if (profile.board === 'CBSE' || profile.board === 'NIOS') {
      if (doc.boardTag === 'CBSE') boardExact.push(doc);
    } else if (profile.board === 'ICSE') {
      if (doc.boardTag === 'ICSE') boardExact.push(doc);
      else if (doc.boardTag === 'CBSE') companionNcert.push(doc);
    } else if (profile.board === 'IB' || profile.board === 'IGCSE') {
      if (doc.boardTag === 'IB') boardExact.push(doc);
      else if (doc.boardTag === 'CBSE') companionNcert.push(doc);
    } else if (profile.board === 'UNIVERSITY') {
      if (doc.boardTag === 'UNIVERSITY') boardExact.push(doc);
    } else if (doc.boardTag === 'CBSE' || doc.boardTag === 'IB') {
      companionNcert.push(doc);
    }
  }

  stateExact.sort((a, b) => {
    const aFit = a.gradeBand === band ? 0 : 1;
    const bFit = b.gradeBand === band ? 0 : 1;
    return aFit - bFit;
  });

  const combined = [...userSaved, ...stateExact, ...boardExact, ...companionNcert];
  return combined.length > 0 ? combined : allChapters.filter((d) => d.gradeBand === band);
}

export interface BookCoverageSummary {
  stateSpecificCount: number;
  boardCoreCount: number;
  uploadedCount: number;
  aiGeneratedCount: number;
}

export function getBookCoverageSummary(
  allChapters: ChapterDoc[],
  profile: StudentProfile
): BookCoverageSummary {
  const band = mapStandardToGradeBand(profile.standard);
  const uploadedCount = allChapters.filter((d) => d.sourceType === 'uploaded').length;
  const aiGeneratedCount = allChapters.filter((d) => d.sourceType === 'ai-generated').length;
  const stateSpecificCount =
    profile.board === 'STATE'
      ? allChapters.filter(
          (d) => d.boardTag === 'STATE' && isSameStateOrRegionalCompanion(d.stateTag, profile.state)
        ).length
      : 0;
  const boardCoreCount = allChapters.filter(
    (d) =>
      d.sourceType === 'preloaded' &&
      d.gradeBand === band &&
      (d.boardTag === profile.board || (profile.board === 'STATE' && d.boardTag === 'CBSE'))
  ).length;
  return { stateSpecificCount, boardCoreCount, uploadedCount, aiGeneratedCount };
}

export interface ChapterMatchStatus {
  matched: ChapterDoc | null;
  reason: string;
  needsUploadPrompt: boolean;
}

/**
 * Checks whether a matching pre-installed or uploaded book exists for the student's
 * requested subject + chapter/topic query. When missing, signals the UI to ask the student
 * to upload a photo or PDF of their textbook page.
 */
export function checkChapterAvailability(
  allChapters: ChapterDoc[],
  profile: StudentProfile,
  subjectQuery: string,
  topicQuery: string
): ChapterMatchStatus {
  const cleanTopic = topicQuery.trim().toLowerCase();
  const cleanSubj = subjectQuery.trim().toLowerCase();

  // First check user-uploaded books for this subject/topic
  const uploadedForSubject = allChapters.filter(
    (c) =>
      c.sourceType === 'uploaded' &&
      (!cleanSubj || c.subject.toLowerCase().includes(cleanSubj) || cleanSubj.includes(c.subject.toLowerCase()))
  );

  if (uploadedForSubject.length > 0 && cleanTopic) {
    const exactUploaded = uploadedForSubject.find(
      (c) =>
        c.chapter.toLowerCase().includes(cleanTopic) ||
        c.content.toLowerCase().includes(cleanTopic)
    );
    if (exactUploaded) {
      return {
        matched: exactUploaded,
        reason: `Matched your uploaded material: ${exactUploaded.subject} — ${exactUploaded.chapter}`,
        needsUploadPrompt: false,
      };
    }
  }

  const profileBooks = filterChaptersForProfile(allChapters, profile, false);

  // Score candidate chapters by subject + board/state + topic keywords
  const topicWords = cleanTopic
    .replace(/[^a-z0-9\s]/g, ' ')
    .split(/\s+/)
    .filter((w) => w.length > 2);

  let bestDoc: ChapterDoc | null = null;
  let bestScore = 0;

  for (const doc of profileBooks) {
    let score = 0;
    const subjMatch =
      !cleanSubj ||
      doc.subject.toLowerCase().includes(cleanSubj) ||
      cleanSubj.includes(doc.subject.toLowerCase());
    if (subjMatch) score += 3;

    if (profile.board === 'STATE' && doc.stateTag === profile.state) {
      score += 4;
    } else if (doc.boardTag === profile.board) {
      score += 3;
    }

    const haystack = `${doc.chapter} ${doc.summary} ${doc.content}`.toLowerCase();
    let topicHits = 0;
    for (const w of topicWords) {
      if (haystack.includes(w)) topicHits++;
    }
    score += topicHits * 2;

    if (topicHits > 0 && subjMatch && score > bestScore) {
      bestScore = score;
      bestDoc = doc;
    }
  }

  if (bestDoc) {
    return {
      matched: bestDoc,
      reason: `Matched pre-installed chapter: ${bestDoc.chapter} (${bestDoc.stateTag || bestDoc.boardTag})`,
      needsUploadPrompt: false,
    };
  }

  // If user didn't type a specific missing topic yet, allow selecting any matching subject chapter
  if (!cleanTopic) {
    const firstSubj = profileBooks.find(
      (d) =>
        !cleanSubj ||
        d.subject.toLowerCase().includes(cleanSubj) ||
        cleanSubj.includes(d.subject.toLowerCase())
    );
    if (firstSubj) {
      return {
        matched: firstSubj,
        reason: `Pre-installed chapter ready: ${firstSubj.chapter}`,
        needsUploadPrompt: false,
      };
    }
  }

  return {
    matched: null,
    reason: `I do not have a pre-installed textbook chapter matching "${topicQuery || subjectQuery}" for ${profile.board === 'STATE' ? `${profile.state} State Board` : profile.board} (${profile.standard}). Please upload a photo of your textbook page or a PDF chapter so I can read it and explain it step-by-step.`,
    needsUploadPrompt: true,
  };
}

export interface ExtractedPdfResult {
  text: string;
  pageCount: number;
  isScanned: boolean;
  previewImageBase64?: string;
  previewImageMimeType?: string;
}

export async function extractPdfContentClient(file: File): Promise<ExtractedPdfResult> {
  const buffer = await file.arrayBuffer();
  const loadingTask = pdfjsLib.getDocument({ data: new Uint8Array(buffer) });
  const pdf = await loadingTask.promise;
  const maxPages = Math.min(pdf.numPages, 20);
  const pageTexts: string[] = [];

  for (let p = 1; p <= maxPages; p++) {
    const page = await pdf.getPage(p);
    const content = await page.getTextContent();
    const strings = content.items
      .map((item) => ('str' in item ? item.str : ''))
      .filter(Boolean);
    const line = strings.join(' ').trim();
    if (line) pageTexts.push(line);
  }

  const combinedText = pageTexts.join('\n\n').trim();
  const isScanned = combinedText.length < 40;

  let previewImageBase64: string | undefined;
  let previewImageMimeType: string | undefined;

  if (isScanned && pdf.numPages >= 1) {
    try {
      const page1 = await pdf.getPage(1);
      const baseViewport = page1.getViewport({ scale: 1 });
      const targetScale = Math.min(2.0, Math.max(1.0, 1280 / Math.max(1, baseViewport.width)));
      const viewport = page1.getViewport({ scale: targetScale });
      const canvas = document.createElement('canvas');
      canvas.width = Math.round(viewport.width);
      canvas.height = Math.round(viewport.height);
      const ctx = canvas.getContext('2d');
      if (ctx) {
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        await page1.render({
          canvas,
          canvasContext: ctx,
          viewport,
        }).promise;
        const dataUrl = canvas.toDataURL('image/jpeg', 0.84);
        const commaIdx = dataUrl.indexOf(',');
        if (commaIdx > -1) {
          previewImageBase64 = dataUrl.slice(commaIdx + 1);
          previewImageMimeType = 'image/jpeg';
        }
      }
    } catch {
      // If canvas rendering fails on a complex PDF, proceed cleanly with text summary
    }
  }

  return {
    text: combinedText,
    pageCount: pdf.numPages,
    isScanned,
    previewImageBase64,
    previewImageMimeType,
  };
}

export async function extractPdfTextClient(file: File): Promise<string> {
  const res = await extractPdfContentClient(file);
  return res.text;
}

export interface DoubtAnswer {
  source: 'gemini' | 'offline-rag';
  diagnosis: string;
  explanation: string;
  howToStudy: string;
  memorySteps: string[];
  practiceCheck: string;
  suggestedFollowUps?: string[];
  matchedExcerpt?: string;
}

export function solveDoubtOffline(
  question: string,
  chapterDoc: ChapterDoc
): DoubtAnswer {
  const words = question
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .split(/\s+/)
    .filter((w) => w.length > 2);

  const sentences = chapterDoc.content
    .split(/(?<=[.!?])\s+/)
    .filter((s) => s.trim().length > 10);

  const scored = sentences
    .map((sent) => {
      const low = sent.toLowerCase();
      const hits = words.reduce((c, w) => c + (low.includes(w) ? 1 : 0), 0);
      return { sent, hits };
    })
    .sort((a, b) => b.hits - a.hits);

  const topMatches = scored.slice(0, 3).map((s) => s.sent);
  const excerpt = topMatches.join(' ') || chapterDoc.content.slice(0, 420);

  return {
    source: 'offline-rag',
    diagnosis: `Matched concept inside "${chapterDoc.chapter}" (${chapterDoc.subject}).`,
    explanation: `From the textbook material: ${excerpt}`,
    howToStudy:
      'Write the core rule or formula twice from memory, then solve 3 graded examples from easy to medium difficulty.',
    memorySteps: [
      `Step 1 (Anchor): Summarize "${chapterDoc.chapter}" in one core rule or equation.`,
      'Step 2 (Meaning): Verify what each variable or key term stands for before plugging in values.',
      'Step 3 (Active Recall): Close the book and explain the concept aloud in 60 seconds.',
    ],
    practiceCheck: `Try writing a clear 3-line answer to "${question.trim()}" with one worked example.`,
    matchedExcerpt: excerpt,
  };
}
