import math
from functools import lru_cache
from pathlib import Path
from xml.etree import ElementTree

from app.services.track_geometry import SVG_TOKEN_RE, Point, project_onto_path, svg_path_points

ASSETS = Path(__file__).with_name("data") / "monza"
SVG = "{http://www.w3.org/2000/svg}"
SCALE = 3.0
START_FINISH = (650.0, 1496.32 / SCALE)


def _read_layer(filename: str) -> ElementTree.Element:
    layer = ElementTree.parse(ASSETS / filename).getroot()
    if layer.get("viewBox") != "0 0 3000 1571.1":
        raise ValueError(f"Unexpected coordinate system in {filename}")
    return layer


def _circuit_path(filename: str) -> str:
    element = _read_layer(filename).find(f".//{SVG}path")
    if element is None:
        raise ValueError(f"Missing circuit path in {filename}")
    return element.attrib["d"]


def _circuit_points(filename: str) -> list[Point]:
    return [
        (round(x / SCALE, 4), round(y / SCALE, 4))
        for x, y in svg_path_points(_circuit_path(filename))
    ]


def _polylines(filename: str) -> list[list[Point]]:
    paths = []
    for element in _read_layer(filename).iter(f"{SVG}polyline"):
        coordinates = [float(value) / SCALE for value in element.attrib["points"].split()]
        paths.append(list(zip(coordinates[::2], coordinates[1::2], strict=True)))
    return paths


def _svg_path(points: list[Point], *, closed: bool = False) -> str:
    vertices = points[:-1] if closed and points[0] == points[-1] else points
    return "M " + " L ".join(f"{x:.4f} {y:.4f}" for x, y in vertices) + (" Z" if closed else "")


@lru_cache(maxsize=1)
def monza_geometry() -> tuple[str, dict[str, str | float | list[str]]]:
    road = _circuit_points("Italia1.svg")
    line = _circuit_points("Italia1_traektory.svg")
    _, start, index = project_onto_path(line, START_FINISH)
    line = [start, *line[index + 1 : -1], *line[: index + 1], start]
    (pit,) = _polylines("Italia1_pit.svg")
    _, entry, _ = project_onto_path(line, pit[0])
    _, exit_, _ = project_onto_path(line, pit[-1])
    return _svg_path(road, closed=True), {
        "racing_line": _svg_path(line, closed=True),
        "pit_lane": _svg_path([entry, *pit, exit_]),
        "curbs": [_svg_path(path) for path in _polylines("Italia1_curb.svg")],
        "road_width": 53 / SCALE,
    }


@lru_cache(maxsize=1)
def monza_map_artwork() -> tuple[str, dict[str, str | float | list[float]]]:
    # The authored road uses only coordinate commands. Retain its curves at map scale.
    tokens = SVG_TOKEN_RE.findall(_circuit_path("Italia1.svg"))
    road_path = " ".join(
        token if token.isalpha() else f"{float(token) / SCALE:.6f}" for token in tokens
    )
    road = _circuit_points("Italia1.svg")
    line = svg_path_points(str(monza_geometry()[1]["racing_line"]))
    _, (x, y), index = project_onto_path(road, line[0])
    before, after = road[index], road[index + 1]
    angle = math.degrees(math.atan2(after[1] - before[1], after[0] - before[0]))
    (pit,) = _polylines("Italia1_pit.svg")
    return road_path, {
        "view_box": "-65 -60 1130 710",
        "pit_lane_outline": _svg_path(pit),
        "pit_lane_width": 13 / SCALE,
        "start_finish": [round(x, 4), round(y, 4), round(angle, 4)],
    }
