import * as T from 'three';

const materials = new Map();
const boxes = new Map();
const cylinders = new Map();
const round = new T.SphereGeometry(1, 13, 9);
const unit = new T.BoxGeometry(1, 1, 1);
let seed = 8146;
export function random() {
  seed = (1664525 * seed + 1013904223) >>> 0;
  return seed / 4294967296;
}

export function surface(color, roughness = .78, metalness = .04, glow = 0) {
  const key = [color, roughness, metalness, glow].join('/');
  if (!materials.has(key)) {
    materials.set(key, new T.MeshStandardMaterial({
      color, roughness, metalness, emissive: glow ? color : 0, emissiveIntensity: glow,
    }));
  }
  return materials.get(key);
}

export function box(parent, mat, w, h, d, x = 0, y = 0, z = 0) {
  const model = new T.Mesh(unit, mat);
  model.scale.set(w, h, d);
  model.position.set(x, y, z);
  parent.add(model);
  return model;
}

export function softBox(parent, mat, w, h, d, radius, x, y, z) {
  const key = [w, h, d, radius].join('/');
  if (!boxes.has(key)) {
    const shape = new T.Shape();
    const left = -w / 2;
    const down = -h / 2;
    shape.moveTo(left + radius, down);
    shape.lineTo(left + w - radius, down);
    shape.quadraticCurveTo(left + w, down, left + w, down + radius);
    shape.lineTo(left + w, down + h - radius);
    shape.quadraticCurveTo(left + w, down + h, left + w - radius, down + h);
    shape.lineTo(left + radius, down + h);
    shape.quadraticCurveTo(left, down + h, left, down + h - radius);
    shape.lineTo(left, down + radius);
    shape.quadraticCurveTo(left, down, left + radius, down);
    const geometry = new T.ExtrudeGeometry(shape, { depth: d, bevelEnabled: false, curveSegments: 3 });
    geometry.translate(0, 0, -d / 2);
    boxes.set(key, geometry);
  }
  const model = new T.Mesh(boxes.get(key), mat);
  model.position.set(x, y, z);
  parent.add(model);
  return model;
}

export function sphere(parent, mat, w, h, d, x, y, z) {
  const model = new T.Mesh(round, mat);
  model.scale.set(w, h, d);
  model.position.set(x, y, z);
  parent.add(model);
  return model;
}

export function rod(parent, mat, start, end, radius, sides = 8) {
  if (!cylinders.has(sides)) cylinders.set(sides, new T.CylinderGeometry(1, 1, 1, sides));
  const model = new T.Mesh(cylinders.get(sides), mat);
  moveRod(model, start, end, radius);
  parent.add(model);
  return model;
}

const up = new T.Vector3(0, 1, 0);
const span = new T.Vector3();
export function moveRod(model, start, end, radius) {
  span.subVectors(end, start);
  model.scale.set(radius, span.length(), radius);
  model.position.copy(start).addScaledVector(span, .5);
  model.quaternion.setFromUnitVectors(up, span.normalize());
}

export const v = (x, y, z) => new T.Vector3(x, y, z);
export function group(parent, x = 0, y = 0, z = 0) {
  const model = new T.Group();
  model.position.set(x, y, z);
  parent.add(model);
  return model;
}

const labels = new Map();
export function sign(parent, title, caption, w, h, x, y, z, options = {}) {
  const { foreground = '#f3eacc', background = '#172329', font = 'Arial' } = options;
  const key = [title, caption, foreground, background, font, w, h].join('/');
  if (!labels.has(key)) {
    const canvas = document.createElement('canvas');
    canvas.width = 512;
    canvas.height = Math.min(256, Math.max(64, Math.round(512 * h / w)));
    const ctx = canvas.getContext('2d');
    const height = canvas.height;
    ctx.fillStyle = background;
    ctx.fillRect(0, 0, 512, height);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = foreground;
    ctx.font = `bold ${Math.min(caption ? height * .47 : height * .7, 95)}px ${font}`;
    ctx.fillText(title, 256, caption ? height * .38 : height * .53, 484);
    if (caption) {
      ctx.font = `bold ${height * .22}px ${font}`;
      ctx.fillText(caption, 256, height * .78, 476);
    }
    const map = new T.CanvasTexture(canvas);
    map.colorSpace = T.SRGBColorSpace;
    labels.set(key, new T.MeshBasicMaterial({ map, transparent: background === 'transparent', side: T.DoubleSide }));
  }
  const model = new T.Mesh(new T.PlaneGeometry(w, h), labels.get(key));
  model.position.set(x, y, z);
  parent.add(model);
  return model;
}

let glowTexture;
export function glow(parent, color, size, x, y, z, opacity = .6) {
  if (!glowTexture) {
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = 64;
    const ctx = canvas.getContext('2d');
    const grad = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
    grad.addColorStop(0, 'rgba(255,255,255,1)');
    grad.addColorStop(.14, 'rgba(255,255,255,.62)');
    grad.addColorStop(.42, 'rgba(255,255,255,.19)');
    grad.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 64, 64);
    glowTexture = new T.CanvasTexture(canvas);
  }
  const model = new T.Sprite(new T.SpriteMaterial({
    map: glowTexture, color, opacity, depthWrite: false, blending: T.AdditiveBlending, toneMapped: false,
  }));
  model.scale.setScalar(size);
  model.position.set(x, y, z);
  parent.add(model);
  return model;
}

const rubber = surface(0x15191b);
const steel = surface(0x939fa1, .34, .58);
const chrome = surface(0xadb9c2, .28, .64);
const charcoal = surface(0x282e31, .75);
const glass = surface(0x243b43, .14, .43, .11);
const red = surface(0xff3026, .35, .02, 2.2);
const amber = surface(0xff8e37, .25, .02, 2.2);
const white = surface(0xfaf1d9, .25, .03, 1.7);

function wheel(parent, x, y, z, radius, width) {
  const wheelGroup = group(parent, x, y, z);
  rod(wheelGroup, rubber, v(-width / 2, 0, 0), v(width / 2, 0, 0), radius, 18);
  rod(wheelGroup, steel, v(-width * .53, 0, 0), v(width * .53, 0, 0), radius * .57, 14);
  rod(wheelGroup, charcoal, v(-width * .6, 0, 0), v(width * .6, 0, 0), radius * .2);
  return wheelGroup;
}

export function bus(parent) {
  const vehicle = group(parent);
  const shell = surface(0xb5382d, .44, .23);
  const faded = surface(0xd67c62, .52, .16);
  softBox(vehicle, shell, 2.92, 3.05, 9.3, .24, 0, 1.88, -4.7);
  softBox(vehicle, charcoal, 2.95, .38, 9.4, .11, 0, .56, -4.7);
  softBox(vehicle, rubber, 2.31, 1.29, .09, .12, 0, 2.47, -.004);
  softBox(vehicle, glass, 2.18, 1.16, .08, .10, 0, 2.48, .052);
  box(vehicle, charcoal, 1.39, .031, .028, -.23, 2.07, .107).rotation.z = -.16;
  sign(vehicle, '27', '', .51, .28, .55, 2.83, .11, { foreground: '#ffac50', background: '#28201b', font: 'Consolas' });
  sign(vehicle, 'М 274 ОК', '125', .61, .19, 0, .93, .052, { background: '#ded9ce', foreground: '#222629' });
  sign(vehicle, '2708', '', .38, .14, -.78, 1.88, .04, { background: 'transparent' });
  for (let i = 0; i < 7; i++) box(vehicle, charcoal, .79, .035, .043, .53, 1.67 - i * .06, .016);
  for (const side of [-1, 1]) {
    const x = side * 1.22;
    softBox(vehicle, charcoal, .25, .88, .10, .07, x, 1.18, .035);
    softBox(vehicle, red, .19, .40, .1, .04, x, 1.29, .10);
    softBox(vehicle, amber, .18, .18, .1, .04, x, .95, .102);
    glow(vehicle, 0xff4431, 1.3, x, 1.28, .21, .53);
    for (let i = 0; i < 5; i++) {
      box(vehicle, charcoal, .04, 1.03, 1.63, side * 1.476, 2.45, -1.11 - i * 1.73);
      box(vehicle, glass, .04, .91, 1.49, side * 1.503, 2.46, -1.11 - i * 1.73);
    }
    box(vehicle, faded, .025, .09, 8.86, side * 1.49, 1.83, -4.7);
    wheel(vehicle, side * 1.17, .51, -2.05, .52, .30);
    wheel(vehicle, side * 1.17, .51, -7.52, .52, .30);
  }
  box(vehicle, charcoal, 2.54, .08, .13, 0, 1.1, .082);
  rod(vehicle, steel, v(-1.04, 1.19, .18), v(1.04, 1.19, .18), .039);
  for (const x of [-.95, .95]) rod(vehicle, steel, v(x, 1.19, .02), v(x, 1.19, .18), .041);
  box(vehicle, surface(0x773c2b, .84), 2.53, .05, .17, 0, .565, .05);
  return vehicle;
}

export function train(parent) {
  const root = group(parent);
  const cars = [];
  const siding = surface(0x8c9497, .53, .32);
  const roof = surface(0x596068, .72, .35);
  const vermilion = surface(0xb4312b, .47, .24);
  const lightGray = surface(0xb7bdbe, .60, .24);
  for (let car = -1; car <= 2; car++) {
    const segment = group(root, 0, 0, 3.4 - car * 20.25);
    cars.push(segment);
    softBox(segment, siding, 3.1, 3.54, 19.8, .26, 0, 2.34, -9.56);
    softBox(segment, roof, 3.24, .52, 19.82, .25, 0, 4.12, -9.56);
    box(segment, charcoal, 2.85, .42, 19.2, 0, .69, -9.5);
    for (let seam = 0; seam < 27; seam++) box(segment, steel, 2.79, .016, .039, 0, 4.39, .11 - seam * .73);
    for (const side of [-1, 1]) {
      const x = 1.56 * side;
      box(segment, vermilion, .09, .66, 19.45, x, 2.33, -9.57);
      box(segment, lightGray, .055, .077, 19.55, x, 1.93, -9.57);
      for (let n = 0; n < 7; n++) {
        box(segment, charcoal, .06, .74, 1.85, x + .012 * side, 2.98, -2.7 - n * 2.21);
        box(segment, glass, .06, .63, 1.71, x + .04 * side, 2.98, -2.7 - n * 2.21);
      }
      for (const z of [-.85, -18.2]) {
        box(segment, vermilion, .085, 2.45, 1.47, x, 2.04, z);
        box(segment, glass, .10, .65, .60, x + side * .019, 2.87, z);
        wheel(segment, side * .89, .52, z, .47, .22);
      }
    }
    if (car === 0) {
      sign(segment, 'ЭД4М', 'ЭЛЕКТРОПОЕЗД', .85, .25, .91, 4.407, -1.35, { background: '#3e484c' }).rotation.x = -Math.PI / 2;
    }
    box(segment, vermilion, 2.69, 2.9, .06, 0, 2.55, .361);
    softBox(segment, charcoal, .92, 2.5, .15, .16, 0, 2.37, .427);
    box(segment, glass, .55, .62, .033, 0, 2.84, .515);
    for (const x of [-1.04, 1.04]) sphere(segment, red, .13, .13, .07, x, 1.58, .43);
  }
  const pantograph = group(root, 0, 4.4, -3.2);
  box(pantograph, charcoal, 1.51, .18, 1.65, 0, .04, 0);
  for (const x of [-.62, .62]) for (const z of [-.62, .62]) {
    for (let i = 0; i < 4; i++) sphere(pantograph, surface(0x633f3a, .32, .14), .14, .05, .14, x, .17 + i * .058, z);
  }
  const heads = group(pantograph);
  box(heads, chrome, 1.89, .10, .19);
  box(heads, charcoal, 1.53, .035, .22, 0, .063, 0);
  const arms = Array.from({ length: 8 }, () => rod(pantograph, steel, v(0, 0, 0), v(0, .1, 0), .044));
  const ends = Array.from({ length: 6 }, () => v(0, 0, 0));
  function pose(height) {
    heads.position.y = height;
    for (let side = 0; side < 2; side++) {
      const x = side ? .49 : -.49;
      const spread = .77 - height * .24;
      const [a, b, front, back, top, mid] = ends;
      a.set(x, .31, -.62);
      b.set(x, .31, .62);
      front.set(x, height * .59, -spread);
      back.set(x, height * .59, spread);
      top.set(x, height, 0);
      mid.set(x, height * .36, 0);
      moveRod(arms[side * 4], a, back, .048);
      moveRod(arms[side * 4 + 1], b, front, .048);
      moveRod(arms[side * 4 + 2], front, top, .036);
      moveRod(arms[side * 4 + 3], back, top, .036);
    }
  }
  pose(1.3);
  return { root, cars, pose };
}

export function hands(parent, color) {
  const sleeve = surface(color, .85);
  const cuff = surface(0x262b2c);
  const glove = surface(0x423e38, .91);
  const knuckles = surface(0x55514b, .85);
  const finger = surface(0x4c4940, .84);
  const limbs = [-1, 1].map(side => {
    const arm = group(parent);
    rod(arm, sleeve, v(side * .38, -.51, .11), v(side * .19, -.18, -.35), .128, 12);
    rod(arm, cuff, v(side * .19, -.19, -.33), v(side * .16, -.14, -.43), .112, 12);
    sphere(arm, glove, .113, .09, .119, side * .15, -.125, -.48);
    for (let i = 0; i < 4; i++) {
      sphere(arm, i === 1 ? knuckles : finger, .025, .035, .072, side * .15 + (i - 1.5) * .045, -.07, -.518);
    }
    sphere(arm, glove, .034, .041, .073, side * .057, -.139, -.525);
    return arm;
  });
  return { left: limbs[0], right: limbs[1] };
}

export function pitbike(parent) {
  const root = group(parent);
  const green = surface(0x8ab435, .35, .22);
  const greenDark = surface(0x506923, .57, .18);
  const handlebars = group(root, 0, 1.23, -.42);
  rod(handlebars, steel, v(-.43, .025, .05), v(.43, .025, .05), .022, 12);
  for (const side of [-1, 1]) {
    rod(handlebars, rubber, v(side * .34, .025, .05), v(side * .56, .025, .05), .045, 12);
    rod(handlebars, chrome, v(side * .36, .014, -.015), v(side * .53, -.018, -.09), .012);
    rod(root, steel, v(side * .14, .39, -.78), v(side * .14, 1.24, -.43), .043, 10);
  }
  softBox(root, green, .48, .20, .81, .08, 0, .85, -.71).rotation.x = -.07;
  softBox(root, green, .31, .073, .68, .035, 0, .66, -1.02).rotation.x = -.18;
  softBox(root, greenDark, .48, .28, .55, .08, 0, .87, .1);
  softBox(root, rubber, .34, .10, .68, .035, 0, 1.04, .31);
  softBox(root, green, .40, .26, .08, .045, 0, 1.1, -.62).rotation.x = .27;
  sign(root, '57', '', .22, .12, 0, 1.109, -.561, { background: '#151915', foreground: '#dce6c1' });
  box(handlebars, charcoal, .19, .093, .14, 0, .04, .04);
  const speed = sign(handlebars, 'R', '', .095, .052, 0, .089, .049, { background: '#133125', foreground: '#b2ed99' });
  speed.rotation.x = -Math.PI / 2;
  wheel(root, 0, .345, -.88, .34, .16);
  wheel(root, 0, .34, .82, .34, .17);
  return { root, handlebars };
}

export function can(parent) {
  const root = group(parent);
  const green = surface(0x739c30, .32, .35);
  rod(root, green, v(0, 0, 0), v(0, .247, 0), .067, 22);
  for (const y of [-.005, .25]) rod(root, chrome, v(0, y, 0), v(0, y + .009, 0), .066, 22);
  box(root, charcoal, .036, .005, .021, 0, .262, -.019);
  sign(root, 'ГАЗЯВА', '', .128, .058, 0, .152, .068, { foreground: '#f5efc2', background: '#3b5f25' });
  return root;
}

export function police(parent, x, z, facing = 0) {
  const root = group(parent, x, 0, z);
  root.rotation.y = facing;
  const paint = surface(0xbbc5c6, .41, .26);
  const blue = surface(0x25457a, .47, .21);
  softBox(root, paint, 1.96, 1.08, 4.55, .17, 0, .84, 0);
  softBox(root, paint, 1.88, .96, 2.54, .17, 0, 1.67, .30);
  box(root, glass, 1.62, .55, .065, 0, 1.69, -.994).rotation.x = -.12;
  box(root, glass, 1.58, .59, .05, 0, 1.72, 1.59);
  softBox(root, charcoal, 1.94, .22, 4.6, .05, 0, .47, 0);
  box(root, chrome, .81, .24, .08, 0, .79, -2.303);
  sign(root, 'ПОЛИЦИЯ', '', 1.1, .185, 0, 1.134, -2.282, { background: '#2c4270' }).rotation.y = Math.PI;
  const beacons = [];
  for (const side of [-1, 1]) {
    box(root, blue, .025, .27, 4.2, side, 1.15, 0);
    const plate = sign(root, 'ПОЛИЦИЯ', '', 1.35, .22, side * 1.019, 1.15, -.07, { background: '#233e6d' });
    plate.rotation.y = side * Math.PI / 2;
    for (const z0 of [-.47, .61]) box(root, glass, .031, .53, .87, side * .937, 1.69, z0);
    for (const z0 of [-1.49, 1.49]) wheel(root, side * .84, .37, z0, .36, .25);
    box(root, white, .43, .22, .09, side * .66, .90, -2.308);
    glow(root, 0xffe6c6, 1.25, side * .66, .9, -2.42, .6);
    const color = side < 0 ? 0x4e8dff : 0xff4040;
    box(root, surface(color, .30, .03, 1.2), .44, .113, .31, side * .32, 2.19, .08);
    beacons.push(glow(root, color, 3.3, side * .32, 2.21, .083));
  }
  return { root, beacons };
}

export function officer(parent, x, z) {
  const root = group(parent, x, 0, z);
  const jacket = surface(0x202c3b, .92);
  const uniform = surface(0x303d48, .9);
  const skin = surface(0x847369, .92);
  softBox(root, uniform, .53, .59, .26, .09, 0, 1.29, 0);
  box(root, charcoal, .56, .085, .27, 0, 1.02, 0);
  sphere(root, skin, .122, .16, .115, 0, 1.71, .006);
  sphere(root, jacket, .142, .067, .144, 0, 1.82, .009);
  box(root, jacket, .23, .037, .15, 0, 1.78, .085);
  for (const side of [-1, 1]) {
    rod(root, jacket, v(side * .31, 1.50, 0), v(side * .35, 1.11, .13), .086);
    rod(root, jacket, v(side * .135, 1.04, 0), v(side * .16, .12, side * .09), .105);
    softBox(root, rubber, .24, .15, .36, .04, side * .16, .09, side * .09 + .055);
  }
  rod(root, charcoal, v(.34, 1.09, .11), v(.34, 1.08, .34), .064);
  glow(root, 0xeff4ff, 1.55, .34, 1.08, .37, .54);
  return root;
}

export function vanInterior(parent) {
  const root = group(parent);
  const wall = surface(0x536069, .84);
  const seat = surface(0x363d41, .86);
  const frame = surface(0x242e34, .52, .29);
  box(root, wall, 2.75, .12, 4.6, 0, 0, -.2);
  box(root, wall, 2.75, .12, 4.6, 0, 2.18, -.2);
  box(root, frame, 2.77, 2.21, .1, 0, 1.07, 2.04);
  box(root, wall, 2.76, .92, .09, 0, .46, -2.46);
  box(root, wall, 2.76, .29, .09, 0, 2.02, -2.46);
  for (const side of [-1, 1]) {
    box(root, wall, .13, 2.16, 4.55, side * 1.36, 1.1, -.22);
    softBox(root, seat, .41, .12, 3.38, .04, side * 1.06, .58, -.13);
    box(root, seat, .12, .48, 3.39, side * 1.25, .85, -.13);
    box(root, wall, .41, 1.42, .08, side * 1.2, 1.36, -2.45);
  }
  for (let i = 0; i < 12; i++) rod(root, frame, v(-1.03 + i * .188, .88, -2.39), v(-1.03 + i * .188, 1.91, -2.39), .026);
  rod(root, frame, v(-1.13, 1.38, -2.39), v(1.13, 1.38, -2.39), .028);
  box(root, surface(0xe5bd8b, .5, .1, 1.6), .59, .03, .14, 0, 2.107, -.25);
  glow(root, 0xffc48d, 1.8, 0, 2.03, -.25, .3);
  return root;
}
