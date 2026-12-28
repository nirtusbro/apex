import * as T from 'three';
// One pooled point cloud for tyre smoke, drift sparks, dust, boost flame and confetti.
const MAX = 900;
export class Particles {
  constructor(scene) {
    const el = document.createElement('canvas'); el.width = el.height = 64;
    const ctx = el.getContext('2d'), g = ctx.createRadialGradient(32, 32, 4, 32, 32, 31);
    g.addColorStop(0, '#fff'); g.addColorStop(.55, '#ffffffc8'); g.addColorStop(1, '#fff0');
    ctx.fillStyle = g; ctx.fillRect(0, 0, 64, 64);
    const geo = new T.BufferGeometry(), dyn = (n, name) => {
      const a = new T.BufferAttribute(new Float32Array(MAX * n), n); a.setUsage(T.DynamicDrawUsage); geo.setAttribute(name, a); return a;
    };
    this.pos = dyn(3, 'position'); this.col = dyn(4, 'tint'); this.size = dyn(1, 'size');
    this.mat = new T.ShaderMaterial({transparent: true, depthWrite: false, uniforms: {map: {value: new T.CanvasTexture(el)}, scale: {value: 600}},
      vertexShader: 'attribute vec4 tint;attribute float size;varying vec4 c;uniform float scale;void main(){c=tint;vec4 p=modelViewMatrix*vec4(position,1.);gl_Position=projectionMatrix*p;gl_PointSize=size*scale/-p.z;}',
      fragmentShader: 'varying vec4 c;uniform sampler2D map;void main(){gl_FragColor=vec4(c.rgb,c.a*texture2D(map,gl_PointCoord).a);\n#include <colorspace_fragment>\n}'});
    const points = new T.Points(geo, this.mat); points.frustumCulled = false; points.renderOrder = 5; scene.add(points);
    this.list = Array.from({length: MAX}, () => ({life: 0})); this.next = 0;
  }
  add(x, y, z, o) {
    const p = this.list[this.next]; this.next = (this.next + 1) % MAX;
    const c = new T.Color(o.color);
    Object.assign(p, {x, y, z, vx: 0, vy: 0, vz: 0, gravity: 0, drag: 1, from: .3, to: .3, alpha: 1, r: c.r, g: c.g, b: c.b, life: 1}, o);
    p.total = p.life;
  }
  burst(x, y, z, n, speed, o, colors = [o.color]) {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2, v = speed * (.35 + Math.random() * .65);
      this.add(x, y, z, {...o, color: colors[i % colors.length], vx: Math.sin(a) * v + (o.vx || 0), vz: Math.cos(a) * v + (o.vz || 0), vy: (o.vy || 2) * (.5 + Math.random())});
    }
  }
  clear() { for (const p of this.list) p.life = 0; this.update(0); }
  update(dt) {
    const {pos, col, size} = this;
    this.list.forEach((p, i) => {
      if (p.life > 0) {
        p.life -= dt;
        const f = Math.max(0, 1 - p.drag * dt), t = 1 - Math.max(0, p.life) / p.total;
        p.vx *= f; p.vz *= f; p.vy = p.vy * f - p.gravity * dt;
        p.x += p.vx * dt; p.y = Math.max(.04, p.y + p.vy * dt); p.z += p.vz * dt;
        pos.setXYZ(i, p.x, p.y, p.z); col.setXYZW(i, p.r, p.g, p.b, p.life > 0 ? p.alpha * (1 - t * t) : 0);
        size.setX(i, p.from + (p.to - p.from) * t);
      } else if (size.getX(i)) { size.setX(i, 0); col.setW(i, 0); }
    });
    pos.needsUpdate = col.needsUpdate = size.needsUpdate = true;
  }
}
