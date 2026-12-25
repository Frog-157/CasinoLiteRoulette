import { croupier } from './croupier.js';
const PI = Math.PI,
  TAU = 2 * PI,
  step = TAU / 37,
  mod = x => (x % TAU + TAU) % TAU;
const clamp = x => Math.min(1, Math.max(0, x));
const ease = x => {
  x = clamp(x);
  return x * x * (3 - 2 * x);
};
const size = 1800;

function canvas(px = size) {
  const can = document.createElement('canvas');
  can.width = can.height = px;
  const c = can.getContext('2d');
  c.translate(px / 2, px / 2);
  c.scale(px / 2000, px / 2000);
  return c;
}

function disc(c, r, color, x = 0, y = 0) {
  c.fillStyle = color;
  c.beginPath();
  c.arc(x, y, r, 0, TAU);
  c.fill();
}

function grad(c, a, b, ...colors) {
  const g = c.createRadialGradient(0, 0, a, 0, 0, b);
  colors.forEach((s, i) => g.addColorStop(i / (colors.length - 1), s));
  return g;
}

function ring(c, a, b, paint) {
  c.lineWidth = b - a;
  c.strokeStyle = paint;
  c.beginPath();
  c.arc(0, 0, (a + b) / 2, 0, TAU);
  c.stroke();
}

function band(c, a, b, ...colors) {
  ring(c, a, b, grad(c, a, b, ...colors));
}

function brass(c, a, b) {
  band(c, a, b, '#492508', '#d19742', '#fff6be', '#c38b35', '#704016', '#ffc86d', '#452509');
}

function sector(c, a, b, i, paint, inset = .0012) {
  const s = (i - .5) * step - PI / 2 + inset,
    t = (i + .5) * step - PI / 2 - inset;
  c.beginPath();
  c.arc(0, 0, b, s, t);
  c.arc(0, 0, a, t, s, true);
  c.closePath();
  c.fillStyle = paint;
  c.fill();
}

function wood(c, lo, hi) {
  const n = c.canvas.width,
    data = c.getImageData(0, 0, n, n),
    p = data.data;
  let seed = 647;
  const rand = () => (seed = seed * 16807 % 2147483647) / 2147483647;
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
    const x = (i / n - .5) * 2000,
      y = (j / n - .5) * 2000,
      r = Math.sqrt(x * x + y * y);
    if (r < lo || r > hi) continue;
    const k = (j * n + i) * 4,
      a = Math.atan2(x, -y);
    const offset = 3 * Math.sin(a * 6 + r * .04) + 5 * Math.sin(a * 3 + r * .092) + Math.sin(a * 14 + r * .19);
    const grain = r + offset + 1.25 * Math.sin(r * .02 + 7 * a);
    const g = 5 * Math.sin(grain * 1.65) + 6 * Math.sin(grain * .49) + 7 * Math.sin(grain * .19) + 4 * Math.sin(grain * .88) + 12 * Math.sin(2 * a + .63 + r * .025) + 14 * (rand() - .5) + 3 * Math.cos(21 * a);
    p[k] = 121 + g * 1.5;
    p[k + 1] = 51 + g * .9;
    p[k + 2] = 22 + g * .46;
    p[k + 3] = 255;
  }
  c.putImageData(data, 0, 0);
}

function gilded(c) {
  const g = c.createLinearGradient(-800, -680, 800, 680);
  ['#8b5126', '#fff5c2', '#e1ac52', '#8c4d13', '#ffdb88', '#fff7ce', '#b67523'].forEach((s, i) => g.addColorStop(i / 6, s));
  return g;
}

function makeRim() {
  const c = canvas();
  wood(c, 724, 998);
  band(c, 903, 999, '#281007c9', '#e480282e', '#ffbf7938', '#c4622519', '#11060598', '#1c0906');
  brass(c, 973, 985);
  brass(c, 915, 925);
  ring(c, 949, 952, '#1d080895');
  ring(c, 952, 954, '#ffc58186');
  band(c, 850, 909, '#110505da', '#391510c8', '#170504dd', '#8944268c', '#180600bb');
  brass(c, 899, 910);
  brass(c, 855, 865);
  band(c, 740, 856, '#0d0204da', '#14070896', '#c7672444', '#ffe5b524', '#360e099e');
  ring(c, 817, 820, '#ffdda138');
  ring(c, 775, 777, '#ffdea528');
  brass(c, 739, 750);
  for (let i = 0; i < 8; i++) {
    c.save();
    c.rotate(i * PI / 4 + PI / 8);
    c.translate(0, -802);
    if (i % 2) c.rotate(PI / 2);
    c.shadowColor = '#180604';
    c.shadowBlur = 8;
    c.shadowOffsetY = 6;
    c.beginPath();
    c.moveTo(0, -34);
    c.lineTo(15, 0);
    c.lineTo(0, 34);
    c.lineTo(-15, 0);
    c.closePath();
    c.fillStyle = '#733e17';
    c.fill();
    c.shadowBlur = 0;
    c.shadowOffsetY = 0;
    c.fillStyle = '#ffecb2';
    c.beginPath();
    c.moveTo(0, -34);
    c.lineTo(0, 32);
    c.lineTo(-15, 0);
    c.fill();
    c.fillStyle = '#cf9049';
    c.beginPath();
    c.moveTo(0, -34);
    c.lineTo(0, 0);
    c.lineTo(15, 0);
    c.fill();
    c.restore();
  }
  const glint = c.createConicGradient(0, 0, 0);
  for (const [i, s] of [[0, 0], [.1, .02], [.14, .24], [.165, .04], [.21, .13], [.24, .02], [.49, 0], [.55, .16], [.6, .03], [.63, .23], [.7, .02], [.79, 0], [.91, .14], [1, 0]]) glint.addColorStop(i, 'rgba(255,224,172,' + s + ')');
  ring(c, 752, 992, glint);
  return c.canvas;
}

function makeRotor({
  wheel,
  red
}) {
  const c = canvas();
  disc(c, 745, '#180e0e');
  wood(c, 0, 450);
  const gold = gilded(c);
  for (let i = 0; i < 37; i++) {
    const n = wheel[i],
      color = n === 0 ? ['#048260', '#0aaf6e', '#006239'] : red.includes(n) ? ['#941722', '#df2630', '#a80b18'] : ['#0d0e14', '#252429', '#080910'];
    sector(c, 585, 733, i, grad(c, 585, 733, ...color));
    sector(c, 450, 585, i, grad(c, 450, 585, '#090508', color[0], color[1], color[0], '#130c0a'));
    c.save();
    c.rotate(step * i);
    c.font = 'bold 68px Georgia,serif';
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.shadowColor = '#190708';
    c.shadowOffsetY = 3;
    c.shadowBlur = 3;
    c.fillStyle = '#fff9df';
    c.fillText(n, 0, -658, 88);
    c.shadowBlur = 0;
    c.shadowOffsetY = 0;
    c.rotate(step / 2);
    c.fillStyle = '#ffe1a1';
    c.fillRect(-1.8, -735, 3.6, 155);
    c.fillStyle = '#140909bd';
    c.fillRect(-5, -586, 17, 139);
    c.fillStyle = '#a26c34';
    c.fillRect(-6, -586, 12, 139);
    c.fillStyle = '#fff5bb';
    c.fillRect(-5, -586, 5, 139);
    c.restore();
  }
  brass(c, 727, 742);
  brass(c, 577, 592);
  brass(c, 438, 458);
  band(c, 0, 440, '#150309c7', '#4c100529', '#ee8a3c25', '#db651831', '#1b050576');
  brass(c, 406, 415);
  brass(c, 386, 391);
  ring(c, 358, 361, '#f0bb669c');
  for (let k = 0; k < 72; k++) {
    c.rotate(TAU / 72);
    c.fillStyle = gold;
    if (k % 3) c.fillRect(-1, -380, 2, 10);else {
      c.beginPath();
      c.moveTo(0, -382);
      c.lineTo(5, -370);
      c.lineTo(0, -356);
      c.lineTo(-5, -370);
      c.fill();
    }
  }
  const glint = c.createConicGradient(0, 0, 0);
  for (let i = 0; i <= 12; i++) glint.addColorStop(i / 12, i % 2 ? '#ffbd732a' : '#2e05042a');
  disc(c, 353, glint);
  ring(c, 223, 225, '#ffcc7d8f');
  brass(c, 198, 206);
  disc(c, 200, grad(c, 0, 200, '#000b', '#24040372', '#15050500'), 12, 26);
  brass(c, 118, 147);
  disc(c, 118, '#291a17');
  return c.canvas;
}

function orb(c, x, y, r, brass = false) {
  const g = c.createRadialGradient(x - .3 * r, y - .4 * r, 0, x, y, r);
  const colors = brass ? ['#fffef3', '#fff1b4', '#cf9240', '#653514', '#efb651'] : ['white', '#fffcef', '#f9f2e2', '#d2c9b1', '#887c62'];
  colors.forEach((s, i) => g.addColorStop(i / 4, s));
  c.shadowBlur = 10;
  c.shadowOffsetY = 6;
  c.shadowColor = '#160700bd';
  disc(c, r, g, x, y);
  c.shadowBlur = 0;
  c.shadowOffsetY = 0;
}

function backup(el, rim, rotor) {
  const c = el.getContext('2d', {
    alpha: true
  });
  return ({
    theta,
    bearing,
    distance,
    height
  }) => {
    const w = el.width;
    c.setTransform(w / 2120, 0, 0, w * .924 / 2120, w / 2, w * .462);
    c.clearRect(-1100, -1100, 2200, 2200);
    disc(c, 1001, '#170b08', 0, 32);
    c.drawImage(rim, -1000, -1000, 2000, 2000);
    c.save();
    c.rotate(theta);
    c.drawImage(rotor, -1000, -1000, 2000, 2000);
    c.restore();
    c.save();
    c.translate(0, -60);
    c.rotate(theta + .54);
    orb(c, 0, 12, 100, true);
    for (let i = 0; i < 4; i++) {
      c.rotate(PI / 2);
      c.fillStyle = gilded(c);
      c.fillRect(-16, -232, 32, 235);
      orb(c, 0, -229, 34, true);
    }
    orb(c, 0, 0, 60, true);
    c.restore();
    orb(c, 1000 * distance * Math.sin(bearing), -1000 * distance * Math.cos(bearing) - height * 400, 34);
  };
}

function roomTexture(T) {
  const can = document.createElement('canvas');
  can.width = 512;
  can.height = 256;
  const c = can.getContext('2d'),
    g = c.createLinearGradient(0, 0, 0, 256);
  ['#0e0805', '#ffd995', '#28100a', '#150e0b', '#fff5c9', '#99774c', '#24160e', '#fff6d2', '#736052'].forEach((s, i) => g.addColorStop(i / 8, s));
  c.fillStyle = g;
  c.fillRect(0, 0, 512, 256);
  for (const x of [18, 28, 71, 157, 198, 211, 314, 366, 458]) {
    c.fillStyle = '#fffdf2';
    c.fillRect(x, 94, x % 3 * 13 + 6, 92);
    c.fillStyle = '#120905';
    c.fillRect(x - 17, 78, 8, 103);
  }
  const t = new T.CanvasTexture(can);
  t.mapping = T.EquirectangularReflectionMapping;
  t.colorSpace = T.SRGBColorSpace;
  return t;
}

function scene3d(T, element, rim, rotor, context) {
  const renderer = new T.WebGLRenderer({
    canvas: element,
    context,
    alpha: true,
    antialias: true,
    powerPreference: 'low-power'
  });
  const scene = new T.Scene(),
    cam = new T.OrthographicCamera(-1.06, 1.06, .97944 * 2.3, -.97944, .01, 25);
  cam.position.set(0, -4.17, 10);
  cam.lookAt(0, 0, 0);
  const moving = new T.Group();
  scene.add(moving);
  scene.add(new T.HemisphereLight(0xfff8e8, 0xf4d6cd, 1.73));
  function light(x, y, z, k, col) {
    const l = new T.DirectionalLight(col, k);
    l.position.set(x, y, z);
    scene.add(l);
  }
  light(-4, 5, 7, 1.38, 0xfff5dc);
  light(4, -2, 4, .70, 0xfff9ef);
  const env = roomTexture(T);
  function metal(color, shine = 1) {
    return new T.MeshPhongMaterial({
      color,
      envMap: env,
      reflectivity: shine,
      combine: T.MultiplyOperation,
      specular: 0xffefbc,
      shininess: 42
    });
  }
  const gold = metal(0xffc360, .85),
    silver = metal(0xffebba, .95);
  function texture(pic) {
    const map = new T.CanvasTexture(pic);
    map.colorSpace = T.SRGBColorSpace;
    map.anisotropy = Math.min(4, renderer.capabilities.getMaxAnisotropy());
    return new T.MeshPhongMaterial({
      map,
      shininess: 45,
      specular: 0x382314,
      side: T.DoubleSide
    });
  }
  function add(parent, geometry, material) {
    const m = new T.Mesh(geometry, material);
    parent.add(m);
    return m;
  }
  // Lathed profiles with planar UVs preserve the alignment of the print and raised pockets.
  function turn(parent, profile, material, segments = 148) {
    const verts = [],
      uv = [],
      idx = [];
    for (let i = 0; i <= segments; i++) {
      const a = i * TAU / segments;
      for (let j = 0; j < profile.length; j++) {
        const [r, z] = profile[j],
          x = r * Math.cos(a),
          y = r * Math.sin(a);
        const p = verts.length / 3;
        verts.push(x, y, z);
        uv.push(.5 + .5 * x, .5 + .5 * y);
        if (i && j) {
          const last = p - profile.length;
          idx.push(last - 1, last, p, last - 1, p, p - 1);
        }
      }
    }
    const geo = new T.BufferGeometry();
    geo.setAttribute('position', new T.Float32BufferAttribute(verts, 3));
    geo.setAttribute('uv', new T.Float32BufferAttribute(uv, 2));
    geo.setIndex(idx);
    geo.computeVertexNormals();
    return add(parent, geo, material);
  }
  turn(scene, [[.736, .025], [.75, .01], [.8, .027], [.849, .049], [.856, .071], [.863, .082], [.88, .109], [.895, .116], [.907, .126], [.922, .135], [.951, .144], [.973, .138], [.991, .124], [.997, .092], [.997, -.05]], texture(rim));
  turn(scene, [[.992, .11], [1, .086], [1, -.019], [.989, -.057], [.954, -.084]], new T.MeshPhongMaterial({
    color: 0x341711,
    side: T.DoubleSide
  }));
  turn(moving, [[.001, .094], [.18, .089], [.29, .074], [.381, .045], [.43, .031], [.446, .026], [.456, -.012], [.574, -.012], [.584, .021], [.738, .031], [.742, .018]], texture(rotor));
  function ring3(parent, r, z, d, m = gold) {
    add(parent, new T.TorusGeometry(r, d, 8, 148), m).position.z = z;
  }
  ring3(scene, .983, .134, .006);
  ring3(scene, .909, .128, .006);
  ring3(scene, .857, .076, .005);
  ring3(moving, .735, .031, .006);
  ring3(moving, .585, .023, .006);
  ring3(moving, .448, .023, .01);
  ring3(moving, .41, .037, .004);
  const dividers = new T.InstancedMesh(new T.BoxGeometry(.009, .142, .036), silver, 37);
  const dummy = new T.Object3D();
  for (let i = 0; i < 37; i++) {
    let a = (i + .5) * step;
    dummy.position.set(.516 * Math.sin(a), .516 * Math.cos(a), .007);
    dummy.rotation.z = -a;
    dummy.updateMatrix();
    dividers.setMatrixAt(i, dummy.matrix);
  }
  moving.add(dividers);
  for (let i = 0; i < 8; i++) {
    const a = TAU * i / 8 + PI / 8;
    const d = add(scene, new T.OctahedronGeometry(.016), silver);
    d.position.set(.802 * Math.sin(a), .802 * Math.cos(a), .032);
    d.rotation.z = -a + i % 2 * PI / 2;
    d.scale.y = 2.13;
  }
  turn(moving, [[.001, .26], [.046, .254], [.042, .214], [.06, .184], [.045, .17], [.05, .15], [.085, .141], [.111, .123], [.113, .105], [.139, .097], [.14, .079]], gold, 80);
  ring3(moving, .112, .11, .007, silver);
  ring3(moving, .063, .155, .009);
  function sphere(parent, r, m) {
    return add(parent, new T.SphereGeometry(r, 32, 24), m);
  }
  sphere(moving, .062, gold).position.z = .267;
  ring3(moving, .059, .263, .007, silver);
  for (let i = 0; i < 4; i++) {
    const arm = new T.Group();
    moving.add(arm);
    arm.rotation.z = i * PI / 2 + .55;
    arm.position.z = .217;
    const rod = add(arm, new T.CylinderGeometry(.014, .022, .232, 24), gold);
    rod.position.y = .127;
    for (let y of [.065, .199, .214]) {
      const collar = add(arm, new T.CylinderGeometry(.023, .023, .011, 24), silver);
      collar.position.y = y;
    }
    sphere(arm, .034, gold).position.y = .248;
  }
  const ball = sphere(scene, .034, new T.MeshPhongMaterial({
    color: 0xfffcf0,
    shininess: 90,
    specular: 0xffffff
  }));
  const shadow = add(scene, new T.CircleGeometry(.039, 32), new T.MeshBasicMaterial({
    color: 0x080204,
    opacity: .56,
    transparent: true
  }));
  let width = 0,
    moveHand = null;
  croupier(T, scene, renderer, cam, gold).then(fn => {
    moveHand = fn;
  }).catch(() => {});
  const draw = ({
    theta,
    bearing,
    distance,
    height,
    hand
  }, px) => {
    moveHand?.(hand);
    shadow.visible = height < .12;
    if (width !== px) {
      width = px;
      renderer.setSize(px, Math.round(px * .924 * 1.65), false);
    }
    moving.rotation.z = -theta;
    ball.position.set(Math.sin(bearing) * distance, Math.cos(bearing) * distance, height);
    shadow.position.set(ball.position.x + .009, ball.position.y - .01, Math.max(-.006, height - .029));
    renderer.render(scene, cam);
  };
  draw.hasHand = () => !!moveHand;
  return draw;
}

export function createWheel(config, flat, gl) {
  const rim = makeRim(),
    rotor = makeRotor(config);
  const draw2 = backup(flat, rim, rotor);
  let render = null,
    px = 0,
    quality = 'auto',
    lost = false;
  const state = {
    theta: -.08,
    bearing: .94,
    distance: .839,
    height: .08
  };
  const redraw = () => {
    if (!px) return;
    if (render && quality !== 'lite' && !lost) {
      render(state, px);
      gl.hidden = false;
      flat.hidden = true;
    } else {
      flat.hidden = false;
      gl.hidden = true;
      draw2(state);
    }
  };
  function resize() {
    const w = Math.min(quality === 'full' ? 2100 : 1550, Math.round(flat.parentElement.clientWidth * Math.min(2.4, Math.max(1.5, devicePixelRatio))));
    if (!w) return;
    px = w;
    flat.width = w;
    flat.height = Math.round(w * .924);
    redraw();
  }
  gl.addEventListener('webglcontextlost', e => {
    e.preventDefault();
    lost = true;
    redraw();
  });
  gl.addEventListener('webglcontextrestored', () => {
    lost = false;
    redraw();
  });
  new ResizeObserver(resize).observe(flat.parentElement);
  resize();
  import('./vendor/three.module.min.js').then(T => {
    const context = gl.getContext('webgl2', {
      alpha: true,
      antialias: true,
      powerPreference: 'low-power'
    });
    if (context) {
      render = scene3d(T, gl, rim, rotor, context);
      redraw();
    }
  }).catch(() => {
    render = null;
    redraw();
  });
  function pose(n) {
    if (n == null) Object.assign(state, {
      theta: -.08,
      bearing: .94,
      distance: .839,
      height: .08
    });else {
      const k = config.wheel.indexOf(n);
      state.theta = mod(2.42 - k * step);
      Object.assign(state, {
        bearing: 2.42,
        distance: .514,
        height: .024
      });
    }
    redraw();
  }
  async function spin(n, reduced = false) {
    const target = config.wheel.indexOf(n) * step;
    const from = state.theta,
      at = 2.02 + Math.random() * 2.01;
    const total = TAU * 2 + mod(at - target - from);
    const showHand = !reduced && quality !== 'lite' && !lost && render?.hasHand();
    const origin = {
      bearing: state.bearing,
      r: state.distance,
      z: state.height
    };
    const launch = showHand ? .57 : state.bearing;
    const relative = TAU * 6 + mod(launch - from - target);
    const radius = showHand ? .837 : state.distance,
      begin = performance.now();
    const pickup = showHand ? 980 : 0;
    // The fingers close around the last ball, carry it over the spindle, then flick tangentially.
    function reach(elapsed) {
      const approach = ease(elapsed / 390),
        lift = ease((elapsed - 390) / 590);
      const grip = ease((elapsed - 300) / 185) * (1 - ease((elapsed - 865) / 175));
      const arc = Math.sin(lift * PI);
      const startX = origin.r * Math.sin(origin.bearing),
        startY = origin.r * Math.cos(origin.bearing);
      const x = startX + (Math.sin(launch) * radius - startX) * lift + .118 * arc;
      const y = startY + (Math.cos(launch) * radius - startY) * lift;
      const z = origin.z + (.08 - origin.z) * lift + (origin.r < .7 ? .426 : .119) * arc;
      state.distance = Math.hypot(x, y);
      state.bearing = Math.atan2(x, y);
      state.height = z;
      state.hand = {
        x,
        y: y * approach + (1 - approach) * 2.6,
        z: z + .37 * (1 - approach),
        grip,
        turn: -.12 + .23 * lift
      };
      redraw();
    }
    await new Promise(resolve => {
      function frame(now) {
        const elapsed = now - begin - pickup;
        if (elapsed < 0) {
          reach(elapsed + pickup);
          requestAnimationFrame(frame);
          return;
        }
        const t = clamp(elapsed / (reduced ? 320 : showHand ? 4640 : 5300));
        const lift = ease(elapsed / 470);
        state.hand = showHand && lift < 1 ? {
          x: Math.sin(launch) * radius - .31 * ease(elapsed / 280),
          y: Math.cos(launch) * radius + lift * 1.75,
          z: .08 + lift * .33,
          grip: 0,
          turn: .11 - .3 * lift
        } : null;
        if (!reduced || t === 1) {
          const a = ease((t - .55) / .32);
          const bounce = clamp((t - .71) / .235),
            hop = Math.abs(Math.sin(bounce * PI * 3.4)) * (1 - bounce);
          state.theta = from + total * (1 - (1 - t) ** 1.94);
          state.bearing = state.theta + target + relative * (1 - clamp(t / .915)) ** 1.7 + hop * .079 * Math.cos(bounce * PI * 3);
          state.distance = radius + (.837 - radius) * ease(t / .088) - .323 * a + .061 * hop * Math.cos(19 * bounce);
          state.height = .024 + .056 * ease((state.distance - .52) / .314) + .066 * hop + .039 * Math.sin(PI * a);
          redraw();
        }
        if (t < 1) requestAnimationFrame(frame);else {
          state.theta = mod(state.theta);
          state.bearing = mod(state.bearing);
          resolve();
        }
      }
      requestAnimationFrame(frame);
    });
  }
  return {
    pose,
    spin,
    quality: q => {
      quality = q;
      resize();
    }
  };
}
