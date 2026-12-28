// Shallow focus for the title screen: a macro lens a few centimetres from the car.
import * as T from 'three';

export class Lens {
  constructor(renderer) {
    this.renderer = renderer;
    this.target = new T.WebGLRenderTarget(4, 4, {type: T.HalfFloatType, samples: 4, depthTexture: new T.DepthTexture(4, 4, T.UnsignedIntType)});
    this.mat = new T.ShaderMaterial({depthTest: false, depthWrite: false,
      uniforms: {image: {value: this.target.texture}, depth: {value: this.target.depthTexture}, near: {value: .1}, far: {value: 500}, focus: {value: 3}, texel: {value: new T.Vector2()}, reach: {value: 12}},
      vertexShader: 'varying vec2 u; void main(){u=uv; gl_Position=vec4(position.xy,0.,1.);}',
      fragmentShader: `varying vec2 u; uniform sampler2D image, depth; uniform float near, far, focus, reach; uniform vec2 texel;
        float dist(vec2 p){ float d = texture2D(depth, p).x; return near * far / (far - d * (far - near)); }
        // Blur grows behind the car and settles at a limit.
        float blur(float z){ return reach * clamp((z - focus - 1.1) / z * 1.25, 0., 1.); }
        void main(){
          float here = blur(dist(u)); vec4 sum = vec4(texture2D(image, u).rgb, 1.);
          for (int i = 1; i < 56; i++) {
            float r = sqrt(float(i) / 56.) * here, a = float(i) * 2.39996;
            vec2 p = u + vec2(cos(a), sin(a)) * r * texel;
            // Sharp things in front must not bleed into the blur behind them.
            float w = smoothstep(0., 1., blur(dist(p)) - r + 1.5);
            sum += vec4(min(texture2D(image, p).rgb, vec3(6.)) * w, w);
          }
          gl_FragColor = vec4(sum.rgb / sum.a, 1.);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`});
    this.scene = new T.Scene(); this.cam = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    const quad = new T.Mesh(new T.PlaneGeometry(2, 2), this.mat); quad.frustumCulled = false; this.scene.add(quad);
    this.size = new T.Vector2();
  }
  render(scene, cam, focus) {
    const {renderer, target, mat, size} = this; renderer.getDrawingBufferSize(size);
    if (target.width !== size.x || target.height !== size.y) target.setSize(size.x, size.y);
    const u = mat.uniforms; u.near.value = cam.near; u.far.value = cam.far; u.focus.value = focus; u.texel.value.set(1 / size.x, 1 / size.y); u.reach.value = size.y * .0125;
    renderer.setRenderTarget(target); renderer.render(scene, cam); renderer.setRenderTarget(null); renderer.render(this.scene, this.cam);
  }
}
