import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createWheel } from '../public/roulette/wheel.js';
import { config } from '../server/rules.mjs';

// Watch the rotor and ball coordinates submitted to the canvas renderer. Both
// renderers use the same spin function. No graphics driver is required here.
function recordingCanvas(frame) {
  const gradient = () => ({ addColorStop() {} });
  const canvas = { width: 0, height: 0, parentElement: { clientWidth: 640 } };
  const context = {
    canvas,
    createRadialGradient: gradient, createConicGradient: gradient, createLinearGradient: gradient,
    getImageData() { return { data: new Uint8ClampedArray(canvas.width * canvas.height * 4) }; },
    putImageData() {}, save() {}, restore() {}, scale() {}, translate() {},
    clearRect() {}, fillRect() {}, beginPath() {}, closePath() {}, fillText() {},
    stroke() {}, fill() {}, lineTo() {}, moveTo() {}, drawImage() {},
    setTransform() { frame.rotor = undefined; },
    rotate(angle) { frame.rotor ??= angle; },
    arc(x, y, radius) {
      if (radius === 34) frame.ball = { x, y };
    }
  };
  canvas.getContext = () => context;
  return canvas;
}

test('the wheel lands and restores in the saved pocket for all 37 results', async t => {
  const frame = {};
  const flat = recordingCanvas(frame);
  const gl = { addEventListener() {}, getContext() { return null; } };
  const stubs = {
    document: { createElement: () => recordingCanvas({}) },
    devicePixelRatio: 1,
    ResizeObserver: class { observe() {} },
    requestAnimationFrame: callback => queueMicrotask(() => callback(performance.now() + 10000))
  };
  for (const [key, value] of Object.entries(stubs)) {
    const original = Object.getOwnPropertyDescriptor(globalThis, key);
    Object.defineProperty(globalThis, key, { value, configurable: true });
    t.after(() => original ? Object.defineProperty(globalThis, key, original) : delete globalThis[key]);
  }
  const wheel = createWheel(config, flat, gl);
  wheel.quality('lite');
  function check(number) {
    // Undo the small height offset of the 2D projection and rotate back
    // into wheel coordinates. Read the label at the resulting pocket.
    const { x, y } = frame.ball;
    const angle = Math.atan2(x, -y - 0.024 * 400) - frame.rotor;
    const turns = angle / (2 * Math.PI);
    const index = Math.round((turns - Math.floor(turns)) * 37) % 37;
    assert.equal(config.wheel[index], number);
    assert.ok(Math.abs(Math.hypot(x, y + 0.024 * 400) - 514) < 0.001);
  }
  for (let n = 0; n < 37; n++) {
    await wheel.spin(n);
    check(n);
    await wheel.spin(n, true);
    check(n);
    wheel.pose(n);
    check(n);
  }
});
