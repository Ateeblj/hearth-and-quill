"use client";

import { useEffect, useRef } from "react";
import * as THREE from "three";

// Canvas materials need concrete colours; these mirror the --cover-* tokens.
const SPINES = ["#7a2a24", "#2f5a44", "#2b3550", "#c49a4a", "#8a5a3a", "#3a2e26", "#6f9194", "#8a3a5c"];
const WOOD = "#5a3d2b";

export default function Shelf3D({ onReady }: { onReady: () => void }) {
  const mount = useRef<HTMLDivElement>(null);
  const readyRef = useRef(onReady);
  readyRef.current = onReady;

  useEffect(() => {
    const el = mount.current;
    if (!el) return;
    const w = el.clientWidth, h = el.clientHeight;
    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: "low-power" });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.75));
    renderer.setSize(w, h);
    renderer.shadowMap.enabled = true;
    el.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(32, w / h, 0.1, 100);
    camera.position.set(0, 0.3, 11);

    scene.add(new THREE.HemisphereLight(0xfff4e0, 0x5a3d2b, 1.4));
    const key = new THREE.DirectionalLight(0xffe6c4, 2.2);
    key.position.set(3, 5, 6);
    key.castShadow = true;
    scene.add(key);

    const shelf = new THREE.Group();
    scene.add(shelf);
    const wood = new THREE.MeshStandardMaterial({ color: WOOD, roughness: 0.8 });
    const rows = [1.25, -1.05];
    const width = 4.8;
    // frame
    [-width / 2 - 0.08, width / 2 + 0.08].forEach((x) => {
      const side = new THREE.Mesh(new THREE.BoxGeometry(0.16, 4.9, 1.2), wood);
      side.position.set(x, 0.1, 0);
      shelf.add(side);
    });
    const back = new THREE.Mesh(new THREE.BoxGeometry(width + 0.3, 4.9, 0.08), new THREE.MeshStandardMaterial({ color: "#3d2a1f", roughness: 1 }));
    back.position.set(0, 0.1, -0.6);
    shelf.add(back);

    const books: THREE.Mesh[] = [];
    let seed = 7;
    const rand = () => ((seed = (seed * 9301 + 49297) % 233280) / 233280);
    rows.forEach((y) => {
      const board = new THREE.Mesh(new THREE.BoxGeometry(width + 0.3, 0.14, 1.2), wood);
      board.position.set(0, y - 0.07, 0);
      board.receiveShadow = true;
      shelf.add(board);
      let x = -width / 2 + 0.1;
      while (x < width / 2 - 0.4) {
        const t = 0.16 + rand() * 0.18, bh = 1.3 + rand() * 0.55, d = 0.8 + rand() * 0.2;
        const mat = new THREE.MeshStandardMaterial({ color: SPINES[Math.floor(rand() * SPINES.length)] ?? WOOD, roughness: 0.65 });
        const book = new THREE.Mesh(new THREE.BoxGeometry(t, bh, d), mat);
        book.position.set(x + t / 2, y + bh / 2, 0.05);
        book.castShadow = true;
        book.userData = { baseZ: 0.05, target: 0.05 };
        shelf.add(book);
        books.push(book);
        // gold band
        const band = new THREE.Mesh(new THREE.BoxGeometry(t + 0.002, 0.04, 0.01), new THREE.MeshStandardMaterial({ color: "#c9a45a", metalness: 0.6, roughness: 0.3 }));
        band.position.set(0, bh * 0.3, d / 2 + 0.001);
        book.add(band);
        x += t + 0.015;
      }
    });
    const top = new THREE.Mesh(new THREE.BoxGeometry(width + 0.3, 0.14, 1.2), wood);
    top.position.set(0, 2.55, 0);
    shelf.add(top);

    const mouse = new THREE.Vector2(0, 0);
    const ray = new THREE.Raycaster();
    let hovered: THREE.Object3D | null = null;
    const onMove = (e: PointerEvent) => {
      const r = el.getBoundingClientRect();
      mouse.x = ((e.clientX - r.left) / r.width) * 2 - 1;
      mouse.y = -((e.clientY - r.top) / r.height) * 2 + 1;
    };
    window.addEventListener("pointermove", onMove);

    let raf = 0, visible = true;
    const io = new IntersectionObserver(([en]) => { visible = !!en?.isIntersecting; });
    io.observe(el);
    let first = true;
    const tick = () => {
      raf = requestAnimationFrame(tick);
      if (!visible) return;
      shelf.rotation.y += (mouse.x * 0.28 - shelf.rotation.y) * 0.05;
      shelf.rotation.x += (-mouse.y * 0.1 - shelf.rotation.x) * 0.05;
      ray.setFromCamera(mouse, camera);
      const hit = ray.intersectObjects(books, false)[0]?.object ?? null;
      if (hit !== hovered) {
        if (hovered) hovered.userData["target"] = hovered.userData["baseZ"];
        if (hit) hit.userData["target"] = 0.45;
        hovered = hit;
        el.style.cursor = hit ? "pointer" : "default";
      }
      books.forEach((b) => { b.position.z += ((b.userData["target"] as number) - b.position.z) * 0.15; });
      renderer.render(scene, camera);
      if (first) { first = false; readyRef.current(); }
    };
    tick();

    const onResize = () => {
      const nw = el.clientWidth, nh = el.clientHeight;
      renderer.setSize(nw, nh);
      camera.aspect = nw / nh;
      camera.updateProjectionMatrix();
    };
    window.addEventListener("resize", onResize);

    return () => {
      cancelAnimationFrame(raf);
      io.disconnect();
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("resize", onResize);
      scene.traverse((o) => {
        if (o instanceof THREE.Mesh) { o.geometry.dispose(); (o.material as THREE.Material).dispose(); }
      });
      renderer.dispose();
      el.removeChild(renderer.domElement);
    };
  }, []);

  return <div ref={mount} className="absolute inset-0" aria-hidden />;
}
