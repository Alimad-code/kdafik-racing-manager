"""Use the authored Monza map artwork in the race broadcast.

Revision ID: 0005_monza_artwork
Revises: 0004_track_layers
"""

import json
from collections.abc import Sequence

import sqlalchemy as sa
from alembic import op
from app.models import Track
from app.seed.monza import monza_geometry, monza_map_artwork

revision: str = "0005_monza_artwork"
down_revision: str | None = "0004_track_layers"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def _replace_artwork(road: str, layers: dict) -> None:
    layer_value = sa.cast(op.inline_literal(json.dumps(layers), type_=sa.Text()), sa.JSON())
    op.execute(
        Track.__table__.update()
        .where(Track.id == "track-monza")
        .values(
            svg_path=road,
            geometry_layers=layer_value,
        )
    )


def upgrade() -> None:
    road, artwork = monza_map_artwork()
    _replace_artwork(road, {**monza_geometry()[1], **artwork})


def downgrade() -> None:
    road, layers = monza_geometry()
    _replace_artwork(road, layers)
