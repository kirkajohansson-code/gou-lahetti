"""Locked Pydantic schemas for Gou (Wolt-style Helsinki delivery platform).

Used both for Ollama/Gemma 4 Structured Outputs (`format=GeneratedMenu.model_json_schema()`)
and for validating/saving per-venue JSON files in `data/venues/<id>.json`.
"""

from __future__ import annotations

from datetime import datetime, timezone
from typing import Literal, Optional
from pydantic import BaseModel, Field


VenueType = Literal[
    "restaurant",
    "cafe",
    "bakery",
    "grocery",
    "pharmacy",
    "fast_food",
    "beauty",
    "pets",
    "electronics",
    "toys",
    "home",
    "flowers",
    "fashion",
]
VatRate = Literal[13.5, 25.5]
DietaryTag = Literal["G", "L", "M", "V", "VEG", "PÄHKINÄTÖN"]


class CourierProfile(BaseModel):
    """Y-tunnuskuriiri profile with Finnish VAT registration flag (20 000 € threshold)."""

    id: str
    fullName: str
    businessId: str = Field(..., description="Finnish Y-tunnus, e.g. '3124567-8'")
    vatRegistered: bool = Field(
        False,
        description="True = ALV 25.5% on delivery fee; False = ALV 0% (alle 20 000 € pienyrittäjä)",
    )
    vehicle: Literal["bike", "scooter", "car"] = "bike"
    city: str = "Helsinki"


class Coordinates(BaseModel):
    lat: float = Field(..., description="Latitude (WGS84)")
    lng: float = Field(..., description="Longitude (WGS84)")


class OpeningHourEntry(BaseModel):
    day: Literal["mon", "tue", "wed", "thu", "fri", "sat", "sun"]
    open: str = Field(..., description="Opening time HH:MM, e.g. 10:30")
    close: str = Field(..., description="Closing time HH:MM, e.g. 22:00")
    closed: bool = False


class OptionChoice(BaseModel):
    id: str = Field(..., description="Short slug id, e.g. 'pepperoni'")
    nameFi: str = Field(..., description="Choice name in Finnish")
    nameEn: str = Field(..., description="Choice name in English")
    priceDeltaCents: int = Field(0, ge=0, description="Additional price in cents (EUR)")
    isDefault: bool = False


class OptionGroup(BaseModel):
    id: str = Field(..., description="Short slug id, e.g. 'size' or 'toppings'")
    nameFi: str = Field(..., description="Group title in Finnish, e.g. 'Valitse 4 täytettä'")
    nameEn: str = Field(..., description="Group title in English, e.g. 'Choose 4 toppings'")
    minSelect: int = Field(0, ge=0, description="Minimum required selections (0 = optional)")
    maxSelect: int = Field(1, ge=1, description="Maximum allowed selections")
    options: list[OptionChoice] = Field(default_factory=list)


class MenuItem(BaseModel):
    id: str = Field(..., description="Short unique slug id within venue")
    nameFi: str = Field(..., description="Dish or product name in Finnish")
    nameEn: str = Field(..., description="Dish or product name in English")
    descriptionFi: str = Field(..., description="Short appetizing description in Finnish")
    descriptionEn: str = Field(..., description="Short appetizing description in English")
    priceCents: int = Field(..., ge=50, description="Base price in EUR cents, e.g. 1490 = 14.90 €")
    vatRate: VatRate = Field(13.5, description="Finnish VAT rate: 13.5 food/medicines, 25.5 general/alcohol")
    imageSearchQuery: str = Field(
        ...,
        description="Precise English photo search query for Unsplash/Pexels, e.g. 'neapolitan pepperoni pizza'",
    )
    imageUrl: Optional[str] = Field(None, description="Resolved image URL from Unsplash/Pexels")
    dietaryTags: list[DietaryTag] = Field(default_factory=list)
    isPopular: bool = False
    isAvailable: bool = True
    optionGroups: list[OptionGroup] = Field(default_factory=list)


class MenuCategory(BaseModel):
    id: str = Field(..., description="Short slug id, e.g. 'pizzat'")
    nameFi: str = Field(..., description="Category name in Finnish")
    nameEn: str = Field(..., description="Category name in English")
    descriptionFi: Optional[str] = None
    sortOrder: int = 0
    items: list[MenuItem] = Field(default_factory=list)


class GeneratedVenuePayload(BaseModel):
    """Schema passed directly to Ollama/Gemma 4 `format` parameter."""

    descriptionFi: str = Field(..., description="1-2 sentence venue description in Finnish")
    descriptionEn: str = Field(..., description="1-2 sentence venue description in English")
    cuisines: list[str] = Field(..., description="2-4 cuisine/category tags in Finnish, e.g. ['Pizza', 'Italialainen']")
    coverImageSearchQuery: str = Field(
        ...,
        description="English photo search query for venue hero banner, e.g. 'artisan wood fired pizza restaurant'",
    )
    priceRange: int = Field(2, ge=1, le=4, description="1 (€) to 4 (€€€€)")
    categories: list[MenuCategory] = Field(..., description="Menu categories with items and option groups")


class Venue(BaseModel):
    """Complete venue document stored in `data/venues/<id>.json` and Firestore `venues/{id}`."""

    id: str
    slug: str
    osmId: Optional[str] = None
    name: str
    venueType: VenueType = "restaurant"
    descriptionFi: str
    descriptionEn: str
    cuisines: list[str] = Field(default_factory=list)
    address: str
    postalCode: str = "00100"
    city: str = "Helsinki"
    coordinates: Coordinates
    website: Optional[str] = None
    logoUrl: Optional[str] = None
    coverImageUrl: Optional[str] = None
    coverImageSearchQuery: Optional[str] = None
    rating: float = Field(4.6, ge=1.0, le=5.0)
    reviewCount: int = Field(120, ge=0)
    deliveryFeeCents: int = Field(290, ge=0)
    minOrderCents: int = Field(1000, ge=0)
    estimatedDeliveryMin: int = 20
    estimatedDeliveryMax: int = 35
    priceRange: int = Field(2, ge=1, le=4)
    openingHoursRaw: Optional[str] = None
    openingHours: list[OpeningHourEntry] = Field(default_factory=list)
    isOpen: bool = True
    categories: list[MenuCategory] = Field(default_factory=list)
    dataSource: Literal["osm+crawl", "osm+generated"] = "osm+generated"
    updatedAt: str = Field(default_factory=lambda: datetime.now(timezone.utc).isoformat())
