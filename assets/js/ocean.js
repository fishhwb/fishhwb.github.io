// The water. One WebGL canvas behind the content that follows the dive:
//
//   sunlit    caustics and light shafts
//   twilight  the shafts fade, bubbles thin out, marine snow starts
//   midnight  slow glowing currents and bioluminescent plankton
//   abyss     mostly plankton, which lights up when you move through it
//
// The page's own CSS gradients stay underneath, so if this can't run (no WebGL,
// reduced motion, low-power device) the page just falls back to the CSS version.
// It stops while the tab is hidden and drops its resolution if frames are slow.
import { $, lowPower, rand, reducedMotion } from './util.js';

const MAX_PIXELS = 1.5e6;
const FLOATS = 7; // x, y, size, alpha, softness, kind, hue

const WATER_VERTEX = `
attribute vec2 a_pos;
void main() { gl_Position = vec4(a_pos, 0., 1.); }`;

const WATER_FRAGMENT = `
precision highp float;
uniform vec2 u_size;     // css pixels
uniform float u_scale;   // canvas pixels per css pixel
uniform float u_time;
uniform float u_scroll;
uniform vec3 u_depth;    // metres at the top, middle and bottom of the screen
uniform float u_surface; // where the waterline is on screen

float hash(vec2 p) {
  p = fract(p * vec2(123.34, 345.45));
  p += dot(p, p + 34.345);
  return fract(p.x * p.y);
}
vec2 hash2(vec2 p) { float n = hash(p); return vec2(n, hash(p + n + 7.3)); }

float noise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  f = f * f * (3. - 2. * f);
  return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x),
             mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y);
}
float fbm(vec2 p) {
  float sum = 0., amp = .5;
  for (int i = 0; i < 4; i++) { sum += amp * noise(p); p = mat2(1.6, 1.2, -1.2, 1.6) * p; amp *= .5; }
  return sum;
}

// Bright where two drifting cells meet, which is roughly how ripples focus sunlight.
float web(vec2 p, float t) {
  vec2 cell = floor(p), f = fract(p);
  float near = 8., next = 8.;
  for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) {
    vec2 o = vec2(x, y);
    vec2 r = o + .5 + .42 * sin(t + 6.2831 * hash2(cell + o)) - f;
    float d = dot(r, r);
    if (d < near) { next = near; near = d; } else if (d < next) next = d;
  }
  return 1. - smoothstep(0., .34, sqrt(next) - sqrt(near));
}

void main() {
  vec2 p = gl_FragCoord.xy / u_scale;
  p.y = u_size.y - p.y;
  float v = p.y / u_size.y;
  float depth = v < .5 ? mix(u_depth.x, u_depth.y, v * 2.) : mix(u_depth.y, u_depth.z, v * 2. - 1.);
  vec2 world = vec2(p.x, p.y + u_scroll);
  vec3 light = vec3(0.);
  float shade = 0.;

  // caustics
  float under = smoothstep(u_surface, u_surface + 70., p.y);
  float sun = under * (1. - smoothstep(110., 420., depth));
  if (sun > .001) {
    vec2 q = world / 210.;
    q += .22 * vec2(noise(q * 1.7 + u_time * .12), noise(q * 1.7 - u_time * .1 + 9.));
    float c = web(q, u_time * .55) * .7 + web(q * 1.9 + 4., u_time * .7) * .4;
    c = pow(c, 2.2);
    light += vec3(.86, 1., .96) * c * sun * .52;
    shade += sun * .13 * (1. - c);
  }

  // light shafts, fanning out from the sun above the page
  float shafts = under * smoothstep(20., 90., depth) * (1. - smoothstep(420., 1050., depth));
  if (shafts > .001) {
    float a = (p.x - u_size.x * .62) / (p.y + u_size.y * .9);
    float r = noise(vec2(a * 9. + u_time * .05, u_time * .09))
            * noise(vec2(a * 23. - u_time * .07, u_time * .13 + 5.));
    r = smoothstep(.16, .72, r) * (1. - .75 * v);
    light += vec3(.62, .93, 1.) * r * shafts * .55;
  }

  // slow glowing currents in the dark
  float dark = smoothstep(650., 1500., depth) * (1. - .45 * smoothstep(3800., 4500., depth));
  if (dark > .001) {
    vec2 q = vec2(world.x / 900., (p.y + u_scroll * .6) / 520.);
    float warp = fbm(q + vec2(u_time * .018, -u_time * .012));
    float band = fbm(q * 1.4 + warp * 1.9 + vec2(-u_time * .02, 3.));
    float glow = smoothstep(.46, .82, band);
    vec3 tint = mix(vec3(.02, .42, .5), vec3(.3, .16, .62), smoothstep(.35, .65, warp));
    light += tint * glow * dark * .5;
  }

  // a touch of grain stops the dark gradients from banding
  light += (hash(p + fract(u_time)) - .5) / 160.;
  light = clamp(light, 0., 1.);
  float glowAlpha = max(light.r, max(light.g, light.b));
  vec3 color = light + vec3(.03, .42, .5) * shade * (1. - glowAlpha);
  gl_FragColor = vec4(color, glowAlpha + shade * (1. - glowAlpha));
}`;

const PARTICLE_VERTEX = `
attribute vec4 a_point;  // x, y, size, alpha
attribute vec3 a_look;   // softness, kind, hue
uniform vec2 u_size;
uniform float u_scale;
varying float v_alpha;
varying vec3 v_look;
void main() {
  gl_Position = vec4(a_point.x / u_size.x * 2. - 1., 1. - a_point.y / u_size.y * 2., 0., 1.);
  gl_PointSize = a_point.z * u_scale;
  v_alpha = a_point.w;
  v_look = a_look;
}`;

const PARTICLE_FRAGMENT = `
precision mediump float;
varying float v_alpha;
varying vec3 v_look;
void main() {
  vec2 p = gl_PointCoord * 2. - 1.;
  float d = length(p);
  if (d > 1.) discard;
  vec3 color; float a;
  if (v_look.y < .5) {                       // marine snow
    a = 1. - smoothstep(1. - v_look.x, 1., d);
    color = vec3(.82, .93, 1.);
  } else if (v_look.y < 1.5) {               // bubble
    float rim = smoothstep(.62, .9, d) * (1. - smoothstep(.92, 1., d));
    float shine = 1. - smoothstep(.0, .3, length(p - vec2(-.38, -.42)));
    a = rim * .8 + shine * .9 + .07;
    color = vec3(.93, 1., 1.);
  } else {                                   // plankton
    float core = 1. - smoothstep(.0, .2, d);
    a = core + pow(1. - d, 3.) * .55;
    color = v_look.z < .5 ? mix(vec3(.3, .95, 1.), vec3(.4, 1., .72), v_look.z * 2.)
                          : mix(vec3(.4, 1., .72), vec3(.72, .55, 1.), v_look.z * 2. - 1.);
    color = mix(color, vec3(1.), core * .6);
  }
  a = clamp(a * v_alpha, 0., 1.);
  gl_FragColor = vec4(color * a, a);
}`;

const SNOW = 0, BUBBLE = 1, PLANKTON = 2;

const smoothstep = (from, to, x) => {
  const t = Math.min(1, Math.max(0, (x - from) / (to - from)));
  return t * t * (3 - 2 * t);
};

// How visible each kind is at a given depth.
const presence = {
  [SNOW]: (depth) => smoothstep(150, 700, depth) * 0.75,
  [BUBBLE]: (depth) => smoothstep(22, 60, depth) * (1 - smoothstep(350, 900, depth)),
  [PLANKTON]: (depth) => smoothstep(700, 1600, depth),
};

function createParticles(width) {
  const amount = Math.min(1, width / 1300);
  const make = (kind, count, build) =>
    Array.from({ length: Math.round(count * amount) }, () => ({
      kind, x: Math.random(), y: Math.random(), vx: 0, vy: 0, energy: 0,
      phase: rand(0, 6.28), hue: Math.random(), ...build(),
    }));
  return [
    ...make(SNOW, 150, () => {
      const near = Math.random() ** 3; // mostly small and far away
      return { near, size: 2 + near * 13, alpha: 0.75 - near * 0.6, soft: 0.5 + near * 0.5, speed: 7 + near * 22 };
    }),
    ...make(BUBBLE, 46, () => {
      const near = Math.random() ** 2;
      return { near, size: 5 + near * 20, alpha: 0.3 + near * 0.35, soft: 0, speed: -(26 + near * 60) };
    }),
    ...make(PLANKTON, 110, () => {
      const near = Math.random() ** 2;
      return { near, size: 9 + near * 20, alpha: 0.4, soft: 0, speed: rand(-4, 5) };
    }),
  ];
}

function program(gl, vertex, fragment) {
  const result = gl.createProgram();
  for (const [type, source] of [[gl.VERTEX_SHADER, vertex], [gl.FRAGMENT_SHADER, fragment]]) {
    const shader = gl.createShader(type);
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    gl.attachShader(result, shader);
  }
  gl.linkProgram(result);
  if (!gl.getProgramParameter(result, gl.LINK_STATUS)) {
    throw new Error('Ocean shader: ' + (gl.getProgramInfoLog(result) || 'failed to link'));
  }
  return { id: result, uniform: (name) => gl.getUniformLocation(result, name), attribute: (name) => gl.getAttribLocation(result, name) };
}

export function initOcean() {
  const canvas = $('.ocean');
  if (!canvas || reducedMotion || lowPower) return;
  const gl = canvas.getContext('webgl', { antialias: false, depth: false, powerPreference: 'low-power' });
  if (!gl) return;

  const water = program(gl, WATER_VERTEX, WATER_FRAGMENT);
  const points = program(gl, PARTICLE_VERTEX, PARTICLE_FRAGMENT);
  const waterUniforms = Object.fromEntries(['u_size', 'u_scale', 'u_time', 'u_scroll', 'u_depth', 'u_surface'].map((n) => [n, water.uniform(n)]));
  const pointUniforms = { u_size: points.uniform('u_size'), u_scale: points.uniform('u_scale') };
  const a_pos = water.attribute('a_pos');
  const a_point = points.attribute('a_point');
  const a_look = points.attribute('a_look');

  const screen = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, screen);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  const pointBuffer = gl.createBuffer();
  gl.enable(gl.BLEND);
  gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);

  let width = 0, height = 0, scale = 1, quality = 1, drawnQuality = 0;
  let particles = [], data = new Float32Array(0);
  let view = [0, 0, 0];
  let surface = 0;
  let lastScroll = scrollY;
  const pointer = { x: -999, y: -999, dx: 0, dy: 0 };

  function resize() {
    const { clientWidth, clientHeight } = canvas;
    if (clientWidth === width && clientHeight === height && quality === drawnQuality) return;
    if (clientWidth !== width) {
      particles = createParticles(clientWidth);
      data = new Float32Array(particles.length * FLOATS);
    }
    width = clientWidth;
    height = clientHeight;
    drawnQuality = quality;
    scale = Math.min(devicePixelRatio, 1.5, Math.sqrt(MAX_PIXELS / (width * height))) * quality;
    canvas.width = Math.round(width * scale);
    canvas.height = Math.round(height * scale);
    gl.viewport(0, 0, canvas.width, canvas.height);
  }

  function moveParticles(time, delta) {
    const scrolled = scrollY - lastScroll;
    lastScroll = scrollY;
    const push = Math.min(1, Math.hypot(pointer.dx, pointer.dy) / 14);

    particles.forEach((p, i) => {
      const margin = 40;
      const spanX = width + margin * 2;
      const spanY = height + margin * 2;
      p.vx *= 0.95;
      p.vy *= 0.95;
      // near things slide past faster than far things as you scroll
      p.y += ((p.speed + p.vy) * delta - scrolled * (0.25 + p.near * 0.75)) / spanY;
      p.x += ((Math.sin(time * 0.35 + p.phase) * (5 + p.near * 9) + p.vx) * delta) / spanX;
      p.x -= Math.floor(p.x);
      p.y -= Math.floor(p.y);

      const x = p.x * spanX - margin;
      const y = p.y * spanY - margin;
      const t = Math.min(1, Math.max(0, y / height)) * 2;
      const depth = t < 1 ? view[0] + (view[1] - view[0]) * t : view[1] + (view[2] - view[1]) * (t - 1);

      const reach = 150;
      const distance = Math.hypot(x - pointer.x, y - pointer.y);
      if (push > 0.05 && distance < reach) {
        const force = (1 - distance / reach) * push;
        p.energy = Math.min(1, p.energy + force * 0.5);
        p.vx += pointer.dx * force * 2.2;
        p.vy += pointer.dy * force * 2.2;
      }
      p.energy *= Math.exp(-delta * 0.9);

      let alpha = p.alpha;
      let size = p.size;
      if (p.kind === PLANKTON) {
        const twinkle = Math.max(0, Math.sin(time * 0.6 + p.phase * 3)) ** 3;
        alpha = 0.16 + twinkle * 0.5 + p.energy;
        size *= 1 + p.energy * 1.1;
      }
      data.set([x, y, size, y < surface + 20 ? 0 : alpha * presence[p.kind](depth), p.soft, p.kind, p.hue], i * FLOATS);
    });
    pointer.dx *= 0.8;
    pointer.dy *= 0.8;
  }

  function draw(time) {
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);

    gl.useProgram(water.id);
    gl.uniform2f(waterUniforms.u_size, width, height);
    gl.uniform1f(waterUniforms.u_scale, scale);
    gl.uniform1f(waterUniforms.u_time, time);
    gl.uniform1f(waterUniforms.u_scroll, scrollY);
    gl.uniform3f(waterUniforms.u_depth, ...view);
    gl.uniform1f(waterUniforms.u_surface, surface);
    gl.bindBuffer(gl.ARRAY_BUFFER, screen);
    gl.enableVertexAttribArray(a_pos);
    gl.vertexAttribPointer(a_pos, 2, gl.FLOAT, false, 0, 0);
    gl.drawArrays(gl.TRIANGLES, 0, 3);

    gl.useProgram(points.id);
    gl.uniform2f(pointUniforms.u_size, width, height);
    gl.uniform1f(pointUniforms.u_scale, scale);
    gl.bindBuffer(gl.ARRAY_BUFFER, pointBuffer);
    gl.bufferData(gl.ARRAY_BUFFER, data, gl.DYNAMIC_DRAW);
    gl.enableVertexAttribArray(a_point);
    gl.enableVertexAttribArray(a_look);
    gl.vertexAttribPointer(a_point, 4, gl.FLOAT, false, FLOATS * 4, 0);
    gl.vertexAttribPointer(a_look, 3, gl.FLOAT, false, FLOATS * 4, 16);
    gl.drawArrays(gl.POINTS, 0, particles.length);
  }

  let request = 0, previous = 0, frames = 0, slowTime = 0;
  const started = rand(0, 200); // a different bit of sea each visit

  function frame(now) {
    request = requestAnimationFrame(frame);
    const elapsed = previous ? now - previous : 16;
    previous = now;

    // every 45 frames: if we're averaging under ~40fps, render fewer pixels
    if (elapsed < 250) { frames++; slowTime += elapsed; }
    if (frames === 45) {
      if (slowTime / frames > 25 && quality > 0.35) { quality *= 0.75; resize(); }
      frames = 0;
      slowTime = 0;
    }

    const time = started + now / 1000;
    moveParticles(time, Math.min(elapsed, 50) / 1000);
    draw(time);
  }

  function setRunning(run) {
    cancelAnimationFrame(request);
    previous = frames = slowTime = 0;
    if (run) request = requestAnimationFrame(frame);
  }

  const waterline = $('.waterline');
  addEventListener('depth', (event) => {
    view = event.detail.view;
    surface = waterline.getBoundingClientRect().top + 50; // front wave crest
  });
  addEventListener('resize', resize);
  addEventListener('pointermove', ({ clientX, clientY }) => {
    if (pointer.x > -999) {
      pointer.dx += clientX - pointer.x;
      pointer.dy += clientY - pointer.y;
    }
    pointer.x = clientX;
    pointer.y = clientY;
  }, { passive: true });
  document.addEventListener('visibilitychange', () => setRunning(!document.hidden));
  canvas.addEventListener('webglcontextlost', () => {
    cancelAnimationFrame(request);
    document.documentElement.classList.remove('has-ocean');
  });

  resize();
  document.documentElement.classList.add('has-ocean');
  setRunning(!document.hidden);
}
