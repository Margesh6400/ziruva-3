import * as T from "three";

import { createArc } from "./model";

// The transparent cover is rendered with this pose and a 1:2 viewport.
const coverYaw = 0.54,
  coverPitch = 0.072;
export function mountStudio(canvas: HTMLCanvasElement, onReady: () => void) {
  const renderer = new T.WebGLRenderer({
    canvas,
    alpha: true,
    antialias: true,
  });
  const scene = new T.Scene();
  const camera = new T.OrthographicCamera(-24, 24, 34, -34, 0.1, 200);
  camera.position.z = 100;
  // Large diffusers for a continuous sheen, narrow strips for the nickel.
  const room = new T.Scene();
  room.background = new T.Color(0.085, 0.08, 0.077);
  const softbox = (
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    power: number,
    color: number,
  ) => {
    const screen = new T.Mesh(
      new T.PlaneGeometry(w, h),
      new T.MeshBasicMaterial({
        color: new T.Color(color).multiplyScalar(power),
        side: T.DoubleSide,
      }),
    );
    screen.position.set(x, y, z);
    screen.lookAt(0, 0, 0);
    room.add(screen);
  };
  softbox(-4, 6, 5, 9, 4, 5.8, 0xfff8f1);
  softbox(6, 1, 3, 1.6, 9, 3.7, 0xf5f8ff);
  softbox(-6, 1, -3, 2, 9, 4.6, 0xfff3dc);
  softbox(1, 6, -4, 8, 3, 4, 0xffffff);
  softbox(0, -5, 1, 12, 8, 0.63, 0xffeee0);
  softbox(0, 1, 6, 3, 0.7, 1.8, 0xfffefa);
  const pmrem = new T.PMREMGenerator(renderer);
  const env = pmrem.fromScene(room, 0.025);
  room.traverse((child) => {
    if (child instanceof T.Mesh) {
      child.material.dispose();
      child.geometry.dispose();
    }
  });
  pmrem.dispose();
  scene.environment = env.texture;
  scene.environmentIntensity = 0.78;
  const key = new T.DirectionalLight(0xfffaf4, 1.56);
  key.position.set(-26, 44, 36);
  const rim = new T.DirectionalLight(0xfff8ed, 1.87);
  rim.position.set(34, 25, -24);
  scene.add(key, rim, new T.HemisphereLight(0xfffaff, 0xd2bfaf, 0.42));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = T.PCFShadowMap;
  key.castShadow = true;
  key.shadow.mapSize.set(1536, 1536);
  Object.assign(key.shadow.camera, {
    left: -32,
    right: 32,
    top: 36,
    bottom: -36,
    near: 15,
    far: 110,
  });
  key.shadow.camera.updateProjectionMatrix();
  key.shadow.normalBias = 0.058;
  key.shadow.bias = -0.0003;
  key.shadow.radius = 4;
  let disposed = false;
  let loaded = false,
    shown = false;
  const { bag, pull } = createArc(() => {
    loaded = true;
    requestDraw();
  });
  bag.position.y = -28.4;
  camera.position.y = 1.5;
  const pivot = new T.Group();
  pivot.add(bag);
  scene.add(pivot);
  let frame = 0,
    last = 0,
    yaw = coverYaw,
    pitch = coverPitch,
    targetYaw = coverYaw,
    targetPitch = coverPitch;
  let yawSpeed = 0,
    pitchSpeed = 0;
  function draw(now: number) {
    frame = 0;
    if (!loaded || !canvas.clientWidth || !canvas.clientHeight) return;
    // Critically damped motion starts at rest, including on fast edge entries.
    const dt = shown ? Math.min(0.05, (now - last) / 1000) : 0;
    last = now;
    const rate = 11,
      decay = Math.exp(-rate * dt);
    const yawStep = yawSpeed + rate * (yaw - targetYaw);
    const pitchStep = pitchSpeed + rate * (pitch - targetPitch);
    yaw = targetYaw + (yaw - targetYaw + yawStep * dt) * decay;
    pitch = targetPitch + (pitch - targetPitch + pitchStep * dt) * decay;
    yawSpeed = (yawSpeed - rate * yawStep * dt) * decay;
    pitchSpeed = (pitchSpeed - rate * pitchStep * dt) * decay;
    pivot.rotation.set(pitch, yaw, 0, "XYZ");
    pivot.updateMatrixWorld(true);
    if (!shown) pull.settle(bag.matrixWorld);
    const swing = pull.step(dt, bag.matrixWorld);
    const stretch = Math.hypot(Math.cos(yaw), 0.34 * Math.sin(yaw));
    canvas.parentElement?.style.setProperty(
      "--ground-width",
      (stretch * 25).toFixed(2) + "%",
    );
    renderer.render(scene, camera);
    if (!shown) {
      shown = true;
      onReady();
    }
    if (
      Math.abs(targetPitch - pitch) +
        Math.abs(targetYaw - yaw) +
        Math.abs(yawSpeed) * 0.1 +
        Math.abs(pitchSpeed) * 0.1 >
        0.0005 ||
      swing > 0.3
    )
      requestDraw();
  }
  function requestDraw() {
    if (!disposed && !frame) {
      if (performance.now() - last > 100) last = performance.now();
      frame = requestAnimationFrame(draw);
    }
  }
  // The cursor can brush the leather pull while it is on the visible side.
  const cursor = new T.Vector3(),
    sweep = new T.Vector3();
  let cursorTime = 0,
    hasCursor = false;
  function move(x: number, y: number) {
    const now = performance.now();
    const wx = camera.left + x * (camera.right - camera.left),
      wy = camera.position.y + camera.top - y * (camera.top - camera.bottom);
    const gap = (now - cursorTime) / 1000;
    if (hasCursor && gap > 0 && gap < 0.1 && bag.matrixWorld.elements[10] > 0.2) {
      sweep.set((wx - cursor.x) / gap, (wy - cursor.y) / gap, 0).clampLength(0, 260);
      pull.brush(cursor.set(wx, wy, 0), sweep, 1.5);
    }
    cursor.set(wx, wy, 0);
    cursorTime = now;
    hasCursor = true;
    const offset = 1 - 2 * x;
    targetYaw = Math.PI * (0.58 * offset + 0.42 * offset ** 3);
    targetPitch = 0.075 + (y - 0.5) * 0.36;
    requestDraw();
  }
  const resize = new ResizeObserver(() => {
    const w = canvas.clientWidth,
      h = canvas.clientHeight;
    if (!w || !h) return;
    renderer.setPixelRatio(Math.min(2, 1350 / Math.max(w, h)));
    renderer.setSize(w, h, false);
    camera.top = Math.max(37, (18.5 * h) / w);
    camera.bottom = -camera.top;
    camera.right = (camera.top * w) / h;
    camera.left = -camera.right;
    camera.updateProjectionMatrix();
    requestDraw();
  });
  resize.observe(canvas);
  return {
    move,
    reset() {
      hasCursor = false;
      targetYaw = coverYaw;
      targetPitch = coverPitch;
      requestDraw();
    },
    dispose() {
      disposed = true;
      key.shadow.dispose();
      resize.disconnect();
      cancelAnimationFrame(frame);
      bag.traverse((child) => {
        if (child instanceof T.Mesh) {
          child.geometry.dispose();
          child.material.map?.dispose();
          child.material.normalMap?.dispose();
          child.material.roughnessMap?.dispose();
          child.material.dispose();
        }
      });
      env.dispose();
      renderer.dispose();
    },
  };
}
