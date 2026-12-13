import * as THREE from "three";

/** Stylized brain. The glow breathes slowly and never strobes at the beat rate. */
export function mountBrain(canvas) {
  const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, preserveDrawingBuffer: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.setClearColor(0x000000, 0);
  renderer.outputColorSpace = THREE.SRGBColorSpace;

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(30, 1, 0.1, 50);
  camera.position.set(1.15, 0.55, 5.6);

  const hemi = new THREE.HemisphereLight(0xf4ead8, 0x2a140e, 0.85);
  scene.add(hemi);
  const key = new THREE.DirectionalLight(0xffe2b0, 1.6);
  key.position.set(-2.4, 2.2, 3.4);
  scene.add(key);
  const rim = new THREE.DirectionalLight(0x2fbfa0, 0.7);
  rim.position.set(2.2, -0.4, -2);
  scene.add(rim);

  const geometry = brainGeometry();
  const tissue = new THREE.MeshStandardMaterial({
    color: 0x8a4a55,
    roughness: 0.58,
    metalness: 0.05,
    emissive: new THREE.Color("#f0c56e"),
    emissiveIntensity: 0.22,
    vertexColors: true,
  });
  const brain = new THREE.Mesh(geometry, tissue);
  brain.rotation.y = -0.4;
  scene.add(brain);

  const glow = new THREE.Mesh(geometry, glowMaterial());
  glow.rotation.y = -0.4;
  glow.scale.setScalar(1.04);
  scene.add(glow);

  const leftLamp = new THREE.PointLight("#f0c56e", 6, 5);
  leftLamp.position.set(-0.55, 0.15, 0.4);
  const rightLamp = new THREE.PointLight("#f0c56e", 6, 5);
  rightLamp.position.set(0.55, 0.15, 0.4);
  scene.add(leftLamp, rightLamp);

  const mandala = new THREE.Group();
  const ring = new THREE.Mesh(
    new THREE.TorusGeometry(1.85, 0.012, 12, 96),
    new THREE.MeshBasicMaterial({ color: 0xe2b15a }),
  );
  ring.rotation.x = Math.PI / 2.15;
  mandala.add(ring);
  const inner = new THREE.Mesh(
    new THREE.TorusGeometry(1.45, 0.006, 8, 80),
    new THREE.MeshBasicMaterial({ color: 0xc4452d }),
  );
  inner.rotation.x = Math.PI / 2.15;
  mandala.add(inner);
  for (let i = 0; i < 12; i += 1) {
    const bead = new THREE.Mesh(
      new THREE.SphereGeometry(0.035, 12, 12),
      new THREE.MeshBasicMaterial({ color: i % 3 === 0 ? 0xf4ead8 : 0xe2b15a }),
    );
    const angle = (i / 12) * Math.PI * 2;
    bead.position.set(Math.cos(angle) * 1.85, -0.15, Math.sin(angle) * 1.85);
    mandala.add(bead);
  }
  mandala.position.y = -1.35;
  scene.add(mandala);

  const strings = new THREE.Group();
  for (let i = 0; i < 4; i += 1) {
    const curve = new THREE.QuadraticBezierCurve3(
      new THREE.Vector3(-2.3, -1.15 - i * 0.06, 0.2),
      new THREE.Vector3(0, -1.45 - i * 0.05, 0.6),
      new THREE.Vector3(2.3, -1.15 - i * 0.06, 0.2),
    );
    const line = new THREE.Mesh(
      new THREE.TubeGeometry(curve, 24, 0.006, 6, false),
      new THREE.MeshBasicMaterial({ color: 0xe2b15a, transparent: true, opacity: 0.45 }),
    );
    strings.add(line);
  }
  scene.add(strings);

  let frame = 0;
  let running = true;
  const clock = new THREE.Clock();

  function draw() {
    if (!running) return;
    frame = requestAnimationFrame(draw);
    const t = clock.getElapsedTime();
    const breath = 0.16 + Math.sin(t * 0.55) * 0.05;
    tissue.emissiveIntensity = breath;
    glow.material.uniforms.uTime.value = reduced ? 0 : t;
    if (!reduced) {
      mandala.rotation.y = t * 0.12;
      camera.position.x = 1.15 + Math.sin(t * 0.15) * 0.12;
    }
    camera.lookAt(0, 0.05, 0);
    renderer.render(scene, camera);
  }

  function resize() {
    const width = canvas.clientWidth || 1;
    const height = canvas.clientHeight || 1;
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
    renderer.setSize(width, height, false);
  }

  function setColor(hex) {
    const color = new THREE.Color(hex);
    tissue.emissive.copy(color);
    glow.material.uniforms.uColor.value.copy(color);
    leftLamp.color.copy(color);
    rightLamp.color.copy(color);
  }

  function destroy() {
    running = false;
    cancelAnimationFrame(frame);
    geometry.dispose();
    tissue.dispose();
    glow.material.dispose();
    renderer.dispose();
  }

  resize();
  draw();
  return { resize, setColor, destroy };
}

function brainGeometry() {
  const geometry = new THREE.SphereGeometry(1.15, 128, 96);
  const position = geometry.attributes.position;
  const vertex = new THREE.Vector3();
  const colors = new Float32Array(position.count * 3);
  for (let i = 0; i < position.count; i += 1) {
    vertex.fromBufferAttribute(position, i).normalize();
    const fold =
      Math.sin(vertex.x * 9 + vertex.y * 4) *
      Math.sin(vertex.y * 11 - vertex.z * 3) *
      Math.sin(vertex.z * 8 + vertex.x * 2);
    const ridge = Math.sin(vertex.y * 18 + vertex.x * 7) * 0.35;
    const side = vertex.x >= 0 ? 1 : -1;
    const ax = Math.abs(vertex.x);
    const fissure = Math.exp(-((ax / 0.2) ** 2));
    const cerebellum = Math.exp(-(((vertex.z + 0.55) ** 2) / 0.08) - (((vertex.y + 0.35) ** 2) / 0.12));
    const radius = 1 + fold * 0.05 + ridge * 0.018 + cerebellum * 0.2;
    const x = side * (0.16 + ax * radius * 1.02);
    const y = vertex.y * radius * 0.96 - fissure * Math.max(0, vertex.y) * 0.28;
    const z = vertex.z * radius * 1.16;
    position.setXYZ(i, x, y, z);
    const crease = 1 - fissure * 0.45;
    colors[i * 3] = (0.82 + fold * 0.12) * crease;
    colors[i * 3 + 1] = (0.48 + fold * 0.06) * crease;
    colors[i * 3 + 2] = (0.4 + fold * 0.05) * crease;
  }
  geometry.setAttribute("color", new THREE.BufferAttribute(colors, 3));
  geometry.computeVertexNormals();
  return geometry;
}

function glowMaterial() {
  return new THREE.ShaderMaterial({
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.BackSide,
    uniforms: {
      uColor: { value: new THREE.Color("#f0c56e") },
      uTime: { value: 0 },
    },
    vertexShader: `
      varying vec3 vNormal;
      varying vec3 vWorld;
      void main() {
        vNormal = normalize(normalMatrix * normal);
        vec4 world = modelMatrix * vec4(position, 1.0);
        vWorld = world.xyz;
        gl_Position = projectionMatrix * viewMatrix * world;
      }
    `,
    fragmentShader: `
      uniform vec3 uColor;
      uniform float uTime;
      varying vec3 vNormal;
      varying vec3 vWorld;
      void main() {
        vec3 viewDir = normalize(cameraPosition - vWorld);
        float fresnel = pow(1.0 - abs(dot(normalize(vNormal), viewDir)), 2.1);
        float breath = 0.78 + 0.22 * sin(uTime * 0.55);
        gl_FragColor = vec4(uColor, fresnel * 0.8 * breath);
      }
    `,
  });
}
