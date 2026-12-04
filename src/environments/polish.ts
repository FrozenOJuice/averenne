import {
  CircleGeometry,
  Color,
  Matrix4,
  PlaneGeometry,
  type ShaderMaterial,
} from "three";
import { Reflector } from "three/addons/objects/Reflector.js";

// Honed stone retains a broad, dim image. Water distorts the same planar
// projection in surface metres, so ripples stay attached to the channel.
export function polishedSurface(pool: boolean, compact: boolean) {
  const size = compact ? 288 : 640;
  const geometry = pool
    ? new PlaneGeometry(3.04, 17.3)
    : new CircleGeometry(3.61, 96);
  const mirror = new Reflector(geometry, {
    textureWidth: size,
    textureHeight: size,
    multisample: 0,
    clipBias: 0.002,
    shader: {
      uniforms: {
        tDiffuse: { value: null },
        textureMatrix: { value: new Matrix4() },
        color: { value: new Color() },
        clock: { value: 0 },
      },
      vertexShader: `
        uniform mat4 textureMatrix;
        varying vec4 reflectionUv;
        varying vec2 surface;
        void main(){
          surface=position.xy;
          reflectionUv=textureMatrix*vec4(position,1.);
          gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
        }`,
      fragmentShader: `
        uniform sampler2D tDiffuse;
        uniform float clock;
        varying vec4 reflectionUv;
        varying vec2 surface;
        void main(){
          vec2 p=reflectionUv.xy/reflectionUv.w;
          ${pool ? "p.y+=.0016*sin(surface.y*7.+surface.x*4.+clock*.95)+.0009*sin(surface.y*11.-clock*.75);" : ""}
          vec2 blur=vec2(.0022,.0035);
          vec3 light=texture2D(tDiffuse,p).rgb*.4;
          light+=.15*(texture2D(tDiffuse,p+blur).rgb+texture2D(tDiffuse,p-blur).rgb+
            texture2D(tDiffuse,p+vec2(blur.x,-blur.y)).rgb+texture2D(tDiffuse,p+vec2(-blur.x,blur.y)).rgb);
          gl_FragColor=vec4(light,${pool ? ".63" : ".20"});
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`,
    },
  });
  mirror.rotation.x = -Math.PI / 2;
  mirror.position.set(pool ? -6.15 : 0, pool ? 0.068 : -0.001, 0);
  const material = mirror.material as ShaderMaterial;
  material.transparent = true;
  material.depthWrite = false;
  mirror.renderOrder = 2;
  return {
    mirror,
    frame(dt: number) {
      if (pool && material.uniforms.clock)
        material.uniforms.clock.value += Math.min(dt, 0.1);
    },
    dispose() {
      mirror.dispose();
      geometry.dispose();
    },
  };
}
