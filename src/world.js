import * as T from 'three';
import {
  box, bus, can, glow, group, hands, officer, pitbike, police, random, rod, sign,
  surface, train, v, vanInterior,
} from './models.js';

const mix = T.MathUtils.lerp;
const clamp = T.MathUtils.clamp;
const ease = t => { const p = clamp(t, 0, 1); return p * p * (3 - 2 * p); };
const segmentLength = 36;
const pavement = surface(0x515854, .85);
const concrete = surface(0x737771, .83);
const trackSteel = surface(0xb4bdc8, .38, .56);
const ties = surface(0x5b524a, .91);
const steel = surface(0x576364, .75, .21);
const black = surface(0x202728, .85);
const paint = surface(0xb6b8a4, .58, .05, .09);
const island = surface(0x3e4a40, .9);
const litWindow = [surface(0xa58d60, .4, .04, .75), surface(0x729299, .47, .04, .56)];
const darkWindow = surface(0x222e30, .71);
const wallColors = [0x68706e, 0x6a6b63, 0x827264, 0x4c6061].map(color => surface(color));
const lampLit = surface(0xfac596, .27, .03, 2.2);
const skyColors = { bus: 0x39464d, train: 0x435665, bike: 0x3c4d48 };
const crownGeometry = new T.IcosahedronGeometry(1, 0);
const renderWidth = 1920;
const renderHeight = 1080;
const blueBeacon = new T.Color(0x3371ff);
const redBeacon = new T.Color(0xff4340);
const reflectionMaterial = new T.MeshBasicMaterial({
  color: 0xe9a062, transparent: true, opacity: .20, depthWrite: false,
  blending: T.AdditiveBlending, toneMapped: false,
});
const reflectionGeometry = new T.PlaneGeometry(3.7, 9.5);

function asphalt() {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 512;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#535657';
  ctx.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 18500; i++) {
    const gray = 30 + random() * 105;
    ctx.fillStyle = `rgba(${gray},${gray},${gray},${.12 + random() * .28})`;
    ctx.fillRect(random() * 512, random() * 512, 1 + random() * 6, 1 + random() * 5);
  }
  for (let i = 0; i < 40; i++) {
    ctx.strokeStyle = random() < .5 ? '#73777750' : '#30333664';
    const x = random() * 512;
    const y = random() * 512;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + (random() - .5) * 55, y + random() * 12);
    ctx.lineTo(x + (random() - .5) * 110, y + random() * 39);
    ctx.stroke();
  }
  const map = new T.CanvasTexture(canvas);
  map.colorSpace = T.SRGBColorSpace;
  map.wrapS = map.wrapT = T.RepeatWrapping;
  map.repeat.set(3.2, 8);
  map.anisotropy = 4;
  return new T.MeshStandardMaterial({ color: 0x909a9a, map, roughness: .48, metalness: .13 });
}

function batchRigidMeshes(root) {
  const groups = new Map();
  for (const mesh of root.children) {
    if (!mesh.isMesh || !mesh.material.isMeshStandardMaterial) continue;
    const key = mesh.geometry.uuid + mesh.material.uuid;
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(mesh);
  }
  for (const meshes of groups.values()) {
    if (meshes.length < 2) continue;
    const batch = new T.InstancedMesh(meshes[0].geometry, meshes[0].material, meshes.length);
    meshes.forEach((mesh, i) => {
      mesh.updateMatrix();
      batch.setMatrixAt(i, mesh.matrix);
      root.remove(mesh);
    });
    batch.computeBoundingSphere();
    root.add(batch);
  }
}

function lamp(root, x, z, side) {
  const top = 5.85;
  box(root, steel, .13, top, .13, x, top / 2, z);
  box(root, steel, 1.53, .10, .12, x - side * .65, top, z);
  box(root, black, .61, .095, .29, x - side * 1.41, top, z);
  box(root, lampLit, .57, .034, .25, x - side * 1.41, top - .052, z);
  const lampGlow = glow(root, 0xffc28d, 2.6, x - side * 1.41, top - .09, z, .47);
  reflectionMaterial.map = lampGlow.material.map;
  const reflection = new T.Mesh(reflectionGeometry, reflectionMaterial);
  reflection.rotation.x = -Math.PI / 2;
  reflection.position.set(x - side * 1.7, .014, z + .3);
  root.add(reflection);
}

function panelBlock(root, side, z, storyCount) {
  const x = side * (11.8 + random() * 3);
  const height = storyCount * 2.18;
  const material = wallColors[Math.floor(random() * wallColors.length)];
  box(root, material, 5.9, height, 13.5, x, height / 2, z);
  box(root, black, 6.04, .24, 13.8, x, height+.07, z);
  const front = x - side * 2.98;
  for (let floor = 0; floor < storyCount; floor++) {
    const y = 1.32 + floor * 2.18;
    box(root, concrete, .038, .044, 13.4, front, y + .84, z);
    for (let wd = 0; wd < 5; wd++) {
      const wz = z - 5.1 + wd * 2.55;
      box(root, darkWindow, .054, .94, 1.57, front, y, wz);
      const lit = random() < .32;
      box(root, lit ? litWindow[Math.floor(random() * 2)] : darkWindow, .065, .76, 1.34, front - side * .032, y, wz);
      box(root, material, .083, .79, .054, front - side * .061, y, wz + .19);
    }
  }
}

function tree(root, x, z) {
  const height = 3.4 + random() * 3;
  box(root, ties, .17, height, .16, x, height / 2, z);
  const greenery = surface(0x303d35, .97);
  for (let i = 0; i < 5; i++) {
    const crown = new T.Mesh(crownGeometry, greenery);
    crown.scale.set(.84 + random() * .52, .69 + random() * .23, .95 + random() * .41);
    crown.position.set(x + (random() - .5) * 1.8, height - i * .30, z + (random() - .5) * 1.7);
    crown.rotation.set(.37 + random(), random() * 3, .38);
    root.add(crown);
  }
}

function roadSection(root, roadMaterial, mode, index) {
  const y = -.035;
  const plane = new T.Mesh(new T.PlaneGeometry(14.5, segmentLength), roadMaterial);
  plane.rotation.x = -Math.PI / 2;
  plane.position.set(0, y, 0);
  root.add(plane);
  for (const side of [-1, 1]) {
    box(root, pavement, 2.45, .11, segmentLength, side * 7.65, 0, 0);
    box(root, concrete, .19, .145, segmentLength, side * 6.55, .013, 0);
    box(root, island, 23, .052, segmentLength, side * 19.9, -.06, 0);
    box(root, paint, .095, .006, segmentLength, side * 6.14, -.024, 0);
    lamp(root, side * 6.99, side * 8, side);
    if (mode === 'bike' && (index + (side + 1) / 2) % 3 !== 0) {
      for (let i = 0; i < 3; i++) tree(root, side * (9.35 + random() * 3), -12 + i * 11);
      box(root, steel, .065, .12, segmentLength, side * 8.44, .68, 0);
      for (let i = 0; i < 9; i++) box(root, steel, .10, .71, .10, side * 8.44, .35, -16 + i * 4);
    } else {
      panelBlock(root, side, -5, 3 + Math.floor(random() * 4));
      panelBlock(root, side, 11, 2 + Math.floor(random() * 5));
      tree(root, side * 9.35, -15.5);
    }
  }
  for (let i = 0; i < 6; i++) box(root, paint, .10, .005, 2.63, -3.1, -.029, -15 + i * 6);
  if (index % 3 === 1) {
    const shelter = group(root, -7.88, 0, 2);
    box(shelter, steel, .15, .12, 5, 0, 2.61, 0);
    box(shelter, steel, 1.54, .12, 4.9, 0, 2.63, 0);
    for (const z of [-2.1, 2.1]) box(shelter, steel, .1, 2.61, .1, 0, 1.30, z);
    box(shelter, darkWindow, .05, 2.27, 4.34, -.6, 1.19, 0);
    box(shelter, pavement, .54, .11, 2.4, -.30, .58, 0);
    sign(shelter, 'ОСТАНОВКА', '', .97, .35, .12, 2.91, 2.39, { background: '#2b4260' });
  }
}

function railwaySection(root, index) {
  box(root, island, 62, .18, segmentLength, 0, -.111, 0);
  const gravel = surface(0x505350, .96);
  for (const track of [0, -4.25, 4.25]) {
    box(root, gravel, 2.95, .18, segmentLength, track, .04, 0);
    for (const side of [-1, 1]) {
      box(root, trackSteel, .078, .14, segmentLength, track + side * .87, .31, 0);
      ballastedEdge(root, track + side * 1.33);
    }
    for (let i = 0; i < 48; i++) box(root, ties, 2.40, .12, .17, track, .17, -17.63 + i * .75);
  }
  for (const x of [-5.43, 5.43]) {
    box(root, steel, .14, 7.8, .14, x, 3.91, -13.6);
    for (let n = 0; n < 8; n++) box(root, steel, .25, .085, .27, x, .67 + n * .84, -13.6);
  }
  box(root, steel, 11.1, .099, .099, 0, 7.81, -13.6);
  box(root, black, .025, .04, segmentLength, 0, 6.13, 0);
  box(root, black, .025, .04, segmentLength, 0, 6.83, 0);
  for (const side of [-1, 1]) {
    if (index % 4 < 2 && side === -1) {
      box(root, concrete, 4.5, .82, segmentLength, -8.7, .40, 0);
      box(root, paint, .21, .018, segmentLength, -6.73, .821, 0);
      lamp(root, -8.2, 4, side);
      const stationSign = sign(root, 'ПРИГОРОДНАЯ', 'ПЛАТФОРМА 2', 2.86, .59, -8.2, 2.42, 1, { background: '#2d4253' });
      stationSign.rotation.y = Math.PI / 2;
      continue;
    }
    for (let i = 0; i < 4; i++) tree(root, side * (9.4 + random() * 3), i * 8 - 13.5);
    if (index % 2 === 0) panelBlock(root, side, -2, 4);
  }
}

function ballastedEdge(root, x) {
  for (let i = 0; i < 22; i++) {
    const stone = box(root, concrete, .12 + random() * .13, .04, .17 + random() * .15, x + (random() - .5) * .24, .148, random() * segmentLength - segmentLength / 2);
    stone.rotation.y = random() * Math.PI;
  }
}

function precinct(root) {
  const building = group(root, 0, 0, -8.0);
  const brick = surface(0x8e8379, .92);
  box(building, brick, 11, 5.1, 4.5, 0, 2.55, 0);
  box(building, surface(0x3e4d59), 4.6, .35, 1.89, 0, 3.59, 2.78);
  box(building, darkWindow, 1.62, 2.57, .1, 0, 1.4, 2.27);
  box(building, steel, .036, 2.30, .1, 0, 1.42, 2.39);
  sign(building, 'ПОЛИЦИЯ', 'ДЕЖУРНАЯ ЧАСТЬ', 3.02, .59, 0, 4.31, 2.28, { background: '#243c5d' });
  for (const side of [-1, 1]) {
    box(building, litWindow[0], 1.52, .94, .08, side * 3.45, 2.14, 2.28);
    box(building, steel, .047, .94, .10, side * 3.45, 2.14, 2.33);
    box(building, lampLit, .075, .32, .12, side * 1.4, 2.72, 2.34);
    glow(building, 0xffdaae, 1.88, side * 1.4, 2.72, 2.42, .69);
  }
  for (let i = 0; i < 3; i++) box(building, pavement, 2.83, .11, 1.34 - i * .34, 0, .055 + i * .11, 2.76 - i * .15);
  box(root, pavement, 41, .15, 23, 0, -.08, -6);
  police(root, 4.1, -3.85, -.6);
  return building;
}

function makeLines(capacity) {
  const data = new Float32Array(capacity * 6);
  const geometry = new T.BufferGeometry();
  geometry.setAttribute('position', new T.BufferAttribute(data, 3).setUsage(T.DynamicDrawUsage));
  geometry.setDrawRange(0, 0);
  return { data, geometry };
}

class Sparks {
  constructor(scene) {
    this.parts = [];
    this.arcs = [];
    this.sparks = makeLines(240);
    this.lightning = makeLines(84);
    for (const [line, color, opacity] of [[this.sparks, 0xffc379, 1], [this.lightning, 0xc6f3ff, .94]]) {
      const object = new T.LineSegments(line.geometry, new T.LineBasicMaterial({
        color, transparent: true, opacity, blending: T.AdditiveBlending, depthWrite: false, toneMapped: false,
      }));
      object.frustumCulled = false;
      scene.add(object);
    }
    this.light = new T.PointLight(0x99dbff, 0, 9, 1.6);
    scene.add(this.light);
    this.flare = glow(scene, 0x97deff, 2.0, 0, 0, 0, 0);
  }

  burst(height, big) {
    const source = v((random() - .5) * .46, height, -3.2);
    this.light.position.copy(source);
    this.flare.position.copy(source);
    this.light.intensity = big ? 34 : 19;
    this.flare.material.opacity = big ? 1 : .79;
    this.flare.scale.setScalar(big ? 3.7 : 2);
    for (let i = 0; i < (big ? 65 : 28); i++) {
      this.parts.push({
        point: source.clone(),
        speed: v((random() - .5) * (big ? 17 : 10), (random() - .17) * 6, (random() - .72) * 9),
        life: .19 + random() * (big ? .61 : .39),
      });
    }
    this.arcs.push({ source, life: big ? .23 : .12, big, phase: random() * 14 });
  }

  tick(dt) {
    let count = 0;
    this.parts = this.parts.filter(particle => (particle.life -= dt) > 0).slice(-240);
    for (const { point, speed } of this.parts) {
      this.sparks.data.set([point.x, point.y, point.z, point.x - speed.x * .046, point.y - speed.y * .046, point.z - speed.z * .046], count++ * 6);
      point.addScaledVector(speed, dt);
      speed.y -= dt * 13;
    }
    this.sparks.geometry.setDrawRange(0, count * 2);
    this.sparks.geometry.attributes.position.needsUpdate = true;
    this.arcs = this.arcs.filter(arc => (arc.life -= dt) > 0).slice(-4);
    count = 0;
    for (const { source, big, phase, life } of this.arcs) {
      const strands = big ? 3 : 1;
      for (let strand = 0; strand < strands; strand++) {
        let last = source;
        const x = (strand - 1) * 1.32;
        for (let part = 1; part <= 7; part++) {
          const pos = part / 7;
          const jitter = part === 7 ? 0 : Math.sin(pos * 100 + phase + life * 32) * .14;
          const next = v(source.x + x * pos + jitter, mix(source.y, 6.12, pos), source.z + jitter * 1.4 + (strand - 1) * pos * .58);
          this.lightning.data.set([last.x, last.y, last.z, next.x, next.y, next.z], count++ * 6);
          last = next;
        }
      }
    }
    this.lightning.geometry.setDrawRange(0, count * 2);
    this.lightning.geometry.attributes.position.needsUpdate = true;
    this.light.intensity *= Math.exp(-dt * 9);
    this.flare.material.opacity *= Math.exp(-dt * 12);
  }
}

export class World {
  constructor(host) {
    this.renderer = new T.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    this.renderer.setDrawingBufferSize(renderWidth, renderHeight, 1);
    this.renderer.toneMapping = T.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.23;
    host.append(this.renderer.domElement);
    this.camera = new T.PerspectiveCamera(65, renderWidth / renderHeight, .06, 205);
    this.roadMaterial = asphalt();
  }

  start(mode) {
    this.dispose();
    this.mode = mode;
    this.scene = new T.Scene();
    const sky = skyColors[mode];
    this.scene.background = new T.Color(sky);
    this.scene.fog = new T.FogExp2(sky, mode === 'train' ? .016 : .020);
    this.scene.add(new T.HemisphereLight(0xaac0d7, 0x67574e, 1.83));
    const moon = new T.DirectionalLight(0xadc4d7, 1.14);
    moon.position.set(-13, 24, 14);
    this.scene.add(moon);
    const sodium = new T.DirectionalLight(0xffba74, .66);
    sodium.position.set(11, 6, -29);
    this.scene.add(sodium);
    this.street = group(this.scene);
    this.chunks = Array.from({ length: 8 }, (_, index) => {
      const piece = group(this.street, 0, 0, 18 - index * segmentLength);
      if (mode === 'train') railwaySection(piece, index);
      else roadSection(piece, this.roadMaterial, mode, index);
      batchRigidMeshes(piece);
      return piece;
    });
    this.distance = 0;
    this.speed = 0;
    this.steer = 0;
    this.sway = 0;
    this.wheelie = 0;
    this.lean = 0;
    this.aim = [0, 0];
    this.pantHeight = 1.34;
    this.pantGoal = 1.34;
    this.pumpCooldown = 0;
    this.nextArc = 0;
    this.drinkTime = -1;
    this.camera.rotation.set(0, 0, 0);
    this.scene.add(this.camera);
    this.arms = hands(this.camera, mode === 'train' ? 0x404c57 : 0x4f4b39);
    this.drinkCan = mode === 'bike' ? can(this.camera) : null;
    this.bus = mode === 'bus' ? bus(this.scene) : null;
    this.train = mode === 'train' ? train(this.scene) : null;
    this.bike = mode === 'bike' ? pitbike(this.scene) : null;
    this.sparks = mode === 'train' ? new Sparks(this.scene) : null;
    this.crash = mode === 'train' ? null : police(this.scene, -3.5, 5);
    this.policeLight = this.crash ? new T.PointLight(0x3371ff, 0, 15, 1.6) : null;
    if (this.policeLight) this.scene.add(this.policeLight);
    this.officers = mode === 'train' ? [] : [officer(this.scene, -2, -3), officer(this.scene, -.65, -4.4)];
    for (const cop of this.officers) cop.visible = false;
    this.van = mode === 'bus' ? vanInterior(this.scene) : null;
    this.station = mode === 'bus' ? group(this.scene, 0, 0, 0) : null;
    if (this.van) {
      this.van.visible = this.station.visible = false;
      precinct(this.station);
    }
    for (const root of [this.bus, this.bike?.root, this.bike?.handlebars, this.crash?.root, ...this.officers, this.arms.left, this.arms.right]) {
      if (root) batchRigidMeshes(root);
    }
    this.train?.cars.forEach(batchRigidMeshes);
    this.createRain();
    this.update('intro', 0, 0, 0);
  }

  createRain() {
    this.rain = makeLines(185);
    this.rainPoints = Array.from({ length: 185 }, () => v((random() - .5) * 26, random() * 11, random() * -43 + 4));
    const rainModel = new T.LineSegments(this.rain.geometry, new T.LineBasicMaterial({
      color: 0xa2bdc7, transparent: true, opacity: .21, depthWrite: false, toneMapped: false,
    }));
    rainModel.frustumCulled = false;
    this.street.add(rainModel);
  }

  tickRain(dt, cameraY) {
    this.rainPoints.forEach((point, index) => {
      point.y -= dt * (10 + index % 8);
      point.z += dt * this.speed * .34;
      if (point.y < -1) point.y = 10.5 + random() * 3;
      if (point.z > 6) point.z = -42 - random() * 5;
      const y = point.y + cameraY * .30;
      const start = index * 6;
      const data = this.rain.data;
      data[start] = point.x;
      data[start + 1] = y;
      data[start + 2] = point.z;
      data[start + 3] = point.x - .10;
      data[start + 4] = y + .20;
      data[start + 5] = point.z - .09 - this.speed * .011;
    });
    this.rain.geometry.setDrawRange(0, this.rainPoints.length * 2);
    this.rain.geometry.attributes.position.needsUpdate = true;
  }

  poseEye(x, y, z, atX, atY, atZ, roll, look = 0) {
    this.camera.position.set(x, y, z);
    this.camera.lookAt(atX + this.aim[0] * look, atY + this.aim[1] * look, atZ);
    this.camera.rotateZ(roll);
  }

  stepWorld(dt, speed) {
    this.speed = speed;
    this.distance += dt * speed;
    const wrap = segmentLength * this.chunks.length;
    this.chunks.forEach((part, index) => {
      const offset = (this.distance - index * segmentLength) % wrap;
      part.position.z = 18 + (offset > segmentLength ? offset - wrap : offset < segmentLength - wrap ? offset + wrap : offset);
      part.visible = part.position.z > (this.mode === 'train' ? -166 : -141) && part.position.z < 43;
    });
  }

  pump(direction, force = false) {
    if (!this.train || (!force && this.pumpCooldown > 0)) return false;
    this.pantGoal = direction > 0 ? 1.69 : .76;
    this.pumpCooldown = .11;
    this.sparks.burst(4.4 + this.pantHeight, force);
    return true;
  }

  drink() {
    if (!this.bike || this.drinkTime >= 0) return false;
    this.drinkTime = 0;
    return true;
  }

  update(stage, t, dt, activity, steer = 0) {
    this.tickRain(dt, this.camera.position.y);
    if (this.sparks) {
      this.sparks.tick(dt);
      this.pumpCooldown = Math.max(0, this.pumpCooldown - dt);
      this.pantHeight = mix(this.pantHeight, this.pantGoal, Math.min(1, dt * 13));
      this.train.pose(this.pantHeight);
    }
    if (stage === 'intro') this.intro(t, dt);
    if (stage === 'ride') this.ride(t, dt, activity, steer);
    if (stage === 'cut') this.cut(t, dt);
    this.renderer.render(this.scene, this.camera);
  }

  intro(t, dt) {
    this.arms.left.visible = this.arms.right.visible = false;
    if (this.crash) this.crash.root.visible = this.mode === 'bike';
    if (this.mode === 'bus') {
      const p = ease(t / 4.1);
      this.poseEye(mix(-2.2, -.8, p), 1.67 + Math.sin(t * 11) * .021, mix(6.7, 2.95, p), -.15, 1.93, -.4, -.021 * (1 - p));
      this.stepWorld(dt, 1.15);
    } else if (this.mode === 'train') {
      const p = ease(t / 4.1);
      this.poseEye(mix(-4.65, -.55, p), mix(1.7, 4.92, p), mix(4.74, 1.72, p), -.42, mix(2.9, 5.13, p), -4.2, .07 * (1 - p));
      this.stepWorld(dt, 1.92);
    } else {
      const p = ease(t / 4.2);
      this.drinkCan.visible = false;
      this.crash.root.position.set(mix(-4.75, -2.48, p), 0, mix(-19, -5.3, p));
      this.crash.root.rotation.y = Math.PI - .28;
      this.beacons(t);
      this.poseEye(mix(.96, .31, p), 1.66, mix(3.3, 1.19, p), mix(-1.5, 0, p), mix(1.56, 1.04, p), 0, .025);
      this.stepWorld(dt, 0);
    }
  }

  ride(t, dt, activity, steer) {
    const boarding = (1 - ease(t / .73)) * Math.max(0, 1 - this.boardFrom / 4.3);
    const bump = Math.sin(t * 9.1) * .016 + Math.sin(t * 18.7) * .012;
    const shake = .021 + .042 * activity;
    this.arms.left.visible = this.arms.right.visible = true;
    if (this.mode === 'bus') {
      this.crash.root.visible = false;
      const side = Math.sin(t * 1.34) * .37 + Math.sin(t * 6) * shake;
      this.stepWorld(dt, 12.5 + t * .077);
      this.poseEye(side - boarding * 1.5, 1.68 + bump, 1.79 + boarding * 3.8, side * .48, 1.93, -.2, -side * .14, .43);
      this.arms.left.position.set(-.38, -.08 + bump, -.67);
      this.arms.right.position.set(.35, -.085 - bump, -.67);
      this.arms.left.rotation.z = -.26;
      this.arms.right.rotation.z = .24;
    } else if (this.mode === 'train') {
      const side = Math.sin(t * 1.95) * .101 + Math.sin(t * 8) * shake;
      this.stepWorld(dt, 19.1 + t * .094);
      this.poseEye(side - 3.9 * boarding, 5.43 + bump - boarding * 3.73, -.66 + 4.6 * boarding, 0, 5.37, -4.9, side * .17, .50);
      const armY = (this.pantHeight - 1.2) * .22;
      this.arms.left.position.set(-.26, -.12 + armY + bump, -.62);
      this.arms.right.position.set(.24, -.12 + armY, -.63);
      this.arms.left.rotation.z = -.54;
      this.arms.right.rotation.z = .51;
    } else {
      this.steer = mix(this.steer, steer, Math.min(1, dt * 7));
      this.sway = clamp(this.sway + this.steer * dt * 1.8, -2.45, 2.45);
      this.stepWorld(dt, 15.9 + t * .13);
      const rocking = Math.sin(t * (2.7 + activity * .8)) * (.043 + activity * .19);
      this.wheelie = ease((t - .19) / .86) * (.44 + activity * .18 + rocking);
      this.lean = -this.steer * .105 + Math.sin(t * 3.8) * (.027 + activity * .17);
      this.bikePose(this.wheelie, this.lean, this.sway, bump * .63, 0);
      this.bike.handlebars.rotation.y = -this.steer * .13;
      this.crash.root.visible = t < 5.2;
      this.crash.root.position.set(-2.48, 0, -5.3 + t * 9);
      if (this.crash.root.visible) this.beacons(t);
      else this.policeLight.intensity = 0;
      const drink = this.drinkTime < 0 ? 0 : ease(this.drinkTime / .35) * ease((1.57 - this.drinkTime) / .34);
      if (this.drinkTime >= 0 && (this.drinkTime += dt) >= 1.57) this.drinkTime = -1;
      const pitch = Math.sin(t * 2.2) * .027 + bump;
      const eyeY = 1.84 + this.wheelie * .29 + pitch;
      this.poseEye(this.sway + .74 * boarding, eyeY + drink * .03, .37 + this.wheelie * .57 + 2.2 * boarding, this.sway + this.steer * 1.85, 1.27 + this.wheelie * 1.49 + pitch + drink * .16, -8, this.lean + bump, .46);
      this.arms.left.position.set(-.27, -.16 + pitch, -.10);
      this.arms.right.position.set(mix(.27, .105, drink), mix(-.16 + pitch, -.185, drink), mix(-.10, -.16, drink));
      this.arms.right.rotation.z = -.20 * drink;
      this.drinkCan.visible = drink > .01;
      const tilt = drink * ease((this.drinkTime - .48) / .32);
      this.drinkCan.position.set(mix(.48, .25, drink), mix(-.63, -.235 + tilt * .093, drink), mix(-.60, -.65 + tilt * .11, drink));
      this.drinkCan.rotation.set(.18 + .67 * tilt, -.18, -.19 * drink);
    }
  }

  bikePose(pitch, lean, x, bump, z) {
    const axleY = .34, axleZ = .82;
    const sine = Math.sin(pitch), cosine = Math.cos(pitch);
    this.bike.root.position.set(x, axleY * (1 - cosine) + axleZ * sine + bump, z + axleZ * (1 - cosine) - axleY * sine);
    this.bike.root.rotation.set(pitch, 0, lean);
  }

  beacons(t) {
    const phase = Math.sin(t * 11);
    this.crash.beacons.forEach((beacon, i) => {
      const pulse = Math.max(.04, i ? -phase : phase) ** 1.9;
      beacon.material.opacity = .085 + pulse * .83;
    });
    const blue = phase >= 0;
    this.crash.beacons[blue ? 0 : 1].getWorldPosition(this.policeLight.position);
    this.policeLight.color.copy(blue ? blueBeacon : redBeacon);
    this.policeLight.intensity = 5 + Math.abs(phase) ** 1.9 * 48;
  }

  cut(t, dt) {
    if (this.drinkCan) this.drinkCan.visible = false;
    if (this.mode === 'train') {
      if (t >= this.nextArc && t < 4.9) {
        this.pump(Math.sin(t * 11) > 0 ? 1 : -1, true);
        this.nextArc = t + .22 + random() * .31;
      }
      this.stepWorld(dt, this.crashSpeed * (1 - .5 * ease(t / 7)));
      const fall = ease((t - .34) / 1.8);
      const spasm = (1 - ease(t / 6)) * Math.sin(t * 32);
      this.poseEye(.59 * fall + spasm * .065, mix(5.43, 4.64, fall) + spasm * .058, mix(-.66, -.36, fall), .48 * fall, mix(5.48, 5.89, fall), -4.9, -.46 * fall + spasm * .081);
      this.arms.left.position.set(-.29, -.15 + spasm * .1, -.53 + fall * .38);
      this.arms.right.position.set(.28, -.17 - spasm * .086, -.55 + fall * .34);
      return;
    }
    if (this.mode === 'bus' && t >= 3.75) {
      this.bus.visible = this.crash.root.visible = false;
      this.policeLight.intensity = 0;
      this.arms.left.visible = this.arms.right.visible = t < 8.5;
      this.officers.forEach(cop => { cop.visible = false; });
      this.van.visible = t < 8.5;
      this.station.visible = t >= 8.5;
      if (t < 8.5) {
        const movement = Math.sin(t * 13) * .013;
        this.stepWorld(dt, 15);
        this.poseEye(.57, 1.17 + movement, 1.0, -.21, 1.28, -3.5, -.029 + movement);
        this.arms.left.position.set(-.20, -.48, .02);
        this.arms.right.position.set(.24, -.48, .02);
        this.arms.left.rotation.z = .16;
        this.arms.right.rotation.z = -.16;
      } else {
        this.street.visible = false;
        const p = ease((t - 8.5) / 2.1);
        this.poseEye(.17, 1.61, mix(1.0, -.37, p), 0, 2.51, -5.7, 0);
      }
      return;
    }
    this.stepWorld(dt, this.crashSpeed * (1 - ease(t / .85)));
    const fall = ease(t / .76);
    const bikeCrash = this.mode === 'bike';
    const x = bikeCrash ? this.sway : 0;
    const z = bikeCrash ? .17 : 1.79;
    const height = bikeCrash ? 1.84 + this.wheelie * .29 : 1.68;
    this.poseEye(x + 1.08 * fall, mix(height, .29, fall), z + fall * 2.06, x - .22 - .95 * fall, mix(1.67, .91, fall), -4, -.83 * fall);
    this.arms.left.visible = this.arms.right.visible = t < 1;
    this.arms.left.position.y = -.13 - .13 * fall;
    this.arms.right.position.y = -.12 - .13 * fall;
    if (this.bus) this.bus.position.z -= dt * (3.4 + this.crashSpeed * .13);
    if (this.bike) {
      this.bikePose(this.wheelie * (1 - fall), mix(this.lean, 1.38, fall), x - fall * .72, -fall * .065, -fall * 3.2);
    }
    this.crash.root.visible = t > .57;
    this.crash.root.position.set(x - 2.28, 0, mix(-15, -3.55, ease((t - .55) / 1.35)));
    this.crash.root.rotation.y = Math.PI - .34;
    this.beacons(t);
    this.officers.forEach((cop, i) => {
      cop.visible = t > 1.47;
      const approach = ease((t - 1.47) / 3.5);
      cop.position.set(x + (i ? -1.73 : -.19) + approach * .48, .05 * Math.sin(t * 10 + i) * (1 - approach), -4.7 - i + approach * 2.92);
      cop.rotation.y = .26;
    });
  }

  dispose() {
    if (!this.scene) return;
    const geometries = new Set([this.rain?.geometry, this.sparks?.sparks.geometry, this.sparks?.lightning.geometry]);
    this.scene.traverse(object => {
      if (object.isInstancedMesh) object.dispose();
      if (object.isSprite || geometries.has(object.geometry) || (object.geometry?.type === 'PlaneGeometry' && object.geometry !== reflectionGeometry)) {
        if (object.geometry && !object.isSprite) object.geometry.dispose();
        if (object.material?.isSpriteMaterial || object.material?.isLineBasicMaterial || object.material?.map?.image?.width === 64) object.material.dispose();
      }
    });
    this.camera.clear();
    this.scene.clear();
    this.scene = null;
  }
}
