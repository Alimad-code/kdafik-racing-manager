import { catalog } from "./catalog";
import type { LeaderboardEntry } from "./types";
import {
  TRACK_LENGTH,
  CAN_OVERTAKE,
  gridSlots,
  pitGeometry,
  racingOffset,
  passingSide,
  smooth,
} from "./track-geometry";

export const teams: Record<string, { name: string; color: string }> = {
  apex: { name: "Эйпекс", color: "#D91E36" },
  velocity: { name: "Велосити", color: "#F3C623" },
  nordline: { name: "Нордлайн", color: "#2F80ED" },
  orion: { name: "Орион", color: "#27AE60" },
  titan: { name: "Титан", color: "#111111" },
  vector: { name: "Вектор", color: "#E83E8C" },
  quantum: { name: "Квантум", color: "#9B51E0" },
  zenith: { name: "Зенит", color: "#F2994A" },
  eclipse: { name: "Эклипс", color: "#56CCF2" },
  nebula: { name: "Небьюла", color: "#00C9A7" },
};
export const playerIds = ["novak", "moreau"];
export const scenes = [
  ["start", "Старт"],
  ["positions", "Обгон"],
  ["leader", "Новый лидер"],
  ["radio", "Радио"],
  ["fastest", "Быстрейший круг"],
  ["pit", "Пит-стоп"],
  ["yellow", "Жёлтый флаг"],
  ["green", "Зелёный флаг"],
  ["final", "Последний круг"],
  ["finish", "Финиш"],
  ["offline", "Нет связи"],
] as const;
export type Scene = (typeof scenes)[number][0];
export type Driver = LeaderboardEntry & {
  first: string;
  last: string;
  code: string;
  number: number;
  progress: number;
  distance: number;
  velocity: number;
  gridDistance: number;
  gridLane: number;
  laneSide: number;
  laneBlend: number;
  tyreAge: number;
};
export type Radio = {
  id: number;
  driverId: string;
  source: "team" | "driver";
  text: string;
  remaining: number;
};
export type Pit = {
  driverId: string;
  elapsed: number;
  service: number;
  serviceElapsed: number;
  phase: "entry" | "service" | "exit" | "complete";
  pathDistance: number;
  entryDistance: number;
  serviceDone: boolean;
  resultAge: number;
  ended: number | null;
  target: string;
  velocity: number;
};
export type Banner = {
  id: number;
  title: string;
  driverId: string;
  value?: string;
  detail?: string;
  kind: Scene;
  remaining: number;
};
export type Duel = {
  attackerId: string;
  defenderId: string;
  phase: "approach" | "pullout" | "alongside" | "yield" | "return";
  elapsed: number;
  side: number;
  returnFrom: number;
  passed: boolean;
  leader: boolean;
};
export type DemoState = {
  drivers: Driver[];
  order: string[];
  selected: string;
  fastest: string;
  lap: number;
  raceProgress: number;
  phase: "green" | "yellow" | "final" | "finished";
  startStage: "grid" | "lights" | "racing";
  startElapsed: number;
  lights: number;
  playing: boolean;
  auto: boolean;
  speed: number;
  offline: boolean;
  uiTime: number;
  raceTime: number;
  autoTime: number;
  scene: Scene | null;
  radio: Radio | null;
  radioQueue: Radio[];
  pit: Pit | null;
  pendingPit: { id: string; target: string } | null;
  banner: Banner | null;
  bannerQueue: Banner[];
  duel: Duel | null;
  flag: { tone: "yellow" | "green"; opened: boolean; changedAt: number } | null;
  finishedAt: number | null;
  log: { id: number; lap: number; title: string; detail: string }[];
};
export const START_GO_SECONDS = 5.3;
export const LAP_SECONDS = 66;
export const ROAD_SPEED = TRACK_LENGTH / LAP_SECONDS;
export const PIT_SPEED = ROAD_SPEED * 0.58;
const wrap = (s: number) => ((s % TRACK_LENGTH) + TRACK_LENGTH) % TRACK_LENGTH;
const timeline: { at: number; scene: Scene }[] = [
  { at: 13, scene: "positions" },
  { at: 24, scene: "radio" },
  { at: 34, scene: "fastest" },
  { at: 43, scene: "pit" },
  { at: 67, scene: "leader" },
  { at: 92, scene: "yellow" },
  { at: 102, scene: "green" },
  { at: 112, scene: "final" },
  { at: 125, scene: "finish" },
];
export function formatLap(ms?: number | null) {
  if (ms == null) return "—";
  const n = Math.round(ms);
  return `${Math.floor(n / 60000)}:${String(Math.floor(n / 1000) % 60).padStart(2, "0")}.${String(n % 1000).padStart(3, "0")}`;
}
export function createDemo() {
  let state: DemoState,
    snapshot: DemoState,
    idCounter = 0,
    index = 0,
    previous: number | null = null,
    paintAt = 0,
    frame = 0;
  const listeners = new Set<() => void>();
  const driver = (id: string) => state.drivers.find((d) => d.driverId === id)!;
  const log = (title: string, detail = "") => {
    state.log = [
      { id: ++idCounter, lap: state.lap, title, detail },
      ...state.log,
    ].slice(0, 20);
  };
  function publish() {
    snapshot = {
      ...state,
      drivers: state.drivers.map((d) => ({ ...d })),
      order: [...state.order],
      log: [...state.log],
      pit: state.pit ? { ...state.pit } : null,
      duel: state.duel ? { ...state.duel } : null,
      flag: state.flag ? { ...state.flag } : null,
    };
    listeners.forEach((fn) => fn());
  }
  function reset(auto = true) {
    index = 0;
    previous = null;
    state = {
      drivers: catalog.map(
        ([id, first, last, code, number, team, tyre], i) => ({
          id,
          driverId: id,
          first,
          last,
          code,
          number,
          teamId: `team-${team}`,
          teamColor: teams[team].color,
          pilotName: `${first} ${last}`,
          position: i + 1,
          gap: "",
          lap: 1,
          tireCompound: (
            { S: "Soft", M: "Medium", H: "Hard" } as Record<string, string>
          )[tyre],
          tireCondition: 100,
          tyreAge: 0,
          status: "GRID",
          gapToAheadMs: 0,
          gapToLeaderMs: 0,
          lastLapTimeMs: 83300 + i * 170,
          personalBestLapTimeMs: 82100 + i * 120,
          isFastestLap: false,
          progress: wrap(gridSlots[i].distance) / TRACK_LENGTH,
          distance: gridSlots[i].distance,
          velocity: 0,
          gridDistance: gridSlots[i].distance,
          gridLane: gridSlots[i].lateral,
          laneSide: 0,
          laneBlend: 0,
        }),
      ),
      order: catalog.map((d) => d[0]),
      selected: "moreau",
      fastest: "",
      lap: 1,
      raceProgress: 0,
      phase: "green",
      startStage: "grid",
      startElapsed: 0,
      lights: 0,
      playing: true,
      auto,
      speed: 1,
      offline: false,
      uiTime: 0,
      raceTime: 0,
      autoTime: 0,
      scene: "start",
      radio: null,
      radioQueue: [],
      pit: null,
      pendingPit: null,
      banner: null,
      bannerQueue: [],
      duel: null,
      flag: null,
      finishedAt: null,
      log: [],
    };
    updateEntries();
    publish();
  }
  function radio(id: string, source: "team" | "driver", text: string) {
    const message = {
      id: ++idCounter,
      driverId: id,
      source,
      text,
      remaining: 8,
    };
    if (state.radio)
      state.radioQueue = [...state.radioQueue, message].slice(-3);
    else state.radio = message;
  }
  function notice(
    kind: Scene,
    title: string,
    id = "",
    value = "",
    detail = "",
  ) {
    const message = {
      id: ++idCounter,
      kind,
      title,
      driverId: id,
      value,
      detail,
      remaining: 5,
    };
    if (state.banner)
      state.bannerQueue = [
        ...state.bannerQueue.filter((b) => b.kind !== kind),
        message,
      ].slice(-3);
    else state.banner = message;
  }
  function raceFixture(nearPit = false) {
    state.startStage = "racing";
    state.startElapsed = 10;
    state.lights = 0;
    state.phase = "green";
    state.flag = null;
    state.duel = null;
    const lead =
      23 * TRACK_LENGTH +
      (nearPit
        ? pitGeometry.entryS - 2 * ROAD_SPEED + 3 * 28
        : TRACK_LENGTH * 0.43 + 3 * 28);
    state.order.forEach((id, i) => {
      const d = driver(id);
      d.distance = lead - i * 28;
      d.gridDistance = d.distance - 300;
      d.progress = wrap(d.distance) / TRACK_LENGTH;
      d.laneSide = 0;
      d.laneBlend = 0;
      d.velocity = ROAD_SPEED;
      d.status = "RACING";
      d.tyreAge = 17 + (i % 3);
      d.tireCondition = 100 - d.tyreAge * 2;
    });
    state.lap = 24;
    state.raceTime = 23 * LAP_SECONDS;
    updateEntries();
  }
  function requestPit(id: string, target = "Hard") {
    if (
      state.pit ||
      state.pendingPit ||
      state.offline ||
      state.startStage !== "racing" ||
      state.phase === "finished"
    )
      return;
    state.pendingPit = { id, target };
    radio(
      id,
      "team",
      `${driver(id).last}, в боксы на этом круге. Ставим ${target === "Hard" ? "хард" : target === "Soft" ? "софт" : target === "Medium" ? "медиум" : target === "Intermediate" ? "интер" : "дождевые шины"}.`,
    );
    log(`${driver(id).last} — команда в боксы`);
  }
  function overtake(leader = false) {
    if (!CAN_OVERTAKE || state.duel || state.phase === "yellow") return;
    const list = state.order.filter((id) => driver(id).status === "RACING");
    let attackerIndex = leader ? 1 : list.indexOf("moreau");
    if (attackerIndex < 1) attackerIndex = 1;
    const attacker = driver(list[attackerIndex]),
      defender = driver(list[attackerIndex - 1]);
    if (!attacker || !defender) return;
    state.duel = {
      attackerId: attacker.driverId,
      defenderId: defender.driverId,
      phase: "approach",
      elapsed: 0,
      side: racingOffset(defender.distance) > 0 ? -1 : 1,
      returnFrom: 0,
      passed: false,
      leader,
    };
  }
  function scene(key: Scene, manual = false) {
    if ((key === "positions" || key === "leader") && !CAN_OVERTAKE) return;
    if (key === "start") {
      reset(false);
      return;
    }
    if (manual) {
      if (state.phase === "finished") reset(false);
      state.auto = false;
      state.playing = true;
      state.banner = null;
      state.bannerQueue = [];
      if (key === "radio" || key === "pit") {
        state.radio = null;
        state.radioQueue = [];
      }
    }
    if (state.startStage !== "racing") raceFixture(key === "pit");
    if (state.offline && key !== "offline") state.offline = false;
    state.scene = key;
    if (key === "fastest") {
      state.fastest = "moreau";
      driver("moreau").lastLapTimeMs = 81384;
      driver("moreau").personalBestLapTimeMs = 81384;
      notice(key, "Быстрейший круг", "moreau", "1:21.384", `Круг ${state.lap}`);
    } else if (key === "positions" || key === "leader")
      overtake(key === "leader");
    else if (key === "radio")
      radio(
        "moreau",
        "driver",
        "Баланс хороший. Могу прибавить. Какой отрыв до машины впереди?",
      );
    else if (key === "pit") {
      if (manual && !state.pit && !state.pendingPit) raceFixture(true);
      requestPit("moreau");
    } else if (key === "yellow") {
      state.phase = "yellow";
      state.flag = { tone: "yellow", opened: true, changedAt: state.uiTime };
      if (state.duel) {
        const q = state.duel,
          a = driver(q.attackerId),
          b = driver(q.defenderId);
        if (q.phase === "approach") state.duel = null;
        else {
          q.returnFrom = Math.max(a.laneBlend, b.laneBlend);
          q.phase = "yield";
          q.elapsed = 0;
        }
      }
    } else if (key === "green") {
      state.phase = "green";
      if (state.flag)
        state.flag = { tone: "green", opened: true, changedAt: state.uiTime };
    } else if (key === "final") {
      state.phase = "final";
      state.lap = 53;
      state.raceProgress = 52 / 53;
      updateEntries();
      notice(key, "Начинает последний круг", state.order[0]);
    } else if (key === "finish") {
      state.phase = "finished";
      state.lap = 53;
      state.finishedAt = state.uiTime;
      state.raceProgress = 1;
      state.radio = null;
      state.radioQueue = [];
      state.banner = null;
      state.bannerQueue = [];
      state.pit = null;
      state.pendingPit = null;
      state.duel = null;
      state.flag = null;
      notice(key, "Победитель гонки", state.order[0]);
    } else if (key === "offline") {
      state.offline = true;
    }
    log(scenes.find((s) => s[0] === key)![1]);
    updateEntries();
    publish();
  }
  function updateEntries() {
    const oldOrder = new Map(state.order.map((id, i) => [id, i]));
    state.order = state.drivers
      .filter((d) => d.status !== "OUT")
      .sort(
        (a, b) =>
          b.distance - a.distance ||
          (oldOrder.get(a.driverId) ?? 0) - (oldOrder.get(b.driverId) ?? 0),
      )
      .map((d) => d.driverId)
      .concat(
        state.drivers.filter((d) => d.status === "OUT").map((d) => d.driverId),
      );
    const leader = driver(state.order[0]);
    if (state.phase === "green" || state.phase === "yellow") {
      state.lap = Math.max(
        1,
        Math.floor(Math.max(0, leader.distance) / TRACK_LENGTH) + 1,
      );
      state.raceProgress = Math.max(
        0,
        Math.min(1, leader.distance / (TRACK_LENGTH * 53)),
      );
    }
    state.order.forEach((id, i) => {
      const d = driver(id),
        ahead = driver(state.order[Math.max(0, i - 1)]);
      d.position = i + 1;
      d.lap = state.lap;
      d.progress = wrap(d.distance) / TRACK_LENGTH;
      d.isFastestLap = id === state.fastest;
      d.gapToLeaderMs = Math.max(
        0,
        ((leader.distance - d.distance) / ROAD_SPEED) * 1000,
      );
      d.gapToAheadMs = Math.max(
        0,
        ((ahead.distance - d.distance) / ROAD_SPEED) * 1000,
      );
      if (
        state.phase === "finished" &&
        state.uiTime - (state.finishedAt ?? 0) > i * 0.14
      )
        d.status = "FINISHED";
    });
  }
  function advanceDuel(dt: number) {
    const q = state.duel;
    if (!q) return;
    const a = driver(q.attackerId),
      b = driver(q.defenderId);
    q.elapsed += dt;
    if (a.status !== "RACING" || b.status !== "RACING") {
      state.duel = null;
      return;
    }
    if (q.phase === "approach") {
      const gap = b.distance - a.distance;
      if (
        gap >= 11 &&
        gap <= 13.5 &&
        a.distance - a.gridDistance >= 130 &&
        b.distance - b.gridDistance >= 130
      ) {
        q.side = passingSide(a.distance);
        a.laneSide = q.side;
        b.laneSide = 0;
        b.laneBlend = 0;
        q.phase = "pullout";
        q.elapsed = 0;
      }
    } else if (q.phase === "pullout") {
      a.laneBlend = smooth(q.elapsed / 0.85);
      if (q.elapsed >= 0.85) {
        q.phase = "alongside";
        q.elapsed = 0;
      }
    } else if (q.phase === "alongside") {
      a.laneBlend = 1;
      if (!q.passed && a.distance > b.distance + 1.5) {
        q.passed = true;
        log(`${a.last} обгоняет ${b.last}`);
        if (q.leader) notice("leader", "Новый лидер гонки", a.driverId);
      }
      if (a.distance - b.distance > 14) {
        q.returnFrom = 1;
        q.phase = "return";
        q.elapsed = 0;
      }
    } else if (q.phase === "yield") {
      a.laneBlend = Math.min(1, Math.max(a.laneBlend, b.laneBlend) + dt / 0.4);
      if (Math.abs(a.distance - b.distance) > 18) {
        q.returnFrom = a.laneBlend;
        q.phase = "return";
        q.elapsed = 0;
      }
    } else {
      a.laneBlend = q.returnFrom * (1 - smooth(q.elapsed / 1.15));
      if (q.elapsed >= 1.15) {
        a.laneBlend = 0;
        a.laneSide = 0;
        state.duel = null;
      }
    }
  }
  function advancePit(sim: number, dt: number) {
    const p = state.pit;
    if (!p) return;
    const d = driver(p.driverId);
    if (p.ended !== null) {
      if (state.uiTime - p.ended > 3.5) state.pit = null;
      return;
    }
    p.elapsed += sim;
    if (p.phase === "service") {
      p.velocity = 0;
      p.serviceElapsed = Math.min(p.service, p.serviceElapsed + sim);
      if (p.serviceElapsed >= p.service) {
        p.phase = "exit";
        p.serviceDone = true;
        p.resultAge = 0;
        d.tireCompound = p.target;
        d.tireCondition = 100;
        d.tyreAge = 0;
      }
    } else {
      const desired = PIT_SPEED;
      p.velocity +=
        (desired - p.velocity) *
        (1 - Math.exp(-sim / (p.phase === "entry" ? 0.55 : 0.4)));
      const limit =
        p.phase === "entry" ? pitGeometry.serviceDistance : pitGeometry.length;
      p.pathDistance = Math.min(limit, p.pathDistance + p.velocity * sim);
      if (p.pathDistance >= limit) {
        if (p.phase === "entry") {
          p.phase = "service";
          p.velocity = 0;
        } else {
          p.phase = "complete";
          p.ended = state.uiTime;
          d.status = "RACING";
          d.distance = p.entryDistance + pitGeometry.bypass;
          d.velocity = PIT_SPEED;
        }
      }
    }
    if (p.serviceDone) p.resultAge += dt;
    d.distance =
      p.entryDistance +
      (pitGeometry.bypass * p.pathDistance) / pitGeometry.length;
  }
  function advanceCars(sim: number, dt: number) {
    const launch = smooth((state.startElapsed - START_GO_SECONDS) / 3),
      roadFactor = state.phase === "yellow" ? 0.6 : 1;
    const main = state.drivers
      .filter((d) => d.status === "RACING")
      .sort((a, b) => b.distance - a.distance);
    const duel = state.duel;
    main.forEach((d, i) => {
      const member =
        duel &&
        (d.driverId === duel.attackerId || d.driverId === duel.defenderId);
      if (!member) {
        d.laneBlend = Math.max(0, d.laneBlend - sim / 1.15);
        if (!d.laneBlend) d.laneSide = 0;
      }
      const ahead = main[i - 1];
      const opponent =
        member &&
        ahead &&
        duel.phase !== "approach" &&
        ((d.driverId === duel.attackerId &&
          ahead.driverId === duel.defenderId) ||
          (d.driverId === duel.defenderId &&
            ahead.driverId === duel.attackerId));
      const factor =
        ahead && !opponent
          ? Math.max(0, Math.min(1, (ahead.distance - d.distance - 3) / 15))
          : 1;
      d.velocity = ROAD_SPEED * launch * roadFactor * factor;
    });
    if (duel) {
      const q = duel,
        a = driver(q.attackerId),
        b = driver(q.defenderId),
        gap = b.distance - a.distance;
      if (q.phase === "approach")
        a.velocity =
          gap < 12
            ? b.velocity * 0.8
            : gap <= 13.5
              ? b.velocity
              : Math.max(a.velocity, b.velocity * 1.25);
      else if (q.phase === "pullout") a.velocity = b.velocity;
      else if (q.phase === "alongside") {
        a.velocity = Math.max(a.velocity, b.velocity * 1.35);
        if (q.passed) b.velocity = Math.min(b.velocity, a.velocity * 0.8);
      } else if (q.phase === "yield")
        a.velocity = b.velocity * (q.passed ? 1.15 : 0.7);
      else if (q.phase === "return" && q.passed)
        b.velocity = Math.min(
          b.velocity,
          Math.max(0, a.velocity + (a.distance - b.distance - 12) * 2),
        );
      const next = main[main.indexOf(a) - 1];
      if (next && next.driverId !== b.driverId)
        a.velocity = Math.min(
          a.velocity,
          Math.max(0, next.velocity + (next.distance - a.distance - 6) * 2),
        );
    }
    for (const d of main) {
      const before = d.distance;
      d.distance += d.velocity * sim;
      if (state.pendingPit?.id === d.driverId) {
        const target = before + wrap(pitGeometry.entryS - before);
        if (d.distance >= target) {
          state.pit = {
            driverId: d.driverId,
            elapsed: 0,
            service: 2.6,
            serviceElapsed: 0,
            phase: "entry",
            pathDistance: 0,
            entryDistance: target,
            serviceDone: false,
            resultAge: 0,
            ended: null,
            target: state.pendingPit.target,
            velocity: d.velocity,
          };
          state.pendingPit = null;
          d.status = "IN_PITS";
          d.distance = target;
          d.laneSide = 0;
          d.laneBlend = 0;
        }
      }
    }
    advanceDuel(sim);
    advancePit(sim, dt);
  }
  function tick(now: number) {
    const dt = previous === null ? 0 : Math.min(0.08, (now - previous) / 1000);
    previous = now;
    if (state.playing) {
      state.uiTime += dt;
      if (!state.offline) {
        if (state.startStage !== "racing") {
          state.startElapsed += dt;
          if (state.startElapsed >= 1.2) state.startStage = "lights";
          state.lights = Math.max(
            0,
            Math.min(5, Math.floor((state.startElapsed - 1.2) / 0.6) + 1),
          );
          if (state.startElapsed >= START_GO_SECONDS) {
            state.startStage = "racing";
            state.lights = 0;
            state.drivers.forEach((d) => (d.status = "RACING"));
          }
        } else if (state.phase !== "finished") {
          state.startElapsed += dt;
          const sim = dt * state.speed;
          state.raceTime += sim;
          advanceCars(sim, dt);
        }
        if (state.auto) {
          state.autoTime += dt;
          while (
            index < timeline.length &&
            state.autoTime >= timeline[index].at
          )
            scene(timeline[index++].scene);
        }
        if (
          state.flag?.tone === "green" &&
          state.uiTime - state.flag.changedAt >= 1.3
        )
          state.flag.opened = false;
      }
      if (state.banner) {
        state.banner.remaining -= dt;
        if (state.banner.remaining <= 0)
          state.banner = state.bannerQueue.shift() ?? null;
      } else if (state.radio) {
        state.radio.remaining -= dt;
        if (state.radio.remaining <= 0)
          state.radio = state.radioQueue.shift() ?? null;
      }
      if (
        state.phase === "finished" &&
        state.uiTime - (state.finishedAt ?? 0) > 7.5
      ) {
        state.playing = false;
        state.auto = false;
      }
    }
    if (now - paintAt >= 65) {
      updateEntries();
      publish();
      paintAt = now;
    }
    frame = requestAnimationFrame(tick);
  }
  reset();
  return {
    subscribe: (fn: () => void) => {
      listeners.add(fn);
      return () => listeners.delete(fn);
    },
    getSnapshot: () => snapshot,
    getState: () => state,
    start: () => {
      previous = null;
      frame = requestAnimationFrame(tick);
      return () => cancelAnimationFrame(frame);
    },
    reset,
    scene,
    select: (id: string) => {
      state.selected = id;
      publish();
    },
    setSpeed: (speed: number) => {
      state.speed = speed;
      publish();
    },
    togglePause: () => {
      if (state.phase === "finished" && !state.playing) reset();
      else state.playing = !state.playing;
      publish();
    },
    toggleAuto: () => {
      if (state.auto) {
        state.auto = false;
        publish();
      } else reset();
    },
    reconnect: () => {
      state.offline = false;
      publish();
    },
    command: (_action: string, id: string, data?: Record<string, unknown>) => {
      state.auto = false;
      requestPit(id, String(data?.target_tires ?? "Hard"));
      publish();
    },
  };
}
export type DemoEngine = ReturnType<typeof createDemo>;
