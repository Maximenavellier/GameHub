"use client";

import { useEffect, useRef } from "react";
import * as THREE from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import worldAtlas from "world-atlas/countries-110m.json";
import * as topojson from "topojson-client";
import type { Topology, GeometryCollection } from "topojson-specification";
import type { FeatureCollection, MultiPolygon, Polygon, Position } from "geojson";
import { getCountryNameFr } from "./countryNames";

type WorldTopo = Topology<{
  countries: GeometryCollection<{ name?: string }>;
}>;

const TOPO = worldAtlas as unknown as WorldTopo;
const GLOBE_RADIUS = 1.65;

function lonLatToVec3(lon: number, lat: number, r: number): THREE.Vector3 {
  const phi = (90 - lat) * (Math.PI / 180);
  const theta = (lon + 180) * (Math.PI / 180);
  return new THREE.Vector3(
    -r * Math.sin(phi) * Math.cos(theta),
    r * Math.cos(phi),
    r * Math.sin(phi) * Math.sin(theta)
  );
}

/** Palette rétro-arcade vive selon la valeur 0..100 */
function colorForValue(val: number): number {
  if (val <= 0) return 0x262d42;
  if (val < 25) return 0x06b6d4; // cyan
  if (val < 50) return 0x22c55e; // lime
  if (val < 75) return 0xfacc15; // jaune
  if (val < 90) return 0xf97316; // orange
  return 0xf43f5e; // rouge arcade
}

function easeOutBack(t: number): number {
  const c1 = 1.70158;
  const c3 = c1 + 1;
  return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2);
}

interface ExtrudedCountryRecord {
  mesh: THREE.Mesh;
  material: THREE.MeshStandardMaterial;
  baseColor: THREE.Color;
  name: string;
  value: number;
  targetHeight: number;
  /** Pour animer l'extrusion avec rebond sans recréer les géométries */
  unitDirs: Float32Array;
  isTopMask: Uint8Array;
}

function buildCountryPrismGeometry(
  ringsList: Position[][][],
  baseRadius: number
): {
  geometry: THREE.BufferGeometry;
  unitDirs: Float32Array;
  isTopMask: Uint8Array;
} | null {
  const positions: number[] = [];
  const unitDirs: number[] = [];
  const isTopMask: number[] = [];

  const pushVertex = (dir: THREE.Vector3, isTop: boolean) => {
    positions.push(
      dir.x * baseRadius,
      dir.y * baseRadius,
      dir.z * baseRadius
    );
    unitDirs.push(dir.x, dir.y, dir.z);
    isTopMask.push(isTop ? 1 : 0);
  };

  for (const polygon of ringsList) {
    const outer = polygon[0];
    if (!outer || outer.length < 4) continue;

    // Évite les artefacts à l'antiméridien (±180°)
    let crossesAntimeridian = false;
    for (let i = 1; i < outer.length; i++) {
      if (Math.abs(outer[i][0] - outer[i - 1][0]) > 160) {
        crossesAntimeridian = true;
        break;
      }
    }
    if (crossesAntimeridian) continue;

    const contour = outer.slice(0, -1).map(([lon, lat]) => new THREE.Vector2(lon, lat));
    if (contour.length < 3) continue;

    const faces = THREE.ShapeUtils.triangulateShape(contour, []);
    const ringDirs = contour.map((v) => lonLatToVec3(v.x, v.y, 1));

    // Cap supérieur (triangulé)
    for (const [a, b, c] of faces) {
      pushVertex(ringDirs[a], true);
      pushVertex(ringDirs[b], true);
      pushVertex(ringDirs[c], true);
    }

    // Parois latérales (extrusion)
    for (let i = 0; i < ringDirs.length; i++) {
      const next = (i + 1) % ringDirs.length;
      const d1 = ringDirs[i];
      const d2 = ringDirs[next];

      // 2 triangles par segment de mur
      pushVertex(d1, false);
      pushVertex(d2, false);
      pushVertex(d2, true);

      pushVertex(d1, false);
      pushVertex(d2, true);
      pushVertex(d1, true);
    }
  }

  if (positions.length === 0) return null;

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute(
    "position",
    new THREE.Float32BufferAttribute(positions, 3)
  );
  geometry.computeVertexNormals();

  return {
    geometry,
    unitDirs: new Float32Array(unitDirs),
    isTopMask: new Uint8Array(isTopMask),
  };
}

interface StatlasGlobe3DProps {
  values: Record<string, number>;
  datasetKey: string;
  celebrate: boolean;
  autoRotate: boolean;
  onHoverCountry: (info: { name: string; value: number } | null) => void;
}

export function StatlasGlobe3D({
  values,
  datasetKey,
  celebrate,
  autoRotate,
  onHoverCountry,
}: StatlasGlobe3DProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const celebrateRef = useRef(celebrate);
  const autoRotateRef = useRef(autoRotate);
  const isPointerOverRef = useRef(false);
  const onHoverRef = useRef(onHoverCountry);

  useEffect(() => {
    celebrateRef.current = celebrate;
  }, [celebrate]);

  useEffect(() => {
    autoRotateRef.current = autoRotate;
  }, [autoRotate]);

  useEffect(() => {
    onHoverRef.current = onHoverCountry;
  }, [onHoverCountry]);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const width = container.clientWidth || 560;
    const height = container.clientHeight || 380;

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(42, width / height, 0.1, 100);
    camera.position.set(0, 1.0, 4.65);

    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.setSize(width, height);
    container.innerHTML = "";
    container.appendChild(renderer.domElement);

    // Lumières arcade nettes
    const ambientLight = new THREE.AmbientLight(0xdbeafe, 0.95);
    scene.add(ambientLight);

    const dirLight = new THREE.DirectionalLight(0xffffff, 1.25);
    dirLight.position.set(5, 4, 5);
    scene.add(dirLight);

    const rimLight = new THREE.PointLight(0x22c55e, 1.2, 18);
    rimLight.position.set(-4, -2, -4);
    scene.add(rimLight);

    // Groupe globe rotatif
    const globeGroup = new THREE.Group();
    scene.add(globeGroup);

    // Sphère océan + grille latitude/longitude rétro
    const oceanGeo = new THREE.SphereGeometry(GLOBE_RADIUS, 40, 32);
    const oceanMat = new THREE.MeshStandardMaterial({
      color: 0x0f172a,
      roughness: 0.82,
      metalness: 0.1,
    });
    const oceanMesh = new THREE.Mesh(oceanGeo, oceanMat);
    globeGroup.add(oceanMesh);

    const wireGeo = new THREE.SphereGeometry(GLOBE_RADIUS + 0.004, 24, 16);
    const wireMat = new THREE.MeshBasicMaterial({
      color: 0x1e293b,
      wireframe: true,
      transparent: true,
      opacity: 0.45,
    });
    globeGroup.add(new THREE.Mesh(wireGeo, wireMat));

    // Construction des pays extrudés depuis world-atlas
    const countriesFc = topojson.feature(
      TOPO,
      TOPO.objects.countries
    ) as unknown as FeatureCollection<Polygon | MultiPolygon>;

    const records: ExtrudedCountryRecord[] = [];
    const pickableMeshes: THREE.Mesh[] = [];

    for (const feat of countriesFc.features) {
      const iso = String(feat.id ?? "").padStart(3, "0");
      // Exclut l'Antarctique (010) pour garder le globe propre
      if (iso === "010" || !feat.geometry) continue;

      const ringsList =
        feat.geometry.type === "Polygon"
          ? [feat.geometry.coordinates]
          : feat.geometry.coordinates;

      const val = values[iso] ?? 0;
      const built = buildCountryPrismGeometry(ringsList, GLOBE_RADIUS + 0.008);
      if (!built) continue;

      const colorHex = colorForValue(val);
      const baseColor = new THREE.Color(colorHex);
      const mat = new THREE.MeshStandardMaterial({
        color: baseColor,
        roughness: 0.55,
        metalness: 0.12,
        side: THREE.DoubleSide,
      });

      const mesh = new THREE.Mesh(built.geometry, mat);
      const name = getCountryNameFr(
        iso,
        (feat.properties as { name?: string } | null)?.name
      );
      mesh.userData = { name, value: val, recordIndex: records.length };
      globeGroup.add(mesh);
      pickableMeshes.push(mesh);

      records.push({
        mesh,
        material: mat,
        baseColor,
        name,
        value: val,
        targetHeight: val > 0 ? 0.025 + (val / 100) * 0.42 : 0.012,
        unitDirs: built.unitDirs,
        isTopMask: built.isTopMask,
      });
    }

    // OrbitControls
    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.08;
    controls.enablePan = false;
    controls.minDistance = 2.9;
    controls.maxDistance = 6.8;

    // Raycaster pour survol des pays
    const raycaster = new THREE.Raycaster();
    const pointer = new THREE.Vector2(-99, -99);
    let hoveredIdx = -1;

    const handlePointerMove = (e: PointerEvent) => {
      const rect = renderer.domElement.getBoundingClientRect();
      pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;

      raycaster.setFromCamera(pointer, camera);
      const hits = raycaster.intersectObjects(pickableMeshes, false);

      if (hoveredIdx >= 0 && records[hoveredIdx]) {
        records[hoveredIdx].material.emissive.setHex(0x000000);
      }

      if (hits.length > 0) {
        const idx = hits[0].object.userData.recordIndex as number;
        hoveredIdx = idx;
        const rec = records[idx];
        rec.material.emissive.setHex(0x334155);
        renderer.domElement.style.cursor = "pointer";
        onHoverRef.current({ name: rec.name, value: rec.value });
      } else {
        hoveredIdx = -1;
        renderer.domElement.style.cursor = "grab";
        onHoverRef.current(null);
      }
    };

    const handlePointerEnter = () => {
      isPointerOverRef.current = true;
    };

    const handlePointerLeave = () => {
      isPointerOverRef.current = false;
      if (hoveredIdx >= 0 && records[hoveredIdx]) {
        records[hoveredIdx].material.emissive.setHex(0x000000);
      }
      hoveredIdx = -1;
      onHoverRef.current(null);
    };

    renderer.domElement.addEventListener("pointerenter", handlePointerEnter);
    renderer.domElement.addEventListener("pointermove", handlePointerMove);
    renderer.domElement.addEventListener("pointerleave", handlePointerLeave);

    // Resize responsive
    const resizeObserver = new ResizeObserver(() => {
      if (!container) return;
      const w = container.clientWidth || 560;
      const h = container.clientHeight || 380;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    });
    resizeObserver.observe(container);

    // Animation principale : rebond d'extrusion initial (900ms) + rotation douce / célébration
    const animStart = performance.now();
    const EXTRUDE_MS = 950;
    let extrusionDone = false;
    let rafId = 0;

    const animate = (now: number) => {
      rafId = requestAnimationFrame(animate);

      if (!extrusionDone) {
        const rawT = Math.min(1, (now - animStart) / EXTRUDE_MS);
        const factor = Math.max(0.05, easeOutBack(rawT));
        for (const rec of records) {
          const posAttr = rec.mesh.geometry.getAttribute(
            "position"
          ) as THREE.BufferAttribute;
          const arr = posAttr.array as Float32Array;
          const h = rec.targetHeight * factor;
          for (let i = 0; i < rec.isTopMask.length; i++) {
            const r = rec.isTopMask[i]
              ? GLOBE_RADIUS + 0.008 + h
              : GLOBE_RADIUS + 0.004;
            arr[i * 3] = rec.unitDirs[i * 3] * r;
            arr[i * 3 + 1] = rec.unitDirs[i * 3 + 1] * r;
            arr[i * 3 + 2] = rec.unitDirs[i * 3 + 2] * r;
          }
          posAttr.needsUpdate = true;
          if (rawT >= 1) rec.mesh.geometry.computeVertexNormals();
        }
        if (rawT >= 1) extrusionDone = true;
      }

      if (celebrateRef.current) {
        globeGroup.rotation.y += 0.055;
        rimLight.color.setHex(0xfacc15);
        rimLight.intensity = 2.6 + Math.sin(now * 0.015) * 0.8;
        ambientLight.intensity = 1.35;
      } else if (autoRotateRef.current && !isPointerOverRef.current) {
        globeGroup.rotation.y += 0.0025;
      }

      controls.update();
      renderer.render(scene, camera);
    };

    rafId = requestAnimationFrame(animate);

    return () => {
      cancelAnimationFrame(rafId);
      resizeObserver.disconnect();
      renderer.domElement.removeEventListener("pointerenter", handlePointerEnter);
      renderer.domElement.removeEventListener("pointermove", handlePointerMove);
      renderer.domElement.removeEventListener("pointerleave", handlePointerLeave);
      controls.dispose();
      for (const rec of records) {
        rec.mesh.geometry.dispose();
        rec.material.dispose();
      }
      oceanGeo.dispose();
      oceanMat.dispose();
      wireGeo.dispose();
      wireMat.dispose();
      renderer.dispose();
    };
  }, [values, datasetKey]);

  return (
    <div
      ref={containerRef}
      className="h-[330px] w-full sm:h-[390px]"
      aria-label="Globe 3D interactif Statlas"
    />
  );
}
