import { useEffect, useRef } from 'react';
import * as THREE from 'three';

const specs = [
  ['Payload', '6 kg'],
  ['Reach', '900 mm'],
  ['Axes', '6'],
  ['Repeatability', '±0.03 mm'],
  ['TCP speed', '1 m/s'],
  ['Protection', 'IP54'],
];

function createArmSegment(THREE, length, radius, color) {
  const group = new THREE.Group();
  const geometry = new THREE.CylinderGeometry(radius, radius, length, 32);
  const material = new THREE.MeshStandardMaterial({ color, roughness: 0.62, metalness: 0.18 });
  const body = new THREE.Mesh(geometry, material);
  body.rotation.z = Math.PI / 2;
  body.position.x = length / 2;
  body.castShadow = true;
  body.receiveShadow = true;
  group.add(body);

  const capGeometry = new THREE.SphereGeometry(radius, 32, 16);
  const leftCap = new THREE.Mesh(capGeometry, material);
  const rightCap = new THREE.Mesh(capGeometry, material);
  leftCap.castShadow = true;
  rightCap.castShadow = true;
  rightCap.position.x = length;
  group.add(leftCap, rightCap);
  return group;
}

function createJoint(THREE, radius, color = 0xf2f4f6) {
  const group = new THREE.Group();
  const shell = new THREE.Mesh(
    new THREE.SphereGeometry(radius, 40, 20),
    new THREE.MeshStandardMaterial({ color, roughness: 0.58, metalness: 0.24 }),
  );
  const ring = new THREE.Mesh(
    new THREE.TorusGeometry(radius * 1.08, radius * 0.075, 12, 42),
    new THREE.MeshStandardMaterial({ color: 0x4593fc, roughness: 0.45, metalness: 0.18 }),
  );
  ring.rotation.y = Math.PI / 2;
  shell.castShadow = true;
  group.add(shell, ring);
  return group;
}

function buildM0609Robot(THREE) {
  const robot = new THREE.Group();

  const baseMaterial = new THREE.MeshStandardMaterial({ color: 0xe8edf4, roughness: 0.5, metalness: 0.22 });
  const darkMaterial = new THREE.MeshStandardMaterial({ color: 0x323845, roughness: 0.62, metalness: 0.18 });
  const blueMaterial = new THREE.MeshStandardMaterial({ color: 0x4593fc, roughness: 0.42, metalness: 0.2 });

  const base = new THREE.Mesh(new THREE.CylinderGeometry(0.52, 0.58, 0.28, 48), baseMaterial);
  base.position.y = 0.14;
  base.castShadow = true;
  base.receiveShadow = true;
  robot.add(base);

  const pedestal = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.4, 0.48, 48), baseMaterial);
  pedestal.position.y = 0.52;
  pedestal.castShadow = true;
  robot.add(pedestal);

  const shoulder = createJoint(THREE, 0.26);
  shoulder.position.y = 0.82;
  robot.add(shoulder);

  const upperArm = createArmSegment(THREE, 1.05, 0.16, 0xf4f6f8);
  upperArm.position.set(0.08, 0.86, 0);
  upperArm.rotation.z = -0.9;
  robot.add(upperArm);

  const elbow = createJoint(THREE, 0.22);
  elbow.position.set(0.73, 1.68, 0);
  robot.add(elbow);

  const forearm = createArmSegment(THREE, 0.88, 0.13, 0xf4f6f8);
  forearm.position.set(0.72, 1.68, 0);
  forearm.rotation.z = 0.48;
  robot.add(forearm);

  const wristA = createJoint(THREE, 0.17);
  wristA.position.set(1.5, 1.28, 0);
  robot.add(wristA);

  const wristLink = createArmSegment(THREE, 0.36, 0.1, 0xe9eef5);
  wristLink.position.set(1.5, 1.28, 0);
  wristLink.rotation.z = -0.22;
  robot.add(wristLink);

  const wristB = createJoint(THREE, 0.14);
  wristB.position.set(1.84, 1.2, 0);
  robot.add(wristB);

  const flange = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 0.14, 32), darkMaterial);
  flange.position.set(2.03, 1.16, 0);
  flange.rotation.z = Math.PI / 2;
  flange.castShadow = true;
  robot.add(flange);

  const tool = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.12, 0.28), blueMaterial);
  tool.position.set(2.22, 1.14, 0);
  tool.castShadow = true;
  robot.add(tool);

  const reachRing = new THREE.Mesh(
    new THREE.TorusGeometry(1.8, 0.006, 8, 144),
    new THREE.MeshBasicMaterial({ color: 0x4593fc, transparent: true, opacity: 0.42 }),
  );
  reachRing.rotation.x = Math.PI / 2;
  reachRing.position.y = 0.03;
  robot.add(reachRing);

  robot.position.set(-0.78, -0.42, 0);
  robot.rotation.y = -0.28;
  return robot;
}

export default function M0609Screen() {
  const canvasRef = useRef(null);
  const sceneRef = useRef(null);
  useEffect(() => {
    let cleanup = () => {};
    let cancelled = false;

    function renderRobot() {
      if (cancelled || !canvasRef.current) return;

      const canvas = canvasRef.current;
        const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
        renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
        renderer.shadowMap.enabled = true;
        renderer.shadowMap.type = THREE.PCFSoftShadowMap;

        const scene = new THREE.Scene();
        sceneRef.current = scene;
        const camera = new THREE.PerspectiveCamera(42, 1, 0.1, 100);
        camera.position.set(3.1, 2.15, 4.25);
        camera.lookAt(0.45, 0.72, 0);

        scene.add(new THREE.HemisphereLight(0xffffff, 0x202027, 2.2));
        const keyLight = new THREE.DirectionalLight(0xffffff, 2.7);
        keyLight.position.set(3, 4, 4);
        keyLight.castShadow = true;
        scene.add(keyLight);

        const floor = new THREE.Mesh(
          new THREE.CircleGeometry(2.7, 96),
          new THREE.MeshStandardMaterial({ color: 0x202027, roughness: 0.8, metalness: 0.05 }),
        );
        floor.rotation.x = -Math.PI / 2;
        floor.receiveShadow = true;
        scene.add(floor);

        const robot = buildM0609Robot(THREE);
        scene.add(robot);

        let pointerX = 0;
        let pointerY = 0;
        const onPointerMove = event => {
          const rect = canvas.getBoundingClientRect();
          pointerX = ((event.clientX - rect.left) / rect.width - 0.5) * 0.5;
          pointerY = ((event.clientY - rect.top) / rect.height - 0.5) * 0.3;
        };

        const resize = () => {
          const { width, height } = canvas.getBoundingClientRect();
          renderer.setSize(width, height, false);
          camera.aspect = width / Math.max(height, 1);
          camera.updateProjectionMatrix();
        };

        const animate = () => {
          if (cancelled) return;
          const time = performance.now() * 0.001;
          robot.rotation.y += (pointerX - robot.rotation.y * 0.08) * 0.015;
          robot.rotation.z = pointerY * 0.06;
          robot.children.forEach((child, index) => {
            if (child.type === 'Group' && index > 1) child.rotation.y += Math.sin(time + index) * 0.0009;
          });
          renderer.render(scene, camera);
          window.requestAnimationFrame(animate);
        };

        window.addEventListener('resize', resize);
        canvas.addEventListener('pointermove', onPointerMove);
        resize();
        animate();

        cleanup = () => {
          window.removeEventListener('resize', resize);
          canvas.removeEventListener('pointermove', onPointerMove);
          renderer.dispose();
          scene.traverse(object => {
            object.geometry?.dispose?.();
            if (Array.isArray(object.material)) object.material.forEach(material => material.dispose?.());
            else object.material?.dispose?.();
          });
        };
    }

    renderRobot();
    return () => {
      cancelled = true;
      cleanup();
    };
  }, []);

  return (
    <main className="m0609-page">
      <header className="m0609-header">
        <a href="/admin">Admin</a>
        <a href="/">Kiosk</a>
      </header>

      <section className="m0609-hero" aria-label="Doosan Robotics M0609 3D model">
        <div className="m0609-copy">
          <p>Doosan Robotics M-Series</p>
          <h1>M0609</h1>
          <span>6-axis collaborative robot · 6 kg payload · 900 mm reach</span>
        </div>
        <canvas ref={canvasRef} className="m0609-canvas" aria-label="Interactive 3D rendering of the Doosan Robotics M0609" />
      </section>

      <section className="m0609-specs" aria-label="M0609 specifications">
        {specs.map(([label, value]) => (
          <div className="m0609-spec" key={label}>
            <span>{label}</span>
            <strong>{value}</strong>
          </div>
        ))}
      </section>
    </main>
  );
}
