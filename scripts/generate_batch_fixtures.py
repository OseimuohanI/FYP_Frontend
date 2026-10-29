import json
from datetime import date, timedelta
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1] / 'samples'
START = date(2026, 4, 24)

POSITIVE = [
    ('This product works perfectly and I will order again.', 5),
    ('Na correct purchase, everything sweet me well.', 5),
    ('Fast delivery, clean packaging, and excellent quality.', 5),
    ('The seller was helpful and responded quickly.', 4),
    ('I go recommend this store to my people.', 5),
]
NEGATIVE = [
    ('The product arrived broken and support ignored my messages.', 1),
    ('Wahala full ground, dem never send my package.', 1),
    ('The refund is still pending and nobody is answering.', 1),
    ('The seller sent the wrong item and refused an exchange.', 2),
    ('This was a waste of money and I will not order again.', 1),
]
NEUTRAL = [
    ('The product is okay for basic use.', 3),
    ('E dey work, but I no get strong feeling about am.', 3),
    ('Delivery was normal and the package was acceptable.', 3),
    ('It does the job, though I expected a little more.', 3),
    ('The experience was ordinary, nothing special.', 3),
]


def build_profile(name, templates, distribution):
    ROOT.mkdir(parents=True, exist_ok=True)
    reviews = []
    for index in range(260):
        template_index = distribution(index)
        text, rating = templates[template_index]
        reviewed_at = START + timedelta(days=(index * 182) // 259)
        reviews.append({
            'raw_text': f'{text} Sample {index + 1:03d}',
            'source': f'{name}_large',
            'star_rating': rating,
            'reviewed_at': reviewed_at.isoformat(),
        })
    (ROOT / f'sample-batch-{name}-260.json').write_text(
        json.dumps({'reviews': reviews}, ensure_ascii=False, indent=2) + '\n',
        encoding='utf-8',
    )


def mostly_positive(index):
    return index % 5 if index % 10 < 8 else (0 if index % 2 else 2)


def mostly_negative(index):
    return index % 5 if index % 10 < 8 else (4 if index % 2 else 3)


def mostly_neutral(index):
    return 0 if index % 10 < 7 else (1 if index % 2 else 2)


def balanced(index):
    return index % 5


def main():
    build_profile('positive-heavy', POSITIVE + NEGATIVE[:1] + NEUTRAL[:1], mostly_positive)
    build_profile('negative-heavy', NEGATIVE + POSITIVE[:1] + NEUTRAL[:1], mostly_negative)
    build_profile('neutral-heavy', NEUTRAL + POSITIVE[:1] + NEGATIVE[:1], mostly_neutral)
    build_profile('balanced', POSITIVE[:2] + NEGATIVE[:2] + NEUTRAL[:1], balanced)


if __name__ == '__main__':
    main()
