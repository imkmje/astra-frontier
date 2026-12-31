/**
 * 바닥 표시를 가볍게 올리기 (외전 아레나만 켠다. 본편은 예전 그대로 그림판을 통째로 올린다).
 * 예전에는 고리 하나만 움직여도 1024×768 그림판을 통째로(3MB) 다시 올렸다. 난전에서 화면을 그리는 자바스크립트 시간의 넷에 하나가 그 일이었다.
 *  · 병력 발밑의 고리는 그림 장치가 직접 찍는다. 고리 그림은 판마다 한 번만 올린다
 *  · 나머지(스킬 예고 원, 땅의 표식)는 전처럼 그림판에 그리되, 붓이 닿은 자리만 작은 그림판 몇 장에 옮겨 올리고, 닿은 자리가 없으면 올리지 않는다
 * 순서도 전과 같다: 그림판의 것이 밑, 고리가 위. 마지막에 투명도를 곱하지 않은 색으로 풀어 두므로 땅의 셰이더는 달라진 것을 모른다.
 */
import * as THREE from 'three';

/** 붓이 닿은 네모 (그림판의 점) */
export interface Touched { x0: number; y0: number; x1: number; y1: number }
/** 작은 그림판의 한 변 · 흩어진 표식에 쓰는 더 작은 그림판의 두 크기와 그 수 */
export const PATCH = 512, BIT = 128, BIG = 256, BITS = 14;
const TILE = 160, ART = 128, COLS = 4, ROWS = 4, MAX = 160, SIZE = 7;

/** 그림판의 붓질을 엿들어, 실제로 화면에 들어온 자리만 모은다. 그리는 결과는 건드리지 않는다 */
export class BrushWatch {
  private readonly path: Touched = { x0: Infinity, y0: Infinity, x1: -Infinity, y1: -Infinity };
  readonly box: Touched = { x0: Infinity, y0: Infinity, x1: -Infinity, y1: -Infinity };
  /** 닿은 자리를 작은 그림판에 들게 나눈 것. 나눌 수 없으면 null */ bits: Touched[] | null = [];
  constructor(private readonly g: CanvasRenderingContext2D) {
    type Loose = Record<string, (...a: number[]) => unknown>;
    const c = g as unknown as Loose, on = (name: string, before: (...a: number[]) => void): void => { const was = c[name]; if (was) c[name] = (...a: number[]) => { before(...a); return was.apply(g, a); }; };
    const clear = (b: Touched): void => { b.x0 = b.y0 = Infinity; b.x1 = b.y1 = -Infinity; };
    on('beginPath', () => clear(this.path));
    on('moveTo', (x, y) => this.dot(this.path, x, y)); on('lineTo', (x, y) => this.dot(this.path, x, y));
    on('arc', (x, y, r) => this.rect(this.path, x - r, y - r, r * 2, r * 2)); on('ellipse', (x, y, a, b) => { const r = Math.max(a, b); this.rect(this.path, x - r, y - r, r * 2, r * 2); });
    on('quadraticCurveTo', (a, b, x, y) => { this.dot(this.path, a, b); this.dot(this.path, x, y); }); on('bezierCurveTo', (a, b, d, e, x, y) => { this.dot(this.path, a, b); this.dot(this.path, d, e); this.dot(this.path, x, y); });
    on('rect', (x, y, w, h) => this.rect(this.path, x, y, w, h));
    // 길을 따로 만들어 건네는 붓질(Path2D)과 둥근 네모·글자는 닿는 곳을 모르므로 전부 닿은 것으로 친다
    const all = (): void => { this.bits = null; this.box.x0 = this.box.y0 = 0; this.box.x1 = g.canvas.width; this.box.y1 = g.canvas.height; };
    for (const n of ['arcTo', 'roundRect', 'fillText', 'strokeText', 'putImageData']) on(n, all);
    on('fill', (p) => (typeof p === 'object' ? all() : this.stamp(this.path, 1)));
    on('stroke', (p) => (typeof p === 'object' ? all() : this.stamp(this.path, this.pen())));
    const flat = (pad: () => number) => (x: number, y: number, w: number, h: number): void => { const b = { x0: Infinity, y0: Infinity, x1: -Infinity, y1: -Infinity }; this.rect(b, x, y, w, h); this.stamp(b, pad()); };
    on('fillRect', flat(() => 1)); on('strokeRect', flat(() => this.pen()));
    on('drawImage', (_im, ...a) => (a.length === 4 ? flat(() => 1)(a[0], a[1], a[2], a[3]) : all()));
  }
  /** 새 장을 시작한다 */
  reset(): void { const b = this.box; b.x0 = b.y0 = Infinity; b.x1 = b.y1 = -Infinity; this.bits = []; }
  get empty(): boolean { return this.box.x1 <= this.box.x0; }
  private pen(): number { const m = this.g.getTransform(); return this.g.lineWidth * Math.max(Math.hypot(m.a, m.b), Math.hypot(m.c, m.d)) * 1.5 + 2; }
  private dot(b: Touched, x: number, y: number): void { const m = this.g.getTransform(), X = m.a * x + m.c * y + m.e, Y = m.b * x + m.d * y + m.f; if (X < b.x0) b.x0 = X; if (X > b.x1) b.x1 = X; if (Y < b.y0) b.y0 = Y; if (Y > b.y1) b.y1 = Y; }
  private rect(b: Touched, x: number, y: number, w: number, h: number): void { this.dot(b, x, y); this.dot(b, x + w, y); this.dot(b, x, y + h); this.dot(b, x + w, y + h); }
  private stamp(p: Touched, pad: number): void {
    if (!(p.x1 >= p.x0) || this.g.globalAlpha <= 0) return; const { width: W, height: H } = this.g.canvas, b = this.box;
    const x0 = Math.max(0, Math.floor(p.x0 - pad)), y0 = Math.max(0, Math.floor(p.y0 - pad)), x1 = Math.min(W, Math.ceil(p.x1 + pad)), y1 = Math.min(H, Math.ceil(p.y1 + pad)); if (x1 <= x0 || y1 <= y0) return;
    b.x0 = Math.min(b.x0, x0); b.y0 = Math.min(b.y0, y0); b.x1 = Math.max(b.x1, x1); b.y1 = Math.max(b.y1, y1);
    const L = this.bits; if (!L) return; for (const q of L) { const a = Math.min(q.x0, x0), c = Math.min(q.y0, y0), d = Math.max(q.x1, x1), e = Math.max(q.y1, y1); const m = Math.max(x1 - x0, y1 - y0, q.x1 - q.x0, q.y1 - q.y0) > BIT - 2 ? BIG : BIT; if (d - a <= m - 2 && e - c <= m - 2) { q.x0 = a; q.y0 = c; q.x1 = d; q.y1 = e; return; } }
    if (L.length < BITS && x1 - x0 <= BIG - 2 && y1 - y0 <= BIG - 2) L.push({ x0, y0, x1, y1 }); else this.bits = null;
  }
}

/** 그림판에서 옮길 네모 (왼쪽 위와 한 변) */
export interface Patch { x: number; y: number; size: number }
/** 올릴 자리: 작은 네모들(없으면 빈 줄) · 통째로 */
export function patchesOf(w: { box: Touched; bits: Touched[] | null }, W: number, H: number): 'all' | Patch[] {
  const b = w.box; if (b.x1 <= b.x0 || b.y1 <= b.y0) return []; if (W <= PATCH || H <= PATCH) return 'all'; const at = (q: Touched, size: number): Patch => ({ x: Math.max(0, Math.min(W - size, q.x0 - 1)), y: Math.max(0, Math.min(H - size, q.y0 - 1)), size });
  const one = b.x1 - b.x0 <= PATCH - 2 && b.y1 - b.y0 <= PATCH - 2; const L = w.bits?.map((q) => at(q, Math.max(q.x1 - q.x0, q.y1 - q.y0) > BIT - 2 ? BIG : BIT)), cost = L?.reduce((s, q) => s + q.size ** 2, 0) ?? Infinity; if (L && cost < (one ? PATCH ** 2 : W * H * 0.7)) return L; return one ? [at(b, PATCH)] : 'all';
}

const pic = (cv: HTMLCanvasElement): THREE.CanvasTexture => { const t = new THREE.CanvasTexture(cv); t.flipY = false; t.premultiplyAlpha = true; t.generateMipmaps = false; t.minFilter = t.magFilter = THREE.NearestFilter; return t; };
const OVER = { transparent: true, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.OneFactor, blendDstAlpha: THREE.OneMinusSrcAlphaFactor, depthTest: false, depthWrite: false, toneMapped: false } as const;

export class DecalBake {
  /** 땅의 셰이더가 읽는 그림 */ get texture(): THREE.Texture { return this.out.texture; }
  private readonly mix: THREE.WebGLRenderTarget; private readonly out: THREE.WebGLRenderTarget;
  private readonly watch: BrushWatch; private readonly whole: THREE.CanvasTexture; private readonly parts = new Map<string, { tex: THREE.CanvasTexture; g: CanvasRenderingContext2D }>();
  private readonly art: THREE.CanvasTexture; private readonly artG: CanvasRenderingContext2D; private readonly slots = new Map<CanvasImageSource, number>();
  private readonly data = new Float32Array(MAX * SIZE); private n = 0;
  private readonly rings: THREE.Mesh; private readonly buf: THREE.InstancedInterleavedBuffer; private readonly under: THREE.Mesh[]; private readonly last: THREE.Mesh;
  private readonly cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1); private readonly world = new THREE.Scene(); private readonly end = new THREE.Scene(); private readonly junk: Array<{ dispose(): void }> = [];
  private readonly clear = new THREE.Color();
  constructor(private readonly cv: HTMLCanvasElement, g: CanvasRenderingContext2D) {
    const keep = <T extends { dispose(): void }>(x: T): T => { this.junk.push(x); return x; }, canvas = (w: number, h: number) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
    this.watch = new BrushWatch(g);
    const rt = (): THREE.WebGLRenderTarget => keep(new THREE.WebGLRenderTarget(cv.width, cv.height, { depthBuffer: false, generateMipmaps: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter })); this.mix = rt(); this.out = rt();
    this.whole = keep(pic(cv)); 
    const art = canvas(TILE * COLS, TILE * ROWS); this.artG = art.getContext('2d')!; this.art = keep(pic(art)); this.art.generateMipmaps = true; this.art.minFilter = THREE.LinearMipmapLinearFilter; this.art.magFilter = THREE.LinearFilter;
    const quad = keep(new THREE.PlaneGeometry(2, 2));
    // ① 그림판의 것: 점과 점을 하나씩 맞춰 그대로 옮긴다. 네모끼리 겹쳐도 같은 것을 덮어쓸 뿐이다
    this.under = Array.from({ length: BITS }, () => new THREE.Mesh(quad, keep(new THREE.ShaderMaterial({ blending: THREE.NoBlending, depthTest: false, depthWrite: false, toneMapped: false, uniforms: { tex: { value: null }, at: { value: new THREE.Vector4(0, 0, 1, 1) } }, vertexShader: 'uniform vec4 at; varying vec2 q; void main(){ q = uv; gl_Position = vec4((at.xy + uv * at.zw) * 2.0 - 1.0, 0.0, 1.0); }', fragmentShader: 'uniform sampler2D tex; varying vec2 q; void main(){ gl_FragColor = texture2D(tex, q); }' }))));
    // ② 고리: 앞의 것 위에 뒤의 것
    const geo = keep(new THREE.InstancedBufferGeometry()); geo.index = quad.index; geo.setAttribute('position', quad.attributes.position); this.buf = new THREE.InstancedInterleavedBuffer(this.data, SIZE); this.buf.setUsage(THREE.DynamicDrawUsage);
    geo.setAttribute('spot', new THREE.InterleavedBufferAttribute(this.buf, 4, 0)); geo.setAttribute('look', new THREE.InterleavedBufferAttribute(this.buf, 3, 4));
    this.rings = new THREE.Mesh(geo, keep(new THREE.ShaderMaterial({ ...OVER, uniforms: { tex: { value: this.art }, cell: { value: new THREE.Vector4(1 / COLS, 1 / ROWS, ART / TILE / COLS / 2, ART / TILE / ROWS / 2) } }, vertexShader: 'attribute vec4 spot; attribute vec3 look; uniform vec4 cell; varying vec2 q; varying float k; void main(){ float c = cos(look.x), s = sin(look.x); vec2 p = position.xy; k = look.z; q = (vec2(mod(look.y, ' + COLS + '.0), floor(look.y / ' + COLS + '.0)) + 0.5) * cell.xy + p * cell.zw; p = vec2(p.x * c - p.y * s, p.x * s + p.y * c) * spot.zw; gl_Position = vec4(spot.xy + p, 0.0, 1.0); }', fragmentShader: 'uniform sampler2D tex; varying vec2 q; varying float k; void main(){ gl_FragColor = texture2D(tex, q, -0.6) * k; }' })));
    this.rings.renderOrder = 1; for (const o of [...this.under, this.rings]) { o.frustumCulled = false; this.world.add(o); }
    // ③ 그림판에서 읽어 올리던 것과 같은 꼴(투명도를 곱하지 않은 색)로 푼다
    this.last = new THREE.Mesh(quad, keep(new THREE.ShaderMaterial({ uniforms: { tex: { value: this.mix.texture } }, blending: THREE.NoBlending, depthTest: false, depthWrite: false, toneMapped: false, vertexShader: 'varying vec2 q; void main(){ q = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }', fragmentShader: 'uniform sampler2D tex; varying vec2 q; void main(){ vec4 c = texture2D(tex, q); gl_FragColor = c.a > 0.0 ? vec4(c.rgb / c.a, c.a) : vec4(0.0); }' }))); this.last.frustumCulled = false; this.end.add(this.last);
    for (const s of [this.world, this.end]) s.matrixWorldAutoUpdate = false;
  }
  /** 그림판을 새로 그리기 바로 전에 */
  begin(): void { this.watch.reset(); this.n = 0; }
  /** 고리 하나. (x, y) 는 덮는 네모 안의 자리(0~1), (rx, ry) 는 반지름, turn 은 몸이 향한 쪽. 자리가 없으면 false (그림판에 그린다) */
  ring(im: HTMLCanvasElement, x: number, y: number, rx: number, ry: number, turn: number, alpha: number): boolean {
    let s = this.slots.get(im);
    if (s === undefined) { if (this.slots.size >= COLS * ROWS || im.width !== ART) return false; s = this.slots.size; this.slots.set(im, s); this.artG.drawImage(im, (s % COLS) * TILE + (TILE - ART) / 2, Math.floor(s / COLS) * TILE + (TILE - ART) / 2); this.art.needsUpdate = true; }
    if (this.n >= MAX) return false; const o = this.n++ * SIZE, D = this.data; D[o] = x * 2 - 1; D[o + 1] = y * 2 - 1; D[o + 2] = rx * 2; D[o + 3] = ry * 2; D[o + 4] = turn; D[o + 5] = s; D[o + 6] = alpha; return true;
  }
  /** 모은 것을 한 장으로 굽는다 */
  bake(r: THREE.WebGLRenderer): void {
    const W = this.cv.width, H = this.cv.height, p = patchesOf(this.watch, W, H), n = p === 'all' ? 1 : p.length;
    this.under.forEach((o, i) => {
      o.visible = i < n; if (i >= n) return; const u = (o.material as THREE.ShaderMaterial).uniforms, at = u.at.value as THREE.Vector4;
      if (p === 'all') { this.whole.needsUpdate = true; u.tex.value = this.whole; at.set(0, 0, 1, 1); return; }
      const { x, y, size } = p[i], { tex, g } = this.partOf(size, i); g.globalCompositeOperation = 'copy'; g.drawImage(this.cv, x, y, size, size, 0, 0, size, size); tex.needsUpdate = true; u.tex.value = tex; at.set(x / W, y / H, size / W, size / H);
    });
    (this.rings.geometry as THREE.InstancedBufferGeometry).instanceCount = this.n; this.rings.visible = this.n > 0; if (this.n) { this.buf.clearUpdateRanges(); this.buf.addUpdateRange(0, this.n * SIZE); this.buf.needsUpdate = true; }
    const was = r.getRenderTarget(), a = r.getClearAlpha(), auto = r.autoClear; r.getClearColor(this.clear); r.autoClear = false; r.setClearColor(0, 0);
    r.setRenderTarget(this.mix); r.clear(true, false, false); if (n || this.n) r.render(this.world, this.cam); r.setRenderTarget(this.out); r.render(this.end, this.cam);
    r.setRenderTarget(was); r.setClearColor(this.clear, a); r.autoClear = auto;
  }
  private partOf(size: number, i: number): { tex: THREE.CanvasTexture; g: CanvasRenderingContext2D } {
    const k = `${size},${i}`; let v = this.parts.get(k); if (!v) { const c = document.createElement('canvas'); c.width = c.height = size; this.parts.set(k, v = { tex: pic(c), g: c.getContext('2d')! }); this.junk.push(v.tex); } return v;
  }
  dispose(): void { for (const x of this.junk) x.dispose(); }
}
