/** 갑옷 부품 틀: 어떤 몸매에도 제자리에 붙는다. 모양·재질·무늬는 영웅마다 넘겨준다 */
import * as THREE from 'three';
import { ball, M, ring, sweep } from './bits';
import { curve, ramp, sym, type Axis, type Forge, type Groove, type P2, type Plate } from './forge';

export const PI = Math.PI;
type P3 = [number, number, number];
type Mat = THREE.Material;
export const move = (p: P2[], s: number, l = 0): P2[] => p.map(([a, b]) => [a + s, b + l]);
/** 각진 판은 그대로, 둥근 판은 매끈하게 */
const shape = (p: P2[], hard?: boolean, n = 48): P2[] => (hard ? sym(p) : curve(sym(p), n));
export interface Style { mat: Mat; trim?: { w: number; h?: number; mat: Mat }; hard?: boolean; th?: number; gap?: number; cell?: number }

export class Kit {
  body: Axis; arm: Axis; fore: Axis; thigh: Axis; shin: Axis; back: number; k: number;
  constructor(public f: Forge) {
    const g = f.fig, p = (n: string) => g.at(n), s3 = p('spine_03'), pel = p('pelvis'), H = p('neck_01').y - pel.y, k = this.k = H / 0.571, y0 = pel.y - 0.017 * k;
    void s3; this.body = f.axis([0, y0, 0], [0, y0 + 0.62 * k, 0], ['pelvis', 'spine_01', 'spine_02', 'spine_03'], [['pelvis', 0.02 * k], ['spine_01', 0.15 * k], ['spine_02', 0.27 * k], ['spine_03', 0.41 * k]]);
    this.arm = f.limb('upperarm_l', undefined, ['upperarm_l', 'clavicle_l'], [0.07, 0]); this.fore = f.limb('lowerarm_l'); this.thigh = f.limb('thigh_l'); this.shin = f.limb('calf_l'); this.back = PI * this.body.mean;
  }
  /** 몸통 윤곽은 표준 몸의 치수로 적고 여기서 늘린다 */
  private fit(p: P2[]): P2[] { const w = this.body.mean / 0.133; return p.map(([s, l]) => [s * w, l * this.k]); }
  at(b: string, d: P3 = [0, 0, 0]): P3 { const p = this.f.fig.at(b); return [p.x + d[0], p.y + d[1], p.z + d[2]]; }

  chest(o: Style & { out?: P2[]; pec?: number; ridge?: number; grooves?: Groove[]; bulge?: Plate['bulge'] }): this {
    const pec = o.pec ?? 0.03, w = this.body.mean / 0.133, k = this.k;
    this.f.plate({ on: this.body, mat: o.mat, bone: 'spine_03', th: o.th ?? 0.02, gap: o.gap ?? 0.016, trim: o.trim, cell: o.cell ?? 0.018, grooves: o.grooves,
      bulge: o.bulge ?? ((s, l) => { const a = Math.abs(s) / w, q = l / k; return pec * Math.exp(-(((a - 0.085) / 0.075) ** 2) - ((q - 0.47) / 0.085) ** 2) + (o.ridge ?? 0.01) * Math.exp(-((a / 0.02) ** 2)) * ramp(0.24, 0.4, q); }),
      out: this.fit(shape(o.out ?? [[0, 0.592], [0.06, 0.602], [0.118, 0.592], [0.152, 0.52], [0.172, 0.43], [0.215, 0.36], [0.24, 0.3], [0.2, 0.262], [0.1, 0.225], [0, 0.19]], o.hard, 52)) }); return this;
  }
  lames(n: number, o: Style & { w?: number; from?: number; step?: number; h?: number }): this {
    const w = o.w ?? 0.2, a = o.from ?? 0.21, st = o.step ?? 0.052, h = o.h ?? 0.075;
    for (let i = 0; i < n; i++) this.f.plate({ on: this.body, mat: o.mat, th: o.th ?? 0.013, gap: (o.gap ?? 0.026) - i * 0.004, trim: o.trim, cell: o.cell, out: this.fit(shape([[0, a - i * st], [w * 0.55, a + 0.03 - i * st], [w, a + 0.05 - i * st], [w * 1.02, a + 0.05 - h - i * st], [w * 0.55, a + 0.03 - h - i * st], [0, a - h - i * st]], o.hard)) }); return this;
  }
  spine(o: Style & { out?: P2[]; grooves?: Groove[] }): this {
    this.f.plate({ on: this.body, mat: o.mat, bone: 'spine_03', th: o.th ?? 0.018, gap: o.gap ?? 0.014, trim: o.trim, cell: o.cell, grooves: o.grooves?.map((g) => ({ ...g, line: move(this.fit(g.line), this.back) })), bulge: (s, l) => 0.014 * Math.exp(-(((Math.abs(s - this.back) - 0.09) / 0.06) ** 2)) * ramp(0.25 * this.k, 0.42 * this.k, l),
      out: move(this.fit(shape(o.out ?? [[0, 0.6], [0.08, 0.6], [0.14, 0.55], [0.165, 0.45], [0.175, 0.33], [0.13, 0.22], [0, 0.16]], o.hard, 60)), this.back) }); return this;
  }
  /** 띠: l 은 표준 치수의 높이 */
  belt(o: Style & { l: number; h: number; line?: Mat }): this {
    const b = this.back, l = o.l * this.k, h = o.h * this.k; this.f.plate({ on: this.body, mat: o.mat, th: o.th ?? 0.014, gap: o.gap ?? 0.02, bone: 'pelvis', cell: 0.022, trim: o.trim, out: [[-b, l], [b, l], [b, l + h], [-b, l + h]], grooves: o.line ? [{ line: [[-b, l + h / 2], [b, l + h / 2]], w: 0.004, d: 0.006, mat: o.line }] : [] }); return this;
  }
  /** 어깨 겹판 (왼쪽) */
  shoulder(n: number, o: Style & { size?: number; puff?: number; step?: number; grooves?: (i: number) => Groove[] }): this {
    const up = -PI / 2 * this.arm.mean, z = o.size ?? 1, st = o.step ?? 0.062;
    for (let i = n - 1; i >= 0; i--) { const a = -0.012 + i * st, b = a + 0.118 * z, dome = (l: number) => (o.puff ?? 0.045) * Math.sin(PI * Math.min(1, Math.max(0, (l - a + 0.03) / (b - a + 0.08)))) * (1 - i * 0.18);
      this.f.plate({ on: this.arm, mat: o.mat, th: o.th ?? 0.014, gap: (o.gap ?? 0.03) - i * 0.008, bone: 'upperarm_l', trim: o.trim, cell: o.cell, grooves: o.grooves?.(i).map((g) => ({ ...g, line: move(g.line, up) })), bulge: (_s, l) => dome(l), out: move(shape([[0, b], [0.07 * z, b - 0.004], [0.125 * z, b - 0.024], [0.135 * z, a + 0.035], [0.08 * z, a + 0.006], [0, a]], o.hard), up) }); }
    return this;
  }
  upperArm(o: Style): this { const L = this.arm.len; this.f.plate({ on: this.arm, mat: o.mat, th: o.th ?? 0.012, gap: o.gap ?? 0.006, bone: 'upperarm_l', trim: o.trim, cell: o.cell, out: [[-PI * this.arm.mean, L - 0.14], [PI * this.arm.mean, L - 0.14], [PI * this.arm.mean, L - 0.04], [-PI * this.arm.mean, L - 0.04]] }); return this; }
  elbow(o: Style & { r?: number }): this { const r = o.r ?? 0.056; this.f.part(ball(r * 1.03, r * 0.9, r, 18), o.mat, 'lowerarm_l', this.at('lowerarm_l', [0, 0.01, -0.005])); if (o.trim) this.f.part(ring(r * 0.9, 0.006, 28), o.trim.mat, 'lowerarm_l', M(this.at('lowerarm_l', [0, 0.012, -0.006]), [PI / 2, 0, 0])); return this; }
  forearm(o: Style & { flare?: number; full?: boolean; grooves?: Groove[]; out?: P2[] }): this {
    const u = -PI / 2 * this.fore.mean, w = PI * this.fore.mean, L = this.fore.len, e = o.flare ?? 0.026;
    this.f.plate({ on: this.fore, mat: o.mat, th: o.th ?? 0.014, gap: o.gap ?? 0.007, bone: 'lowerarm_l', trim: o.trim, cell: o.cell, bulge: (_s, l) => e * ramp(0.12, 0.03, l) + 0.01 * ramp(L - 0.07, L - 0.02, l), grooves: o.grooves?.map((g) => ({ ...g, line: move(g.line, u) })),
      out: move(o.full ? [[-w, 0.03], [w, 0.03], [w, L - 0.022], [-w, L - 0.022]] : shape(o.out ?? [[0, 0.018], [0.07, 0.03], [0.125, 0.055], [0.13, L - 0.073], [0.1, L - 0.028], [0, L - 0.021]], o.hard, 44), u) }); return this;
  }
  hand(o: Style & { knuckle?: Mat; k?: number }): this {
    const h = this.f.fig.at('hand_l'), k = o.k ?? 1;
    // 손등: 손목에서 손가락 뿌리까지 볼록하게 이어지는 판, 손목: 팔뚝 판 밑으로 들어가는 토시
    this.f.part(sweep([[h.x - 0.005, h.y + 0.012 * k, h.z + 0.002], [h.x + 0.04 * k, h.y + 0.017 * k, h.z + 0.006], [h.x + 0.085 * k, h.y + 0.014 * k, h.z + 0.008], [h.x + 0.112 * k, h.y + 0.006 * k, h.z + 0.008]], [[0.026 * k, 0.016 * k], [0.037 * k, 0.017 * k], [0.043 * k, 0.015 * k], [0.04 * k, 0.009 * k]], { seg: 12, up: [0, 1, 0] }), o.mat, 'hand_l');
    this.f.part(sweep([[h.x - 0.05, h.y, h.z], [h.x - 0.02, h.y + 0.001, h.z], [h.x + 0.014, h.y + 0.001, h.z + 0.002]], [[0.036 * k, 0.033 * k], [0.032 * k, 0.028 * k], [0.034 * k, 0.025 * k]], { seg: 8, up: [0, 1, 0] }), o.knuckle ?? o.mat, 'hand_l');
    if (o.knuckle) for (let i = 0; i < 4; i++) this.f.part(ball(0.014 * k, 0.009 * k, 0.0115 * k, 10), o.knuckle, 'hand_l', [h.x + 0.107 * k, h.y + 0.017 * k, h.z + (-0.029 + i * 0.024) * k]); return this;
  }
  /** 허벅지 겉으로 늘어진 치마판 */
  tasset(o: Style & { n?: number; len?: number; at?: number[]; w?: number }): this {
    const b = o.len ?? 0.22, w = o.w ?? 0.062; for (const c of o.at ?? [0, -0.1]) for (let i = (o.n ?? 2) - 1; i >= 0; i--) this.f.plate({ on: this.thigh, mat: o.mat, th: o.th ?? 0.012, gap: (o.gap ?? 0.034) - i * 0.01, bone: 'thigh_l', trim: o.trim, cell: o.cell, bulge: (_s, l) => 0.025 * ramp(0, 0.25, l), out: move(shape([[0, -0.06 + i * 0.08], [w, -0.05 + i * 0.08], [w + 0.006, b * 0.55 + i * 0.075], [w * 0.5, b * 0.86 + i * 0.06], [0, b * 0.96 + i * 0.06]], o.hard, 32), c) }); return this;
  }
  cuisse(o: Style & { grooves?: Groove[] }): this { const L = this.thigh.len; this.f.plate({ on: this.thigh, mat: o.mat, th: o.th ?? 0.013, gap: o.gap ?? 0.007, bone: 'thigh_l', trim: o.trim, cell: o.cell, grooves: o.grooves, out: move(shape([[0, L * 0.3], [0.1, L * 0.32], [0.15, L * 0.42], [0.14, L * 0.8], [0.07, L * 0.9], [0, L * 0.915]], o.hard, 40), -PI / 2 * this.thigh.mean * 0.35) }); return this; }
  knee(o: Style & { r?: number }): this {
    // 무릎을 감싸는 방패꼴 판. 위로는 허벅지 판 밑, 아래로는 정강이 판 위에 겹친다
    const r = (o.r ?? 0.056) / 0.056, dome = (s: number, l: number): number => 0.022 * r * Math.exp(-((s / (0.055 * r)) ** 2) - (((l - 0.004) / (0.05 * r)) ** 2)), out = ([[0, -0.075], [0.045, -0.062], [0.078, -0.015], [0.07, 0.035], [0.035, 0.075], [0, 0.092]] as P2[]).map(([a, b]): P2 => [a * r, b * r]);
    this.f.plate({ on: this.shin, mat: o.mat, th: 0.012, gap: 0.016, bone: 'calf_l', cell: 0.014, bulge: dome, trim: o.trim ? { w: 0.008, h: 0.003, mat: o.trim.mat } : undefined, out: shape(out, o.hard, 36) }); return this;
  }
  greave(o: Style & { grooves?: Groove[]; calf?: boolean; flare?: number }): this {
    const L = this.shin.len / 0.429, m = PI * this.shin.mean; this.f.plate({ on: this.shin, mat: o.mat, th: o.th ?? 0.014, gap: o.gap ?? 0.009, bone: 'calf_l', trim: o.trim, cell: o.cell, grooves: o.grooves, bulge: (s, l) => 0.012 * Math.exp(-((s / 0.012) ** 2)) + (o.flare ?? 0.012) * 0.6 * ramp(0.32 * L, 0.42 * L, l), out: shape(([[0, 0.05], [0.07, 0.06], [0.12, 0.1], [0.115, 0.3], [0.13, 0.415], [0.06, 0.412], [0, 0.4]] as P2[]).map(([s, l]): P2 => [s, l * L]), o.hard) });
    if (o.calf !== false) this.f.plate({ on: this.shin, mat: o.mat, th: 0.012, gap: 0.007, bone: 'calf_l', trim: o.trim, cell: o.cell, bulge: (_s, l) => 0.012 * Math.exp(-(((l - 0.13 * L) / (0.07 * L)) ** 2)), out: move(shape(([[0, 0.05], [0.07, 0.07], [0.078, 0.3], [0.07, 0.39], [0, 0.405]] as P2[]).map(([s, l]): P2 => [s, l * L]), o.hard, 32), m) });
    // 발목: 판과 신발 사이의 맨살을 한 바퀴 감싼다
    this.f.plate({ on: this.shin, mat: o.mat, th: 0.01, gap: 0.005, bone: 'calf_l', cell: 0.02, bulge: (_s, l) => 0.012 * ramp(0.36 * L, 0.43 * L, l), out: [[-m, 0.335 * L], [m, 0.335 * L], [m, 0.432 * L], [-m, 0.432 * L]] }); return this;
  }
  boot(o: Style & { sole?: Mat; second?: Mat; shaft?: number; k?: number }): this {
    const p = this.f.fig.at('foot_l'), x = p.x, k = o.k ?? 1, on = (h: number, z: number): P3 => [x, (h + 0.014) * k, z * k];
    const D: Array<[number, number]> = [[0.94, -1], [1.03, -0.5], [0.96, 0.15], [0.7, 0.72], [0.3, 0.97], [0, 1], [-0.3, 0.97], [-0.7, 0.72], [-0.96, 0.15], [-1.03, -0.5], [-0.94, -1]];
    const loft = (a: Array<[number, number, number]>, m: Mat, b: string): void => { this.f.part(sweep(a.map(([z, , h]) => on(h, z)), a.map(([, w, h]) => [w * k, h * k]), { seg: 14, sec: D, up: [0, 1, 0] }), m, b); };
    loft([[-0.09, 0.024, 0.03], [-0.066, 0.043, 0.046], [-0.015, 0.049, 0.06], [0.045, 0.051, 0.05], [0.1, 0.052, 0.037]], o.mat, 'foot_l');
    loft([[0.03, 0.053, 0.055], [0.06, 0.054, 0.049], [0.09, 0.055, 0.042]], o.second ?? o.mat, 'foot_l');
    loft([[0.085, 0.053, 0.037], [0.13, 0.053, 0.032], [0.175, 0.043, 0.024], [0.202, 0.021, 0.013]], o.mat, 'ball_l');
    // 발목통: 정강이 판 안으로 들어간다
    this.f.part(sweep([[x, 0.045 * k, 0.012], [x, p.y - 0.01, p.z + 0.006], [x, p.y + (o.shaft ?? 0.055), p.z]], [[0.041 * k, 0.062 * k], [0.043 * k, 0.05 * k], [0.044 * k, 0.047 * k]], { seg: 10, up: [0, 0, 1] }), o.second ?? o.mat, 'foot_l');
    const sole = (z: Array<[number, number]>, b: string): void => { this.f.part(sweep(z.map(([a]): P3 => [x, 0.011, a * k]), z.map(([, w]) => [w * k, 0.011]), { seg: 12, sec: D, up: [0, 1, 0] }), o.sole ?? o.mat, b); };
    sole([[-0.096, 0.026], [-0.07, 0.047], [-0.01, 0.052], [0.1, 0.056]], 'foot_l'); sole([[0.09, 0.056], [0.14, 0.056], [0.182, 0.045], [0.21, 0.022]], 'ball_l'); return this;
  }
  /** 매끈한 알 모양 머리 껍질 */
  egg(o: Style & { grow?: number; grooves?: Groove[]; bulge?: Plate['bulge']; tall?: number; chin?: number }): this {
    const h = this.f.fig.at('Head'), t = o.tall ?? 1, c0 = o.chin ?? 1, e = (th: number, l: number) => { const u = l / (0.315 * t), r = Math.pow(Math.max(0, 1 - Math.pow(Math.abs(u - 0.52) / 0.5, 2.5)), 0.5), c = Math.cos(th), fr = Math.max(0, c); return r * (0.096 + 0.034 * fr * fr * (0.75 + 0.45 * ramp(0.7, 0.2, u) * c0) + 0.018 * Math.max(0, -c) + (o.grow ?? 0)) * (u < 0.4 ? 0.8 + 0.2 * ramp(0, 0.4, u) : 1); };
    const on = this.f.shell([0, h.y - 0.048, h.z + 0.003], [0, h.y - 0.048 + 0.315 * t, h.z + 0.003], 'Head', e, 0.115), Q = PI * 0.115;
    this.f.plate({ on, mat: o.mat, th: 0.006, gap: 0.004, bev: 0.003, cell: o.cell ?? 0.016, crease: 1.1, bulge: o.bulge, grooves: o.grooves, out: [[-Q, 0.012], [Q, 0.012], [Q, 0.316 * t], [-Q, 0.316 * t]] });
    this.f.part(ball(0.034, 0.012, 0.038), o.mat, 'Head', [0, h.y - 0.048 + 0.318 * t, h.z + 0.003]); return this;
  }
  /** 목을 두르는 겹고리 */
  gorget(n: number, a: Mat, b: Mat, r = 0.088, h = 0.04): this {
    const p = this.f.fig.at('neck_01'), on = this.f.axis([0, p.y - 0.04, p.z], [0, p.y + 0.11, p.z + 0.015], ['neck_01', 'Head'], [['spine_03', 0], ['neck_01', 0.06]]), Q = PI * 0.08;
    for (let i = 0; i < n; i++) this.f.plate({ on: { ...on, mean: 0.08, rad: (t) => r - i * 0.008 + 0.012 * Math.cos(t) }, mat: i % 2 ? b : a, th: 0.01, gap: 0.004, bone: i ? 'neck_01' : 'spine_03', bulge: (_s, l) => 0.045 * ramp(0.035, -0.01, l) * (i ? 0 : 1), cell: 0.02, out: [[-Q, (i ? 0 : -0.02) + i * 0.026], [Q, (i ? 0 : -0.02) + i * 0.026], [Q, h + i * 0.026], [-Q, h + i * 0.026]] }); return this;
  }
}
/** 원뿔 털: 값싸게 많이 (털깃) */
export function tuft(n: number, at: (i: number, r: () => number) => { p: P3; d: P3; len: number; r: number }, seed = 7): THREE.BufferGeometry {
  let s = seed; const rnd = () => { s = (s * 16807) % 2147483647; return s / 2147483647; }, pos: number[] = [], nor: number[] = [], col: number[] = [], x = new THREE.Vector3(), y = new THREE.Vector3();
  for (let i = 0; i < n; i++) { const t = at(i, rnd), d = new THREE.Vector3(...t.d).normalize(); x.crossVectors(d, Math.abs(d.y) > 0.9 ? new THREE.Vector3(1, 0, 0) : new THREE.Vector3(0, 1, 0)).normalize(); y.crossVectors(d, x); const p = new THREE.Vector3(...t.p), tip = p.clone().addScaledVector(d, t.len).add(new THREE.Vector3(0, -t.len * 0.25, 0));
    for (let k = 0; k < 4; k++) { const q = [k, k + 1].map((e) => { const a = e / 4 * PI * 2, n2 = x.clone().multiplyScalar(Math.cos(a)).addScaledVector(y, Math.sin(a)); return [p.clone().addScaledVector(n2, t.r), n2] as const; }); for (const [w, nn, c] of [[q[0][0], q[0][1], 0.4], [q[1][0], q[1][1], 0.4], [tip, d, 1.1]] as const) { pos.push(w.x, w.y, w.z); nor.push(nn.x, nn.y, nn.z); col.push(c, c, c); } } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); return g;
}
/** 손에 쥔 무기의 기준 자리 (오른손, 무기는 +z 로 뻗는다) */
export const gripOf = (f: Forge): P3 => { const h = f.fig.at('hand_r'); return [h.x - 0.087, h.y - 0.023, h.z + 0.007]; };
