// Sanskrit flashcards: the terms trainees meet in class and in the texts, with a simple
// pronunciation guide, and the review schedule (five boxes; each "got it" waits longer).

export type SanskritCard = { term: string; say: string; meaning: string; category: Category };
export type Category = "Poses" | "Breath and energy" | "Philosophy" | "Subtle body" | "In class";

export const CATEGORIES: Category[] = ["Poses", "Breath and energy", "Philosophy", "Subtle body", "In class"];

export const DECK: SanskritCard[] = [
  // Poses
  { term: "Asana", say: "AH-sah-nah", meaning: "Seat; a posture", category: "Poses" },
  { term: "Tadasana", say: "tah-DAH-sah-nah", meaning: "Mountain Pose", category: "Poses" },
  { term: "Uttanasana", say: "oot-tan-AH-sah-nah", meaning: "Standing Forward Fold", category: "Poses" },
  { term: "Adho Mukha Svanasana", say: "AH-doh MOO-kah shvah-NAH-sah-nah", meaning: "Downward-Facing Dog", category: "Poses" },
  { term: "Urdhva Mukha Svanasana", say: "OORD-vah MOO-kah shvah-NAH-sah-nah", meaning: "Upward-Facing Dog", category: "Poses" },
  { term: "Bhujangasana", say: "boo-jahn-GAH-sah-nah", meaning: "Cobra Pose (bhujanga: serpent)", category: "Poses" },
  { term: "Balasana", say: "bah-LAH-sah-nah", meaning: "Child's Pose (bala: child)", category: "Poses" },
  { term: "Virabhadrasana", say: "veer-ah-bah-DRAH-sah-nah", meaning: "Warrior Pose (Virabhadra, a fierce warrior)", category: "Poses" },
  { term: "Trikonasana", say: "trik-oh-NAH-sah-nah", meaning: "Triangle Pose (tri: three, kona: angle)", category: "Poses" },
  { term: "Utkatasana", say: "oot-kah-TAH-sah-nah", meaning: "Chair Pose (utkata: fierce, powerful)", category: "Poses" },
  { term: "Vrksasana", say: "vrik-SHAH-sah-nah", meaning: "Tree Pose", category: "Poses" },
  { term: "Garudasana", say: "gah-roo-DAH-sah-nah", meaning: "Eagle Pose (Garuda, the eagle)", category: "Poses" },
  { term: "Anjaneyasana", say: "ahn-jah-nay-AH-sah-nah", meaning: "Low Lunge (Anjaneya, a name of Hanuman)", category: "Poses" },
  { term: "Malasana", say: "mah-LAH-sah-nah", meaning: "Garland Pose (squat)", category: "Poses" },
  { term: "Paschimottanasana", say: "POSH-ee-moh-tan-AH-sah-nah", meaning: "Seated Forward Fold (intense stretch of the west, the back body)", category: "Poses" },
  { term: "Baddha Konasana", say: "BAH-dah koh-NAH-sah-nah", meaning: "Bound Angle Pose", category: "Poses" },
  { term: "Setu Bandha Sarvangasana", say: "SAY-too BAHN-dah sar-vahn-GAH-sah-nah", meaning: "Bridge Pose", category: "Poses" },
  { term: "Navasana", say: "nah-VAH-sah-nah", meaning: "Boat Pose", category: "Poses" },
  { term: "Phalakasana", say: "pah-lah-KAH-sah-nah", meaning: "Plank Pose", category: "Poses" },
  { term: "Chaturanga Dandasana", say: "chaht-oo-RAHN-gah dahn-DAH-sah-nah", meaning: "Four-Limbed Staff Pose", category: "Poses" },
  { term: "Ustrasana", say: "oosh-TRAH-sah-nah", meaning: "Camel Pose", category: "Poses" },
  { term: "Eka Pada Rajakapotasana", say: "AY-kah PAH-dah rah-jah-kah-poh-TAH-sah-nah", meaning: "One-Legged King Pigeon Pose", category: "Poses" },
  { term: "Ardha Matsyendrasana", say: "AR-dah mot-see-en-DRAH-sah-nah", meaning: "Half Lord of the Fishes (seated twist)", category: "Poses" },
  { term: "Savasana", say: "shah-VAH-sah-nah", meaning: "Corpse Pose; final rest", category: "Poses" },
  { term: "Sukhasana", say: "soo-KAH-sah-nah", meaning: "Easy Seat (sukha: ease, sweetness)", category: "Poses" },
  { term: "Surya Namaskar", say: "SOOR-yah nah-mahs-KAR", meaning: "Sun Salutation", category: "Poses" },
  { term: "Viparita Karani", say: "vip-ah-REE-tah kah-RAH-nee", meaning: "Legs Up the Wall (inverted action)", category: "Poses" },
  { term: "Ardha", say: "AR-dah", meaning: "Half", category: "Poses" },
  { term: "Eka Pada", say: "AY-kah PAH-dah", meaning: "One foot / one leg", category: "Poses" },
  { term: "Parivrtta", say: "par-ee-VRIT-tah", meaning: "Revolved, twisted", category: "Poses" },
  { term: "Supta", say: "SOOP-tah", meaning: "Reclined, lying down", category: "Poses" },
  { term: "Salamba", say: "sah-LAHM-bah", meaning: "Supported", category: "Poses" },
  // Breath and energy
  { term: "Prana", say: "PRAH-nah", meaning: "Life force, vital energy", category: "Breath and energy" },
  { term: "Pranayama", say: "prah-nah-YAH-mah", meaning: "Breath practices; extending the life force", category: "Breath and energy" },
  { term: "Ujjayi", say: "oo-JAI-ee", meaning: "Victorious breath (gentle ocean-sounding breath)", category: "Breath and energy" },
  { term: "Nadi Shodhana", say: "NAH-dee SHOHD-hah-nah", meaning: "Alternate nostril breathing (channel cleansing)", category: "Breath and energy" },
  { term: "Kapalabhati", say: "kah-pah-lah-BAH-tee", meaning: "Skull-shining breath; breath of fire in Kundalini", category: "Breath and energy" },
  { term: "Bhramari", say: "brah-MAH-ree", meaning: "Humming bee breath", category: "Breath and energy" },
  { term: "Sitali", say: "shee-TAH-lee", meaning: "Cooling breath", category: "Breath and energy" },
  { term: "Kumbhaka", say: "koom-BAH-kah", meaning: "Breath retention, a pause in the breath", category: "Breath and energy" },
  { term: "Puraka", say: "POO-rah-kah", meaning: "Inhalation", category: "Breath and energy" },
  { term: "Rechaka", say: "RAY-chah-kah", meaning: "Exhalation", category: "Breath and energy" },
  { term: "Bandha", say: "BAHN-dah", meaning: "Lock; an energetic seal", category: "Breath and energy" },
  { term: "Mula Bandha", say: "MOO-lah BAHN-dah", meaning: "Root lock (pelvic floor)", category: "Breath and energy" },
  { term: "Uddiyana Bandha", say: "oo-dee-YAH-nah BAHN-dah", meaning: "Upward-flying lock (abdomen)", category: "Breath and energy" },
  { term: "Jalandhara Bandha", say: "jah-lahn-DAH-rah BAHN-dah", meaning: "Throat lock (chin toward chest)", category: "Breath and energy" },
  { term: "Mudra", say: "MOO-drah", meaning: "Seal or gesture, often of the hands", category: "Breath and energy" },
  { term: "Anjali Mudra", say: "AHN-jah-lee MOO-drah", meaning: "Palms together at the heart (offering)", category: "Breath and energy" },
  { term: "Jnana Mudra", say: "GYAH-nah MOO-drah", meaning: "Seal of wisdom (thumb and index finger touch)", category: "Breath and energy" },
  { term: "Vayu", say: "VAH-yoo", meaning: "Wind; one of the five movements of prana", category: "Breath and energy" },
  { term: "Drishti", say: "DRISH-tee", meaning: "Gaze, a focal point", category: "Breath and energy" },
  { term: "Vinyasa", say: "vin-YAH-sah", meaning: "To place in a special way; breath-linked movement", category: "Breath and energy" },
  // Philosophy
  { term: "Yoga", say: "YOH-gah", meaning: "Union; to yoke", category: "Philosophy" },
  { term: "Ashtanga", say: "ahsh-TAHN-gah", meaning: "Eight limbs (of yoga, in the Yoga Sutras)", category: "Philosophy" },
  { term: "Yama", say: "YAH-mah", meaning: "Ethical restraints (the first limb)", category: "Philosophy" },
  { term: "Niyama", say: "nee-YAH-mah", meaning: "Personal observances (the second limb)", category: "Philosophy" },
  { term: "Ahimsa", say: "ah-HIM-sah", meaning: "Non-harming", category: "Philosophy" },
  { term: "Satya", say: "SAHT-yah", meaning: "Truthfulness", category: "Philosophy" },
  { term: "Asteya", say: "ah-STAY-yah", meaning: "Non-stealing", category: "Philosophy" },
  { term: "Brahmacharya", say: "brah-mah-CHAR-yah", meaning: "Wise use of energy; moderation", category: "Philosophy" },
  { term: "Aparigraha", say: "ah-par-ee-GRAH-hah", meaning: "Non-grasping, non-attachment", category: "Philosophy" },
  { term: "Saucha", say: "SHOW-chah", meaning: "Cleanliness, purity", category: "Philosophy" },
  { term: "Santosha", say: "sahn-TOH-shah", meaning: "Contentment", category: "Philosophy" },
  { term: "Tapas", say: "TAH-pahs", meaning: "Discipline; inner fire", category: "Philosophy" },
  { term: "Svadhyaya", say: "svahd-YAH-yah", meaning: "Self-study", category: "Philosophy" },
  { term: "Ishvara Pranidhana", say: "ISH-vah-rah prah-nee-DAH-nah", meaning: "Surrender to something greater", category: "Philosophy" },
  { term: "Pratyahara", say: "prah-tyah-HAH-rah", meaning: "Drawing the senses inward", category: "Philosophy" },
  { term: "Dharana", say: "DAH-rah-nah", meaning: "Concentration", category: "Philosophy" },
  { term: "Dhyana", say: "dee-YAH-nah", meaning: "Meditation", category: "Philosophy" },
  { term: "Samadhi", say: "sah-MAH-dee", meaning: "Absorption, union", category: "Philosophy" },
  { term: "Sthira Sukham Asanam", say: "STEE-rah SOO-kahm AH-sah-nahm", meaning: "Posture is steady and easeful (Yoga Sutra 2.46)", category: "Philosophy" },
  { term: "Abhyasa", say: "ahb-YAH-sah", meaning: "Steady practice", category: "Philosophy" },
  { term: "Vairagya", say: "vai-RAHG-yah", meaning: "Non-attachment, letting go", category: "Philosophy" },
  { term: "Dharma", say: "DAR-mah", meaning: "Purpose, right path, truth", category: "Philosophy" },
  { term: "Karma", say: "KAR-mah", meaning: "Action and its effects", category: "Philosophy" },
  { term: "Sankalpa", say: "sahn-KAHL-pah", meaning: "Heartfelt intention or resolve", category: "Philosophy" },
  { term: "Seva", say: "SAY-vah", meaning: "Selfless service", category: "Philosophy" },
  { term: "Bhakti", say: "BAHK-tee", meaning: "Devotion", category: "Philosophy" },
  { term: "Kleshas", say: "KLAY-shahs", meaning: "Afflictions that cloud the mind", category: "Philosophy" },
  { term: "Gunas", say: "GOO-nahs", meaning: "The three qualities of nature: sattva, rajas, tamas", category: "Philosophy" },
  { term: "Sattva", say: "SAHT-vah", meaning: "Balance, clarity, harmony", category: "Philosophy" },
  { term: "Rajas", say: "RAH-jahs", meaning: "Activity, passion, movement", category: "Philosophy" },
  { term: "Tamas", say: "TAH-mahs", meaning: "Inertia, heaviness, rest", category: "Philosophy" },
  // Subtle body
  { term: "Chakra", say: "CHAH-krah", meaning: "Wheel; an energy center", category: "Subtle body" },
  { term: "Muladhara", say: "moo-lah-DAH-rah", meaning: "Root chakra (grounding, safety)", category: "Subtle body" },
  { term: "Svadhisthana", say: "svah-dish-TAH-nah", meaning: "Sacral chakra (creativity, flow)", category: "Subtle body" },
  { term: "Manipura", say: "mah-nee-POO-rah", meaning: "Solar plexus chakra (will, confidence)", category: "Subtle body" },
  { term: "Anahata", say: "ah-NAH-hah-tah", meaning: "Heart chakra (compassion, connection)", category: "Subtle body" },
  { term: "Vishuddha", say: "vih-SHOO-dah", meaning: "Throat chakra (expression, truth)", category: "Subtle body" },
  { term: "Ajna", say: "AHJ-nah", meaning: "Third-eye chakra (insight, intuition)", category: "Subtle body" },
  { term: "Sahasrara", say: "sah-hahs-RAH-rah", meaning: "Crown chakra (connection, awareness)", category: "Subtle body" },
  { term: "Nadi", say: "NAH-dee", meaning: "Channel through which prana flows", category: "Subtle body" },
  { term: "Ida", say: "EE-dah", meaning: "Left, lunar, cooling channel", category: "Subtle body" },
  { term: "Pingala", say: "pin-GAH-lah", meaning: "Right, solar, warming channel", category: "Subtle body" },
  { term: "Sushumna", say: "soo-SHOOM-nah", meaning: "Central channel along the spine", category: "Subtle body" },
  { term: "Kosha", say: "KOH-shah", meaning: "Sheath; one of the five layers of being", category: "Subtle body" },
  { term: "Kundalini", say: "koon-dah-LEE-nee", meaning: "Coiled energy at the base of the spine", category: "Subtle body" },
  // In class
  { term: "Namaste", say: "nah-mah-STAY", meaning: "The light in me honors the light in you; I bow to you", category: "In class" },
  { term: "Om", say: "OHM (or AUM)", meaning: "The primordial sound", category: "In class" },
  { term: "Shanti", say: "SHAHN-tee", meaning: "Peace", category: "In class" },
  { term: "Mantra", say: "MAHN-trah", meaning: "A sacred sound or phrase that steadies the mind", category: "In class" },
  { term: "Sat Nam", say: "SUT NAHM", meaning: "Truth is my identity (Kundalini greeting)", category: "In class" },
  { term: "Guru", say: "GOO-roo", meaning: "Teacher; one who dispels darkness", category: "In class" },
  { term: "Sangha", say: "SAHNG-gah", meaning: "Community", category: "In class" },
  { term: "Kriya", say: "KREE-yah", meaning: "Action; a set practice (Kundalini)", category: "In class" },
  { term: "Hatha", say: "HAH-tah", meaning: "Forceful; sun (ha) and moon (tha) in balance", category: "In class" },
  { term: "Nidra", say: "NID-rah", meaning: "Sleep; Yoga Nidra is yogic sleep", category: "In class" },
];

/** Days to wait before a card in each box comes back (box 1 is today). */
export const BOX_WAIT = [0, 0, 1, 3, 7, 14];

export type Progress = { term: string; box: number; due_on: string; reviews: number };

function addDays(day: string, n: number): string {
  const d = new Date(`${day}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

/** After an answer: "got it" moves a card up a box (waiting longer); "still learning" starts it over. */
export function review(current: Progress | null, term: string, gotIt: boolean, today: string): Progress {
  const box = gotIt ? Math.min((current?.box ?? 0) + 1, 5) : 1;
  return { term, box, due_on: addDays(today, BOX_WAIT[box]), reviews: (current?.reviews ?? 0) + 1 };
}

/** Today's cards: ones that are due first (lowest box first), then new ones, up to the session size. */
export function dueCards(deck: SanskritCard[], progress: Progress[], today: string, size = 20): SanskritCard[] {
  const byTerm = new Map(progress.map((p) => [p.term, p]));
  const due = deck
    .filter((c) => {
      const p = byTerm.get(c.term);
      return p && p.due_on <= today;
    })
    .sort((a, b) => byTerm.get(a.term)!.box - byTerm.get(b.term)!.box);
  const fresh = deck.filter((c) => !byTerm.has(c.term));
  return [...due, ...fresh].slice(0, size);
}

/** How many cards are learned (box 4 or 5), learning, and new. */
export function deckStats(deck: SanskritCard[], progress: Progress[]) {
  const byTerm = new Map(progress.map((p) => [p.term, p]));
  let learned = 0;
  let learning = 0;
  for (const c of deck) {
    const p = byTerm.get(c.term);
    if (!p) continue;
    if (p.box >= 4) learned++;
    else learning++;
  }
  return { learned, learning, fresh: deck.length - learned - learning };
}
