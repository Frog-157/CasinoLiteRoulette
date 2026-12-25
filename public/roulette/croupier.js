// The glove asset has two poses. The arm and the reach are specific to this wheel.
export async function croupier(T, scene, renderer, cam, brass) {
  const res = await fetch(new URL('./glove.bin', import.meta.url));
  if (!res.ok) return;
  const data = await res.arrayBuffer(),
    [n, count] = new Uint32Array(data, 0, 2);
  if (!n || n > 65535 || count % 3 || 8 + n * 14 + count * 2 !== data.byteLength) return;
  const points = new Int16Array(data, 8, n * 7),
    index = new T.BufferAttribute(new Uint16Array(data, 8 + n * 14, count), 1);
  const color = new Float32Array(3 * n);
  function surface(grip) {
    const positions = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) {
      const offset = i * 7;
      for (let j = 0; j < 3; j++) {
        positions[3 * i + j] = (points[offset + j] + grip * points[offset + 3 + j]) / 16384;
        color[3 * i + j] = points[offset + 6] / 26000;
      }
    }
    const geometry = new T.BufferGeometry();
    geometry.setIndex(index);
    geometry.setAttribute('position', new T.BufferAttribute(positions, 3));
    geometry.computeVertexNormals();
    return geometry;
  }
  const geo = surface(0),
    alternate = surface(1);
  // Stream just the moving vertices to support GPUs with small floating-point texture limits.
  const streams = ['position', 'normal'].map(key => {
    const output = geo.attributes[key].setUsage(T.DynamicDrawUsage);
    return {
      output,
      open: output.array.slice(),
      closed: alternate.attributes[key].array
    };
  });
  let previousGrip = 0;
  geo.setAttribute('color', new T.BufferAttribute(color, 3));
  const glove = new T.Mesh(geo, new T.MeshStandardMaterial({
    color: 0xdbd9d2,
    roughness: .91,
    vertexColors: true
  }));
  const arm = new T.Group();
  arm.add(glove);
  const wool = new T.MeshStandardMaterial({
    color: 0x16202d,
    roughness: .96
  });
  const cuff = new T.MeshStandardMaterial({
    color: 0xe4e4dd,
    roughness: .78
  });
  const piping = new T.MeshStandardMaterial({
    color: 0xacafa6
  });
  function band(a, b, r1, r2, material) {
    const m = new T.Mesh(new T.CylinderGeometry(r2, r1, b - a, 48), material);
    m.position.set(0, (a + b) / 2, .214);
    m.scale.z = .62;
    arm.add(m);
  }
  band(1.47, 1.79, .302, .333, cuff);
  band(1.49, 1.505, .309, .309, piping);
  band(1.53, 1.539, .312, .313, piping);
  band(1.677, 1.708, .349, .367, wool);
  band(1.705, 2.4, .367, .418, wool);
  band(2.395, 10, .418, .61, wool);
  const stud = new T.Mesh(new T.CylinderGeometry(.056, .061, .032, 24), brass);
  stud.rotation.x = Math.PI / 2;
  stud.position.set(.115, 1.605, .398);
  arm.add(stud);
  const ink = new T.Mesh(new T.SphereGeometry(.039, 20, 12), wool);
  ink.scale.z = .62;
  ink.position.set(.115, 1.605, .417);
  arm.add(ink);
  arm.scale.setScalar(.34);
  const drop = document.createElement('canvas');
  drop.width = 256;
  drop.height = 512;
  const ctx = drop.getContext('2d'),
    mask = document.createElement('canvas');
  mask.width = 256;
  mask.height = 512;
  const m = mask.getContext('2d');
  const rest = streams[0].open;
  for (let i = 0; i < n; i++) m.fillRect(127 + rest[i * 3] * 128, 427 - rest[i * 3 + 1] * 128, 3, 3);
  m.beginPath();
  m.moveTo(90, 240);
  m.lineTo(166, 240);
  m.lineTo(190, 0);
  m.lineTo(66, 0);
  m.fill();
  ctx.filter = 'blur(9px)';
  ctx.drawImage(mask, 0, 0);
  const sh = new T.Mesh(new T.PlaneGeometry(2, 4), new T.MeshBasicMaterial({
    map: new T.CanvasTexture(drop),
    transparent: true,
    depthWrite: false,
    opacity: .36
  }));
  sh.position.set(.045, 1.31, -.014);
  arm.add(sh);
  renderer.compile(arm, cam, scene);
  arm.visible = false;
  scene.add(arm);
  const pinch = new T.Vector3();
  return pose => {
    arm.visible = Boolean(pose);
    if (!pose) return;
    const {
      x,
      y,
      z,
      grip,
      turn
    } = pose;
    arm.rotation.set(.20 + .27 * grip, .10 - .13 * grip, .25 * x + turn, 'ZXY');
    pinch.set(-.36, .18, .06).multiplyScalar(.34).applyEuler(arm.rotation);
    arm.position.set(x, y, z + .032).sub(pinch);
    sh.material.opacity = .42 * Math.max(.15, 1 - z * 1.85);
    if (previousGrip !== grip) {
      for (const {
        output,
        open,
        closed
      } of streams) {
        const dest = output.array;
        for (let i = 0; i < dest.length; i++) dest[i] = open[i] + grip * (closed[i] - open[i]);
        output.needsUpdate = true;
      }
      previousGrip = grip;
    }
  };
}
