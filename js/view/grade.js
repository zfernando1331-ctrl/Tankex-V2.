// Corrección de color compartida por los materiales, el cielo precalculado y el posproceso: una sola fórmula para todo.
//  1. exposición y curva «neutral» (no destiñe los colores vivos al acercarse al blanco)
//  2. contraste en S aplicado en escala perceptual: suave en las sombras (no se empastan) y con más pegada en las luces
//  3. viveza: sube lo apagado y casi no toca lo que ya es vivo, así nada llega a fosforescente
//  4. sombras frescas y luces cálidas
export const GRADE = `vec3 grade(vec3 c){ c*=1.12; float x=min(c.r,min(c.g,c.b)); float o=x<.08?x-6.25*x*x:.04; c-=o; float p=max(c.r,max(c.g,c.b)); if(p>=.76){ float n=1.-.0576/(p+.24-.76); c*=n/p; c=mix(c,vec3(n),1.-1./(.15*(p-n)+1.)); }
  vec3 g=sqrt(max(c,0.)); g=mix(g,g*g*(3.-2.*g),mix(vec3(.10),vec3(.26),step(.5,g))); c=g*g;
  float l=dot(c,vec3(.2126,.7152,.0722)), mx=max(c.r,max(c.g,c.b)), mn=min(c.r,min(c.g,c.b)); c=max(mix(vec3(l),c,1.+.09*(1.-(mx-mn))),0.);
  c*=mix(vec3(.955,.995,1.055),vec3(1.03,1.006,.962),smoothstep(.06,.70,l)); return c; }`;
