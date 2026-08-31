"""The betatester account.

A single shared account the app can be worked on through, without anyone having
to sign up or remember a password. It exists only when `DEMO_MODE` is on, and it
is seeded once with enough of a collection that every screen has something real
to render: binders with cards, rips with pulls, and a watchlist with targets.

The figures below are sample market prices for a demo collection. They are not a
live feed, and nothing here is presented to a visitor as anyone's real holdings.
"""

from sqlalchemy.orm import Session

from .models import Folder, FolderCard, PackPull, PackSet, User, WishlistItem
from .security import hash_password

# .local is a reserved TLD and email validation rejects it, so the demo account
# uses a real TLD even though nothing is ever sent to this address.
DEMO_EMAIL = "betatester@pokevault.app"
DEMO_USERNAME = "betatester"


def _art(card_id: str) -> str:
    set_code, number = card_id.rsplit("-", 1)
    return f"https://images.pokemontcg.io/{set_code}/{number}.png"


# (card_id, name, set, rarity, price)
_BINDERS = [
    (
        "Base Set holos",
        "The ones that started it. Bought, traded for, and never sleeved until it was too late.",
        [
            ("base1-4", "Charizard", "Base Set", "Rare Holo", 412.00),
            ("base1-2", "Blastoise", "Base Set", "Rare Holo", 189.50),
            ("base1-15", "Venusaur", "Base Set", "Rare Holo", 143.25),
            ("base1-16", "Zapdos", "Base Set", "Rare Holo", 61.40),
            ("base4-4", "Charizard", "Base Set 2", "Rare Holo", 118.00),
        ],
    ),
    (
        "Modern chase",
        "Anything from the last few years worth more than the box it came in.",
        [
            ("sv3pt5-199", "Charizard ex", "151", "Special Illustration Rare", 328.90),
            ("swsh12pt5-160", "Pikachu", "Crown Zenith", "Rare Secret", 42.50),
            ("sm115-68", "Jessie and James", "Hidden Fates", "Rare Ultra", 34.60),
        ],
    ),
    (
        "Starters",
        "Commons kept for the art, not the number.",
        [
            ("base1-58", "Pikachu", "Base Set", "Common", 24.80),
            ("base1-46", "Charmander", "Base Set", "Common", 5.40),
            ("base1-63", "Squirtle", "Base Set", "Common", 4.85),
            ("base1-56", "Onix", "Base Set", "Common", 3.20),
        ],
    ),
]

# (set name, packs opened, price per pack, [(card_id, name, set, price)])
_RIPS = [
    (
        "Scarlet and Violet 151",
        12,
        6.50,
        [
            ("sv3pt5-199", "Charizard ex", "151", 328.90),
            ("swsh12pt5-160", "Pikachu", "Crown Zenith", 42.50),
        ],
    ),
    (
        "Hidden Fates",
        8,
        9.00,
        [("sm115-68", "Jessie and James", "Hidden Fates", 34.60)],
    ),
    (
        "Crown Zenith",
        6,
        7.25,
        [],
    ),
]

# (card_id, name, set, market, target)
_WATCHLIST = [
    ("base1-4", "Charizard", "Base Set", 412.00, 350.00),
    ("base1-2", "Blastoise", "Base Set", 189.50, 150.00),
    ("sv3pt5-199", "Charizard ex", "151", 328.90, 300.00),
    ("base1-15", "Venusaur", "Base Set", 143.25, 120.00),
]


def _seed(db: Session, user: User) -> None:
    for name, description, cards in _BINDERS:
        folder = Folder(owner_id=user.id, name=name, description=description, is_public=True)
        db.add(folder)
        db.flush()
        for card_id, card_name, set_name, rarity, price in cards:
            db.add(
                FolderCard(
                    folder_id=folder.id,
                    card_id=card_id,
                    name=card_name,
                    set_name=set_name,
                    image_url=_art(card_id),
                    rarity=rarity,
                    quantity=1,
                    market_price=price,
                )
            )

    for name, packs, price_per_pack, pulls in _RIPS:
        pack_set = PackSet(
            owner_id=user.id, name=name, pack_count=packs, price_per_pack=price_per_pack
        )
        db.add(pack_set)
        db.flush()
        for card_id, card_name, set_name, price in pulls:
            db.add(
                PackPull(
                    pack_set_id=pack_set.id,
                    card_id=card_id,
                    name=card_name,
                    set_name=set_name,
                    image_url=_art(card_id),
                    market_price=price,
                    quantity=1,
                )
            )

    for card_id, card_name, set_name, market, target in _WATCHLIST:
        db.add(
            WishlistItem(
                owner_id=user.id,
                card_id=card_id,
                name=card_name,
                set_name=set_name,
                image_url=_art(card_id),
                market_price=market,
                target_price=target,
            )
        )

    db.commit()


def get_or_create_demo_user(db: Session) -> User:
    """Returns the betatester account, seeding its collection on first call."""
    user = db.query(User).filter(User.email == DEMO_EMAIL).first()
    if user is not None:
        return user

    user = User(
        email=DEMO_EMAIL,
        username=DEMO_USERNAME,
        # There is no password worth protecting here: the account is reachable
        # without one whenever demo mode is on. It is set so the column is not
        # empty and so the normal login path cannot be walked into by guessing.
        password_hash=hash_password("betatester-demo-account-no-login"),
    )
    db.add(user)
    db.commit()
    db.refresh(user)

    _seed(db, user)
    return user
