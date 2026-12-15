"""Shared builders for learning-path content.

Every essay ends with the same scope-of-practice note, so a student always knows
this is reflection, not therapy, and where to turn if something feels too big.
"""

SCOPE_NOTE = (
    "A note on care: this is reflection, not therapy. Write only what feels right to put on the page — "
    "you never have to share more than you choose, and you can set this prompt down and come back to it "
    "later, or not at all. If something opens up that feels bigger than journaling can hold, please reach "
    "out to Rhonda Henning, our on-staff therapist, or to your own counselor."
)

READING_CREDIT = {"200HR": 90, "300HR": 30}
ESSAY_CREDIT = {"200HR": 60, "300HR": 30}


def reading(title, *, source, pages, notice, optional=None, note=None, credit=None):
    parts = [
        f"Read: {source}",
        pages,
        f"As you read: {notice}",
    ]
    if optional:
        parts.append(optional)
    parts.append(
        "Send back: In 3–5 sentences, share one idea that stayed with you and one question it raised. "
        "If you didn't finish, tell us where you paused — that's welcome too."
    )
    return {
        "kind": "reading",
        "title": f"Reading: {title}",
        "instructions": "\n\n".join(parts),
        "min_words": None,
        "max_words": None,
        "credit": credit,
        "note": note,
    }


def essay(title, *, lens, prompt, note=None, min_words=300, max_words=500, credit=None):
    return {
        "kind": "essay",
        "title": f"Reflection: {title}",
        "instructions": "\n\n".join([lens, f"Your reflection: {prompt}", SCOPE_NOTE]),
        "min_words": min_words,
        "max_words": max_words,
        "credit": credit,
        "note": note,
    }
