"use client";

import { useEffect, useRef } from "react";
import * as THREE from "three";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import { SVGLoader } from "three/examples/jsm/loaders/SVGLoader.js";
import { GG_PATH } from "./Logo";

/**
 * Real-time 3D scene for the landing and auth pages: the GG logo extruded into a
 * solid object, with floating geometric shapes around it. Pink stays on the logo
 * only; the shapes use the brand's violet, cyan and frost.
 */
export function AuthScene({ className = "" }: { className?: string }) {
  const hostRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: "high-performance" });
    } catch {
      return; // No WebGL: the page still works, just without the scene.
    }
    const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.domElement.setAttribute("aria-hidden", "true");
    host.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const pmrem = new THREE.PMREMGenerator(renderer);
    const envTex = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environment = envTex;

    const camera = new THREE.PerspectiveCamera(32, 1, 0.1, 100);
    camera.position.set(0, 0, 14);

    scene.add(new THREE.AmbientLight(0x8b3dff, 0.35));
    const key = new THREE.DirectionalLight(0xf4f2ff, 2.2);
    key.position.set(-4, 6, 8);
    scene.add(key);
    const rim = new THREE.PointLight(0x19e6ff, 60, 30);
    rim.position.set(6, -3, 4);
    scene.add(rim);
    const back = new THREE.PointLight(0x8b3dff, 80, 30);
    back.position.set(-5, 2, -6);
    scene.add(back);

    const disposables: { dispose(): void }[] = [envTex, pmrem];

    // --- The GG logo, extruded ---
    const svg = new SVGLoader().parse(
      `<svg xmlns="http://www.w3.org/2000/svg"><path fill-rule="evenodd" d="${GG_PATH}"/></svg>`,
    );
    const shapes = svg.paths.flatMap((p) => SVGLoader.createShapes(p));
    const logoGeo = new THREE.ExtrudeGeometry(shapes, {
      depth: 26,
      bevelEnabled: true,
      bevelThickness: 3,
      bevelSize: 2.2,
      bevelSegments: 4,
      curveSegments: 6,
    });
    logoGeo.center();
    const logoMat = new THREE.MeshPhysicalMaterial({
      color: 0xff2e88,
      metalness: 0.15,
      roughness: 0.28,
      clearcoat: 1,
      clearcoatRoughness: 0.15,
    });
    disposables.push(logoGeo, logoMat);
    const logo = new THREE.Mesh(logoGeo, logoMat);
    logo.scale.set(0.019, -0.019, 0.019); // SVG y points down
    const logoPivot = new THREE.Group();
    logoPivot.add(logo);
    scene.add(logoPivot);

    // --- Floating shapes ---
    const chrome = new THREE.MeshPhysicalMaterial({ color: 0xc9c4e6, metalness: 1, roughness: 0.12 });
    const violet = new THREE.MeshPhysicalMaterial({ color: 0x8b3dff, metalness: 0.6, roughness: 0.25, clearcoat: 1 });
    const cyanWire = new THREE.MeshBasicMaterial({ color: 0x19e6ff, wireframe: true, transparent: true, opacity: 0.55 });
    const glass = new THREE.MeshPhysicalMaterial({
      color: 0xf4f2ff,
      metalness: 0,
      roughness: 0.05,
      transmission: 1,
      thickness: 1.2,
      ior: 1.5,
      transparent: true,
    });
    disposables.push(chrome, violet, cyanWire, glass);

    const specs: [THREE.BufferGeometry, THREE.Material, [number, number, number], number][] = [
      [new THREE.TorusGeometry(0.9, 0.32, 32, 96), chrome, [-3.4, 1.9, -1.5], 1],
      [new THREE.IcosahedronGeometry(0.85, 0), violet, [3.3, 2.1, -0.8], 1],
      [new THREE.OctahedronGeometry(0.7, 0), glass, [2.9, -2.2, 1.2], 1],
      [new THREE.IcosahedronGeometry(1.5, 1), cyanWire, [-3.1, -2.1, -3], 1],
      [new THREE.BoxGeometry(0.7, 0.7, 0.7), chrome, [0.6, 3.1, -3.5], 1],
      [new THREE.TorusKnotGeometry(0.45, 0.14, 120, 16), violet, [-1.2, -3.2, 0.5], 1],
      [new THREE.SphereGeometry(0.35, 32, 32), glass, [4.4, -1, 1.5], 1],
      [new THREE.TetrahedronGeometry(0.55, 0), chrome, [4.9, 0.2, -2], 1],
    ];
    const floaters = specs.map(([geo, mat, pos], i) => {
      disposables.push(geo);
      const m = new THREE.Mesh(geo, mat);
      m.position.set(...pos);
      m.rotation.set(i * 0.7, i * 1.3, i * 0.4);
      m.userData = { base: new THREE.Vector3(...pos), phase: i * 1.7, spin: 0.15 + (i % 3) * 0.08 };
      scene.add(m);
      return m;
    });

    // --- Sizing: frame the scene to the host box ---
    const resize = () => {
      const w = host.clientWidth || 1;
      const h = Math.min(host.clientHeight || 1, 4096);
      renderer.setSize(w, h, false);
      camera.aspect = w / h;
      // Pull back on narrow screens so the shapes stay in frame.
      camera.position.z = w / h < 0.8 ? 19 : 17;
      camera.updateProjectionMatrix();
    };
    const ro = new ResizeObserver(resize);
    ro.observe(host);
    resize();

    // --- Pointer parallax ---
    const pointer = new THREE.Vector2();
    const target = new THREE.Vector2();
    const onMove = (e: PointerEvent) => {
      target.set((e.clientX / window.innerWidth) * 2 - 1, (e.clientY / window.innerHeight) * 2 - 1);
    };
    window.addEventListener("pointermove", onMove, { passive: true });

    const clock = new THREE.Clock();
    let raf = 0;
    const frame = () => {
      const t = clock.getElapsedTime();
      pointer.lerp(target, 0.05);
      logoPivot.rotation.y = Math.sin(t * 0.5) * 0.45 + pointer.x * 0.35;
      logoPivot.rotation.x = Math.sin(t * 0.35) * 0.12 + pointer.y * 0.2;
      logoPivot.position.y = Math.sin(t * 0.8) * 0.12;
      for (const m of floaters) {
        const { base, phase, spin } = m.userData as { base: THREE.Vector3; phase: number; spin: number };
        m.position.set(
          base.x + pointer.x * 0.4 * (1 + base.z * 0.1),
          base.y + Math.sin(t * 0.6 + phase) * 0.25 - pointer.y * 0.3,
          base.z,
        );
        m.rotation.x += spin * 0.01;
        m.rotation.y += spin * 0.013;
      }
      renderer.render(scene, camera);
      raf = requestAnimationFrame(frame);
    };
    if (reduceMotion) renderer.render(scene, camera);
    else raf = requestAnimationFrame(frame);

    // Pause when the tab is hidden.
    const onVis = () => {
      if (reduceMotion) return;
      cancelAnimationFrame(raf);
      if (!document.hidden) raf = requestAnimationFrame(frame);
    };
    document.addEventListener("visibilitychange", onVis);

    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
      window.removeEventListener("pointermove", onMove);
      document.removeEventListener("visibilitychange", onVis);
      disposables.forEach((d) => d.dispose());
      renderer.dispose();
      renderer.domElement.remove();
    };
  }, []);

  // The canvas is absolutely positioned inside a clipped host: its pixel size can never feed back into
  // the host's height (that loop once grew it to 67M px on iPhone and covered the sign-up button), and
  // it never takes a tap.
  return (
    <div
      ref={hostRef}
      aria-hidden
      className={`pointer-events-none relative overflow-hidden [&>canvas]:pointer-events-none [&>canvas]:absolute [&>canvas]:inset-0 [&>canvas]:block [&>canvas]:size-full ${className}`}
    />
  );
}
