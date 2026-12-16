// The welcome guide: a short first sign-in tour, a Getting started checklist for each kind of account,
// and a one-time What's new note. The wording names the app's real buttons, so it stays easy to follow.

export type Audience = "trainee" | "teacher" | "member";

/** Teachers and admins get the teaching guide; trainees and graduates the training one; everyone else the member one. */
export function audienceFor(role: string, level: string): Audience {
  if (role === "teacher" || role === "admin") return "teacher";
  if (level === "trainee" || level === "alumni") return "trainee";
  return "member";
}

export type GuideItem = {
  key: string;
  title: string;
  /** One line on why it matters. */
  why: string;
  /** Short how-to steps, in order. */
  steps: string[];
  href: string;
  cta: string;
  /** The section this needs, when the role can turn it off (Teach → People → Roles). */
  section?: string;
  /** Admins only. */
  admin?: boolean;
  /** Free accounts only. */
  freeOnly?: boolean;
};

const NOTIFICATIONS: GuideItem = {
  key: "notifications",
  title: "Choose your notifications",
  why: "Your bell is how you hear about returned work, new modules, replies and classes.",
  steps: [
    "Tap More at the top of the screen, then Settings.",
    "Under Notifications, choose what reaches your bell.",
    "Tap Save. You can change it any time.",
  ],
  href: "/app/settings#notifications-card",
  cta: "Open Notifications",
};

const MENU: GuideItem = {
  key: "menu",
  title: "Make the menu yours",
  why: "Put the places you use most one tap away.",
  steps: [
    "Tap More, then Settings, then Your menu.",
    "Add up to four places after Home, and use the arrows to put them in order.",
    "Tap Save. Anything you leave out stays under More.",
  ],
  href: "/app/settings#menu",
  cta: "Open Your menu",
};

const TRAINEE: GuideItem[] = [
  NOTIFICATIONS,
  MENU,
  {
    key: "module",
    section: "training",
    title: "Open your first module",
    why: "Everything for your training lives in its modules, in order.",
    steps: [
      "Tap Training. Your modules are listed in order, and each shows when it opens.",
      "Open a module and work through its steps from the top: lectures, readings, quizzes and reflections.",
      "When you finish a lecture or reading, tap Mark as done. A quiz marks itself done when you pass it.",
    ],
    href: "/app/training",
    cta: "Go to Training",
  },
  {
    key: "submit",
    section: "training",
    title: "Send in a reflection or essay",
    why: "Written work goes to your teacher for review.",
    steps: [
      "Open a step marked Essay or Reflection in a module.",
      "Write your answer. Essays can be up to 3,000 words unless your teacher allows more.",
      "Tap Send to my teacher. All my readings and reflections, on Training, shows everything you've sent.",
    ],
    href: "/app/assignments",
    cta: "See my readings and reflections",
  },
  {
    key: "feedback",
    section: "training",
    title: "Know when work comes back",
    why: "Your teacher's comments and decision arrive in your bell.",
    steps: [
      "When your teacher reviews your work, your bell shows Essay returned. Tap it to go straight to that step.",
      "Passed means it's accepted. Needs a revision means your teacher would like changes; their comments are on the same page.",
      "To revise, edit your answer on that page and tap Send to my teacher again.",
    ],
    href: "/app/assignments",
    cta: "See my work",
  },
  {
    key: "new_modules",
    section: "training",
    title: "Know when a new module opens",
    why: "Modules open on your cohort's dates, so there's always something next.",
    steps: [
      "Training shows the date each module opens.",
      "On opening day your bell shows Module opened. Tap it to start.",
      "Keep Training turned on in Settings → Notifications so you don't miss one.",
    ],
    href: "/app/training",
    cta: "See my modules",
  },
  {
    key: "coach",
    section: "coach",
    title: "Try the Cue Coach",
    why: "Practice teaching out loud and get a scorecard on your language, alignment, breath and pacing.",
    steps: [
      "Tap Coach. Type a pose, such as Warrior II, tap the big mic and cue it as if you're teaching. Tap again to stop, then Get my scorecard.",
      "Try Teach a class: teach two or three minutes of a flow out loud and see your pacing and words per minute.",
      "Try Dharma talk with a theme such as steadiness, or Ask a question, such as how to cue a neutral pelvis.",
      "You have 10 practices a day. Scored practices add Professional Essentials hours, waiting for your teacher's approval. Sanskrit flashcards are free.",
    ],
    href: "/app/coach",
    cta: "Open the Coach",
  },
  {
    key: "hours",
    section: "hours",
    title: "Log your hours",
    why: "Your certificate needs hours in each category, confirmed by your teacher.",
    steps: [
      "Tap Training, then Hours (or Hours in your menu, if you've added it).",
      "Choose what you practiced and how long, then tap Log practice. You can change the day or add a note.",
      "Your teacher confirms each log, and your bars fill in by category.",
    ],
    href: "/app/hours",
    cta: "Go to Hours",
  },
  {
    key: "classes",
    section: "classes",
    title: "Save a spot in a class",
    why: "Live classes and workshops are included in your training, in person and on the live stream.",
    steps: [
      "Tap Classes to see what's coming up.",
      "For in person, tap Save me a spot in person. For the live stream, the link appears on the class when it's time.",
      "Your bell reminds you when a class starts within the hour.",
    ],
    href: "/app/classes",
    cta: "See classes",
  },
  {
    key: "community",
    section: "community",
    title: "Ask a question in Community",
    why: "Ask your teachers and classmates, and learn from their answers.",
    steps: [
      "Tap Community, then Ask a question.",
      "School is for trainees, graduates and teachers. Everyone also includes members and free accounts.",
      "Tick Keep it private when only you and your teachers should see it. Replies arrive in your bell.",
    ],
    href: "/app/community",
    cta: "Go to Community",
  },
  {
    key: "library",
    section: "library",
    title: "Watch a class in the Video library",
    why: "On-demand classes for your own practice, any time.",
    steps: ["Tap Classes, then Video library.", "Pick a class and press play. New classes show up in your bell."],
    href: "/app/library",
    cta: "Open the Video library",
  },
];

const TEACHER: GuideItem[] = [
  NOTIFICATIONS,
  {
    key: "teach_menu",
    title: "Set your teaching menu",
    why: "Teach mode has its own menu, after Today.",
    steps: ["Tap More, then Settings, then Your teaching menu.", "Choose and order the teaching tabs you use most, then tap Save."],
    href: "/app/settings#menu",
    cta: "Open Settings",
  },
  {
    key: "review_work",
    section: "teach_review",
    title: "Review and return an essay",
    why: "Students hear back the moment you decide.",
    steps: [
      "Tap Teach, then Review. Work waiting for you is listed there.",
      "Read the submission and add your comments.",
      "Tap Pass, or Needs revision to send it back for changes. The student gets Essay returned in their bell.",
    ],
    href: "/teach/review",
    cta: "Go to Review",
  },
  {
    key: "approve_hours",
    section: "teach_review",
    title: "Confirm logged hours",
    why: "Hours count toward a certificate once you confirm them.",
    steps: ["In Review, open Hours.", "Tap Confirm, or Not counted, on each log. Coach practices show here too."],
    href: "/teach/hours",
    cta: "Go to Hours",
  },
  {
    key: "module_dates",
    section: "teach_curriculum",
    title: "Set when modules open",
    why: "Each cohort gets its own opening dates, and students are told on the day.",
    steps: [
      "Tap Curriculum, then Cohorts.",
      "Open a cohort and set each module's date. Students see the date on Training, and their bell tells them on the day.",
    ],
    href: "/teach/cohorts",
    cta: "Go to Cohorts",
  },
  {
    key: "challenge",
    section: "teach_review",
    title: "Set a Cue Coach challenge",
    why: "Give a cohort something specific to practice, and see their best scores.",
    steps: [
      "In Review, open Challenges.",
      "Choose the kind of practice, the pose or theme, a due date and the cohort or training, then publish it.",
      "Trainees get it in their bell. Open a practice under Cue Coach to leave a note; the student is told.",
    ],
    href: "/teach/coach/challenges",
    cta: "Go to Challenges",
  },
  {
    key: "announcement",
    title: "Post an announcement",
    why: "Announcements go to the people you choose, and into their bell.",
    steps: ["On Today, open Announcements.", "Write it, choose who sees it, and publish."],
    href: "/teach/announcements",
    cta: "Go to Announcements",
  },
  {
    key: "live_class",
    section: "teach_classes",
    title: "Schedule a live class",
    why: "Classes can repeat, run in person or on the live stream, and be free or paid.",
    steps: ["Tap Classes in Teach mode.", "Add the class, its time, how often it repeats, and who it's for."],
    href: "/teach/classes",
    cta: "Go to Classes",
  },
  {
    key: "answer",
    section: "community",
    title: "Answer a question in Community",
    why: "Private questions are seen only by the student and teachers, so they come to you.",
    steps: ["Tap Student view, then Community.", "Open a question and reply. The student is told in their bell."],
    href: "/app/community",
    cta: "Go to Community",
  },
  {
    key: "people",
    admin: true,
    title: "Approve sign-ups and set roles",
    why: "New accounts and training requests wait for you.",
    steps: [
      "Tap People. Requests to join are at the top.",
      "Approve or decline. Roles, under People, decide which sections each kind of account sees.",
    ],
    href: "/teach/users",
    cta: "Go to People",
  },
];

const MEMBER: GuideItem[] = [
  NOTIFICATIONS,
  MENU,
  {
    key: "classes",
    section: "classes",
    title: "Join a live class",
    why: "Classes run in person and on the live stream.",
    steps: [
      "Tap Classes to see what's coming up.",
      "Members join live classes free. On a free account, you can buy a single class.",
      "Your bell reminds you when a class starts within the hour.",
    ],
    href: "/app/classes",
    cta: "See classes",
  },
  {
    key: "library",
    section: "library",
    title: "Watch a class in the Video library",
    why: "On-demand classes for your own practice, any time.",
    steps: ["Tap Classes, then Video library.", "Members watch the full video library. On a free account, you can buy single classes."],
    href: "/app/library",
    cta: "Open the Video library",
  },
  {
    key: "community",
    section: "community",
    title: "Say hello in Community",
    why: "Ask questions and share your practice.",
    steps: ["Tap Community, then Ask a question.", "Tick Keep it private when only you and the teachers should see it. Replies arrive in your bell."],
    href: "/app/community",
    cta: "Go to Community",
  },
  {
    key: "membership",
    freeOnly: true,
    title: "Explore membership",
    why: "Members join live-stream classes free, watch the whole video library, and support the scholarship fund.",
    steps: ["Tap More, then Settings, then Your plan.", "Choose monthly or yearly."],
    href: "/app/settings#membership",
    cta: "See membership",
  },
];

const ITEMS: Record<Audience, GuideItem[]> = { trainee: TRAINEE, teacher: TEACHER, member: MEMBER };

/** The checklist for this person: their audience's items, without sections their role doesn't open. */
export function guideFor(audience: Audience, opts: { sections: string[]; admin: boolean; free: boolean }): GuideItem[] {
  return ITEMS[audience].filter(
    (i) => (!i.section || opts.admin || opts.sections.includes(i.section)) && (!i.admin || opts.admin) && (!i.freeOnly || opts.free),
  );
}

export type GuideRow = GuideItem & { done: boolean };

/** Each item, done when the app has seen the person do it or they marked it done. */
export function guideProgress(items: GuideItem[], seen: Record<string, boolean>, marked: string[]): { rows: GuideRow[]; done: number; next: GuideRow | null } {
  const rows = items.map((i) => ({ ...i, done: Boolean(seen[i.key]) || marked.includes(i.key) }));
  const done = rows.filter((r) => r.done).length;
  return { rows, done, next: rows.find((r) => !r.done) ?? null };
}

export const TIPS: Record<Audience, string[]> = {
  trainee: [
    "Check your bell once a day. Returned work, new modules and replies all land there.",
    "On a phone, add the app to your home screen from your browser's share menu, so it opens like an app.",
    "For the Cue Coach, a quiet room and headphones help the mic hear you.",
    "Work through each module in order; the next step is always highlighted.",
    "Help, under More, answers the most common questions.",
  ],
  teacher: [
    "Today shows what's waiting for you. Start there each day.",
    "Student view, at the top, shows the app exactly as students see it.",
    "Leave a short note on Coach practices; students are told and it helps them most.",
    "Help, under More, answers the most common questions.",
  ],
  member: [
    "Check your bell for class reminders and new Video library classes.",
    "On a phone, add the app to your home screen from your browser's share menu, so it opens like an app.",
    "Help, under More, answers the most common questions.",
  ],
};

/** A step of the tour or the What's new note. `target` points at a part of the screen. */
export type TourStep = { target?: "menu" | "bell" | "more"; title: string; body: string };

export function tourSteps(audience: Audience, name: string | null): TourStep[] {
  const hello = name ? `Welcome, ${name.split(" ")[0]}` : "Welcome";
  const menu =
    audience === "trainee"
      ? "Your main places. Training holds your modules and hours; Classes holds live classes and the Video library."
      : audience === "teacher"
        ? "Your main places. Teach, at the top, switches to your teaching tabs; Student view switches back."
        : "Your main places. Classes holds live classes and the Video library.";
  return [
    { title: `${hello} to Radiant Soul`, body: "Here's a one-minute tour of where things are. You can replay it from More → Getting started." },
    { target: "menu", title: "Your menu", body: menu },
    {
      target: "bell",
      title: "Your bell",
      body:
        audience === "teacher"
          ? "Work to review, hours to confirm, new posts and sign-ups arrive here. Tap one to go straight there."
          : "Returned work, new modules, replies and class reminders arrive here. Tap one to go straight there.",
    },
    { target: "more", title: "More", body: "Settings, Help, and any places you've left out of your menu. In Settings you choose your menu and notifications." },
    { title: "Getting started", body: "Your Getting started list on Home walks you through the rest, and ticks off as you go." },
  ];
}

/** Bump this to show a new What's new note once to everyone already welcomed. */
export const WHATS_NEW = "2026-12-menu";

export function whatsNewSteps(audience: Audience, hasCoach: boolean): TourStep[] {
  return [
    {
      target: "menu",
      title: "What's new: a simpler menu",
      body:
        audience === "trainee"
          ? "Five places now. Hours is inside Training, and the Video library is inside Classes."
          : audience === "member"
            ? "A shorter menu. The Video library is now inside Classes."
            : "A shorter menu. In Teach mode your tabs stay the same, and you can reorder them.",
    },
    { target: "more", title: "Make it yours", body: "Choose and order your own menu in More → Settings → Your menu. Help and Getting started are under More too." },
    ...(hasCoach
      ? [{ title: "A simpler Coach", body: "Coach opens straight to cueing a pose, with one big mic. Classes, Dharma talks, challenges and Sanskrit are one tap away." }]
      : []),
  ];
}

/** The tour to show on this screen, if any: the full tour for someone new, else What's new once. */
export function tourFor(
  me: { role: string; level: string; full_name: string | null; welcome_seen_at: string | null; whats_new_seen: string | null },
  sections: string[],
): { kind: "welcome" | "whats_new"; steps: TourStep[] } | null {
  const audience = audienceFor(me.role, me.level);
  if (!me.welcome_seen_at) return { kind: "welcome", steps: tourSteps(audience, me.full_name) };
  if (me.whats_new_seen !== WHATS_NEW) return { kind: "whats_new", steps: whatsNewSteps(audience, me.role === "admin" || sections.includes("coach")) };
  return null;
}
