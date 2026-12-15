# Radiance 200HR learning path.
# Readings come from the 200HR Student Manual's reading list (Appendix) and the
# required/suggested readings named inside each module. Essays: 300–500 words.
#
# YA credit (non-contact hours): readings 90 min, essays 60 min, credited only
# when a teacher passes the work. Total ≈ 35 h, inside the RYS 200 non-contact limit.
#
# Category sort numbers (200HR): 1 Techniques, Training & Practice · 2 Anatomy &
# Physiology · 3 Yoga Humanities · 4 Professional Essentials · 5 Electives

from content.common import essay, reading

PROGRAM = "200HR"

MODULES = {
    # ---------------------------------------------------------------- Module 1
    1: {
        "category": 3,
        "items": [
            reading(
                "The Yoga Sutras: the nature of yoga and the eight limbs",
                source="Sri Swami Satchidananda, The Yoga Sutras of Patanjali (translation and commentary)",
                pages="Book One, sutras 1.1–1.16 (what yoga is, the fluctuations of the mind, practice and non-attachment) and Book Two, sutras 2.28–2.55 (the eight limbs).",
                notice="Notice where Satchidananda's commentary describes something you already know from your own mat or meditation cushion, and where it describes something you have not yet experienced.",
                optional="Going deeper (optional): Nicolai Bachman, The Path of the Yoga Sutras.",
            ),
            reading(
                "The Yamas & Niyamas: yoga's ethical practice",
                source="Deborah Adele, The Yamas & Niyamas: Exploring Yoga's Ethical Practice",
                pages="The introduction and all ten chapters (the five yamas and the five niyamas). One chapter a day works well.",
                notice="Notice which guideline feels easy for you and which one you find yourself arguing with. The argument is usually where the learning is.",
            ),
            reading(
                "The Bhagavad Gita: duty, action and the inner battlefield",
                source="The Bhagavad Gita, translated by Stephen Mitchell",
                pages="The introduction and Chapters 2 and 3 (Arjuna's despair, the teaching on the Self, and karma yoga — action without attachment to its fruits).",
                notice="Notice Arjuna's state when the Gita opens: he is overwhelmed and frozen. Notice what Krishna offers him before any instruction — presence.",
            ),
            essay(
                "The stories the mind tells: avidya and the automatic thought",
                lens="Cognitive behavioral therapy (CBT) teaches that a situation does not create a feeling directly; a thought about the situation does. These automatic thoughts often arrive so fast we mistake them for facts. Patanjali named the root of suffering avidya — misperceiving what is real (Yoga Sutra 2.5) — and described the mind's fluctuations (vrittis) as something we can learn to witness (1.2).",
                prompt="Choose one recurring thought you have about yourself — for example, \"I'm not flexible enough to teach.\" Write it down as if you were filling in a simple thought record: the situation that triggers it, the thought, the feeling it brings, and the evidence for and against it. Then look at it through the Sutras. Is this thought a vritti you can observe rather than obey? Where might avidya — mistaking the temporary for the permanent, or the story for the truth — be at work? What changes when you witness the thought instead of believing it?",
            ),
            essay(
                "Meeting your shadow in the yamas",
                lens="Carl Jung used the word shadow for the parts of ourselves we have disowned because they once felt unacceptable — anger, need, ambition, softness. Shadow work is not about fixing these parts; it is about turning toward them with curiosity. The yamas can work as a mirror here: the guideline we resist most often points straight at a disowned part.",
                prompt="Which yama — ahimsa, satya, asteya, brahmacharya or aparigraha — is hardest for you to live right now? Describe a recent, ordinary moment where you noticed yourself falling short of it. Then get curious rather than critical: what might the \"shadow\" side of that moment have been protecting? (For example, difficulty with satya might protect a part of you that learned honesty was unsafe.) How might practicing ahimsa toward that part of yourself change how you practice the yama itself?",
            ),
            essay(
                "The witness: mindfulness, Self and why you came to yoga",
                lens="Patanjali describes a seer (drashta) who watches the mind without being the mind (Yoga Sutras 1.3 and 2.20). Modern Internal Family Systems (IFS) therapy describes something strikingly similar: a calm, curious, compassionate Self that can be with every part of us without being taken over by any of them. Mindfulness is the practice of returning to that witnessing presence, again and again — what Patanjali calls abhyasa (1.12–1.14).",
                prompt="Describe a moment in your life or practice when you were able to watch a strong feeling instead of being swept away by it. What made that possible — breath, a person, a place, a practice? Then write about your \"why\": what brought you to this training? Be honest about the reasons that are tender or not yet fully formed. How might the witness inside you — calm, curious, kind — become the foundation of the teacher you are becoming?",
            ),
        ],
    },
    # ---------------------------------------------------------------- Module 2
    2: {
        "category": 2,
        "items": [
            reading(
                "Functional anatomy for teaching asana",
                source="David Keil, Functional Anatomy of Yoga: A Guide for Practitioners and Teachers",
                pages="The opening chapters on movement and the musculoskeletal system, then the chapters on the spine and the pelvis and hip joints.",
                notice="Notice every time Keil explains why two people look different in the same pose. Skeletal variation will change how you cue.",
            ),
            reading(
                "The arc of a class: principles of sequencing",
                source="Mark Stephens, Yoga Sequencing: Designing Transformative Yoga Classes",
                pages="The opening chapters on the principles of sequencing and the arc of a class (warming, building toward a peak, and integration).",
                notice="Notice how a well-built sequence prepares the body, but also prepares the nervous system and the mind.",
            ),
            reading(
                "Where Western and subtle anatomy meet",
                source="Nirmal Lumpkin, LMT, and Japa Kaur Khalsa, DOM, Enlightened Bodies",
                pages="The introduction and the sections that connect Western body systems with subtle anatomy (prana, nadis and chakras).",
                notice="Notice where the two maps agree, where they disagree, and where each one helps you see something the other misses.",
                optional="Going deeper (suggested in your manual): Anodea Judith, Eastern Body, Western Mind — the chapters on the first two chakras.",
            ),
            essay(
                "Where my body holds my history",
                lens="Bessel van der Kolk writes that the body keeps the score: our nervous systems carry the imprint of what we have lived, often outside of words. Yoga calls the physical body the annamaya kosha and teaches that repeated experience leaves impressions called samskaras — grooves that shape how we move, brace and breathe. Interoception, the ability to feel the inside of the body, is how we begin to notice those grooves.",
                prompt="Spend five quiet minutes in a comfortable shape and simply notice your body from the inside. Where do you habitually hold tension? Where do you feel ease? Where is it hard to feel anything at all? Write about what you notice without needing to explain it. Then reflect: how might some of these patterns be samskaras — sensible responses to things your body has lived? How could understanding the body this way change the way you cue students who \"can't\" do a pose?",
                note="This prompt invites you to notice your body. Go only as far as feels okay, and keep the details of your history private if you prefer.",
            ),
            essay(
                "Safety and feeling: the first two chakras and how we learned to belong",
                lens="Anodea Judith maps the chakras onto stages of human development. The root chakra (muladhara) holds our earliest lessons about safety and having a place in the world; the sacral chakra (svadhisthana) holds our lessons about feeling, pleasure and emotion. Attachment theory, from developmental psychology, describes the same territory: how early relationships teach our bodies whether the world is safe and whether our feelings are welcome.",
                prompt="Without sharing anything you would rather keep private, reflect on what you learned growing up about safety and about feelings. Were feelings welcomed, managed, or hidden? How do those early lessons show up now — in grounding poses, hip openers, or how you respond when emotion arises on the mat? What might a student whose root and sacral \"lessons\" were very different from yours need from you as a teacher?",
                note="This prompt touches on childhood and family. Write only what feels right to put on the page.",
            ),
            essay(
                "Sequencing as a journey through the gunas",
                lens="The Bhagavad Gita (Chapter 14) describes three qualities, the gunas, woven through all of nature: rajas (activity and heat), tamas (heaviness and rest) and sattva (clarity and balance). Neuroscience describes the nervous system moving between activation and rest, and our capacity to come back to balance after being stirred up. A well-sequenced class is a guided journey through those states.",
                prompt="Sketch the arc of a 60-minute class you would love to teach — the opening, the build, the peak and the closing — in a few lines. Then describe the journey your students' nervous systems would take: where would they feel rajas, where would you invite tamas, and how does the sequence help them arrive at sattva? Where in your own life do you tend to get stuck in one guna, and how might your sequencing be an offering of the balance you are also learning?",
            ),
        ],
    },
    # ---------------------------------------------------------------- Module 3
    3: {
        "category": 1,
        "items": [
            reading(
                "Breath, concentration and meditation in the Sutras",
                source="Sri Swami Satchidananda, The Yoga Sutras of Patanjali",
                pages="Book Two, sutras 2.46–2.53 (asana and pranayama) and Book Three, sutras 3.1–3.4 (dharana, dhyana and samadhi).",
                notice="Notice that Patanjali gives very few instructions about posture and breath. Notice what he emphasizes instead.",
            ),
            reading(
                "The role of the yoga teacher and finding your voice",
                source="Mark Stephens, Teaching Yoga: Essential Foundations and Techniques",
                pages="The chapters on the role of the yoga teacher, the teacher-student relationship, and the art of cueing and language.",
                notice="Notice which descriptions of a good teacher match the teachers who changed your life, and which ones you have never seen modeled.",
            ),
            essay(
                "The breath and the window of tolerance",
                lens="Psychiatrist Daniel Siegel describes a \"window of tolerance\": a zone in which we can feel what we feel and still think clearly. Above it we become anxious, reactive or overwhelmed; below it we go numb or shut down. Polyvagal theory explains that a slow, lengthened exhale is one of the most direct ways to signal safety to the nervous system. Pranayama, in this light, is a practice of widening the window.",
                prompt="Over the next few days, notice your breath during one stressful moment and one restful moment. Where does the breath live in your body each time? What is its rhythm? Then try a gentle practice you have learned — for example, lengthening the exhale — the next time you feel stirred up, and describe what happened. How might you offer breath practices to students in a way that gives them choice and never pushes them out of their window?",
            ),
            essay(
                "Who shows up when you sit? Parts and the witness",
                lens="Internal Family Systems (IFS) suggests that the mind is made of many \"parts\": managers that plan and control, firefighters that distract or numb when feelings get big, and exiles that carry old pain. When we sit to meditate, these parts often show up loudly — the planner, the critic, the one who suddenly needs a snack. Yoga describes the restless mind as citta vritti and points us to the sakshi, the witness, who can watch it all with kindness.",
                prompt="Sit for ten minutes of meditation in whatever form you practice. Afterwards, write about the \"parts\" that showed up: What did they say? What were they worried about? What were they trying to do for you? Rather than trying to get rid of them, imagine thanking each one. How does relating to your restless mind as a group of well-meaning parts change your experience of meditation — and how you might guide a room of students who are struggling to sit still?",
            ),
            essay(
                "Better your own dharma: finding your teaching voice",
                lens="The Bhagavad Gita says it is better to follow your own dharma imperfectly than another's perfectly (3.35). Many new teachers begin by borrowing the voice, phrases and cues of teachers they admire. That is a normal stage of learning — and svadhyaya, self-study, invites us to notice when a borrowed voice stops fitting.",
                prompt="Whose teaching voice do you find yourself echoing? Name the phrases and habits you have borrowed. Which feel true to you, and which feel like a costume? Record yourself giving instructions for one pose and listen back: what do you hear that is genuinely yours? Describe the teacher you would be if you trusted your own voice. What small step could you take this week toward teaching in it?",
            ),
        ],
    },
    # ---------------------------------------------------------------- Module 4
    4: {
        "category": 4,
        "items": [
            reading(
                "The body keeps the score: trauma, the body and yoga",
                source="Bessel van der Kolk, The Body Keeps the Score",
                pages="Part One (the rediscovery of trauma) and Chapter 16, \"Learning to Inhabit Your Body: Yoga.\"",
                notice="Notice why van der Kolk believes yoga helps, and the conditions he says must be present for it to help.",
                note="This book discusses trauma, including violence and abuse. Read at your own pace, skip what you need to, and reach out if it stirs up more than you can hold.",
            ),
            reading(
                "The language of the body",
                source="Inna Segal, The Secret Language of Your Body",
                pages="The introductory chapters on the relationship between emotions, beliefs and the body.",
                notice="Notice where this way of reading the body feels useful for your own self-reflection, and remember that as teachers we never diagnose or interpret our students' bodies for them.",
                optional="Also suggested in your manual: Yoga Alliance, \"Yoga Truly Is for Every Body\" (yogaalliance.org article archive).",
            ),
            essay(
                "\"I should be able to...\": compassion for the body you practice in",
                lens="CBT describes \"should\" statements as one of the most common thinking traps: rigid rules about how we, others or our bodies ought to be. They often bring shame rather than growth. Yoga answers with ahimsa (non-harming) and santosha (contentment) — not as resignation, but as the ground from which real change can happen.",
                prompt="List three \"should\" statements you hold about your body or your practice (\"I should be able to touch my toes,\" \"I should not need props\"). For each one, write a kinder, truer reframe, as you might for a dear friend. Then reflect: where did these rules come from? How might your relationship with your own body shape the way your students feel about theirs? What would ahimsa and santosha sound like in your cueing?",
                note="This prompt touches on body image. Write only what feels right to put on the page.",
            ),
            essay(
                "Props as invitations: choice, agency and surrender",
                lens="Trauma-sensitive yoga, as described by David Emerson and Elizabeth Hopper, places choice at the center of practice: for a nervous system that once had no choice, being invited to choose is itself healing. Props are one of our most powerful tools for choice. Yoga also asks us to release attachment to a pose's \"full expression\" — a form of ishvara pranidhana, surrender of the outcome.",
                prompt="Think about how props were presented to you as a student. Were they framed as help for people who \"can't,\" or as tools for everyone? Describe a moment when choosing a modification changed your experience of a pose. Then write three cues you might use to offer props as genuine invitations rather than corrections. How does honoring a student's choice reflect both ahimsa and ishvara pranidhana?",
            ),
            essay(
                "Self-care as dharma: tending the teacher",
                lens="Burnout is common among people who care for others. Psychology calls it compassion fatigue: the slow depletion that happens when we give without replenishing. Yoga offers saucha (cleanliness and clarity), santosha (contentment) and tapas (disciplined practice) as daily commitments — not as more things to perfect, but as ways to keep the lamp lit.",
                prompt="Describe your actual daily rhythm honestly — sleep, food, movement, rest, screens and practice. Where do you run on empty? What is one small, sustainable self-care practice that would steady you, and what usually gets in the way of it? Why might your own self-care be part of your responsibility to future students rather than a luxury?",
            ),
        ],
    },
    # ---------------------------------------------------------------- Module 5
    5: {
        "category": 4,
        "items": [
            reading(
                "The art and business of teaching yoga",
                source="Amy Ippoliti and Taro Smith, The Art and Business of Teaching Yoga",
                pages="The sections on professional ethics and boundaries, and on building a sustainable teaching career.",
                notice="Notice which parts of \"the business of yoga\" feel exciting and which feel uncomfortable. Both are useful information.",
            ),
            reading(
                "Opening the door: accessibility and inclusion",
                source="Jivana Heyman, \"An Invitation to Practice: Opening the Door to Yoga Students with Disabilities\" (suggested in your manual)",
                pages="The full piece.",
                notice="Notice the assumptions about \"who does yoga\" that the piece challenges — including any you have held.",
            ),
            essay(
                "Abundance, worth and the beliefs we carry",
                lens="Eye Movement Desensitization and Reprocessing (EMDR) is a therapy for trauma, practiced only by trained clinicians. One of its ideas is useful for reflection here: painful experiences can leave behind a \"negative cognition\" — a belief like \"I am not enough\" or \"there is never enough\" — and healing includes coming to believe a truer \"positive cognition\" such as \"I am enough as I am.\" Neuroscience tells us that beliefs we rehearse become pathways we travel. Yoga offers aparigraha (non-grasping) and santosha (contentment) as practices of enough-ness.",
                prompt="This is a reflection, not an EMDR exercise. What belief do you hold about money, worth or abundance — especially as it relates to teaching yoga? Where do you think that belief came from? Write the truer, kinder belief you would like to grow into, and rate how true it feels today on a scale of 1 to 7. How might aparigraha and santosha help you move toward it — and how might your beliefs about worth shape the way you price, promote and value your teaching?",
                note="This prompt can bring up memories connected to money or worth. Write only what feels right to put on the page.",
            ),
            essay(
                "Loving kindness and consent",
                lens="Metta, loving kindness, is the wish that all beings be safe, happy and at ease. In teaching, loving kindness is not only a feeling — it is a practice of respecting each person's autonomy. Consent before any hands-on assist is ahimsa in action. Many of us learned about consent and boundaries in families and cultures where they were not modeled well.",
                prompt="Practice a short metta meditation, beginning with yourself and moving outward. Then reflect: what did you learn growing up about boundaries — your own and other people's? How easy is it for you to say no, and to hear no? Describe how you will ask for consent before offering touch, and how you will make it easy and stigma-free for a student to decline. How is this an expression of loving kindness?",
                note="This prompt touches on boundaries and touch. Write only what feels right to put on the page.",
            ),
            essay(
                "Karma yoga: the teacher you are becoming",
                lens="The Bhagavad Gita teaches karma yoga: offering your work fully while releasing attachment to its fruits (2.47). Teaching yoga is a form of seva, service. Positive psychology adds that meaning — feeling that our lives serve something larger than ourselves — is one of the deepest sources of well-being.",
                prompt="Return to the \"why\" you wrote about in Module 1. How has it changed? Write the refined version in a few sentences. Then describe the students you most hope to serve and what you hope they feel when they leave your class. What fruits of your teaching (praise, numbers, approval) are you most tempted to grasp, and what would it look like to offer your teaching as karma yoga instead?",
            ),
            essay(
                "Final self-reflection (from your manual)",
                lens="This is the Self-Reflection Final Exam from your 200HR Student Manual, and it is required for certification. Answer as thoroughly and personally as you like. We are looking for quality, truthfulness and depth, not length.",
                prompt="1. What beliefs, habits or patterns have you unlearned through this program, and how has this unlearning shaped your growth?\n2. Reflect on a moment when you realized you needed to let go of something that no longer served you. How did that feel?\n3. What does mindfulness mean to you personally, and how has your understanding of it changed?\n4. How will you bring mindfulness into your daily life and your teaching style?\n5. In what ways has this program helped you develop a more loving and compassionate relationship with yourself?\n6. Share a moment during the training that let you see yourself with more kindness and acceptance. What did you learn?\n7. What are three \"pearls of wisdom\" you are taking with you, and how have they shaped your view of what it means to be a yoga teacher?\n8. What is the final, refined version of your \"why,\" and how has the program shaped it?\n9. How does your \"why\" inspire you to serve others through yoga?\n10. How will you live with the heightened awareness you have developed?\n11. How will that awareness shape your relationships, teaching and connection to the world?",
                min_words=None,
                max_words=None,
                credit=120,
            ),
        ],
    },
}
