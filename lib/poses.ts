// Stick figures for the Coach's poses: an original set, drawn from joint angles so every figure has the
// same proportions. Angles are in degrees on screen: 0 points right (the way the figure faces), 90 down,
// 180 left, -90 up. The first leg and arm in each list is the near one (drawn solid); the second is the far one.

export type Point = [number, number];

type Spec = {
  /** Torso: from the pelvis to the base of the neck. */
  t: number;
  /** Curve of the spine: positive rounds the back, negative arches it. */
  b?: number;
  /** Direction from the neck to the head. Defaults to the torso's. */
  h?: number;
  /** Legs: [thigh, shin, foot?] for the near leg, then the far leg. */
  L: [number, number, number?][];
  /** Arms: [upper arm, forearm] for the near arm, then the far arm. */
  A: [number, number][];
  /** Draw a chair under the pelvis. */
  chair?: boolean;
};

const LEN = { torso: 28, neck: 8.5, upper: 14, fore: 13, thigh: 21, shin: 21, foot: 5, head: 4.8 };

const P = {
  stand: [
    [90, 90],
    [91, 91],
  ] as [number, number][],
};

/** Each pose by key. Keys are the English names in the Coach's pose list, simplified. */
const SPECS: Record<string, Spec> = {
  "easy-seat": { t: -90, L: [[6, 176], [4, 178]], A: [[70, 20], [72, 22]] },
  "hero-pose": { t: -90, L: [[10, 180, 180], [9, 180, 180]], A: [[80, 10], [82, 12]] },
  "childs-pose": { t: 15, b: 3, h: 40, L: [[30, 180, 180], [31, 180, 180]], A: [[8, 0], [10, 2]] },
  tabletop: { t: 0, h: 5, L: [[90, 180, 180], [92, 180, 180]], A: [[90, 90], [92, 92]] },
  "cat-cow": { t: 0, b: 6, h: 50, L: [[90, 180, 180], [92, 180, 180]], A: [[90, 90], [92, 92]] },
  "thread-the-needle": { t: 18, h: 30, L: [[90, 180, 180], [92, 180, 180]], A: [[150, 175], [-95, -95]] },
  "downward-facing-dog": { t: 48, h: 60, L: [[122, 122], [124, 124]], A: [[48, 48], [50, 50]] },
  "puppy-pose": { t: 32, b: -2, h: 40, L: [[90, 180, 180], [92, 180, 180]], A: [[5, 0], [7, 2]] },
  "mountain-pose": { t: -90, L: P.stand, A: [[95, 92], [93, 90]] },
  "upward-salute": { t: -90, b: -2, h: -95, L: P.stand, A: [[-96, -96], [-98, -98]] },
  "standing-forward-fold": { t: 82, b: 2, h: 92, L: [[92, 90], [93, 91]], A: [[30, 120], [32, 118]] },
  "halfway-lift": { t: 5, h: 10, L: [[92, 90], [93, 91]], A: [[85, 90], [87, 92]] },
  "chair-pose": { t: -60, h: -62, L: [[40, 110], [42, 112]], A: [[-62, -62], [-64, -64]] },
  "low-lunge": { t: -90, b: -3, h: -92, L: [[20, 90], [135, 180, 180]], A: [[-95, -95], [-97, -97]] },
  "high-lunge": { t: -82, h: -84, L: [[20, 95], [150, 150, 60]], A: [[-85, -85], [-87, -87]] },
  "crescent-lunge-twist": { t: -65, h: -60, L: [[20, 95], [150, 150, 60]], A: [[100, -40], [55, -140]] },
  "warrior-i": { t: -90, h: -92, L: [[25, 95], [145, 145, 0]], A: [[-93, -93], [-95, -95]] },
  "warrior-ii": { t: -90, L: [[10, 90], [155, 155, 0]], A: [[0, 0], [180, 180]] },
  "warrior-iii": { t: 0, h: 2, L: [[90, 90], [180, 180, 90]], A: [[0, 0], [2, 2]] },
  "humble-warrior": { t: 30, h: 45, L: [[25, 95], [145, 145, 0]], A: [[-150, -150], [-153, -153]] },
  "reverse-warrior": { t: -110, b: -2, h: -115, L: [[10, 90], [155, 155, 0]], A: [[-118, -118], [118, 118]] },
  "extended-side-angle": { t: -22, h: -25, L: [[10, 90], [155, 155, 0]], A: [[-25, -25], [92, 92]] },
  "triangle-pose": { t: -8, h: -10, L: [[60, 60], [120, 120, 0]], A: [[90, 90], [-90, -90]] },
  "revolved-triangle": { t: 5, h: 8, L: [[60, 60], [120, 120, 0]], A: [[92, 92], [-88, -88]] },
  "half-moon": { t: 0, h: 0, L: [[90, 90], [180, 180, 180]], A: [[90, 90], [-90, -90]] },
  "pyramid-pose": { t: 70, b: 2, h: 80, L: [[68, 72], [115, 115, 0]], A: [[78, 100], [80, 102]] },
  "wide-legged-forward-fold": { t: 90, b: 2, h: 90, L: [[70, 70, 0], [110, 110, 180]], A: [[-10, 100], [190, 80]] },
  "goddess-pose": { t: -90, L: [[35, 90, 0], [145, 90, 180]], A: [[0, -90], [180, -90]] },
  "tree-pose": { t: -90, h: -92, L: [[90, 90], [22, 150, 150]], A: [[-93, -93], [-95, -95]] },
  "eagle-pose": { t: -75, h: -80, L: [[60, 110], [64, 106]], A: [[0, -85], [5, -95]] },
  "dancers-pose": { t: -35, h: -40, L: [[90, 90], [150, -110, -110]], A: [[-30, -30], [150, 200]] },
  "garland-pose": { t: -80, h: -85, L: [[-20, 110], [-18, 112]], A: [[60, -70], [62, -72]] },
  "plank-pose": { t: -8, h: -8, L: [[172, 172], [173, 173]], A: [[90, 90], [91, 91]] },
  "knees-chest-chin": { t: 25, h: 15, L: [[105, 180, 180], [106, 180, 180]], A: [[170, 70], [172, 72]] },
  "four-limbed-staff": { t: -2, h: -2, L: [[178, 178], [179, 179]], A: [[135, 80], [137, 82]] },
  "cobra-pose": { t: -30, b: -3, h: -45, L: [[180, 180, 180], [181, 181, 181]], A: [[120, 60], [122, 62]] },
  "upward-facing-dog": { t: -55, b: -4, h: -80, L: [[175, 178, 180], [176, 179, 180]], A: [[95, 95], [97, 97]] },
  "sphinx-pose": { t: -22, b: -2, h: -35, L: [[180, 180, 180], [181, 181, 181]], A: [[95, 0], [97, 2]] },
  "locust-pose": { t: -15, h: -20, L: [[170, 172, 172], [171, 173, 173]], A: [[170, 170], [172, 172]] },
  "bow-pose": { t: -35, b: -3, h: -45, L: [[165, -45, -45], [166, -43, -43]], A: [[192, 192], [193, 193]] },
  "side-plank": { t: -20, h: -20, L: [[160, 160], [161, 161]], A: [[90, 90], [-90, -90]] },
  "crow-pose": { t: 25, h: 30, L: [[25, 165], [27, 167]], A: [[90, 90], [92, 92]] },
  "camel-pose": { t: -110, b: -6, h: -160, L: [[90, 180, 180], [91, 180, 180]], A: [[112, 108], [114, 110]] },
  "bridge-pose": { t: 160, b: -3, h: 180, L: [[-25, 95], [-23, 97]], A: [[8, 0], [10, 2]] },
  "wheel-pose": { t: 150, b: -6, h: 120, L: [[60, 100], [62, 102]], A: [[118, 95], [120, 97]] },
  "supported-shoulder-stand": { t: 95, h: 30, L: [[-88, -88, 0], [-89, -89, 0]], A: [[170, -80], [172, -82]] },
  "plow-pose": { t: 95, b: 3, h: 30, L: [[25, 35, 0], [26, 36, 0]], A: [[170, 180], [172, 182]] },
  "fish-pose": { t: -160, b: -5, h: 160, L: [[0, 0], [1, 1]], A: [[10, 0], [12, 2]] },
  "pigeon-pose": { t: -90, b: -2, h: -92, L: [[10, 165, 165], [180, 180, 180]], A: [[95, 95], [97, 97]] },
  "lizard-pose": { t: 15, h: 20, L: [[20, 90], [165, 180, 180]], A: [[90, 0], [92, 2]] },
  "half-splits": { t: 55, b: 2, h: 65, L: [[40, 40, -50], [100, 180, 180]], A: [[95, 95], [97, 97]] },
  "staff-pose": { t: -90, L: [[0, 0], [1, 1]], A: [[95, 95], [97, 97]] },
  "seated-forward-fold": { t: -25, b: 4, h: -10, L: [[0, 0], [1, 1]], A: [[5, 0], [7, 2]] },
  "head-to-knee": { t: -25, b: 4, h: -10, L: [[0, 0], [15, 170, 170]], A: [[5, 0], [7, 2]] },
  "bound-angle": { t: -88, L: [[5, 175], [7, 173]], A: [[70, 90], [72, 92]] },
  "wide-angle-seated-fold": { t: -20, b: 3, h: -5, L: [[0, 0], [-6, -6]], A: [[0, 0], [2, 2]] },
  "seated-twist": { t: -90, h: -95, L: [[-40, 110], [10, 170, 170]], A: [[10, -60], [120, 100]] },
  "cow-face": { t: -90, L: [[5, 175], [3, 178]], A: [[-80, 110], [110, -70]] },
  "boat-pose": { t: -120, h: -115, L: [[-40, -40, -40], [-42, -42, -42]], A: [[0, 0], [2, 2]] },
  "happy-baby": { t: 180, h: 180, L: [[-110, -90, 0], [-108, -88, 0]], A: [[-70, -70], [-72, -72]] },
  "supine-twist": { t: 180, h: 180, L: [[20, 110], [22, 112]], A: [[183, 180], [185, 182]] },
  "reclined-bound-angle": { t: 180, h: 180, L: [[-45, 120], [-43, 122]], A: [[10, 0], [12, 2]] },
  "legs-up-the-wall": { t: 180, h: 180, L: [[-90, -90, 0], [-91, -91, 0]], A: [[10, 0], [12, 2]] },
  "corpse-pose": { t: 180, h: 180, L: [[0, 0], [1, 1]], A: [[5, 0], [7, 2]] },
  butterfly: { t: -50, b: 5, h: -20, L: [[5, 175], [7, 173]], A: [[70, 90], [72, 92]] },
  dragon: { t: -70, h: -72, L: [[20, 90], [150, 180, 180]], A: [[95, 95], [97, 97]] },
  "sleeping-swan": { t: 10, h: 20, L: [[10, 165, 165], [180, 180, 180]], A: [[2, 0], [4, 2]] },
  caterpillar: { t: -30, b: 7, h: 40, L: [[0, 0], [1, 1]], A: [[30, 10], [32, 12]] },
  saddle: { t: 185, b: -3, h: 185, L: [[-14, 172, 172], [-12, 174, 174]], A: [[175, 180], [177, 182]] },
  banana: { t: 180, h: 180, L: [[0, 0], [1, 1]], A: [[180, 180], [182, 182]] },
  shoelace: { t: -45, b: 4, h: -30, L: [[5, 175], [3, 178]], A: [[60, 90], [62, 92]] },
  "square-pose": { t: -88, L: [[5, 178], [8, 175]], A: [[80, 10], [82, 12]] },
  frog: { t: 12, h: 15, L: [[90, 180, 180], [92, 180, 180]], A: [[90, 0], [92, 2]] },
  "melting-heart": { t: 32, b: -2, h: 40, L: [[90, 180, 180], [92, 180, 180]], A: [[5, 0], [7, 2]] },
  "seated-cat-cow": { t: -80, b: 4, h: -60, L: [[0, 90], [2, 92]], A: [[60, 20], [62, 22]], chair: true },
  "seated-mountain": { t: -90, L: [[0, 90], [2, 92]], A: [[80, 20], [82, 22]], chair: true },
  "chair-warrior-ii": { t: -90, L: [[0, 90], [150, 150, 0]], A: [[0, 0], [180, 180]], chair: true },
  "ego-eradicator": { t: -90, L: [[6, 176], [4, 178]], A: [[-55, -55], [-125, -125]] },
  "spinal-flex": { t: -80, b: -2, h: -82, L: [[6, 176], [4, 178]], A: [[60, 20], [62, 22]] },
  "breath-of-fire": { t: -90, L: [[6, 176], [4, 178]], A: [[70, 20], [72, 22]] },
};

/** Flows and poses shown with another pose's figure. */
const SAME_AS: Record<string, string> = {
  "sun-salutation-a": "upward-salute",
  "sun-salutation-b": "chair-pose",
};

/** Other names people use, mapped to a pose key. */
const EXTRA_NAMES: Record<string, string[]> = {
  "downward-facing-dog": ["down dog", "downward dog", "downdog", "adho mukha"],
  "upward-facing-dog": ["up dog", "upward dog", "updog"],
  "four-limbed-staff": ["chaturanga", "low plank"],
  "warrior-i": ["warrior 1", "warrior one", "virabhadrasana 1"],
  "warrior-ii": ["warrior 2", "warrior two", "virabhadrasana 2"],
  "warrior-iii": ["warrior 3", "warrior three", "virabhadrasana 3"],
  "standing-forward-fold": ["forward fold", "forward bend", "uttanasana", "rag doll", "ragdoll"],
  "halfway-lift": ["half lift", "flat back", "ardha uttanasana"],
  "mountain-pose": ["mountain", "tadasana", "samasthiti"],
  "childs-pose": ["child pose", "childs pose", "balasana", "extended child"],
  "tabletop": ["table top", "all fours", "hands and knees"],
  "cat-cow": ["cat cow", "cat", "cow"],
  "low-lunge": ["low crescent", "anjaneyasana"],
  "high-lunge": ["crescent lunge", "crescent", "runner s lunge", "runners lunge"],
  "corpse-pose": ["savasana", "shavasana", "final relaxation"],
  "legs-up-the-wall": ["viparita karani", "legs up wall"],
  "plank-pose": ["plank", "high plank"],
  "side-plank": ["vasisthasana"],
  "chair-pose": ["chair", "utkatasana", "fierce pose"],
  "goddess-pose": ["goddess", "horse stance"],
  "garland-pose": ["squat", "yogi squat", "malasana"],
  "seated-forward-fold": ["paschimottanasana"],
  "pigeon-pose": ["pigeon", "half pigeon"],
  "lizard-pose": ["lizard"],
  "bridge-pose": ["bridge", "setu bandha"],
  "supine-twist": ["reclined twist", "supine spinal twist"],
  "happy-baby": ["happy baby", "ananda balasana"],
  "triangle-pose": ["triangle", "trikonasana", "extended triangle"],
  "half-moon": ["ardha chandrasana"],
  "tree-pose": ["tree", "vrksasana", "vrikshasana"],
  "easy-seat": ["easy pose", "seated", "comfortable seat", "sukhasana", "cross legged"],
};

const norm = (s: string) =>
  ` ${s
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim()} `;

/** "Child's Pose (Balasana)" → "childs-pose". */
export function poseKeyOf(listName: string): string {
  const english = listName.replace(/\(.*\)/, "").trim();
  return english
    .toLowerCase()
    .replace(/'/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
}

let ALIASES: [string, string][] | null = null;
/** Every name a pose goes by, longest first, so "seated forward fold" wins over "forward fold". */
function aliases(names: readonly string[]): [string, string][] {
  if (ALIASES) return ALIASES;
  const out: [string, string][] = [];
  for (const full of names) {
    const key = poseKeyOf(full);
    const english = full.replace(/\(.*\)/, "").trim();
    const inside = full.match(/\(([^)]*)\)/)?.[1] ?? "";
    out.push([norm(english), key]);
    out.push([norm(english.replace(/\bpose\b/i, "")), key]);
    for (const part of inside.split(",")) {
      const p = part.trim();
      if (p && !/^(yin|chair|aerial|kundalini)$/i.test(p)) out.push([norm(p), key]);
    }
  }
  for (const [key, extra] of Object.entries(EXTRA_NAMES)) for (const n of extra) out.push([norm(n), key]);
  ALIASES = out.filter(([a]) => a.trim().length > 2).sort((a, b) => b[0].length - a[0].length);
  return ALIASES;
}

/** The pose key a free-text name refers to ("Down Dog, 5 breaths" → "downward-facing-dog"), if any. */
export function matchPose(text: string, names: readonly string[]): string | null {
  const t = norm(text);
  for (const [alias, key] of aliases(names)) if (t.includes(alias)) return SAME_AS[key] ?? (SPECS[key] ? key : null);
  return null;
}

export function hasFigure(key: string): boolean {
  return Boolean(SPECS[SAME_AS[key] ?? key]);
}

const rad = (d: number) => (d * Math.PI) / 180;
const step = ([x, y]: Point, angle: number, len: number): Point => [x + Math.cos(rad(angle)) * len, y + Math.sin(rad(angle)) * len];

export type Figure = {
  head: Point;
  headR: number;
  /** Spine as a quadratic curve: pelvis, control point, neck. */
  spine: [Point, Point, Point];
  near: Point[][];
  far: Point[][];
  chair: Point[][] | null;
  floor: number;
  /** Box to show it in. */
  box: [number, number, number, number];
};

/** Where each part of a pose's figure goes, sitting on the floor and centred. */
export function figureFor(key: string): Figure | null {
  const s = SPECS[SAME_AS[key] ?? key];
  if (!s) return null;
  const pelvis: Point = [0, 0];
  const neck = step(pelvis, s.t, LEN.torso);
  const mid: Point = [(pelvis[0] + neck[0]) / 2, (pelvis[1] + neck[1]) / 2];
  const ctrl = step(mid, s.t - 90, (s.b ?? 0) * 2);
  const shoulder = step(pelvis, s.t, LEN.torso * 0.9);
  const head = step(neck, s.h ?? s.t, LEN.neck);
  const legs = s.L.map(([thigh, shin, foot]) => {
    const knee = step(pelvis, thigh, LEN.thigh);
    const ankle = step(knee, shin, LEN.shin);
    const toe = step(ankle, foot ?? shin - 90, LEN.foot);
    return [pelvis, knee, ankle, toe];
  });
  const arms = s.A.map(([upper, fore]) => {
    const elbow = step(shoulder, upper, LEN.upper);
    return [shoulder, elbow, step(elbow, fore, LEN.fore)];
  });
  const chair: Point[][] | null = s.chair
    ? [
        [
          [-8, 2],
          [10, 2],
        ],
        [
          [-8, 2],
          [-8, -22],
        ],
        [
          [-6, 2],
          [-6, 0],
        ],
      ]
    : null;

  // Sit it on the floor: the lowest point touches it.
  const all: Point[] = [pelvis, neck, ctrl, ...legs.flat(), ...arms.flat()];
  const lowest = Math.max(...all.map((p) => p[1]), head[1] + LEN.head);
  const chairDrop = s.chair ? legs.reduce((m, l) => Math.max(m, l[2][1]), 0) : 0;
  const floorY = Math.max(lowest, chairDrop);
  const xs = [...all.map((p) => p[0]), head[0] - LEN.head, head[0] + LEN.head];
  const ys = [...all.map((p) => p[1]), head[1] - LEN.head];
  const minX = Math.min(...xs, s.chair ? -10 : Infinity);
  const maxX = Math.max(...xs);
  const minY = Math.min(...ys, s.chair ? -24 : Infinity);
  const pad = 6;
  const w = Math.max(maxX - minX + pad * 2, 60);
  const h = Math.max(floorY - minY + pad * 2, 50);
  const cx = (minX + maxX) / 2;
  const box: [number, number, number, number] = [cx - w / 2, floorY + pad - h, w, h];
  const chairLegs: Point[][] | null = chair
    ? [...chair, [[-7, 2], [-7, floorY]], [[9, 2], [9, floorY]]]
    : null;
  return {
    head,
    headR: LEN.head,
    spine: [pelvis, ctrl, neck],
    near: [legs[0], arms[0]].filter(Boolean),
    far: [legs[1], arms[1]].filter(Boolean),
    chair: chairLegs,
    floor: floorY,
    box,
  };
}

export const POSE_KEYS = Object.keys(SPECS);

const along = ([a, c, b]: [Point, Point, Point], t: number): Point => [
  (1 - t) ** 2 * a[0] + 2 * (1 - t) * t * c[0] + t ** 2 * b[0],
  (1 - t) ** 2 * a[1] + 2 * (1 - t) * t * c[1] + t ** 2 * b[1],
];
const angleOf = (a: Point, b: Point) => (Math.atan2(b[1] - a[1], b[0] - a[0]) * 180) / Math.PI;
const mid = (a: Point, b: Point): Point => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];

/**
 * Where each part of the body sits on a pose's figure (near side), for the hands-on assist body map.
 * The back of the torso is to the left of its line from pelvis to neck, the front of a limb to the left of its line.
 */
export function regionPoints(key: string): Record<string, Point> | null {
  const f = figureFor(key);
  if (!f) return null;
  const [pelvis, , neck] = f.spine;
  const t = angleOf(pelvis, neck);
  const back = (p: Point, d: number) => step(p, t - 90, d);
  const [leg, arm] = f.near;
  const [, knee, ankle] = leg;
  const [shoulder, elbow, hand] = arm;
  const thigh = angleOf(pelvis, knee);
  const shin = angleOf(knee, ankle);
  return {
    shoulders: step(shoulder, t, 1),
    "shoulder-blades": back(along(f.spine, 0.78), 4),
    "upper-arms": mid(shoulder, elbow),
    hands: hand,
    ribs: along(f.spine, 0.6),
    "lower-back": back(along(f.spine, 0.32), 4),
    sacrum: back(along(f.spine, 0.06), 4),
    hips: step(pelvis, t + 90, 2),
    thighs: step(mid(pelvis, knee), thigh - 90, 3),
    "backs-of-thighs": step(mid(pelvis, knee), thigh + 90, 3),
    knees: knee,
    shins: step(mid(knee, ankle), shin - 90, 3),
    feet: ankle,
  };
}
