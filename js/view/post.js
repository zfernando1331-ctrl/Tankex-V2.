// Posproceso: bloom, rayos de sol volumétricos y corrección de color.
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { SUN } from './sky.js';
import { AO } from './ao.js';
import { GRADE } from './grade.js';
// La misma corrección de color, pero dentro del material: así no hace falta un búfer intermedio ni una pasada extra.

// Aire: lo lejano se funde poco a poco con el cielo, sin pared de niebla
THREE.ShaderChunk.fog_fragment = THREE.ShaderChunk.fog_fragment.replace('smoothstep( fogNear, fogFar, vFogDepth )', '( 1. - exp( - vFogDepth * fogNear * sqrt( vFogDepth * fogNear ) ) ) * fogFar');
// En el borde de un triángulo casi de canto, el suavizado puede pedir color fuera de él y sale un valor imposible (NaN). Suelto no se nota, pero el resplandor de Ultra lo extendía como un recuadro negro.
const SANO = '\ngl_FragColor.rgb = clamp( gl_FragColor.rgb, 0., 100. ); if ( isnan( gl_FragColor.r + gl_FragColor.g + gl_FragColor.b ) ) gl_FragColor.rgb = vec3( 0. );';
THREE.ShaderChunk.tonemapping_pars_fragment = THREE.ShaderChunk.tonemapping_pars_fragment.replace('vec3 CustomToneMapping( vec3 color ) { return color; }', GRADE + '\nvec3 CustomToneMapping( vec3 color ) { return grade( color ); }');
export class Post {
  constructor(renderer, scene, cam, q, lejos = 0) {
    this.r = renderer; this.scene = scene; this.cam = cam; this.on = !q.direct; if (!this.on) return; if (!THREE.ShaderChunk.fog_fragment.includes(SANO)) THREE.ShaderChunk.fog_fragment += SANO;
    const rt = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: q.tier > 1 ? 4 : 2, depthTexture: new THREE.DepthTexture(4, 4) }); this.c = new EffectComposer(renderer, rt); this.c.addPass(new RenderPass(scene, cam));
    this.ao = new AO(cam, lejos); this.c.addPass(this.ao); this.bloom = new UnrealBloomPass(new THREE.Vector2(4, 4), .12, .6, 1.5); if (q.tier > 1) this.c.addPass(this.bloom); // en Media el umbral casi nunca se alcanza: eran 11 pasadas por nada
    this.g = new ShaderPass({ uniforms: { tDiffuse: { value: null }, ao: { value: null }, ak: { value: 1 }, s: { value: new THREE.Vector3() }, asp: { value: 1 }, hurt: { value: 0 }, t: { value: 0 } }, defines: { N: q.tier > 1 ? 26 : 12 }, vertexShader: `varying vec2 u; void main(){ u=uv; gl_Position=vec4(position.xy,0.,1.); }`,
      fragmentShader: `uniform sampler2D tDiffuse,ao; uniform vec3 s; uniform float asp,hurt,t,ak; varying vec2 u;
      ${GRADE}
      void main(){ vec3 c=texture2D(tDiffuse,u).rgb; vec2 q=u-.5; { float a=mix(1.,texture2D(ao,u).r,ak); /* ak baja en la niebla de Cumbres: el sombreado de rincones no debe dibujar lo que la niebla tapa */ c*=mix(vec3(a),vec3(1.),.12+.22*min(1.,dot(c,vec3(.33)))); }
        if(s.z>0.){ vec2 d=(s.xy-u); float L=length(d*vec2(asp,1.)); vec2 st=d/float(N)*.8; float j=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715)))); vec2 p=u+st*j; float w=1.; vec3 r=vec3(0.); for(int i=0;i<N;i++){ vec3 k=min(texture2D(tDiffuse,clamp(p,0.,1.)).rgb,vec3(6.)); r+=max(k-1.25,0.)*w; w*=.95; p+=st; } c+=r/float(N)*vec3(1.,.93,.8)*s.z*.55*exp(-L*1.1); c+=vec3(1.,.92,.75)*s.z*.05*exp(-L*2.2); }
        c=grade(c); // la misma corrección que llevan los materiales en los demás niveles
        float v=dot(q*vec2(1.05,1.),q); c*=1.-v*.26; c=mix(c,vec3(.85,.06,.03),hurt*smoothstep(.08,.5,v)); c=max(c,0.);
        c=mix(12.92*c,1.055*pow(c,vec3(1./2.4))-.055,step(.0031308,c)); c+=(fract(sin(dot(gl_FragCoord.xy+t,vec2(12.9898,78.233)))*43758.5)-.5)/255.; gl_FragColor=vec4(c,1.); }` }); this.g.uniforms.ao.value = this.ao.b.texture; this.c.addPass(this.g); this.v = new THREE.Vector3(); this.f = new THREE.Vector3();
  }
  dispose() { if (!this.on) return; this.c.renderTarget1.dispose(); this.c.renderTarget2.dispose(); for (const p of this.c.passes) p.dispose?.(); }
  size(w, h, pr) { this.r.setPixelRatio(pr); this.r.setSize(w, h, false); if (this.on) { this.c.setPixelRatio(pr); this.c.setSize(w, h);  this.g.uniforms.asp.value = w / h; } }
  render(hurt, t) {
    if (!this.on) return this.r.render(this.scene, this.cam);
    this.cam.getWorldDirection(this.f); const k = this.f.dot(SUN); this.v.copy(SUN).multiplyScalar(900).add(this.cam.position).project(this.cam); const U = this.g.uniforms, off = Math.max(Math.abs(this.v.x), Math.abs(this.v.y));
    U.s.value.set(this.v.x * .5 + .5, this.v.y * .5 + .5, k > .1 ? Math.min(1, (k - .1) * 2.2) * Math.max(0, 1 - Math.max(0, off - 1) * .8) : 0); U.hurt.value = hurt; U.t.value = t % 10; this.c.render();
  }
}
