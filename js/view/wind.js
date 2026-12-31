// Viento de los árboles: un único trozo de shader para el lobby y las arenas.
// Tres ritmos, como en un árbol de verdad: el tronco cede con la ráfaga, cada zona de la copa se mece por su cuenta y las hojas tiemblan encima.
// No hay físicas ni hojas animadas una a una: son unas pocas ondas por vértice, y con la distancia se apagan.

/** Por nivel gráfico: [amplitud, distancia a la que el árbol queda quieto (m), temblor fino de las hojas]. */
export const windLevel = id => [[.8, 42, 0], [.9, 60, .6], [1, 85, 1], [1, 115, 1]][id] || [1, 85, 1];

/** Necesita `uniform float wt` (tiempo) ya declarado. `wSway` devuelve el desplazamiento en el espacio del modelo. */
export const TREE_WIND = `uniform vec3 wq;
float wGust(vec2 p){ vec2 q=p*.034-wt*vec2(.36,.21); return clamp(.5+.62*sin(q.x+1.7*sin(q.y*.8+wt*.11))*sin(q.y*1.3-q.x*.6+.9),0.,1.); }
// p: vértice (y = altura sobre la base) · dl: hacia dónde sopla, en el espacio del modelo · gp: sitio del árbol en el mundo · H: altura del modelo
// bend: cuánto cede con la altura · flex: 1 en las hojas, 0 en la madera · seed: 0–1, propio de cada árbol · dist: distancia a la cámara
vec3 wSway(vec3 p,vec3 dl,vec2 gp,float H,float bend,float flex,float seed,float dist){
  float k=wq.x*(1.-smoothstep(wq.y*.55,wq.y,dist)); if(k<.002) return vec3(0.);
  float g=wGust(gp), h=max(p.y,0.), u=H/9., f=pow(min(h/H,1.3),1.6)*bend*u, ph=seed*6.283; vec3 sd=vec3(dl.z,0.,-dl.x);
  vec3 o=(dl*(.09+.38*g+sin(wt*(.8+seed*.3)+ph*3.)*.05*(1.+g))+sd*cos(wt*(.62+seed*.25)+ph*5.)*.06*(1.+g))*f;
  float a=flex*u*smoothstep(0.,.09*H,h), p1=dot(p,vec3(.9,.6,1.3))*.45/u+ph*2.7;
  o+=vec3(sin(wt*1.5+p1),.8*sin(wt*1.2+p1*1.7),cos(wt*1.35+p1))*a*(.035+.10*g);
  if(wq.z>0.){ float p2=dot(p,vec3(5.1,3.7,4.3))*.45/u+ph; o+=vec3(sin(wt*2.9+p2),sin(wt*2.4+p2*1.3),cos(wt*2.6+p2))*a*(.010+.035*g)*wq.z; }
  return o*k;
}
`;
