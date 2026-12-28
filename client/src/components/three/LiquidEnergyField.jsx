import * as T from "three";
export function liquid() {
  const uniforms = { t: { value: 0 }, pointer: { value: new T.Vector2() } };
  const fabric = new T.Mesh(
    new T.PlaneGeometry(3.3, 2.9, 180, 112),
    new T.ShaderMaterial({
      uniforms,
      side: T.DoubleSide,
      vertexShader: `varying vec3 surf;varying vec2 weave; varying vec3 pos;uniform float t;uniform vec2 pointer;
 float fold(vec2 p){
 return .32*sin(3.1*p.x-3.9*p.y+t*.45+1.25*sin(p.y*2.+p.x+t*.31))+
 .113*sin(p.x*5.2+p.y*6.4-t*.43+sin(3.*p.x+t*.13))+
 .05*cos(10.*p.x-p.y*6.+t*.47+2.*sin(p.y*3.5))+.08*exp(-3.*dot(p-pointer,p-pointer));}
 void main(){
 vec3 p=position;float h=fold(p.xy);float dx=(fold(p.xy+vec2(.001,0.))-h)*1000.;float dy=(fold(p.xy+vec2(0.,.001))-h)*1000.;surf=cross(vec3(1.+.31*dx,.23*dx,dx),vec3(.39*cos(p.y*3.+t*.28)+.31*dy,1.+.23*dy,dy));p.z=h;
 p.x+=.13*sin(p.y*3.+t*.28)+.31*h;p.y+=h*.23;
 weave=uv;pos=p;gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
 }`,
      fragmentShader: `varying vec3 surf;varying vec2 weave; varying vec3 pos; uniform float t;
 float hash(float i){return fract(sin(i*73.51)*31245.78);}
 void main(){
 vec3 N=normalize(surf);
 vec3 V=normalize(vec3(0.,0.,2.)-pos);
 float rim=pow(1.-abs(dot(N,V)),3.);
 vec3 H=normalize(V+normalize(vec3(-.65,.88,.83)));
 float spec=pow(max(0.,dot(N,H)),12.);
 float x=weave.x*205.;float id=floor(x);float h=hash(id);
 float width=fwidth(x);
 float line=1.-smoothstep(.018,.05+min(.48,width*.54),abs(fract(x)-.5));
 line*=smoothstep(.32,.62,h)*min(1.,.36/max(.001,width));
 float flash=pow(.5+.5*cos(weave.y*11.-t*1.45+id*.065),5.);
 vec3 c=vec3(.028,.031,.038)+(.52*spec+.067*rim)*vec3(1.,.87,.78);
 c+=mix(vec3(.78,.29,.097),vec3(.96,.71,.28),step(.94,h))*line*(.42+spec+.54*flash+rim);
 c*=.74+.47*pos.z;
 c+=.022*(hash(dot(gl_FragCoord.xy,vec2(.87,.103)))-.5);
 gl_FragColor=vec4(c,1.);
 }`,
    }),
  );
  const scene = new T.Scene();
  scene.add(fabric);
  const camera = new T.OrthographicCamera(-1, 1, 1, -1, 0.01, 5);
  camera.position.z = 2;
  return {
    scene,
    camera,
    step(t, p) {
      uniforms.t.value = t * 0.29;
      uniforms.pointer.value.lerp(p, 0.06);
    },
  };
}
