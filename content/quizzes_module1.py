"""Module 1 (200HR) lecture summaries and quizzes, drafted from the Canva lectures. Run: python3 content/quizzes_module1.py > content/quizzes_module1.sql"""

LECTURES = {
    "0b423fbb-b71a-46b9-a23d-eaf2fd6bc1ee": {
        "summary": "The ethics of teaching yoga: setting time, emotional and physical boundaries, treating consent as a living agreement, honoring yoga's South Asian roots, and teaching with authenticity and humility.",
        "questions": [
            ("How does this lecture describe boundaries?",
             ["Barriers that keep students at a distance", "Tools for sustainability, trust and self-respect", "Something only senior teachers need", "Rules that can relax once you know a student well"], 1,
             "Boundaries aren't barriers: they protect your energy and build trust."),
            ("A student stays after class and begins sharing something heavy. What does the lecture suggest?",
             ["Stay as long as it takes to help them fix it", "Listen with care, and gently suggest a therapist or counselor", "Change the subject right away", "Share a story of your own struggles so they feel less alone"], 1,
             "Compassionate listening is part of the role, but heavy material is outside our scope: refer to a qualified professional."),
            ("Consent in yoga is best understood as:",
             ["A form signed once at the start of a series", "A living agreement that can change moment to moment", "Only needed for new students", "Given when a student doesn't object"], 1,
             "Consent isn't a checkbox. Ask every time and stay attuned to shifts in body language and energy."),
            ("If you use Sanskrit in class, the lecture recommends that you:",
             ["Avoid it completely", "Use it often to set the mood", "Pronounce it correctly and explain its meaning", "Use it only during chanting"], 2,
             "Use Sanskrit thoughtfully, never as decoration."),
            ("Humility, as this lecture teaches it, means:",
             ["Making yourself smaller so students feel bigger", "Knowing your worth without needing to prove it", "Never sharing your own view", "Always deferring to your students"], 1,
             "Humility is strength wrapped in grace: grounded and generous, confident and kind."),
        ],
    },
    "ab08485f-57ab-4514-9b45-7f4e1b9b4332": {
        "summary": "Yoga's journey from the Indus–Sarasvati civilization, the Vedas and the Upanishads, through Patanjali's Yoga Sutras and the rise of Hatha, to its spread around the world, with a deep dive into the four padas, the eight limbs, samyama and the siddhis.",
        "questions": [
            ('The word "yoga" comes from the Sanskrit root "yuj", meaning:',
             ["To stretch", "To yoke or unite", "To breathe", "To bow"], 1,
             "Yoga aims to unite body, mind and spirit, and the individual self with universal consciousness."),
            ("Yoga Sutra 1.2 defines yoga as:",
             ["Union with the divine through devotion", "Citta vritti nirodha: the stilling of the fluctuations of the mind", "A steady and comfortable posture", "The regulation of the breath"], 1,
             "Sutra 1.2 centers yoga on mental regulation."),
            ("Patanjali's Yoga Sutras are made up of:",
             ["108 sutras in eight chapters", "196 sutras in four chapters (padas)", "84 sutras in four chapters", "196 sutras in eight chapters"], 1,
             "Samadhi, Sadhana, Vibhuti and Kaivalya Pada: 196 aphorisms in all."),
            ("Texts such as the Hatha Yoga Pradipika come from which period?",
             ["The Vedic period", "The Classical period", "The Post-Classical period", "The Modern period"], 2,
             "From the 7th to 16th centuries CE, Hatha yoga grew from Tantra, alchemy and Ayurveda."),
            ("What does Patanjali teach about the siddhis (extraordinary powers)?",
             ["They are the goal of advanced practice", "They are possible distractions: notice them and move beyond them", "They prove a practitioner is enlightened", "They should be taught early to motivate students"], 1,
             "Attachment to siddhis feeds the ego; true mastery is freedom from all limitations."),
        ],
    },
    "574071b5-9592-476e-9f5d-e1c71e6c960e": {
        "summary": "Bhakti, the yoga of devotion: its roots in the Vedas, Upanishads and Bhagavad Gita, the saint-poets of the Bhakti movement, the practices of kirtan, mantra, heart-centered asana, seva and satsang, and how devotion can shape your own teaching.",
        "questions": [
            ("Bhakti Yoga is the yoga of:",
             ["Knowledge", "Action", "Devotion", "Breath"], 2,
             "Bhakti centers love, surrender and remembrance of the Divine."),
            ("In the Bhagavad Gita, Bhakti is one of three classical yogas, alongside:",
             ["Hatha and Raja", "Karma (action) and Jnana (knowledge)", "Kundalini and Tantra", "Mantra and Laya"], 1,
             "The Gita presents Karma, Jnana and Bhakti as the three classical paths."),
            ("Kirtan is:",
             ["Silent meditation on a mantra", "Call-and-response devotional singing", "Selfless service", "A sequence of heart-opening poses"], 1,
             "Kirtan is about emotional connection, not musical perfection."),
            ("Seva means:",
             ["Selfless service, offered without expecting a reward", "Spiritual community", "Sacred sound", "Surrender to the Divine"], 0,
             "Seva is devotion in motion: it dissolves ego and cultivates humility."),
            ("In a Bhakti-inspired class, which is celebrated most?",
             ["A perfect shape held with precise alignment", "A shaky pose held with devotion", "The most advanced variation of each pose", "Staying emotionally neutral"], 1,
             "Bhakti invites expression over execution: moving with feeling, not just alignment."),
        ],
    },
}


def q(s: str) -> str:
    return "$q$" + s + "$q$"


out = ["-- Generated by content/quizzes_module1.py. Safe to re-run: skips lessons that already have a quiz."]
for lesson, data in LECTURES.items():
    out.append(f"update public.lessons set summary = {q(data['summary'])} where id = '{lesson}' and summary is null;")
    out.append("do $do$ begin")
    out.append(f"  if not exists (select 1 from public.lesson_quiz_questions where lesson_id = '{lesson}') then")
    for i, (prompt, options, correct, why) in enumerate(data["questions"], 1):
        arr = "array[" + ", ".join(q(o) for o in options) + "]"
        out.append(
            f"    with x as (insert into public.lesson_quiz_questions (lesson_id, prompt, options, sort) values ('{lesson}', {q(prompt)}, {arr}, {i}) returning id) "
            f"insert into public.lesson_quiz_keys (question_id, correct_index, explanation) select id, {correct}, {q(why)} from x;"
        )
    out.append("  end if;")
    out.append("end $do$;")
print("\n".join(out))
