import {
  BufferAttribute, BufferGeometry, Color, Mesh, MeshBasicMaterial,
  PerspectiveCamera, Points, Scene, ShaderMaterial, Vector2, WebGLRenderer,
} from 'three';

export interface Valley {
  wander: (distance: number) => void;
  advance: () => void;
  point: (x: number, y: number) => void;
  bloom: (active: boolean) => void;
  pause: (paused: boolean) => void;
  dispose: () => void;
}

const plantVertex = /* glsl */ `
  uniform float uTime, uPixels, uBloom;
  uniform vec2 uPointer;
  attribute float width, kind, seed;
  varying vec3 vColor;
  varying float vKind, vSeed, vLight, vDepth, vPixels;

  void main() {
    vec3 p = position;
    p.x += sin(uTime * 1.12 + p.z * 0.52 + seed * 7.0) * (0.035 + width * 0.29);
    p.y += sin(uTime * 0.74 + seed * 12.0 + p.z * 0.32) * 0.035;
    p.y += step(0.5, kind) * uBloom * seed * 0.27;
    vec4 view = modelViewMatrix * vec4(p, 1.0);
    vec4 screen = projectionMatrix * view;
    vec2 away = screen.xy / max(screen.w, 0.01) - uPointer;
    vec2 distanceTo = away * vec2(projectionMatrix[1][1] / projectionMatrix[0][0], 1.0);
    float focus = exp(-dot(distanceTo, distanceTo) * 10.0) * step(0.0, screen.w);
    screen.xy += away * focus * 0.5 * screen.w;
    gl_Position = screen;
    vDepth = -view.z;
    gl_PointSize = clamp(width * uPixels / max(-view.z, 0.1), 1.0, 132.0);
    vPixels = gl_PointSize;
    vColor = color;
    vKind = kind;
    vSeed = seed;
    float pool = pow(max(0.0, sin(p.z * 0.94 - p.x * 0.73 + 0.7)), 3.0);
    vLight = focus * 0.72 + uBloom * 0.24 + pool * 0.35;
  }
`;

const plantFragment = /* glsl */ `
  varying vec3 vColor;
  varying float vKind, vSeed, vLight, vDepth, vPixels;

  void main() {
    vec2 p = gl_PointCoord * 2.0 - 1.0;
    float turn = vSeed * 6.28319;
    p = mat2(cos(turn), sin(turn), -sin(turn), cos(turn)) * p;
    float edge, sheen, core, grain;
    float fiber = sin(p.x * 81.0 + p.y * 49.0 + vSeed * 93.0) * sin(p.y * 117.0 - p.x * 27.0);
    if (vKind < 0.5) {
      float rib = p.x + p.y * p.y * 0.18;
      float taper = pow(max(0.0, 1.0 - p.y * p.y), 0.78);
      edge = taper * (0.36 + 0.02 * sin(p.y * 37.0)) - abs(rib);
      float vein = 1.0 - smoothstep(0.0, 0.047, abs(rib));
      float veins = sin(35.0 * (p.y - 0.58 * abs(rib)));
      sheen = 0.56 + p.y * 0.09 + vein * 0.14 + veins * 0.043;
      core = 0.0;
      grain = 0.1;
    } else {
      p.y *= 1.10 + vSeed * 0.32;
      float angle = atan(p.y, p.x);
      float radius = length(p);
      float petals = vKind < 1.5 ? 5.0 : (vKind < 2.5 ? 8.0 : 4.0);
      float petal = pow(0.5 + 0.5 * cos(angle * petals + 0.35 * sin(angle * 3.0)), 0.87);
      edge = 0.33 + petal * (0.49 + 0.04 * sin(angle * 13.0)) - radius;
      float fold = 1.0 - smoothstep(0.2, 0.87, radius);
      sheen = 0.59 + 0.29 * petal + 0.18 * p.y + 0.23 * radius - fold * 0.14;
      core = (1.0 - smoothstep(0.10, 0.245, radius)) * (0.89 + fiber * 0.11);
      grain = 0.088;
    }
    float blur = (1.0 - smoothstep(0.65, 2.05, vDepth)) * 0.25 + 0.83 / max(vPixels, 6.0);
    float alpha = smoothstep(-blur, 0.035 + blur, edge);
    if (alpha < 0.085) discard;
    float falloff = exp(-max(vDepth - 2.2, 0.0) * 0.13);
    vec3 lit = vColor * (sheen + fiber * grain) * (0.46 + 0.54 * falloff + vLight);
    lit = mix(lit, vec3(0.82, 0.49, 0.15) * (0.55 + vLight), core * 0.73);
    lit = mix(vec3(0.0028, 0.0041, 0.0024), lit, falloff * 0.94 + 0.06);
    gl_FragColor = vec4(lit, alpha);
    #include <colorspace_fragment>
  }
`;

const palettes = [
  ['#ecad81', '#f5c19a', '#c77b68'], ['#df789d', '#d75585', '#aa527e'],
  ['#bba9e3', '#9b7cc7', '#8272b1'], ['#ebd598', '#c7ab54', '#f5dfa0'],
  ['#ddc6d3', '#c497b3', '#f3d4e4'],
].map((palette) => palette.map((hex) => new Color(hex)));
const leaves = ['#6f8853', '#557747', '#385b3e', '#7c8d5b', '#4a6843'].map((hex) => new Color(hex));

function randomSequence() {
  let state = 2122051;
  return () => {
    state = (Math.imul(1664525, state) + 1013904223) | 0;
    return (state >>> 0) / 4294967296;
  };
}

function trail(z: number) {
  return Math.sin(-z * 0.2 + 0.25) * 0.92 + Math.sin(-z * 0.087) * 0.48;
}

function ground(x: number, z: number) {
  const d = Math.abs(x - trail(z));
  const bank = (1 - Math.exp(-d * d * 0.17)) * (1.48 + 0.44 * Math.sin(z * 0.68 + x * 0.7));
  return -0.45 + bank + Math.sin(z * 0.33) * 0.17 + Math.sin(x * 2.2 + z * 1.1) * Math.min(0.065, d * 0.057);
}

function plantBed(density: number) {
  const random = randomSequence();
  const xyz: number[] = [], rgb: number[] = [], widths: number[] = [], kinds: number[] = [], seeds: number[] = [];

  function put(x: number, y: number, z: number, color: Color, size: number, kind: number, light: number) {
    xyz.push(x, y, z);
    rgb.push(color.r * light, color.g * light, color.b * light);
    widths.push(size);
    kinds.push(kind);
    seeds.push(random());
  }

  // Uneven patches of flowers follow the sides of the trail, with leafy understory in between.
  const patches = [
    [1.4, 2.2, 1.1, 2.8, 2], [-1.45, 2.1, 1.2, 2.5, 1],
    [1.85, -1.65, 1.65, 2.7, 0], [-2.2, -2.9, 1.8, 2.7, 2],
    [3.3, -1.4, 1.05, 2.1, 3], [-2.75, -0.5, 1.15, 2.8, 4],
    [3.8, -6.0, 2.1, 3.5, 1], [-3.8, -8.1, 2.1, 3.4, 0],
    [1.45, -6.5, 1.1, 2.35, 4], [-1.6, -7.6, 1.2, 2.35, 3],
    [2.2, -10.5, 1.3, 2.8, 3], [-2.0, -12.5, 1.3, 2.8, 4],
  ];
  for (let i = 0; i < 42; i++) {
    patches.push([(1.5 + random() * 4.6) * (i % 2 ? -1 : 1), -15 - i * 0.81,
      1.0 + random() * 1.65, 1.55 + random() * 2.1, i % palettes.length]);
  }

  for (const [offset, depth, spread, length, palette] of patches) {
    const colors = palettes[palette];
    const count = Math.round((depth > -14 ? 560 : 137) * density);
    for (let i = 0; i < count; i++) {
      const a = random() * Math.PI * 2, r = Math.sqrt(random());
      const z = depth + Math.sin(a) * length * r;
      const x = trail(z) + offset + Math.cos(a) * spread * r;
      const d = Math.abs(x - trail(z));
      if (d < 0.43 + 0.12 * Math.sin(z * 1.3)) continue;
      const floor = ground(x, z);
      const stem = 0.12 + 0.59 * Math.pow(random(), 1.32) + 0.15 * (1 - r);
      const size = 0.062 + 0.152 * Math.pow(random(), 1.73);
      const leaf = leaves[Math.floor(random() * leaves.length)];
      put(x - 0.025, floor + stem * 0.68, z + 0.05, leaf, 0.09 + stem * 0.215, 0, 0.38 + random() * 0.72);
      if (random() > 0.05 + r * 0.31) {
        put(x, floor + stem, z, colors[Math.floor(random() * colors.length)], size, 1 + palette % 3, 0.52 + random() * 0.92);
      }
    }
  }

  for (let i = 0; i < 16000 * density; i++) {
    const z = 6 - 57 * random();
    const dx = (0.49 + Math.pow(random(), 1.6) * 11.8) * (random() < 0.5 ? -1 : 1);
    const x = trail(z) + dx;
    const h = 0.04 + Math.pow(random(), 1.9) * 0.63;
    put(x, ground(x, z) + h, z, leaves[i % leaves.length], 0.07 + h * 0.30, 0, 0.26 + random() * 0.68);
  }

  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new BufferAttribute(new Float32Array(xyz), 3));
  geometry.setAttribute('color', new BufferAttribute(new Float32Array(rgb), 3));
  geometry.setAttribute('width', new BufferAttribute(new Float32Array(widths), 1));
  geometry.setAttribute('kind', new BufferAttribute(new Float32Array(kinds), 1));
  geometry.setAttribute('seed', new BufferAttribute(new Float32Array(seeds), 1));
  return geometry;
}

function valleyFloor() {
  const geometry = new BufferGeometry();
  const xyz: number[] = [], rgb: number[] = [], indices: number[] = [];
  const grass = new Color('#151c14'), clay = new Color('#1c1b14'), color = new Color();
  const random = randomSequence();
  const cols = 192, rows = 228;
  for (let row = 0; row <= rows; row++) {
    const z = 8 - row * 0.28;
    for (let col = 0; col <= cols; col++) {
      const x = (col - cols / 2) * 0.15;
      const d = Math.abs(x - trail(z));
      const dirt = Math.max(0, 1 - d * (1.36 + 0.2 * Math.sin(z * 2.8)));
      xyz.push(x, ground(x, z), z);
      const far = 0.2 + 0.8 * Math.exp(-Math.max(-z - 6, 0) * 0.095);
      color.copy(grass).lerp(clay, dirt * 0.64).multiplyScalar((0.67 + random() * 0.68) * far);
      rgb.push(color.r, color.g, color.b);
      if (row < rows && col < cols) {
        const a = row * (cols + 1) + col, b = a + cols + 1;
        indices.push(a, a + 1, b, a + 1, b + 1, b);
      }
    }
  }
  geometry.setAttribute('position', new BufferAttribute(new Float32Array(xyz), 3));
  geometry.setAttribute('color', new BufferAttribute(new Float32Array(rgb), 3));
  geometry.setIndex(indices);
  return new Mesh(geometry, new MeshBasicMaterial({ vertexColors: true }));
}

export function mountFlowerValley(canvas: HTMLCanvasElement): Valley {
  const renderer = new WebGLRenderer({ canvas, alpha: false, antialias: true, powerPreference: 'default' });
  const scene = new Scene();
  scene.background = new Color('#080b07');
  const camera = new PerspectiveCamera(53, 1, 0.12, 42);
  const reducedDensity = window.innerWidth < 700;
  const geometry = plantBed(reducedDensity ? 0.64 : 1);
  const uniforms = {
    uTime: { value: 0 }, uPixels: { value: 350 }, uBloom: { value: 0 },
    uPointer: { value: new Vector2(8, 8) },
  };
  const material = new ShaderMaterial({ uniforms, vertexShader: plantVertex,
    fragmentShader: plantFragment, vertexColors: true, transparent: true });
  const floor = valleyFloor();
  scene.add(floor, new Points(geometry, material));

  let frame = 0, last = 0, clock = 0, distance = 0, target = 0, paused = false, bloom = false;
  const pointer = new Vector2(8, 8);
  const tilt = new Vector2();
  const rest = new Vector2();

  function resize() {
    const { clientWidth: w, clientHeight: h } = canvas;
    if (w < 1 || h < 1) return;
    const ratio = Math.min(window.devicePixelRatio || 1, reducedDensity ? 1.6 : 2, Math.sqrt(5_200_000 / (w * h)));
    renderer.setPixelRatio(ratio);
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.fov = w < 600 ? 59 : 51;
    camera.updateProjectionMatrix();
    uniforms.uPixels.value = h * ratio * camera.projectionMatrix.elements[5] * 0.5;
    draw();
  }

  function draw() {
    const z = 2.25 - distance;
    const leanX = Math.abs(tilt.x) < 1.5 ? tilt.x : 0;
    const leanY = Math.abs(tilt.y) < 1.5 ? tilt.y : 0;
    const x = trail(z) - 0.13 + leanX * 0.16;
    camera.position.set(x, ground(x, z) + 2.30 + Math.sin(clock * 0.65) * 0.025, z);
    const lookZ = z - 6.3;
    const lookX = trail(lookZ) * 0.55 + leanX * 0.34;
    camera.lookAt(lookX, ground(lookX, lookZ) - 0.54 + leanY * 0.21, lookZ);
    renderer.render(scene, camera);
  }

  function tick(now: number) {
    frame = requestAnimationFrame(tick);
    if (paused || document.hidden) { last = now; return; }
    const dt = Math.min(0.04, (now - (last || now)) / 1000);
    last = now;
    clock += dt;
    if (!bloom) target = Math.min(27, target + dt * 0.18);
    distance += (target - distance) * Math.min(1, dt * 3.4);
    const aim = Math.abs(pointer.x) < 2 ? pointer : rest;
    tilt.lerp(aim, Math.min(1, dt * 2.4));
    if (Math.abs(pointer.x) < 2 && Math.abs(uniforms.uPointer.value.x) > 2) uniforms.uPointer.value.copy(pointer);
    else uniforms.uPointer.value.lerp(pointer, Math.min(1, dt * 6.5));
    uniforms.uBloom.value += ((bloom ? 1 : 0) - uniforms.uBloom.value) * dt * 3.6;
    uniforms.uTime.value = clock;
    draw();
  }

  const observer = new ResizeObserver(resize);
  observer.observe(canvas);
  resize();
  frame = requestAnimationFrame(tick);

  return {
    wander(delta) { target = Math.max(0, Math.min(27, target + delta)); },
    advance() { target = target > 25 ? 0 : Math.min(27, target + 4.4); },
    point(x, y) { pointer.set(x, y); },
    bloom(active) { bloom = active; },
    pause(value) { paused = value; },
    dispose() {
      cancelAnimationFrame(frame);
      observer.disconnect();
      floor.geometry.dispose();
      floor.material.dispose();
      geometry.dispose();
      material.dispose();
      renderer.dispose();
    },
  };
}
