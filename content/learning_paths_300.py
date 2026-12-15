# Embodiment 300HR learning path.
# Readings come from each module's "Reading & Study" section of the 300HR manual,
# and from Appendix E (Master Reading List) for modules that don't name their own.
# Essays: 300–500 words, built on the manual's Self-Inquiry approach and its
# Trauma-Informed Lens, without repeating the manual's own journaling prompts.
#
# YA credit (non-contact): each module credits 150 minutes once passed
# (two readings x 30 + three essays x 30). 12 modules = 30 hours, the RYS 300
# non-contact maximum stated in the manual. In Module 10 each elective pathway
# credits the same 150 minutes; students complete their own pathway.
#
# Category sort numbers (300HR, from the manual): 1 Techniques, Training & Practice ·
# 2 Teaching Methodology · 3 Anatomy & Physiology · 4 Yoga Philosophy, Lifestyle &
# Ethics · 5 Professional Essentials

from content.common import essay, reading

PROGRAM = "300HR"

MODULES = {
    # ---------------------------------------------------------------- Module 1
    1: {
        "category": 4,
        "items": [
            reading(
                "Bryant's Yoga Sūtras: the mind, the kleshas and the eight limbs",
                source="Edwin F. Bryant, The Yoga Sūtras of Patañjali (North Point Press, 2009)",
                pages="The Introduction (\"The History of Yoga\"); Chapter 1, sutras 1.1–1.16; Chapter 2, sutras 2.1–2.9 (the kleshas) and 2.28–2.55 (the eight limbs).",
                notice="Notice how Bryant draws on the traditional commentaries. Where does the classical reading differ from the way the Sutras are usually quoted in modern classes?",
                optional="Going deeper (optional): B.K.S. Iyengar, Light on the Yoga Sutras of Patanjali, as a verse-by-verse companion.",
            ),
            reading(
                "The Bhagavad Gita: karma, bhakti and the gunas",
                source="The Bhagavad Gita, translated by Eknath Easwaran (Nilgiri Press)",
                pages="The Introduction and Chapters 2, 3 (karma yoga), 6, 12 (bhakti yoga) and 14 (the three gunas).",
                notice="Notice how Chapter 12 describes the devotee. How does devotion change the meaning of practice and effort?",
                optional="Going deeper (optional): Christopher D. Wallis, Tantra Illuminated, Parts One and Two.",
            ),
            essay(
                "The klesha that once protected you",
                lens="Your manual reframes the kleshas as nervous-system patterns: protective strategies that outlived their usefulness. Schema therapy, an extension of CBT, describes something similar — core beliefs formed early (\"I must earn love,\" \"people leave\") that shape how we see everything afterward. Both traditions agree that these patterns are not moral failures, and that awareness loosens their grip.",
                prompt="Choose the klesha — avidya, asmita, raga, dvesha or abhinivesha — that is most alive in you right now. Describe how it shows up in an ordinary week. Then trace it back gently: what might it once have protected you from? What core belief travels with it? Write a short letter of thanks to this pattern for what it tried to do, and describe what it might be like to hold it with awareness rather than obey it.",
            ),
            essay(
                "Surrender or bypass? Letting go of the fruit",
                lens="The Gita teaches us to release the fruits of our actions (2.47), and bhakti invites surrender: \"I trust Divine timing.\" Psychologist John Welwood named the shadow side of spiritual practice \"spiritual bypassing\": using spiritual ideas to avoid feelings, needs or unfinished business. The same words — \"let it go,\" \"it's all part of the plan\" — can be genuine surrender or a way of not feeling.",
                prompt="Recall two moments in your life: one when letting go was genuine surrender, and one when \"letting go\" was really a way of avoiding something painful. How did each feel in your body? What helped you tell the difference — then or now? How will you offer surrender and non-attachment to students without inviting them to bypass their own experience?",
            ),
            essay(
                "Liberation, not self-optimization",
                lens="Your manual draws a clear line: yoga is a path of liberation, not self-optimization. Wellness culture often borrows yoga's language to sell improvement — better bodies, more productivity, a more \"evolved\" self. Psychology names the trap of contingent self-worth: feeling worthy only when we achieve. The Sutras point somewhere else entirely — to a Self (purusha) that was never broken.",
                prompt="Where have you used yoga to optimize or improve yourself rather than to free yourself? Be specific and honest. What would your practice look like this week if it were an offering rather than a project? Then write about how you will frame practice for your students so that it invites freedom rather than another standard to live up to.",
            ),
        ],
    },
    # ---------------------------------------------------------------- Module 2
    2: {
        "category": 3,
        "items": [
            reading(
                "The body keeps the score: threat, interoception and yoga",
                source="Bessel van der Kolk, The Body Keeps the Score (Viking, 2014)",
                pages="Chapter 5 (the anatomy of the threat response), Chapter 6 (alexithymia and interoception) and Chapter 16 (\"Learning to Inhabit Your Body: Yoga\").",
                notice="Notice what van der Kolk says yoga offers that talk therapy alone cannot — and the conditions under which it helps.",
                note="This reading discusses trauma, including violence and abuse. Read at your own pace and skip what you need to.",
            ),
            reading(
                "Anchored: befriending your nervous system",
                source="Deb Dana, Anchored: How to Befriend Your Nervous System Using Polyvagal Theory (Sounds True, 2021)",
                pages="Parts One and Two.",
                notice="Notice the language Dana uses for the three states. How could that language become cues that a room of students can feel rather than think?",
                optional="Going deeper (optional): Stephen W. Porges, The Pocket Guide to the Polyvagal Theory; Daniel J. Siegel, The Developing Mind.",
            ),
            essay(
                "Attachment in the yoga room",
                lens="Attachment theory describes how our earliest relationships teach us what to expect from people we depend on: secure, anxious, avoidant or disorganized patterns. Those patterns don't disappear in adulthood; they show up with teachers, mentors and authority figures — and, when we become teachers, with our students.",
                prompt="Reflect on your relationships with your own yoga teachers. Have you tended to seek their approval, keep your distance, or feel safe and free to be yourself? Where do you recognize your attachment patterns in those relationships? Now turn it around: how might your patterns show up when students look to you for approval or reassurance? What would a secure, steady teacher-student relationship look like from your side?",
            ),
            essay(
                "Parts work as svadhyaya",
                lens="Internal Family Systems (IFS) suggests that our protective parts — the perfectionist, the pleaser, the critic, the numb-er — always have a positive intent, even when their methods cost us. Underneath them is a Self marked by calm, curiosity, compassion and clarity. Yoga's svadhyaya, self-study, and its teaching on asmita (over-identification with a role) offer the same invitation: know the parts without mistaking any of them for who you are.",
                prompt="Get to know one protector part. What does it say? When does it show up most strongly — in practice, in teaching, in relationships? Ask it (on paper) what it is afraid would happen if it stopped doing its job, and write down the answer that comes. How might asmita, over-identification, be at work in how fully you have become this part? What do you notice when you approach it from Self — with curiosity instead of judgment?",
            ),
            essay(
                "Where yoga ends and therapy begins",
                lens="Your manual is clear: yoga teachers are not therapists. We create regulated environments, offer somatic tools, encourage reflection and refer when needed; we do not process trauma narratives, diagnose or treat. Holding that line is itself an act of care, for students and for teachers.",
                prompt="Imagine a student stays after class, tearful, and begins telling you about a painful experience from their past. Walk through how you would respond — your words, your body, your boundaries — so that they feel met without you stepping into a therapist's role. Where in your own personality is the pull to \"fix\" or rescue strongest? Who are the referral resources you would offer (at Radiant Soul, Rhonda Henning is your first referral), and how will you offer them without the student feeling sent away?",
            ),
        ],
    },
    # ---------------------------------------------------------------- Module 3
    3: {
        "category": 2,
        "items": [
            reading(
                "Overcoming trauma through yoga",
                source="David Emerson & Elizabeth Hopper, Overcoming Trauma through Yoga (North Atlantic Books, 2011)",
                pages="The full book, giving particular attention to the chapters on choice, interoception and the structure of a trauma-sensitive class.",
                notice="Notice every place where the authors change something you were taught as \"standard\" teaching practice. Why?",
                note="This book discusses trauma. Read at your own pace and skip what you need to.",
            ),
            reading(
                "Titration and pendulation",
                source="Peter Levine, Waking the Tiger (North Atlantic, 1997)",
                pages="The chapters on how animals discharge threat, and on titration and pendulation — moving gently between activation and ease.",
                notice="Notice how Levine's ideas could shape the pacing of a class: how long you stay with intensity, and how you return to ease.",
            ),
            essay(
                "Titration and pendulation in your own life",
                lens="Peter Levine describes titration as approaching difficult sensation a little at a time, and pendulation as moving naturally between activation and ease. Patanjali describes asana as sthira sukham — steady and easeful (2.46). Both point to the same wisdom: growth happens at the edge of our capacity, not past it.",
                prompt="Think of a challenge in your life you have approached all at once, and one you approached gradually. What happened in each case? Notice the rhythm of activation and ease in your own practice this week: where do you push past your edge, and where do you find sthira and sukha together? How will you build pendulation into a class so that students are never left stranded at the peak?",
            ),
            essay(
                "Top-down, bottom-up: how you find your way back",
                lens="Psychology describes two routes to regulation. Top-down approaches, like CBT, work through thoughts and meaning. Bottom-up approaches work through the body: breath, movement, sensation and rhythm. Yoga holds both: svadhyaya and philosophy from the top, and asana, pranayama and pratyahara (turning attention inward) from the bottom.",
                prompt="When you are upset, which route do you instinctively reach for — reasoning, talking it through, moving, breathing, resting? Describe a specific recent example. Then experiment once with the route you use less, and write about what happened. How will you offer both routes in your classes, knowing that some students can't think their way to calm and others can't yet feel their way there?",
            ),
            essay(
                "Rest as a skill",
                lens="Productivity culture teaches that rest must be earned. For many nervous systems, stillness doesn't feel restful at all; it can feel exposed or unsafe. Your manual treats rest as a skill that can be practiced, and yoga offers ishvara pranidhana, surrender, as a way of letting ourselves be held.",
                prompt="What did you learn growing up about rest? Is it easy or hard for you to do nothing? Describe what happens in your body and mind in the first minutes of savasana. Then write about how you would make rest genuinely safe and genuinely optional for students who find stillness difficult. What would change in your life if rest were practice rather than reward?",
            ),
        ],
    },
    # ---------------------------------------------------------------- Module 4
    4: {
        "category": 3,
        "items": [
            reading(
                "Fascia, myofascial lines and connective tissue",
                source="Thomas W. Myers, Anatomy Trains (Elsevier, 4th ed., 2020) and Bernie Clark, The Complete Guide to Yin Yoga (2nd ed.)",
                pages="Myers: the introductory chapters on the fascial system, plus the Superficial Back Line and the Spiral Line. Clark: the chapters on connective tissue and the principles of long holds.",
                notice="Notice how thinking in lines and webs changes your understanding of where a stretch is actually happening.",
                optional="Going deeper (optional): Robert Schleip et al., Fascia: The Tensional Network of the Human Body; Jill Miller, The Roll Model.",
            ),
            reading(
                "Breathing, the spine and skeletal variation",
                source="Leslie Kaminoff & Amy Matthews, Yoga Anatomy (3rd ed., 2022) and Bernie Clark, Your Body, Your Yoga (2016)",
                pages="Kaminoff & Matthews: \"The Dynamics of Breathing\" and the spine, read before the asana sections. Clark: the chapters on tension versus compression and human skeletal variation.",
                notice="Notice how often \"proper alignment\" is really a description of one particular skeleton.",
                optional="Going deeper (optional): Jules Mitchell, Yoga Biomechanics; Ray Long, The Key Muscles of Yoga; Bernie Clark, Your Spine, Your Yoga.",
            ),
            essay(
                "Aesthetic alignment and the perfectionist",
                lens="CBT names all-or-nothing thinking as a common trap: either the pose is \"right\" or it's a failure. Modern anatomy shows that function matters more than appearance, and that skeletal variation means the \"perfect\" shape doesn't exist for most bodies. Ahimsa asks whether our pursuit of form is causing harm.",
                prompt="Describe your relationship with how poses look — in your own practice, in photos, in front of a mirror or a class. Where does perfectionism or all-or-nothing thinking show up? How did learning about tension, compression and skeletal variation change how you see your own \"limitations\"? Rewrite two alignment cues you were taught so that they describe function and sensation rather than a picture to match.",
                note="This prompt touches on body image. Write only what feels right to put on the page.",
            ),
            essay(
                "Honest claims: fascia, feeling and satya",
                lens="Fascia is rich in sensory receptors and deeply connected to the nervous system, and emotional release during practice is a real experience for many people. It is also easy to over-claim — \"this pose releases stored trauma.\" Satya, truthfulness, asks us to describe what we offer honestly, without overpromising.",
                prompt="Have you heard, or said, claims about yoga that went beyond the evidence? Write a few examples. Recall a time a physical release in practice came with an emotional one: how was it held, and what would skillful, scope-appropriate holding have looked like? Write a short, honest description of what slow connective-tissue work offers students — one that respects both the science and their experience.",
            ),
            essay(
                "Teaching bodies in pain",
                lens="Pain science tells us pain is produced by the brain as a protective output, shaped by tissue, context, fear and memory. Fear of movement can make pain worse over time. For students with chronic pain, hypermobility or aging bodies, feeling safe to move is part of the medicine. Santosha and svadhyaya invite students to meet the body they have today.",
                prompt="What is your own relationship with pain or physical limitation? Has fear ever made a body experience harder than it needed to be? Describe how you would adapt a class for a student with chronic pain, one who is hypermobile, and one who is new to practice in their seventies — focusing on safety, choice and language. How can your cueing reduce fear rather than add to it?",
            ),
        ],
    },
    # ---------------------------------------------------------------- Module 5
    5: {
        "category": 3,
        "items": [
            reading(
                "Eastern Body, Western Mind",
                source="Anodea Judith, Eastern Body, Western Mind: Psychology and the Chakra System as a Path to the Self (rev. 2004)",
                pages="Read chakra by chakra, alongside the developmental theme of each (safety, feeling, power, love, voice, perception, meaning).",
                notice="Notice which chakra chapter you want to skip and which one you can't stop reading. Both are information.",
            ),
            reading(
                "Pranayama, bandhas and the prana vayus",
                source="Swami Satyananda Saraswati, Asana Pranayama Mudra Bandha (Bihar School of Yoga)",
                pages="The sections on pranayama, the bandhas and the prana vayus.",
                notice="Notice the cautions that accompany the stronger practices, and how they relate to nervous-system regulation.",
                optional="Going deeper (optional): Anodea Judith, Wheels of Life; B.K.S. Iyengar, Light on Pranayama.",
            ),
            essay(
                "The chakra that is most tender right now",
                lens="Anodea Judith pairs each chakra with a developmental task. When a task was interrupted — by loss, instability or harm — that chakra's theme can feel tender in adulthood. IFS would call the young parts who carry that tenderness \"exiles.\" Your manual asks you to explore this privately and as self-inquiry only.",
                prompt="Working privately, which chakra's developmental theme feels most alive or most tender in you right now? You do not need to share the history behind it. Describe how that tenderness shows up today — in your body, your relationships, your practice. What gentle practices might tend it? How will this self-understanding make you more careful about ever assigning a chakra \"imbalance\" to a student?",
                note="This prompt can touch on childhood and family. Write only what feels right to put on the page.",
            ),
            essay(
                "Bandhas and boundaries",
                lens="The bandhas are energetic locks: they contain and direct prana rather than letting it scatter. Psychologically, boundaries do the same for us — they hold our energy, time and care so they can flow where we choose. Brahmacharya, often translated as wise use of energy, sits at the meeting point.",
                prompt="Where in your life does your energy leak away — commitments you can't say no to, relationships without boundaries, habits that drain you? Where is it well contained? Practice mula bandha or uddiyana bandha with awareness and describe the felt sense of containment. How might teaching the bandhas become a doorway to talking about healthy boundaries, without leaving the scope of a yoga class?",
            ),
            essay(
                "Your voice, the vagus nerve and making sound",
                lens="The ventral branch of the vagus nerve connects to the voice, face and middle ear; humming and chanting can lengthen the exhale and support regulation. Your manual is clear that sound regulates when it is chosen and can dysregulate when it is imposed. For many people, using the voice in front of others is deeply vulnerable.",
                prompt="What is your relationship with your own voice? Does chanting or toning feel freeing, exposing, or both? Where did you learn whether your voice was welcome? Try a few minutes of humming or chanting alone and describe the effect on your state. How will you offer sound in class so that it is genuinely optional, and so that silence is an equally honored choice?",
            ),
        ],
    },
    # ---------------------------------------------------------------- Module 6
    6: {
        "category": 2,
        "items": [
            reading(
                "Choice, consent and the trauma-sensitive relationship",
                source="David Emerson, Trauma-Sensitive Yoga in Therapy (W.W. Norton, 2015)",
                pages="The chapters on choice-making, interoception and shared authentic experience between teacher and student.",
                notice="Notice how the teacher's role shifts from directing to accompanying — and what that would ask of you when offering touch.",
            ),
            reading(
                "Ethics of touch: the professional standards",
                source="Yoga Alliance, Code of Conduct, Scope of Practice and Ethical Commitment (yogaalliance.org), and Donna Farhi, Teaching Yoga: Exploring the Teacher-Student Relationship",
                pages="Yoga Alliance: all three documents. Farhi: the chapters on power in the teacher-student relationship.",
                notice="Notice the gap between what the standards require and what you have seen in real classes.",
            ),
            essay(
                "Your own history with touch",
                lens="Every teacher who offers hands-on assists brings their own history with touch: when it felt safe, when it didn't, and what they learned about whether their \"no\" would be respected. Bodily autonomy is learned early. Trauma-aware assisting starts with knowing our own patterns.",
                prompt="Without sharing anything you'd rather keep private, reflect on what you learned about touch and consent growing up and in your yoga life. Recall an assist you received that felt good and one that didn't. What made the difference? How do your experiences shape the way you will ask for consent, read a student's response, and make declining easy and stigma-free?",
                note="This prompt is about touch and consent and may stir difficult memories. Go only as far as feels okay.",
            ),
            essay(
                "Helper or rescuer? Power in assisting",
                lens="Psychiatrist Stephen Karpman's \"drama triangle\" describes three roles we can fall into: victim, persecutor and rescuer. The rescuer genuinely wants to help, but helps in a way that keeps the other person dependent. Donna Farhi writes about the power that teachers hold, often without realizing it. Seva, true service, supports another's own agency.",
                prompt="Where in your life do you tend to slide into the rescuer role? What do you get from it — feeling needed, feeling useful, feeling safe? Describe how a rescuer pattern could show up in hands-on assisting (for example, \"fixing\" a student's pose). What would an assist that supports a student's own agency look and sound like? How is that different from an assist that serves the teacher?",
            ),
            essay(
                "When not to assist",
                lens="Your manual is direct: assists are for stability, not depth, and sometimes the most skillful assist is none at all. Aparigraha, non-grasping, includes not grasping for the satisfaction of having helped. Ahimsa includes the harm we cause by acting when we should have waited.",
                prompt="List the situations in which you will not offer a hands-on assist — think about students, settings, your own state, and the relationship. Then reflect: what does it cost you to hold back? What does it protect? Write the words you will use to offer verbal or energetic support instead, so that no student ever feels they are \"not worth\" an assist.",
            ),
        ],
    },
    # ---------------------------------------------------------------- Module 7
    7: {
        "category": 4,
        "items": [
            reading(
                "The yamas as ethical action",
                source="Deborah Adele, The Yamas & Niyamas (On-Word Bound Books, 2009)",
                pages="Revisit the five yama chapters, now reading each one as a social and collective practice rather than only a personal one.",
                notice="Notice where each yama asks something of communities, institutions and the yoga industry — not just individuals.",
            ),
            reading(
                "The ethical commitments of our field",
                source="Yoga Alliance, Code of Conduct and Ethical Commitment (yogaalliance.org)",
                pages="Both documents in full.",
                notice="Notice what the documents say about inclusion, equity and honoring yoga's roots, and what they leave unsaid.",
            ),
            essay(
                "Power, privilege and asmita",
                lens="Asmita, the klesha of ego-identification, can be collective as well as personal: we identify with the groups we belong to and with the advantages or disadvantages they carry. Psychology describes how much of this conditioning runs automatically, outside awareness. Seeing it is the first step toward choosing differently.",
                prompt="Reflect honestly on the identities and positions you carry — race, class, body size, ability, age, gender, education. Where have they given you ease in yoga spaces, and where have they made you feel like an outsider? What did you notice in yourself as you wrote? How might your blind spots affect who feels welcome in your classes, and what is one concrete change you will make?",
            ),
            essay(
                "Appreciation, appropriation and the roots of your practice",
                lens="Yoga comes from South Asian traditions with living lineages, languages and spiritual meaning. Appreciation honors those roots; appropriation strips them for style, marketing or profit. Satya (truthfulness) and asteya (non-stealing) both ask how we name and credit what we teach.",
                prompt="Trace the roots of your own practice as far back as you can: who taught your teachers, and where did their teachings come from? Where have you seen yoga presented in ways that erase its roots? Look at how you use Sanskrit, imagery, music and spiritual language. What will you keep, change or learn more about so that your teaching honors the tradition you are part of?",
            ),
            essay(
                "Rupture and repair",
                lens="Every teacher will cause harm at some point, usually without meaning to. Psychology finds that relationships are strengthened not by never rupturing but by repairing well. IFS describes how our protective parts rush in when we're told we've caused harm — defending, explaining, collapsing into shame — and how meeting them from Self makes real accountability possible.",
                prompt="Recall a time you caused harm, large or small, and someone told you. What did your protective parts do in that moment? What did a real repair look like, or what would it have looked like? Write the steps you will take when a student tells you that something you said or did hurt them. How can self-compassion support accountability rather than replace it?",
            ),
        ],
    },
    # ---------------------------------------------------------------- Module 8
    8: {
        "category": 2,
        "items": [
            reading(
                "Ayurveda: elements, doshas and constitution",
                source="Dr. Vasant Lad, Ayurveda: The Science of Self-Healing (Lotus Press, 1984) and The Complete Book of Ayurvedic Home Remedies (Harmony, 1998)",
                pages="The Science of Self-Healing: the early chapters on the five elements, the doshas and constitution. Home Remedies: Chapter 1 (the three doshas) and Chapter 2 (constitutional self-assessment).",
                notice="Notice how \"like increases like, opposites balance\" could shape the pace, temperature and intensity of a sequence.",
                optional="Going deeper (optional): Dr. David Frawley, Yoga & Ayurveda.",
            ),
            reading(
                "Holding space and sequencing for regulation",
                source="Donna Farhi, Teaching Yoga: Exploring the Teacher-Student Relationship, and David Emerson & Elizabeth Hopper, Overcoming Trauma through Yoga",
                pages="Farhi: the chapters on presence and holding space. Emerson & Hopper: revisit the book, now reading specifically for sequencing and the structure of a session.",
                notice="Notice how the structure of a class — its opening, middle and close — creates or erodes a sense of safety.",
                optional="Going deeper (optional): Mark Stephens, Yoga Sequencing; Tias Little, Yoga of the Subtle Body.",
            ),
            essay(
                "Your own window: the space you can hold",
                lens="We can only hold space for others to the degree we can hold it for ourselves. Polyvagal theory describes co-regulation: a calm, regulated presence helps other nervous systems settle. When a teacher is flooded by a student's emotion, the room feels it too.",
                prompt="How wide is the space you can hold for your own difficult emotions without fixing or fleeing them? Describe a recent moment that tested it. What happens in your body when someone near you is very upset? What practices widen your window? Write a plan for staying regulated if a strong emotional release happens in a class you are teaching.",
            ),
            essay(
                "Themes you are actually living",
                lens="Your manual warns against themes that bypass: lovely ideas imposed on students instead of experiences offered to them. Themes land when they come from something the teacher is genuinely working out in their own life, and when closing practices integrate rather than rush people out the door.",
                prompt="What theme are you genuinely living right now — not one that sounds good, but one you are in the middle of? Describe it, and the philosophy that speaks to it (a sutra, a verse of the Gita, a yama or niyama). Then design the opening words, one moment in the middle, and the closing practice of a class built on it. How will you offer the theme without telling students what they should feel?",
            ),
            essay(
                "Like increases like: doshas, gunas and your nervous system",
                lens="Ayurveda teaches that like increases like and opposites balance: a vata-aggravated, scattered state is steadied by warmth, rhythm and grounding; a pitta-heated state by cooling and softness; a kapha-heavy state by gentle activation. The gunas describe the same dance of activity, inertia and clarity — and so, in its own language, does polyvagal theory.",
                prompt="Using the self-assessment from Lad, explore your likely constitution (prakruti) and your current imbalance (vikruti), holding both lightly — a lens, not a label. What season of life are you in, and how is it feeding that imbalance? What opposite qualities might restore balance this month? How will you read the room and adjust a sequence when the class arrives scattered, heated or heavy?",
            ),
        ],
    },
    # ---------------------------------------------------------------- Module 9
    9: {
        "category": 2,
        "items": [
            reading(
                "Presence, authority and the responsible use of power",
                source="Donna Farhi, Teaching Yoga: Exploring the Teacher-Student Relationship (Rodmell Press)",
                pages="The chapters on the teacher's presence, authority and the responsible use of power.",
                notice="Notice the difference Farhi draws between authority that empowers students and authority that makes them dependent.",
                optional="Going deeper (optional): Mark Nepo, The Book of Awakening; Parker J. Palmer, The Courage to Teach.",
            ),
            reading(
                "Prosody and the social engagement system",
                source="Stephen Porges, The Pocket Guide to the Polyvagal Theory, and Deb Dana, Anchored",
                pages="Revisit the sections on the social engagement system and prosody (the music of the voice), now reading specifically for your own teaching voice.",
                notice="Notice what Porges says the nervous system listens for in a voice before it ever processes the words.",
            ),
            essay(
                "The inner critic and the teacher's seat",
                lens="Many teachers feel like impostors: someone will find out they don't know enough. IFS would recognize the inner critic as a protector — often trying to prevent humiliation by getting there first. Yoga's svadhyaya and the Gita's teaching on doing your own dharma (3.35) invite us to teach from who we actually are.",
                prompt="What does your inner critic say about you as a teacher? Write it out in its own words. Then ask it what it is afraid would happen if it stopped. What does it need from you? Write a response from your calm, compassionate Self. How might teaching from that Self — not from the critic, and not from a performance of confidence — feel to your students?",
            ),
            essay(
                "Teaching from lived experience",
                lens="Teaching from lived experience can make a class honest and alive. It also carries risks: over-sharing, turning the class toward the teacher's process, or asking students to hold the teacher's feelings. Psychology calls this wise use of self-disclosure; yoga might call it brahmacharya — the wise use of energy.",
                prompt="What parts of your own story inform your teaching? Which parts are ready to be shared, which are better left as quiet sources of empathy, and how do you tell the difference? Write a short example of sharing that serves the students, and one that would mainly serve you. What is your personal guideline for self-disclosure as a teacher?",
            ),
            essay(
                "Trusting silence",
                lens="Mauna, intentional silence, is a classical yogic practice. Many teachers fill every moment with words, often out of their own discomfort rather than their students' need. Silence gives a nervous system room to feel, and it trusts students to find their own experience.",
                prompt="Where in your teaching, or your life, do you fill silence? What do you fear might happen in the quiet? Teach yourself, or a friend, a ten-minute practice with at least three full breaths of silence between instructions, and describe what you noticed. How would trusting silence change the way you hold authority in a room?",
            ),
        ],
    },
    # ---------------------------------------------------------------- Module 10
    # Three elective pathways, shown together and labelled. Each student
    # completes the reading and three reflections for their own pathway.
    10: {
        "category": 1,
        "items": [
            # --- Kundalini pathway
            reading(
                "Kundalini pathway — kriya, bandha and the subtle body",
                source="Swami Satyananda Saraswati, Asana Pranayama Mudra Bandha (Bihar School of Yoga), and Christopher D. Wallis, Tantra Illuminated (2nd ed.)",
                pages="Satyananda: the sections on mudra, bandha and the preparatory practices for kriya. Wallis: Parts One and Two, for the Tantric worldview kundalini practice comes from.",
                notice="Notice how carefully the classical texts prepare a practitioner before stronger energetic practices — and what that suggests about pacing.",
                credit=60,
            ),
            essay(
                "Kundalini pathway — lineage honesty and discernment",
                lens="Your manual names plainly the documented abuses within the Kundalini/3HO lineage and asks us to honor teachings without excusing teachers. Psychology describes how high-demand groups use devotion, secrecy and the special status of a teacher to silence questions. Satya asks us to tell the whole truth about where our practices come from.",
                prompt="What do you know about the history of the kundalini practices you are drawn to, including its harms? How do you feel about practicing and teaching techniques connected to a teacher who caused harm? Write how you would answer a student who asks about the lineage. What safeguards will you build into your own teaching so that no student ever feels they can't question you?",
            ),
            essay(
                "Kundalini pathway — arousal, energy and regulation",
                lens="Strong breath and energy practices can produce intense states: heat, tingling, emotion, and sometimes overwhelm. Through the lens of polyvagal theory, many of these are states of high activation. Levine's titration reminds us to approach intensity a little at a time, and the classical texts stress preparation and grounding.",
                prompt="Describe the strongest energetic experience you have had in practice. What helped you integrate it, and what would have helped more? How might the same practice feel to a student whose nervous system is already on high alert? Design a short kriya sequence with built-in grounding, rest and choice, and explain the safety thinking behind each element.",
            ),
            essay(
                "Kundalini pathway — awakening as integration, not escape",
                lens="Kundalini is often described as an awakening of energy rising toward union. Psychology offers a caution: seeking peak experiences can become a way to escape the ordinary, unhealed parts of our lives. Yoga's goal is integration — bringing awakened awareness into daily relationships, work and rest.",
                prompt="What draws you to kundalini practice? Be honest about the parts of the pull that are about longing, escape or wanting to feel special, as well as the parts that are about devotion and growth. What does \"awakening\" mean to you in ordinary life — in how you speak, rest, eat and love? How will you keep your teaching rooted in integration rather than intensity?",
            ),
            # --- Sacred Self Studies pathway
            reading(
                "Sacred Self Studies pathway — Human Design and symbolic systems",
                source="The Human Design resources named in your manual: the overview at wikihow.com/Human-Design-Types and your chart at myhumandesign.com; with Anodea Judith, Eastern Body, Western Mind, read for its archetypal language",
                pages="Generate your Human Design chart and read your Type and Strategy. Revisit Judith's chapters on the chakras that relate most to your chart.",
                notice="Notice which descriptions feel true, which don't, and how quickly your mind wants to believe the flattering ones.",
                credit=60,
            ),
            essay(
                "Sacred Self Studies pathway — mirrors, not labels",
                lens="Your manual frames symbolic systems — archetypes, natal charts, moon phases, Human Design — as pathways for self-inquiry, not for diagnosing or predicting. Psychology offers a useful caution: the Barnum effect describes our tendency to accept general descriptions as uniquely true of us, especially flattering ones. Svadhyaya asks us to look in the mirror honestly.",
                prompt="Choose one insight from your chart or a symbolic system you love. Where does it genuinely illuminate something about you, and where might it be giving you a convenient story? How do you hold these systems as mirrors rather than labels? Write the guidelines you will follow when offering symbolic systems to students, so that the tools open inquiry rather than close it.",
            ),
            essay(
                "Sacred Self Studies pathway — archetypes and the shadow",
                lens="Carl Jung saw archetypes — the mother, the warrior, the healer, the trickster — as universal patterns that live in all of us. Each has a gift and a shadow: the healer who can't receive care, the warrior who can't rest. Astrology and the chakras offer their own archetypal maps.",
                prompt="Which archetype do you most identify with, as a person and as a teacher? Describe its gifts. Then describe its shadow — the way it shows up when it is wounded or overextended. Which archetype do you tend to disown, and what might it have to offer you? How could archetypal language help students explore themselves without being told who they are?",
            ),
            essay(
                "Sacred Self Studies pathway — cycles and rhythm",
                lens="Moon phases, seasons and the Ayurvedic daily rhythm (dinacharya) all teach that life moves in cycles of growth, fullness, release and rest. Chronobiology confirms that human bodies are rhythmic too. Many of us live as if every day should be a full moon.",
                prompt="Track your energy alongside the moon phase or the season for two weeks, or reflect on what you already know about your own rhythms. When do you naturally expand, and when do you need to turn inward? What happens when you push against your rhythm? How might honoring cycles shape the classes you offer through the year, and the way you plan your teaching life?",
            ),
            # --- Healing-Centered pathway
            reading(
                "Healing-Centered pathway — somatics and the polyvagal lens",
                source="Peter Levine, In an Unspoken Voice (2010), and Deb Dana, The Polyvagal Theory in Therapy (Norton, 2018)",
                pages="Levine: the chapters on how the body releases and completes stress responses. Dana: the chapters on mapping states and building regulating resources.",
                notice="Notice the clinical language in both books, and think about how it translates — or doesn't — into the role of a yoga teacher.",
                optional="Going deeper (optional): Thomas Myers, Anatomy Trains, and Robert Schleip et al., Fascia: The Tensional Network of the Human Body, for fascia release.",
                credit=60,
            ),
            essay(
                "Healing-Centered pathway — somatic tools within scope",
                lens="Somatic practices — orienting, grounding, gentle shaking, fascia release, slow movement — can be powerful supports for regulation. They also sit close to the edge of therapy. Your manual is clear: a yoga teacher offers tools and a regulated space; a therapist processes trauma.",
                prompt="Choose three somatic tools you would like to offer. For each, describe what it is for, how you would introduce it with choice, and what you would do if a student became overwhelmed. Where is the line between a somatic practice and a therapeutic intervention, in your own words? How will you stay on the right side of it?",
            ),
            essay(
                "Healing-Centered pathway — when mindfulness isn't calming",
                lens="Mindfulness-based programs have strong research support for stress, anxiety and depression. Trauma-sensitive mindfulness adds an important caution: for some people, closing the eyes and turning inward can bring up overwhelming sensations or memories. Pratyahara, turning the senses inward, is not always the right first step.",
                prompt="Have you, or someone you know, experienced meditation or mindfulness as distressing rather than calming? What was happening? Describe how you would offer a mindfulness practice with options: eyes open or closed, an external anchor, movement, or stopping at any time. How will you notice, without intruding, that a student is struggling?",
            ),
            essay(
                "Healing-Centered pathway — honest claims about healing",
                lens="Healing-centered offerings like essential oils, fascia release and somatic practices are often marketed with big promises. Satya asks us to describe what we offer truthfully, and ahimsa asks us never to suggest a student should replace medical or mental-health care with our class.",
                prompt="Write two short descriptions of a healing-centered class: one that over-promises, and one that is honest, warm and inviting. What is the difference in how each would make a student feel, and in what each promises? How will you speak about essential oils, fascia and somatic release in a way that respects both science and experience, including allergies, sensitivities and consent around scent?",
            ),
        ],
    },
    # ---------------------------------------------------------------- Module 11
    11: {
        "category": 5,
        "items": [
            reading(
                "Scope of practice and the ethics of the profession",
                source="Yoga Alliance, Code of Conduct, Scope of Practice and Ethical Commitment (yogaalliance.org)",
                pages="All three documents, read now as a working teacher planning a long career.",
                notice="Notice which commitments will be easiest to keep when you are busy, tired or financially stretched, and which will take intention.",
            ),
            reading(
                "Teaching as a lifelong practice",
                source="Mark Stephens, Teaching Yoga: Essential Foundations and Techniques, and Donna Farhi, Teaching Yoga",
                pages="Stephens: the chapters on the business of teaching and continuing professional development. Farhi: the chapters on the ethics of the teaching relationship and the dangers of guru culture.",
                notice="Notice what a sustainable teaching life needs that has nothing to do with asana.",
            ),
            essay(
                "Compassion fatigue and energetic hygiene",
                lens="Compassion fatigue is the emotional exhaustion that comes from caring for others without replenishing ourselves. Its early signs include irritability, numbness, dread before teaching and losing joy in practice. Saucha, cleanliness, can include energetic hygiene: the practices that help us leave other people's states with them.",
                prompt="What are your personal early warning signs of depletion? Describe a time you taught, worked or cared for others while running on empty. What did it cost you and the people you served? Write your own energetic hygiene practice — what you do before, during and after teaching — and the boundaries you will protect, even when it is hard.",
            ),
            essay(
                "Community, not guru culture",
                lens="Guru culture places the teacher above question and encourages dependence. Psychology describes how idealization of a leader can silence doubt and enable harm. Aparigraha (non-grasping) and brahmacharya (wise use of energy) ask teachers not to grasp for devotion, admiration or influence.",
                prompt="Have you ever idealized a teacher? What did you give up, and what did you gain? Where might you be tempted to enjoy being idealized as a teacher yourself? Describe the community you want to build: how students relate to you, to each other and to their own inner authority. What specific practices will keep it a community rather than a following?",
            ),
            essay(
                "Yoga as vocation, not identity",
                lens="When \"yoga teacher\" becomes our whole identity, every class becomes a referendum on our worth. Asmita, over-identification, is at work. Self-psychology describes the freedom of a self that is larger than any single role.",
                prompt="How much of your sense of self is now tied to being a yoga teacher? Imagine you could never teach again: what would remain of you? What is the difference, for you, between yoga as a vocation and yoga as an identity? Describe how you will keep teaching as service — something you offer — rather than proof of who you are.",
            ),
        ],
    },
    # ---------------------------------------------------------------- Module 12
    12: {
        "category": 5,
        "items": [
            reading(
                "The assessment rubric and your integration project",
                source="Your 300HR manual: Appendix D (Teaching Assessment Rubric) and the integration-project guidelines",
                pages="Read every domain of the rubric slowly, scoring yourself honestly 1–4 in each.",
                notice="Notice where your self-score is likely to be harsher or kinder than a faculty member's would be.",
            ),
            reading(
                "Revisiting the teaching relationship, and your own journal",
                source="Donna Farhi, Teaching Yoga, and your own training journal",
                pages="Farhi: revisit the chapters on the ongoing ethics of the teaching relationship you are entering. Journal: reread from the beginning.",
                notice="Notice how far you have come, and which early questions are still with you.",
                optional="Going deeper (optional): Mark Stephens, Teaching Yoga, as a career-long professional reference.",
            ),
            essay(
                "Growth edges: where I resisted, and what it taught me",
                lens="Growth rarely happens in a straight line. Psychology finds that the places we resist most often hold our richest learning, and that honest self-assessment — neither harsh nor inflated — is a skill. Svadhyaya is lifelong.",
                prompt="Across this training, where did you grow the most, and where did you resist the most? What did your resistance protect, and what did it teach you? Using the rubric, name your three clearest growth edges as a teacher. For each, describe one concrete practice or continuing-education step for the year ahead.",
            ),
            essay(
                "My teaching philosophy",
                lens="A teaching philosophy is not a mission statement for a website. It is a short, honest account of what you believe about people, healing and practice — the beliefs that guide your choices when no one is watching.",
                prompt="Write your teaching philosophy in five to seven honest sentences, with no borrowed language. Then, for each sentence, give one concrete example of how it shows up in the way you sequence, cue, hold space or respond to a student in distress. Which sentence is hardest to live up to, and why?",
            ),
            essay(
                "The Ethical Teacher Oath and the fruits of this work",
                lens="Your manual closes with the Radiant Soul Ethical Teacher Oath and the practice of dedication: offering the fruits of the work beyond yourself. The Gita calls this yajna, sacrifice — the turning of effort into offering.",
                prompt="Read the Ethical Teacher Oath slowly. Which commitment moves you most, and which will be hardest to keep? Write about one situation in your future teaching where you can imagine being tested on it. Then write your dedication: to whom, or to what, do you offer the fruits of this training — and why?",
            ),
        ],
    },
}
