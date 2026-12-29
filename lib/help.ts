// Help: short answers to the questions people ask most, by topic, for each kind of account.
import type { Audience } from "@/lib/guide";

export type HelpTopic = {
  id: string;
  topic: string;
  q: string;
  a: string[];
  for: Audience[];
  href?: string;
  link?: string;
};

const ALL: Audience[] = ["trainee", "teacher", "member"];
const STUDENTS: Audience[] = ["trainee"];
const TEACHERS: Audience[] = ["teacher"];

export const HELP_TOPICS = [
  "Your account",
  "Notifications",
  "Training",
  "Hours",
  "Cue Coach",
  "Classes and the Video library",
  "Community",
  "Membership and payments",
  "Teaching",
] as const;

export const HELP: HelpTopic[] = [
  {
    id: "menu",
    topic: "Your account",
    q: "How do I change my menu?",
    a: [
      "Tap More at the top, then Settings, then Your menu. Add up to four places after Home and use the arrows to order them, then tap Save.",
      "Places you leave out are always under More. Teachers have a second menu for Teach mode.",
    ],
    for: ALL,
    href: "/app/settings#menu",
    link: "Open Your menu",
  },
  {
    id: "where-settings",
    topic: "Your account",
    q: "Where are Settings?",
    a: ["Tap More at the top of any screen, then Settings. Your name, email, password, menu, notifications and plan are all there."],
    for: ALL,
    href: "/app/settings",
    link: "Open Settings",
  },
  {
    id: "password",
    topic: "Your account",
    q: "How do I sign in?",
    a: [
      "With your email and password. New accounts choose a password when they register.",
      "No password yet, or forgot it? Choose \u201cEmail me a sign-in link instead\u201d on the Log in page, or set a password in Settings → Password.",
    ],
    for: ALL,
    href: "/app/settings#password",
    link: "Set a password",
  },
  {
    id: "verify-email",
    topic: "Your account",
    q: "Why should I verify my email?",
    a: [
      "So we can reach you: password resets, sign-in links and class news all go to your email.",
      "Tap Send link in the banner at the top of the app, then open the link in that email. The banner goes away once it's done.",
    ],
    for: ALL,
    href: "/app/settings#account-card",
    link: "Open Settings",
  },
  {
    id: "email",
    topic: "Your account",
    q: "How do I change my email?",
    a: ["In Settings, type your new email and tap Change email. We send a link to the new address, and the change happens once you use it."],
    for: ALL,
    href: "/app/settings",
    link: "Open Settings",
  },
  {
    id: "guide",
    topic: "Your account",
    q: "Can I see the welcome tour again?",
    a: ["Yes. Tap More, then Getting started, then Replay the tour. Your Getting started list is there too."],
    for: ALL,
    href: "/app/guide",
    link: "Open Getting started",
  },
  {
    id: "certificate",
    topic: "Your account",
    q: "Where is my certificate of completion?",
    a: [
      "Once you graduate, the school adds your certificate to More → Settings → Your certificate, and lets you know when it's ready.",
    ],
    for: STUDENTS,
    href: "/app/settings#certificate",
    link: "Open Your certificate",
  },
  {
    id: "bell",
    topic: "Notifications",
    q: "What shows up in the bell?",
    a: [
      "Trainees: modules opening, returned work, announcements, replies, new Video library classes, classes starting within the hour, and updates about your enrolment and payments.",
      "Teachers: work and hours to review, new posts and replies, sign-ups, enrolment requests and payments.",
      "Tap a notification to go straight there; it's then marked read. Tap the × to remove one, or Clear all.",
    ],
    for: ALL,
  },
  {
    id: "bell-settings",
    topic: "Notifications",
    q: "How do I choose what I'm notified about?",
    a: ["Tap More, then Settings, then Notifications. Turn training, community, and classes and the Video library on or off, then tap Save."],
    for: ALL,
    href: "/app/settings#notifications-card",
    link: "Open Notifications",
  },
  {
    id: "modules",
    topic: "Training",
    q: "Where are my modules?",
    a: [
      "Tap Training. Modules are listed in order, with the date each one opens for your cohort.",
      "Inside a module, work through the steps from the top. The next step is always highlighted.",
    ],
    for: STUDENTS,
    href: "/app/training",
    link: "Go to Training",
  },
  {
    id: "mark-done",
    topic: "Training",
    q: "How do I finish a lecture or reading?",
    a: ["Open it and tap Mark as done when you've finished. A lecture with a quiz is done when you pass the quiz."],
    for: STUDENTS,
  },
  {
    id: "submit",
    topic: "Training",
    q: "How do I send in an essay or reflection?",
    a: [
      "Open the Essay or Reflection step in the module, write your answer, and tap Send to my teacher.",
      "Essays can be up to 3,000 words unless your teacher has allowed more. Training → All my readings and reflections lists everything you've sent.",
      "A guided reflection has a box for each prompt. Each box shows its own word range, and you send them all together. If it comes back for a revision, your answers are still there, with your teacher's notes beside the ones to change.",
    ],
    for: STUDENTS,
    href: "/app/assignments",
    link: "See my readings and reflections",
  },
  {
    id: "assists",
    topic: "Training",
    q: "How do I practice hands-on assists? (300-hour)",
    a: [
      "Open the Coach and tap Hands-on assists. Pick a scenario, read about the student, and decide whether touch fits. Some students are best served with a verbal cue or a prop.",
      "If you'd assist, write how you'd ask for consent, tap where your hands go on the figure (or tick them in the list) and choose which way each guides, then write what you'd say. The Coach scores your choices against your teachers' answer and coaches your words. It counts toward your Techniques hours once your teacher approves it.",
    ],
    for: STUDENTS,
    href: "/app/coach/assists",
    link: "Practice an assist",
  },
  {
    id: "reading-library",
    topic: "Training",
    q: "Where is the student manual?",
    a: [
      "Tap Training, then Reading library. Your student manual comes first, then required and recommended books. Tap Open to read one in a new tab.",
      "A reading your teachers set for a module also shows at the end of that module. 300-hour students see the 200-hour readings too, and graduates keep their readings.",
    ],
    for: STUDENTS,
    href: "/app/reading",
    link: "Open the Reading library",
  },
  {
    id: "returned",
    topic: "Training",
    q: "How do I know my teacher has reviewed my work?",
    a: [
      "Your bell shows Essay returned. Tap it to open that step and read your teacher's comments.",
      "Passed means it's accepted. Needs a revision means your teacher would like changes: edit your answer on the same page and tap Send to my teacher again.",
    ],
    for: STUDENTS,
  },
  {
    id: "new-module",
    topic: "Training",
    q: "How do I know when a new module opens?",
    a: [
      "Training shows each module's opening date. On the day, your bell shows Module opened.",
      "Keep Training turned on in Settings → Notifications so you don't miss one.",
    ],
    for: STUDENTS,
  },
  {
    id: "log-hours",
    topic: "Hours",
    q: "How do I log my hours?",
    a: [
      "Tap Training, then Hours. Choose what you practiced and for how long, then tap Log practice. You can pick another day or add a note.",
      "Your teacher confirms each log. Your bars fill in by category as they do.",
    ],
    for: STUDENTS,
    href: "/app/hours",
    link: "Go to Hours",
  },
  {
    id: "hours-pending",
    topic: "Hours",
    q: "Why do some hours say waiting?",
    a: ["Hours count once your teacher confirms them. Until then they show as waiting. Cue Coach practices add waiting hours too."],
    for: STUDENTS,
  },
  {
    id: "coach-start",
    topic: "Cue Coach",
    q: "How do I use the Cue Coach?",
    a: [
      "Tap Coach. Type a pose, tap the big mic and cue it out loud as if you're teaching. Tap again to stop, then Get my scorecard.",
      "You get a score out of 100, one thing that worked and one to try next. Tap See full breakdown for every detail, rewrites and a model cue.",
    ],
    for: ["trainee", "teacher"],
    href: "/app/coach",
    link: "Open the Coach",
  },
  {
    id: "coach-history",
    topic: "Cue Coach",
    q: "Where are my past scorecards?",
    a: [
      "Tap Coach, then See all and your progress, next to Your practices. Every practice is there from your first one, with your score trend, strengths and what to work on.",
      "Tap a practice to read your words, the full scorecard and any note from your teacher. Use the buttons at the top to see one kind of practice.",
    ],
    for: ALL,
    href: "/app/coach/history",
    link: "Open your history",
  },
  {
    id: "coach-kinds",
    topic: "Cue Coach",
    q: "What else can I practice?",
    a: [
      "Teach a class: teach a few minutes out loud and get feedback on pacing and words per minute.",
      "Dharma talk: practice the theme talk you open or close with.",
      "Under More ways to practice: review a sequence and its transitions, find creative transitions, or ask a question.",
      "Challenges come from your teachers. Sanskrit flashcards help you learn the terms.",
    ],
    for: ["trainee", "teacher"],
  },
  {
    id: "coach-settings",
    topic: "Cue Coach",
    q: "How do I change the style or level?",
    a: ["Below the practice, tap Change next to the style and level. Your choice is remembered next time on this device."],
    for: ["trainee", "teacher"],
  },
  {
    id: "coach-limit",
    topic: "Cue Coach",
    q: "How many practices can I do, and do they count?",
    a: [
      "Trainees have 10 practices a day, refreshed at midnight Eastern. Sanskrit flashcards don't count toward the limit.",
      "Scored practices add Professional Essentials hours for the time you spent, waiting for your teacher's approval. Teachers can see your scores and leave notes.",
    ],
    for: ["trainee", "teacher"],
  },
  {
    id: "coach-mic",
    topic: "Cue Coach",
    q: "The mic isn't working",
    a: [
      "Allow the microphone for this site when your browser asks. If you said no before, allow it in your browser's site settings.",
      "Chrome, Edge and Safari can turn speech into text. In other browsers, use the microphone on your keyboard, or type.",
    ],
    for: ["trainee", "teacher"],
  },
  {
    id: "classes-join",
    topic: "Classes and the Video library",
    q: "How do I join a live class?",
    a: [
      "Tap Classes. For in person, tap Save me a spot in person. For the live stream, the link appears on the class when it's time.",
      "Live classes and workshops are included for trainees, graduates, teachers and active members. Free accounts can buy a single class.",
    ],
    for: ["trainee", "member"],
    href: "/app/classes",
    link: "See classes",
  },
  {
    id: "library",
    topic: "Classes and the Video library",
    q: "Where is the Video library?",
    a: ["Tap Classes, then Video library. Members and students in a training watch the whole video library (graduates, with the membership). On a free account, videos marked Free play straight away; tap any other to preview it, then watch it for 48 hours or keep it."],
    for: ALL,
    href: "/app/library",
    link: "Open the Video library",
  },
  {
    id: "free-class",
    topic: "Classes and the Video library",
    q: "What are free community classes?",
    a: [
      "The school marks some live classes as free for everyone, in person or on the live stream. Look for Free community class on the class in Classes.",
      "On a free account you can take a set number of them each month (Classes shows how many you have left). After that, pay for the class or join the membership, which includes every live class.",
    ],
    for: ALL,
    href: "/app/classes",
    link: "See classes",
  },
  {
    id: "streak",
    topic: "Classes and the Video library",
    q: "How do my streaks work?",
    a: [
      "Your practice streak counts the weeks in a row (Monday to Sunday) with at least one class: a live class on the stream or in person, or a Video library class once it has played for 10 minutes (or most of a shorter class).",
      "Trainees also have a study streak: weeks with lessons, quizzes, assignments, logged hours, Coach practice or opening a reading. Scheduled training breaks never break it.",
      "Streaks are gentle: this week can't break a streak before it's over, and one missed week a month is forgiven. Set a weekly goal in Settings → Weekly goals and the ring on Home fills as the week goes. You'll get a note in your bell at 4, 12, 26 and 52 weeks.",
    ],
    for: ["trainee", "member"],
  },
  {
    id: "favorites",
    topic: "Classes and the Video library",
    q: "How do I save favorite classes?",
    a: ["In the Video library, tap the heart on any class. Favorites, at the top of the Video library, shows the ones you've saved."],
    for: ALL,
    href: "/app/library?favorites=1",
    link: "Your favorites",
  },
  {
    id: "teacher-membership",
    topic: "Membership and payments",
    q: "What is the Teacher membership?",
    a: [
      "For certified teachers: everything in the membership, plus the Cue Coach for up to 10 practices a day. Find it in More → Settings → Your plan.",
      "Everyone can try the Cue Coach with 2 free practices first.",
    ],
    for: ["member", "teacher"],
    href: "/app/settings#membership",
    link: "Open Your plan",
  },
  {
    id: "cue-coach-plan",
    topic: "Membership and payments",
    q: "What is Cue Coach by Radiant Soul?",
    a: [
      "The Cue Coach on its own: speak a cue, a class or a dharma talk and get a scorecard with a model cue. Every account starts with 2 free practices.",
      "A Cue Coach plan, monthly or yearly, gives up to 10 practices a day; the Coach shows the price. Join from the Coach, and manage or cancel it in More → Settings → Your plan. It doesn't include live classes or the video library; the membership does.",
    ],
    for: ["member"],
    href: "/app/coach",
    link: "Open the Coach",
  },
  {
    id: "interest",
    topic: "Membership and payments",
    q: "How do I find out more about teacher training?",
    a: ["On Home or the teacher training page, tap Tell me about teacher training. A teacher will reach out and invite you to the next info session. Members get a members' discount when the school offers one, and scholarships are available."],
    for: ["member"],
    href: "/app/enrol",
    link: "See the trainings",
  },
  {
    id: "teach-labs",
    topic: "Teaching",
    q: "How do I take attendance at an Asana Lab?",
    a: [
      "Go to Review → Asana Labs. Make the lab (date, length and the training it counts for), then tick off the students who came in person and save.",
      "Each student marked present gets the lab's length in Techniques, Training & Practice straight away. Community guests are a headcount only. Unticking someone takes the hours back off.",
    ],
    for: TEACHERS,
    href: "/teach/labs",
    link: "Open Asana Labs",
  },
  {
    id: "asana-lab-hours",
    topic: "Hours",
    q: "Do Asana Labs count toward my hours?",
    a: [
      "Yes. When you come to an Asana Lab in person, your teacher marks you present and the lab's length counts in Techniques, Training & Practice right away. You'll see it under Asana Labs on My hours.",
    ],
    for: STUDENTS,
    href: "/app/hours",
    link: "Open My hours",
  },
  {
    id: "teach-assists",
    topic: "Teaching",
    q: "How do I add hands-on assist scenarios?",
    a: [
      "Go to Review, then Assists. Choose a pose and tap Draft scenarios: the coach writes a few, including one where touch isn't right. Or write one yourself.",
      "Check each draft: where the hands go, which way, the model cue, the no-touch option and why. Edit anything, then tap Approve. Only approved scenarios reach 300-hour trainees, and the answer stays hidden until they've answered.",
    ],
    for: TEACHERS,
    href: "/teach/coach/assists",
    link: "Open assist scenarios",
  },
  {
    id: "teach-bank",
    topic: "Teaching",
    q: "How do I use the same reflection in more than one module?",
    a: [
      "When you add content, tick every module it goes into, in either training. Or go to Teach, then Curriculum, then Content bank, find it, and tap Add to more modules.",
      "It's written once: edit it in the content bank or in any module and every copy updates, quizzes included. Each module keeps its own order, due date, hours category, credit and students' answers.",
      "To change one module's copy on its own, open it in that module and tap Unlink this module's copy.",
    ],
    for: TEACHERS,
    href: "/teach/bank",
    link: "Open the content bank",
  },
  {
    id: "teach-reading",
    topic: "Teaching",
    q: "How do I add the student manual or a book?",
    a: [
      "Go to Teach, then Curriculum, then Reading library. Add a title and a link (a Google Drive file, a PDF or where to buy the book), choose the training, and tap Add reading.",
      "Choose a module to show it at the end of that module too. Tap Hide to take a reading down without deleting it.",
    ],
    for: TEACHERS,
    href: "/teach/reading",
    link: "Open the Reading library",
  },
  {
    id: "teach-interest",
    topic: "Teaching",
    q: "Who's interested in teacher training?",
    a: [
      "On Today, open Interested in training. Everyone who asked is listed, newest first. Reach out personally, then tick Contacted.",
      "The app invites members automatically after 8 live classes or 2 months, and invites 200-hour graduates to the 300-hour training. Set the members' tuition discount in People → Payments.",
    ],
    for: TEACHERS,
    href: "/teach/interest",
    link: "Go to the list",
  },
  {
    id: "community-spaces",
    topic: "Community",
    q: "Who can see my post?",
    a: [
      "School is for trainees, graduates and teachers. Everyone is open to every account, including members and free accounts.",
      "Tick Keep it private when you post, and only you and the teachers will see it.",
    ],
    for: ALL,
  },
  {
    id: "messages",
    topic: "Community",
    q: "How do I send a private message?",
    a: [
      "Tap the envelope at the top. Students can write to a teacher with Write to a teacher; everyone can reply to a message from the school.",
      "A conversation is private between you and that teacher. The school's admins can also read it, for everyone's safety.",
    ],
    for: ["trainee", "member"],
    href: "/app/messages",
    link: "Open Messages",
  },
  {
    id: "messages-staff",
    topic: "Teaching",
    q: "How do I message a student or a group?",
    a: [
      "Tap the envelope at the top, then New message. Choose one person, a group, everyone in a training, graduates, or everyone with the membership.",
      "A group message reaches each person in their own private conversation, so their replies come only to you. New messages show in the bell and on the envelope.",
    ],
    for: TEACHERS,
    href: "/app/messages/new",
    link: "Write a message",
  },
  {
    id: "community-ask",
    topic: "Community",
    q: "How do I ask a question?",
    a: ["Tap Community, then Ask a question. Trainees and graduates choose School or Everyone first. Replies arrive in your bell."],
    for: ALL,
    href: "/app/community",
    link: "Go to Community",
  },
  {
    id: "membership",
    topic: "Membership and payments",
    q: "How do I become a member, or change my membership?",
    a: [
      "Tap More, then Membership. The Unlimited Online Streaming Membership is $25 a month: every live class free, plus the full video library. Every membership supports our mission: scholarships, community outreach and accessible programming.",
      "A free account keeps the class schedule, paying per live class, and Community. A few videos are free; you can preview the rest, then watch one for 48 hours ($12) or keep it ($20).",
      "It renews automatically: your card is charged every month until you cancel.",
      "Members can tap Manage membership there to change their card, see receipts or cancel. After you cancel, you keep your access until the end of the time you've paid for. We'll ask why you're leaving so we can do better; you can skip it.",
    ],
    for: ["member"],
    href: "/app/membership",
    link: "Open Membership",
  },
  {
    id: "enrol",
    topic: "Membership and payments",
    q: "How do I join a teacher training?",
    a: ["Tap More, then Settings, then Join a teacher training. Your price is locked in when you ask to join, and a teacher approves your place."],
    for: ["member"],
    href: "/app/enrol",
    link: "Join a teacher training",
  },
  {
    id: "teach-review",
    topic: "Teaching",
    q: "How do I review and return work?",
    a: [
      "Tap Teach, then Review. Open a submission, add your comments, then tap Pass, or Needs revision to send it back.",
      "The student is told in their bell straight away.",
    ],
    for: TEACHERS,
    href: "/teach/review",
    link: "Go to Review",
  },
  {
    id: "teach-hours",
    topic: "Teaching",
    q: "How do I confirm hours?",
    a: ["In Review, open Hours. Tap Confirm, or Not counted, on each log. Hours from Cue Coach practices are there too."],
    for: TEACHERS,
    href: "/teach/hours",
    link: "Go to Hours",
  },
  {
    id: "teach-coach",
    topic: "Teaching",
    q: "How do I see students' Cue Coach practices and set challenges?",
    a: [
      "In Review, open Cue Coach. Choose a student and tap Show to see their score trend, strengths, what to work on and every practice they've done. The Cue Coach scorecards button on a student's page goes to the same place.",
      "Open a practice to see their words and the scorecard, and to leave a note; the student is told. Teachers see trainees and graduates. People who use Cue Coach without a training are visible to admins only.",
      "Open Challenges to set one for a cohort or a whole training, with a due date. Trainees get it in their bell, and you see their best scores.",
    ],
    for: TEACHERS,
    href: "/teach/coach",
    link: "Go to Cue Coach",
  },
  {
    id: "teach-dates",
    topic: "Teaching",
    q: "How do I set when modules open?",
    a: ["Tap Curriculum, then Cohorts. Open a cohort and set each module's date. Students are told on the day."],
    for: TEACHERS,
    href: "/teach/cohorts",
    link: "Go to Cohorts",
  },
  {
    id: "teach-curriculum",
    topic: "Teaching",
    q: "How do I edit a module?",
    a: [
      "Tap Curriculum and open a module. Type a step's number to move it, edit its title or type in place, or move it into another module.",
      "Essays default to a 3,000-word maximum; raise it on the essay if you'd like.",
      "For several questions in one assignment, choose Guided reflection and add each prompt. Each prompt asks for 50–2,000 words unless you change it. When you review one, tap Add a note on this answer to comment on a single answer.",
      "To change an essay into a guided reflection (or back), open it in the content bank or the module and change its Type. An essay's prompt becomes Prompt 1; going back combines the prompts into one essay prompt. Work students already sent stays as they sent it.",
    ],
    for: TEACHERS,
    href: "/teach/content",
    link: "Go to Curriculum",
  },
  {
    id: "recorded-lectures",
    topic: "Training",
    q: "Where are recordings of sessions I missed?",
    a: [
      "Open Training and tap a module: its recordings are under Recorded lectures. Or see them all on the Recorded lectures page.",
      "Watch one all the way through and its hours go to your teacher to confirm. Only time playing counts, so skipping ahead won't finish it.",
    ],
    for: ["trainee"],
    href: "/app/recordings",
    link: "Open Recorded lectures",
  },
  {
    id: "teach-recordings",
    topic: "Teaching",
    q: "How do I add a recording of a session?",
    a: [
      "Upload it to YouTube as Unlisted. Then go to Curriculum → Recorded lectures, pick the training, and tap Add a recording: paste the link, its length in minutes and its hours category. Choose a module if it belongs to one, or leave it for the whole training. You can also add one from inside a module.",
      "Everyone in that training (graduates too) can watch it: straight away for the whole training, or once its module opens. When a trainee watches it through, its hours arrive in Hours for you to confirm, as contact hours.",
    ],
    for: TEACHERS,
  },
  {
    id: "teach-trainings",
    topic: "Teaching",
    q: "How do I add a new training, like a CE credit course?",
    a: [
      "Go to Curriculum → Trainings and tap Add a training (admins only). Give it a name and a short name, choose its kind (teacher training, CE credit course or course) and its pacing: self-paced opens every module from the start; with a group, modules open on the group's dates. Add its hours, CE hours, price and an optional members' discount.",
      "Then tap Modules to build it: it has its own modules, recordings, readings and groups, just like the 200-hour and 300-hour. Archive a training to take it out of the lists without losing anything.",
    ],
    for: TEACHERS,
  },
  {
    id: "teach-study-streaks",
    topic: "Teaching",
    q: "How do I see who has gone quiet in their studies?",
    a: [
      "Tap Students, then Study streaks and training breaks. Trainees who haven't studied in two weeks or more are at the top, so you can check in.",
      "Add holidays and breaks between modules there too. Study streaks hold through them.",
    ],
    for: TEACHERS,
    href: "/teach/students/study",
    link: "Open Study streaks",
  },
  {
    id: "teach-student-view",
    topic: "Teaching",
    q: "How do I see what students see?",
    a: [
      "To see your own student side, tap Student view at the top. Tap Teach to come back.",
      "To see exactly what one person sees, open them (Students, or People for admins) and tap View as. The whole app becomes theirs: their menu, Home, training and bell. A bar at the top shows whose view you're in. Tap ✕ there to come back to yours.",
      "Viewing as a real person is look-only: nothing you do is saved to their account. For trainings and demos, admins can set up demo accounts under People, where everything works and saves.",
    ],
    for: TEACHERS,
  },
  {
    id: "teach-roles",
    topic: "Teaching",
    q: "How do I choose which sections each kind of account sees?",
    a: ["Admins: tap People, then Roles. Switch sections on or off for each role, or add a custom role and give it to a person on their page."],
    for: TEACHERS,
    href: "/teach/roles",
    link: "Go to Roles",
  },
];

/** The topics for this person. Teachers also see what students are told, so they can help. */
export function helpFor(audience: Audience): HelpTopic[] {
  if (audience === "teacher") return HELP;
  // Free accounts get the members' answers; those answers say what's different on a free account.
  const who = audience === "free" ? "member" : audience;
  return HELP.filter((h) => h.for.includes(who));
}

/** Topics matching every word typed, in the question or the answer. */
export function searchHelp(topics: HelpTopic[], query: string): HelpTopic[] {
  const words = query.toLowerCase().split(/\s+/).filter(Boolean);
  if (!words.length) return topics;
  return topics.filter((t) => {
    const text = `${t.topic} ${t.q} ${t.a.join(" ")}`.toLowerCase();
    return words.every((w) => text.includes(w));
  });
}
