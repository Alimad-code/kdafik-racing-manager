"""Add optional circuit layers and import the Monza artwork.

Revision ID: 0004_track_layers
Revises: 0003_legal_time
"""

import json
from collections.abc import Sequence

import sqlalchemy as sa
from alembic import op
from app.models import Track, TrackSegment
from app.seed.monza import monza_geometry
from app.seed.mvp import MONZA_SVG_PATH, TRACKS, track_laps, track_segments_for_track

revision: str = "0004_track_layers"
down_revision: str | None = "0003_legal_time"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None

MONZA_ID = "track-monza"


def _replace_geometry(road: str, line: str, layers: dict | None) -> None:
    track = next(item for item in TRACKS if item["id"] == MONZA_ID)
    layer_value = (
        sa.cast(op.inline_literal(json.dumps(layers), type_=sa.Text()), sa.JSON())
        if layers is not None
        else sa.null()
    )
    op.execute(
        Track.__table__.update()
        .where(Track.id == MONZA_ID)
        .values(
            svg_path=road, geometry_layers=layer_value, laps=track_laps(track, racing_path=line)
        )
    )
    op.execute(TrackSegment.__table__.delete().where(TrackSegment.track_id == MONZA_ID))
    op.bulk_insert(TrackSegment.__table__, track_segments_for_track(track, racing_path=line))


def upgrade() -> None:
    # The initial revision uses the current ORM metadata on fresh databases.
    op.execute("ALTER TABLE tracks ADD COLUMN IF NOT EXISTS geometry_layers JSON")
    road, layers = monza_geometry()
    _replace_geometry(road, str(layers["racing_line"]), layers)


def downgrade() -> None:
    _replace_geometry(MONZA_SVG_PATH, MONZA_SVG_PATH, None)
    op.drop_column("tracks", "geometry_layers")
