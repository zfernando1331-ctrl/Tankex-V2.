// Oclusión ambiental en pantalla (solo Ultra): media resolución, 10 lecturas de profundidad y un suavizado que respeta los bordes.
import * as THREE from 'three';
import { Pass, FullScreenQuad } from 'three/addons/postprocessing/Pass.js';
const VS = 'varying vec2 u; void main(){ u=uv; gl_Position=vec4(position.xy,0.,1.); }', Z = 'uniform sampler2D d; uniform vec2 nf; float z(vec2 p){ float v=texture2D(d,p).r; return nf.x*nf.y/(nf.y-v*(nf.y-nf.x)); }\n';
export class AO extends Pass {
  /** `lejos` > 0: el sombreado se retira antes de esa distancia (mapas con montañas o costa alrededor: a lo lejos la profundidad ya no da para tanto detalle y salían rayas). */
  constructor(cam, lejos = 0) {
    super(); this.needsSwap = false; this.cam = cam; const rt = () => new THREE.WebGLRenderTarget(4, 4, { depthBuffer: false, format: THREE.RGBAFormat }); this.a = rt(); this.b = rt(); const nf = { value: new THREE.Vector2(cam.near, cam.far) };
    this.m = new THREE.ShaderMaterial({ uniforms: { d: { value: null }, nf, P: { value: new THREE.Vector2() }, px: { value: new THREE.Vector2() } }, vertexShader: VS, fragmentShader: Z + `uniform vec2 P,px; varying vec2 u; vec3 at(vec2 p){ float D=z(p); return vec3((p*2.-1.)*P*D,-D); }
      void main(){ vec3 o=at(u); if(-o.z>${(lejos || 140).toFixed(1)}){ gl_FragColor=vec4(1.); return; } vec3 r=at(u+vec2(px.x,0.))-o, l=o-at(u-vec2(px.x,0.)), t=at(u+vec2(0.,px.y))-o, b=o-at(u-vec2(0.,px.y)); vec3 n=normalize(cross(abs(r.z)<abs(l.z)?r:l,abs(t.z)<abs(b.z)?t:b));
        float R=1.5, s=min(.16,R/(-o.z*P.y*2.)), a=6.2832*fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715)))), k=0.; for(int i=0;i<10;i++){ float q=(float(i)+.5)/10., g=a+float(i)*2.39996; vec2 p=u+vec2(cos(g)*P.y/P.x,sin(g))*s*q; vec3 v=at(p)-o; float L=length(v)+1e-4; k+=max(dot(v/L,n)-.08,0.)*smoothstep(R*1.5,0.,L); }
        ${lejos ? `k*=1.-smoothstep(${(lejos * .5).toFixed(1)},${lejos.toFixed(1)},-o.z); ` : ''}gl_FragColor=vec4(vec3(clamp(1.-k*.30,0.,1.)),1.); }` });
    this.f = new THREE.ShaderMaterial({ uniforms: { d: { value: null }, nf, i: { value: null }, px: { value: new THREE.Vector2() } }, vertexShader: VS, fragmentShader: Z + 'uniform sampler2D i; uniform vec2 px; varying vec2 u; void main(){ float c=z(u), w=0., s=0.; for(int y=-2;y<2;y++) for(int x=-2;x<2;x++){ vec2 p=u+(vec2(x,y)+.5)*px; float k=max(0.,1.-abs(z(p)-c)/(c*.03+.05))+.001; s+=texture2D(i,p).r*k; w+=k; } gl_FragColor=vec4(vec3(s/w),1.); }' }); this.q = new FullScreenQuad();
  }
  setSize(w, h) { w = Math.max(2, w >> 1); h = Math.max(2, h >> 1); this.a.setSize(w, h); this.b.setSize(w, h); this.m.uniforms.px.value.set(1 / w, 1 / h); this.f.uniforms.px.value.set(1 / w, 1 / h); }
  render(r, wb, rb) { const e = this.cam.projectionMatrixInverse.elements, U = this.m.uniforms; U.d.value = this.f.uniforms.d.value = rb.depthTexture; U.P.value.set(e[0], e[5]); this.q.material = this.m; r.setRenderTarget(this.a); this.q.render(r); this.f.uniforms.i.value = this.a.texture; this.q.material = this.f; r.setRenderTarget(this.b); this.q.render(r); }
}
