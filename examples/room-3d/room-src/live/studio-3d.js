/**
 * Copyright (c) 2026 Tilefold
 * Author: Tilefold
 * Released under the MIT License.
 *
 * Studio 3D (example) — a live look for Tilefold's Agent Room
 *
 * Draws the Agent Room in 3D with Three.js: a lit floor and walls, a glass
 * box for each space, a desk with a glowing screen for each agent, and the
 * agents as small figures that type, raise a hand, rest and sway, in their
 * own colors. When one agent talks to another, a light flies between them.
 * It follows walks (room.onWalkers): an agent on its way somewhere walks
 * there, bobbing with each step, as Tilefold walks it.
 *
 * It runs in Tilefold's walled-off worker: it gets a canvas, the room's
 * camera and a scene of random ids, places, poses and colors, never a name
 * or any text, and it can't reach the network. Tilefold draws every name,
 * bubble, badge and button on top, so the figures here stand exactly where
 * Tilefold projects them: the camera below is the room's own isometric
 * projection, written as a matrix.
 *
 * Build it with `npx @tilefold/tile-tools build` (room-src/ → room/).
 */
import {
  AmbientLight,
  BoxGeometry,
  Camera,
  Color,
  CylinderGeometry,
  DirectionalLight,
  Group,
  Mesh,
  MeshStandardMaterial,
  Scene,
  SphereGeometry,
  WebGLRenderer,
} from "three";

/** The room's floor, in floor tiles. */
const FLOOR = { w: 14.5, d: 11.5 };
/** How long a light takes to fly between two agents, ms. */
const FLIGHT_MS = 1200;

const NIGHT = {
  sky: "#0d0f1a",
  floor: "#1f2333",
  wall: "#191c2b",
  glow: 0.9,
  ambient: 0.55,
  sun: 0.7,
};
const DAY = {
  sky: "#eef1f8",
  floor: "#e9e2d4",
  wall: "#f6f3ee",
  glow: 0.25,
  ambient: 0.9,
  sun: 1.1,
};

/**
 * The room's projection as a camera: world (x, height, y) → the canvas,
 * exactly as Tilefold draws (x − y) × 32 and (x + y) × 16 − height; nearer
 * the viewer (larger x + y, higher) is drawn in front.
 */
function roomCamera(camera, width, height) {
  const [vx, vy] = camera.viewBox;
  const k = camera.fit;
  const W = width;
  const H = height;
  const cam = new Camera();
  cam.projectionMatrix.set(
    (2 * k * 32) / W,
    0,
    (-2 * k * 32) / W,
    (2 / W) * (camera.offsetX - vx * k) - 1,
    (-2 * k * 16) / H,
    (2 * k) / H,
    (-2 * k * 16) / H,
    1 - (2 / H) * (camera.offsetY - vy * k),
    -0.06,
    -0.002,
    -0.06,
    0.95,
    0,
    0,
    0,
    1,
  );
  cam.projectionMatrixInverse.copy(cam.projectionMatrix).invert();
  cam.matrixAutoUpdate = false;
  return cam;
}

/** A box from floor point (x, y), `w` × `d` tiles, `h` pixels high, from height `z`. */
function box(x, y, w, d, z, h, material) {
  const m = new Mesh(new BoxGeometry(w, h, d), material);
  m.position.set(x + w / 2, z + h / 2, y + d / 2);
  return m;
}

/** One agent's figure: legs, body, head and a raised arm, in its colors. */
function figure(colors) {
  const g = new Group();
  const shirt = new MeshStandardMaterial({
    color: colors.agent,
    roughness: 0.6,
    transparent: true,
  });
  const skin = new MeshStandardMaterial({ color: colors.skin, roughness: 0.8, transparent: true });
  const hair = new MeshStandardMaterial({ color: colors.hair, roughness: 0.9, transparent: true });
  const legs = new Mesh(
    new CylinderGeometry(1, 1, 1, 12),
    new MeshStandardMaterial({ color: "#2e3246" }),
  );
  legs.scale.set(0.12, 30, 0.12);
  legs.position.y = 15;
  const body = new Mesh(new CylinderGeometry(1, 1.1, 1, 16), shirt);
  body.scale.set(0.2, 24, 0.2);
  body.position.y = 42;
  const head = new Mesh(new SphereGeometry(1, 16, 12), skin);
  head.scale.set(0.17, 11, 0.17);
  head.position.y = 64;
  const top = new Mesh(new SphereGeometry(1, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2), hair);
  top.scale.set(0.18, 9, 0.18);
  top.position.y = 66;
  const arm = new Mesh(new CylinderGeometry(1, 1, 1, 8), shirt);
  arm.scale.set(0.05, 22, 0.05);
  arm.position.set(0.22, 62, 0);
  g.add(legs, body, head, top, arm);
  g.userData = { arm, mats: [shirt, skin, hair] };
  return g;
}

/** A desk with a screen that glows in its agent's color while it works. */
function desk(x, y, k, color) {
  const g = new Group();
  const wood = new MeshStandardMaterial({ color: "#8a6a4a", roughness: 0.7 });
  g.add(box(x - 0.58 * k, y + 0.28 * k, 1.3 * k, 0.66 * k, 34 * k, 4 * k, wood));
  g.add(box(x - 0.55 * k, y + 0.3 * k, 0.08 * k, 0.62 * k, 0, 34 * k, wood));
  g.add(box(x + 0.62 * k, y + 0.3 * k, 0.08 * k, 0.62 * k, 0, 34 * k, wood));
  const screen = new MeshStandardMaterial({
    color: "#11131b",
    emissive: new Color(color),
    emissiveIntensity: 0,
  });
  g.add(box(x - 0.4 * k, y + 0.36 * k, 0.92 * k, 0.06 * k, 41 * k, 24 * k, screen));
  g.userData = { screen };
  return g;
}

export default function studio3d(room) {
  let renderer = null;
  let camera = null;
  let scene = null;
  let world = null;
  let lights = null;
  let palette = NIGHT;
  let seen = new Set();
  /** Who is on their way now, by id (from room.onWalkers). */
  let walking = new Map();
  const flights = [];
  const people = new Map();

  let builtFor = "";

  /** Frees what a part of the scene holds on the graphics card. */
  function dispose(obj) {
    obj.traverse((o) => {
      o.geometry?.dispose();
      o.material?.dispose();
    });
  }

  /** Builds the room's walls and floor, and the glass spaces (again only when they change). */
  function build(data) {
    const key = JSON.stringify(data.spaces);
    if (world && key === builtFor) return;
    builtFor = key;
    if (world) {
      scene.remove(world);
      dispose(world);
    }
    world = new Group();
    const wall = new MeshStandardMaterial({ color: palette.wall, roughness: 0.95 });
    world.add(
      box(0, 0, FLOOR.w, FLOOR.d, -4, 4, new MeshStandardMaterial({ color: palette.floor })),
    );
    world.add(box(0, -0.2, FLOOR.w, 0.2, 0, 168, wall));
    world.add(box(-0.2, 0, 0.2, FLOOR.d, 0, 168, wall));
    // A band of window light along the back wall.
    const glow = new MeshStandardMaterial({
      color: "#000000",
      emissive: new Color("#f6c66b"),
      emissiveIntensity: palette.glow,
    });
    world.add(box(0.4, -0.05, FLOOR.w - 0.8, 0.05, 70, 60, glow));
    for (const s of data.spaces) {
      const glass = new MeshStandardMaterial({
        color: s.color,
        transparent: true,
        opacity: 0.12,
        roughness: 0.1,
      });
      const rail = new MeshStandardMaterial({
        color: s.color,
        emissive: new Color(s.color),
        emissiveIntensity: 0.6,
      });
      world.add(box(s.x, s.y, s.w, 0.04, 0, 84, glass));
      world.add(box(s.x, s.y, 0.04, s.d, 0, 84, glass));
      world.add(box(s.x, s.y + s.d, s.w, 0.04, 0, 84, glass));
      world.add(box(s.x + s.w, s.y, 0.04, s.d, 0, 84, glass));
      world.add(box(s.x, s.y + s.d, s.w, 0.05, 84, 2, rail));
      world.add(box(s.x + s.w, s.y, 0.05, s.d, 84, 2, rail));
    }
    scene.add(world);
  }

  /** Puts a desk and a figure for each agent, keeping those already there. */
  function place(data) {
    const ids = new Set(data.agents.map((a) => a.id));
    for (const [id, p] of people) {
      if (ids.has(id)) continue;
      scene.remove(p.fig, p.desk);
      dispose(p.fig);
      dispose(p.desk);
      people.delete(id);
    }
    for (const a of data.agents) {
      let p = people.get(a.id);
      if (!p) {
        p = { fig: figure(a.colors), desk: desk(a.seat[0], a.seat[1], a.k, a.colors.agent) };
        scene.add(p.desk, p.fig);
        people.set(a.id, p);
      }
      p.agent = a;
      p.fig.position.set(a.at[0], 0, a.at[1]);
      p.fig.scale.set(a.k, a.k, a.k);
      for (const m of p.fig.userData.mats) m.opacity = a.faded ? 0.3 : 1;
    }
    // A light for each new talk between two agents on this floor.
    const now = Date.now();
    const next = new Set();
    for (const e of data.events) {
      const key = `${e.from}>${e.to}`;
      next.add(key);
      if (seen.has(key)) continue;
      const from = people.get(e.from)?.agent;
      const to = e.to ? people.get(e.to)?.agent : null;
      if (!from) continue;
      const orb = new Mesh(
        new SphereGeometry(1, 10, 8),
        new MeshStandardMaterial({
          color: "#ffffff",
          emissive: new Color(from.colors.agent),
          emissiveIntensity: 1.5,
        }),
      );
      orb.scale.set(0.08, 5, 0.08);
      scene.add(orb);
      flights.push({ orb, from: from.at, to: to ? to.at : [FLOOR.w, 0], born: now });
    }
    seen = next;
  }

  room.onStart(({ canvas, width, height, scale, camera: cam, prefs, scene: data }) => {
    palette = prefs.theme === "day" ? DAY : NIGHT;
    renderer = new WebGLRenderer({ canvas, antialias: true });
    renderer.setPixelRatio(scale);
    renderer.setSize(width, height, false);
    renderer.setClearColor(palette.sky);
    camera = roomCamera(cam, width, height);
    scene = new Scene();
    lights = [
      new AmbientLight("#ffffff", palette.ambient),
      new DirectionalLight("#fff4e0", palette.sun),
    ];
    lights[1].position.set(-3, 10, -2);
    scene.add(...lights);
    build(data);
    place(data);
  });

  room.onScene((data) => {
    if (!scene) return;
    build(data);
    place(data);
  });

  room.onResize(({ width, height, scale, camera: cam }) => {
    if (!renderer) return;
    renderer.setPixelRatio(scale);
    renderer.setSize(width, height, false);
    camera = roomCamera(cam, width, height);
  });

  // Following walks: Tilefold walks the agents, and tells us where they are each frame.
  room.onWalkers((walkers) => {
    walking = new Map(walkers.filter((w) => !w.leaving).map((w) => [w.id, w]));
  });

  room.onFrame(({ time }) => {
    if (!renderer) return;
    const t = time / 1000;
    for (const [id, p] of people) {
      const a = p.agent;
      const arm = p.fig.userData.arm;
      p.desk.userData.screen.emissiveIntensity = a.state === "working" ? 0.9 : 0.15;
      const w = walking.get(id);
      if (w) {
        // On its way: where Tilefold says, bobbing with each step, its arm swinging.
        const swing = w.standing ? 0 : Math.sin(w.step * Math.PI * 2);
        p.fig.position.set(w.at[0], w.standing ? 0 : Math.abs(swing) * 1.5, w.at[1]);
        p.fig.rotation.y = 0;
        arm.rotation.z = swing * 0.4;
        arm.position.y = 46;
        continue;
      }
      p.fig.position.x = a.at[0];
      p.fig.position.z = a.at[1];
      // Typing bobs, a raised hand waves, resting sways; the rest stand still.
      p.fig.position.y =
        a.pose === "typing"
          ? Math.abs(Math.sin(t * 9)) * 1.2
          : a.pose === "hand"
            ? Math.abs(Math.sin(t * 4)) * 3
            : 0;
      p.fig.rotation.y = a.pose === "resting" ? Math.sin(t * 1.5) * 0.25 : 0;
      arm.rotation.z = a.pose === "hand" ? -2.6 + Math.sin(t * 6) * 0.3 : 0;
      arm.position.y = a.pose === "hand" ? 72 : 46;
    }
    const now = Date.now();
    for (let i = flights.length - 1; i >= 0; i--) {
      const f = flights[i];
      const u = (now - f.born) / FLIGHT_MS;
      if (u >= 1) {
        scene.remove(f.orb);
        dispose(f.orb);
        flights.splice(i, 1);
        continue;
      }
      f.orb.position.set(
        f.from[0] + (f.to[0] - f.from[0]) * u,
        50 + Math.sin(u * Math.PI) * 60,
        f.from[1] + (f.to[1] - f.from[1]) * u,
      );
    }
    renderer.render(scene, camera);
  });
}
