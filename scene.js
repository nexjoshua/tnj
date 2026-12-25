// Taste 'n Joy 3D scene. The food is the shop's own photographs, given real depth and light.
// Each object sits over a ".stage" element, so moving a .stage in the CSS moves the food.
import * as THREE from './vendor/three.module.min.js';
const calm = matchMedia('(prefers-reduced-motion:reduce)').matches, phone = Math.min(innerWidth, innerHeight) < 600;
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v)), mix = (a, b, t) => a + (b - a) * t;
const span = (v, a, b) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };
const canvas = document.getElementById('gl');
const renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true });
renderer.outputColorSpace = THREE.LinearSRGBColorSpace; // photographs are shown exactly as graded
const scene = new THREE.Scene(), FOV = 24, DIST = 16, cam = new THREE.PerspectiveCamera(FOV, 1, .1, 60); cam.position.z = DIST;
const light = new THREE.Vector3(-.45, .55, .8).normalize(), loader = new THREE.TextureLoader();
const tex = f => { const t = loader.load('media/' + f, wake); t.anisotropy = renderer.capabilities.getMaxAnisotropy(); return t; };

const SDF = `float rr(vec2 p, vec2 b, float r){ vec2 q = abs(p) - b + r; return length(max(q, 0.)) + min(max(q.x, q.y), 0.) - r; }`;
function item(name, w, d, H, r, wall, plastic) {
  const map = tex(name + '.jpg'), dep = tex(name + '-depth.png'), size = new THREE.Vector2(w, d);
  const u = { map: { value: map }, dep: { value: dep }, size: { value: size }, H: { value: H }, r: { value: r }, wall: { value: wall }, L: { value: light }, plastic: { value: plastic ? 1 : 0 } };
  const top = new THREE.Mesh(new THREE.PlaneGeometry(w, d, phone ? 200 : 320, phone ? 150 : 240), new THREE.ShaderMaterial({
    uniforms: u, transparent: true,
    vertexShader: `uniform sampler2D dep; uniform float H; varying vec2 vUv; varying vec3 vP;
      void main(){ vUv = uv; vec3 p = position; p.z += (texture2D(dep, uv).r * 1.25 - 1.) * H; vec4 m = modelViewMatrix * vec4(p, 1.); vP = m.xyz; gl_Position = projectionMatrix * m; }`,
    fragmentShader: `uniform sampler2D map, dep; uniform vec2 size; uniform float H, r, wall, plastic; uniform vec3 L; uniform mat3 normalMatrix; varying vec2 vUv; varying vec3 vP; ${SDF}
      void main(){
        float e = rr((vUv - .5) * size, size * .5, r); float aa = fwidth(e); float a = 1. - smoothstep(-aa * 1.5, 0., e); if (a < .01) discard;
        vec2 px = vec2(2.5 / 400., 2.5 / 300.);
        float hx = texture2D(dep, vUv + vec2(px.x, 0.)).r - texture2D(dep, vUv - vec2(px.x, 0.)).r, hy = texture2D(dep, vUv + vec2(0., px.y)).r - texture2D(dep, vUv - vec2(0., px.y)).r;
        float inFood = smoothstep(wall * .8, wall * 1.25, -e);
        vec3 n = normalize(vec3(-hx * 1.25 * H / (2. * px.x * size.x), -hy * 1.25 * H / (2. * px.y * size.y), 1.));
        vec3 N = normalize(normalMatrix * mix(vec3(0., 0., 1.), n, .35 + .65 * inFood)), V = normalize(-vP), U = normalize(normalMatrix * vec3(0., 0., 1.));
        vec3 c = texture2D(map, vUv).rgb; float lum = dot(c, vec3(.3, .59, .11));
        float rel = (dot(N, L) + .35) / (dot(U, L) + .35); c *= mix(1., clamp(rel, .45, 1.6), .5);
        float s = pow(max(dot(reflect(-L, N), V), 0.), 26.); c += s * vec3(1., .95, .88) * (.05 + .3 * lum) * mix(1., .55, inFood);
        gl_FragColor = vec4(c, a);
      }` }));
  // outer wall, following the same rounded outline
  const n = 240, pos = [], uv = [], nor = [], idx = [], hx = w / 2 - r, hz = d / 2 - r, rows = plastic ? [[0, 0], [0, -.09], [-.035, -.1], [-.1, -1]] : [[0, 0], [.004, -.07], [-.03, -.1], [-.07, -.14], [-.2, -1]];
  rows.forEach(([o, y], j) => { for (let i = 0; i <= n; i++) { const a = i / n * Math.PI * 2, c = Math.cos(a), s = Math.sin(a), k = 60, sx = Math.sign(c) * Math.min(1, Math.abs(c) * k), sy = Math.sign(s) * Math.min(1, Math.abs(s) * k); pos.push(sx * hx + c * (r + o), sy * hz + s * (r + o), y * H); uv.push(i / n, j / (rows.length - 1)); nor.push(c, s, .1); } });
  for (let j = 0; j < rows.length - 1; j++) for (let i = 0; i < n; i++) { const a = j * (n + 1) + i, b = a + n + 1; idx.push(a, b, a + 1, b, b + 1, a + 1); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx);
  const side = new THREE.Mesh(g, new THREE.ShaderMaterial({ uniforms: u, transparent: plastic, side: THREE.DoubleSide,
    vertexShader: `varying vec3 vN, vO; varying vec2 vUv; void main(){ vUv = uv; vO = position; vN = normalize(normalMatrix * normal); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`,
    fragmentShader: `uniform float plastic, H; uniform vec3 L; varying vec3 vN, vO; varying vec2 vUv;
      void main(){ float k = -vO.z / H, rib = sin((vO.x + vO.y) * 58.) * .5 + .5, lit = dot(normalize(vN), L) * .5 + .5;
        float band = smoothstep(.1, .3, k) * (1. - smoothstep(.5, 1., k));
        vec3 foil = vec3(mix(.2, .74, lit) * mix(1., .5 + .5 * rib, smoothstep(.12, .2, k) * .7) + band * .1 - k * .16); if (k < .11) foil = vec3(mix(.5, .86, lit));
        vec3 pl = vec3(.80, .76, .77) * mix(.7, 1.05, lit);
        gl_FragColor = plastic > .5 ? vec4(k < .11 ? pl * 1.08 : pl * .84, k < .11 ? .9 : .62) : vec4(foil, 1.); }` }));
  const shade = new THREE.Mesh(new THREE.PlaneGeometry(w * 1.9, d * 2), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { size: { value: size }, r: { value: r }, k: { value: .5 }, q: { value: new THREE.Vector2(w * 1.9, d * 2) } },
    vertexShader: `varying vec2 v; uniform vec2 q; void main(){ v = (uv - .5) * q; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`,
    fragmentShader: `varying vec2 v; uniform vec2 size; uniform float r, k; ${SDF} void main(){ float s = rr(v - vec2(.13, -.15), size * .46, r); float a = (1. - smoothstep(-.35, .5, s)) * k + (1. - smoothstep(-.1, .1, rr(v - vec2(.02, -.03), size * .45, r))) * k * .6; gl_FragColor = vec4(.05, .015, .015, min(a, .85)); }` }));
  shade.position.z = -H * 1.01; shade.renderOrder = -1; side.renderOrder = 0; top.renderOrder = 1;
  const spin = new THREE.Group(), tilt = new THREE.Group(); spin.add(shade, side, top); tilt.add(spin); scene.add(tilt);
  return { tilt, spin, shade, w, d };
}
const S = item('sisig', 3.4, 2.55, .5, .42, .3, false), K = item('kare', 3.4, 2.55, .5, .42, .24, false);
const trio = [item('tub', 1.2, 1.74, .42, .17, .08, true), item('sisig', 2.5, 1.875, .42, .31, .22, false), item('sisig', 3.4, 2.55, .5, .42, .3, false)];
S.shade.material.uniforms.k.value = .62; K.shade.material.uniforms.k.value = .3; trio.forEach(t => t.shade.material.uniforms.k.value = .26);

// soft steam above the first tray
const steam = new THREE.Mesh(new THREE.PlaneGeometry(3.2, 3), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, depthTest: false, uniforms: { t: { value: 0 }, a: { value: 0 } },
  vertexShader: `varying vec2 v; void main(){ v = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`,
  fragmentShader: `varying vec2 v; uniform float t, a; float h(vec2 p){ return fract(sin(dot(p, vec2(41.3, 289.1))) * 43758.5); } float n(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(h(i), h(i + vec2(1, 0)), f.x), mix(h(i + vec2(0, 1)), h(i + 1.), f.x), f.y); }
    void main(){ vec2 p = v; p.x += (n(vec2(v.y * 2.4 - t * .28, 3.)) - .5) * .3 * v.y; float f = n(vec2(p.x * 5., p.y * 1.7 - t * .42)) * .6 + n(vec2(p.x * 11. + 5., p.y * 3.6 - t * .7)) * .4; float m = smoothstep(0., .22, v.y) * (1. - smoothstep(.4, 1., v.y)) * smoothstep(0., .3, v.x) * (1. - smoothstep(.7, 1., v.x)); gl_FragColor = vec4(1., .96, .93, smoothstep(.42, .85, f) * m * a); }` }));
steam.renderOrder = 5; scene.add(steam);

const $ = q => document.querySelector(q), E = { hero: $('#hero'), hs: $('#hero .stage'), det: $('#detail'), ds: $('#detail .stage'), ks: $('#karekare .stage'), ts: [...document.querySelectorAll('#menu .stage')] };
let W, Hh, vh, vw;
function resize() { W = canvas.clientWidth; Hh = canvas.clientHeight; renderer.setPixelRatio(Math.min(devicePixelRatio || 1, phone ? 2 : 1.75)); renderer.setSize(W, Hh, false); cam.aspect = W / Hh; cam.updateProjectionMatrix(); vh = 2 * DIST * Math.tan(FOV * Math.PI / 360); vw = vh * W / Hh; wake(); }
const box = e => { const r = e.getBoundingClientRect(); return { x: ((r.left + r.width / 2) / W - .5) * vw, y: (.5 - (r.top + r.height / 2) / Hh) * vh, w: r.width / W * vw, h: r.height / Hh * vh }; };
const pose = (o, x, y, s, tx, rz, ty = 0) => { o.tilt.position.set(x, y, 0); o.tilt.scale.setScalar(s); o.tilt.rotation.set(tx, ty, 0); o.spin.rotation.z = rz; return o.tilt.visible = Math.abs(y) < vh / 2 + s * 2.3; };
// the four close-ups: where on the photo to look (from left, from top), and how close
const SPOTS = [[.62, .6, 1.95], [.22, .46, 1.8], [.745, .3, 2.1], [.49, .5, 1.9]];
let mx = 0, my = 0, sx = 0, sy = 0, step = -1;
function frame(now) {
  const t = calm ? 0 : now / 1000; sx += (mx - sx) * .06; sy += (my - sy) * .06;
  const a = box(E.hs), b = box(E.ds), m = span(-E.hero.getBoundingClientRect().top / Hh, .1, .95), r = E.det.getBoundingClientRect(), l = clamp(-r.top / Math.max(1, r.height - Hh)), f = clamp((l - .06) / .8) * 3, i = Math.min(2, Math.floor(f)), g = span(f - i, .25, .8), z = span(l, .87, .99);
  const p = SPOTS[i], q = SPOTS[i + 1], u = mix(p[0], q[0], g), v = mix(p[1], q[1], g), zoom = mix(p[2], q[2], g) - Math.sin(g * Math.PI) * .35;
  const s0 = Math.min(a.w / 3.7, a.h / 2.75), sf = Math.max(b.w / 3.4, b.h / 2.55), s = mix(mix(s0, sf * zoom * .8, m), Math.min(b.w / 3.9, b.h / 3), z), tx = mix(mix(-.72, -.16, m), -.45, z);
  const near = m * s * (1 - z); pose(S, mix(a.x, b.x, m) - (u - .5) * 3.4 * near, mix(a.y, b.y, m) + (v - .5) * 2.55 * near * Math.cos(tx), s, tx + sy * .07, mix(.2 + Math.sin(t * .35) * .025, 0, m) + sx * .05 * (1 - m), sx * .1);
  steam.visible = m < .6 && S.tilt.visible; steam.material.uniforms.t.value = now / 1000; steam.material.uniforms.a.value = calm ? 0 : .5 * (1 - m / .6); steam.scale.setScalar(s0); steam.position.set(a.x - .1 * s0, a.y + 1.15 * s0, 2);
  const st = Math.round(f); if (st !== step) { step = st; dispatchEvent(new CustomEvent('layer', { detail: st })); }
  const k = box(E.ks), kp = clamp(.5 + k.y / vh); pose(K, k.x, k.y, Math.min(k.w / 3.75, k.h / 2.7), mix(-.95, -.4, kp) + sy * .05, mix(-.42, -.1, kp), sx * .1);
  const c = E.ts.map(box), un = Math.min(c[0].w / 1.45, c[1].w / 2.75, c[2].w / 3.65, c[0].h / 2.5);
  trio.forEach((o, j) => pose(o, c[j].x, c[j].y, un, -.62 + sy * .05, 0, sx * .12));
  renderer.render(scene, cam); return S.tilt.visible || Math.abs(mx - sx) + Math.abs(my - sy) > .002;
}
let raf = 0, idle = 0;
function loop(now) { raf = 0; idle = frame(now) && !calm ? 0 : idle + 1; if (idle < 30 && !document.hidden && !window.__still) raf = requestAnimationFrame(loop); }
function wake() { idle = 0; if (!raf && W && !window.__still) raf = requestAnimationFrame(loop); }
addEventListener('scroll', wake, { passive: true }); addEventListener('resize', resize); document.addEventListener('visibilitychange', wake);
if (!calm) addEventListener('pointermove', e => { if (e.pointerType !== 'mouse') return; mx = e.clientX / W * 2 - 1; my = e.clientY / Hh * 2 - 1; wake(); }, { passive: true });
resize(); document.documentElement.classList.add('has3d'); window.__frame = () => frame(performance.now());
