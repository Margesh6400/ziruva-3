import * as T from "three";

import type { Stage } from "./kit";

export type BagId = "la-peau" | "la-douce" | "la-lune";

async function load(id: BagId) {
  if (id === "la-peau") return (await import("./peau")).createPeau;
  if (id === "la-douce") return (await import("./douce")).createDouce;
  return (await import("./lune")).createLune;
}

// The same photographic studio as L'Arc: soft diffusers, a warm key and a rim.
export async function mountBagStudio(
  id: BagId,
  canvas: HTMLCanvasElement,
  onReady: () => void,
) {
  const create = await load(id);
  const renderer = new T.WebGLRenderer({
    canvas,
    alpha: true,
    antialias: true,
    preserveDrawingBuffer: process.env.NODE_ENV === "development",
  });
  const scene = new T.Scene();
  const camera = new T.OrthographicCamera(-24, 24, 34, -34, 0.1, 200);
  camera.position.z = 100;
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
  scene.environmentIntensity = 0.8;
  const key = new T.DirectionalLight(0xfffaf4, 1.6);
  key.position.set(-26, 44, 36);
  const rim = new T.DirectionalLight(0xfff8ed, 1.8);
  rim.position.set(34, 25, -24);
  scene.add(key, rim, new T.HemisphereLight(0xfffaff, 0xd2bfaf, 0.42));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = T.PCFShadowMap;
  key.castShadow = true;
  key.shadow.mapSize.set(1536, 1536);
  Object.assign(key.shadow.camera, {
    left: -36,
    right: 36,
    top: 40,
    bottom: -40,
    near: 15,
    far: 130,
  });
  key.shadow.camera.updateProjectionMatrix();
  key.shadow.normalBias = 0.16;
  key.shadow.bias = -0.0008;
  key.shadow.radius = 4;

  let disposed = false,
    loaded = false,
    shown = false,
    frame = 0,
    last = 0;
  const { bag, stage } = create(() => {
    loaded = true;
    requestDraw();
  }) as { bag: T.Group; stage: Stage };
  bag.position.y = stage.floor;
  const pivot = new T.Group();
  pivot.add(bag);
  scene.add(pivot);
  let yaw = stage.yaw,
    pitch = stage.pitch,
    targetYaw = stage.yaw,
    targetPitch = stage.pitch,
    yawSpeed = 0,
    pitchSpeed = 0;
  function draw(now: number) {
    frame = 0;
    if (!loaded || !canvas.clientWidth || !canvas.clientHeight) return;
    const dt = shown ? Math.min(0.05, (now - last) / 1000) : 0;
    last = now;
    // Critically damped motion toward the pointer-driven pose.
    const rate = 11,
      decay = Math.exp(-rate * dt);
    const yawStep = yawSpeed + rate * (yaw - targetYaw);
    const pitchStep = pitchSpeed + rate * (pitch - targetPitch);
    yaw = targetYaw + (yaw - targetYaw + yawStep * dt) * decay;
    pitch = targetPitch + (pitch - targetPitch + pitchStep * dt) * decay;
    yawSpeed = (yawSpeed - rate * yawStep * dt) * decay;
    pitchSpeed = (pitchSpeed - rate * pitchStep * dt) * decay;
    pivot.rotation.set(pitch, yaw, 0, "XYZ");
    const stretch = Math.hypot(Math.cos(yaw), 0.5 * Math.sin(yaw));
    canvas.parentElement?.style.setProperty(
      "--ground-width",
      (stretch * 30).toFixed(2) + "%",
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
      0.0005
    )
      requestDraw();
  }
  function requestDraw() {
    if (!disposed && !frame) {
      if (performance.now() - last > 100) last = performance.now();
      frame = requestAnimationFrame(draw);
    }
  }
  function fit(w: number, h: number) {
    camera.top = Math.max(stage.halfHeight, (stage.halfWidth * h) / w);
    camera.bottom = -camera.top;
    camera.right = (camera.top * w) / h;
    camera.left = -camera.right;
    camera.updateProjectionMatrix();
  }
  const resize = new ResizeObserver(() => {
    const w = canvas.clientWidth,
      h = canvas.clientHeight;
    if (!w || !h) return;
    renderer.setPixelRatio(Math.min(2, 1350 / Math.max(w, h)));
    renderer.setSize(w, h, false);
    fit(w, h);
    requestDraw();
  });
  resize.observe(canvas);
  if (process.env.NODE_ENV === "development")
    // Used by scripts to render the transparent cover and detail shots.
    (window as unknown as Record<string, unknown>).__bagShot = (
      y = stage.yaw,
      p = stage.pitch,
      w = 1040,
      h = Math.round((1040 * stage.halfHeight) / stage.halfWidth),
      zoom = 1,
      cx = 0,
      cy = 0,
    ) => {
      const size = new T.Vector2();
      renderer.getSize(size);
      const ratio = renderer.getPixelRatio();
      renderer.setPixelRatio(1);
      renderer.setSize(w, h, false);
      fit(w, h);
      camera.top /= zoom;
      camera.bottom /= zoom;
      camera.left /= zoom;
      camera.right /= zoom;
      camera.position.x = cx;
      camera.position.y = cy;
      camera.updateProjectionMatrix();
      pivot.rotation.set(p, y, 0, "XYZ");
      renderer.render(scene, camera);
      const url = renderer.domElement.toDataURL("image/png");
      camera.position.x = camera.position.y = 0;
      renderer.setPixelRatio(ratio);
      renderer.setSize(size.x, size.y, false);
      fit(size.x, size.y);
      requestDraw();
      return url;
    };
  return {
    move(x: number, y: number) {
      const offset = 1 - 2 * x;
      targetYaw = Math.PI * (0.58 * offset + 0.42 * offset ** 3);
      targetPitch = stage.pitch + (y - 0.5) * 0.36;
      requestDraw();
    },
    reset() {
      targetYaw = stage.yaw;
      targetPitch = stage.pitch;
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
          for (const m of [child.material].flat()) {
            m.map?.dispose();
            m.normalMap?.dispose();
            m.roughnessMap?.dispose();
            m.dispose();
          }
        }
      });
      env.dispose();
      renderer.dispose();
    },
  };
}
