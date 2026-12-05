import { MeshoptDecoder } from "meshoptimizer/decoder";
import {
  AnimationMixer,
  Box3,
  type BufferGeometry,
  InterleavedBufferAttribute,
  LoopOnce,
  type Material,
  Mesh,
  MeshPhysicalMaterial,
  MeshStandardMaterial,
  type Object3D,
  Texture,
  Vector3,
} from "three";
import { GLTFLoader, type GLTF } from "three/addons/loaders/GLTFLoader.js";
import {
  inspectionMaterials,
  type Configuration,
  type Tier,
  type Vehicle,
} from "../vehicles/contract";

export async function fetchResource(url: string, signal: AbortSignal) {
  const response = await fetch(url, { signal });
  if (!response.ok)
    throw new Error(
      `Could not load ${url.split("/").at(-1)} (HTTP ${response.status}).`,
    );
  return response;
}

function inventory(model: GLTF) {
  const geometries = new Set<BufferGeometry>(),
    materials = new Set<Material>(),
    textures = new Set<Texture>();
  const components = new Map<string, Object3D>();
  const duplicates = new Set<string>();
  for (const scene of model.scenes)
    scene.traverse((obj) => {
      const id = obj.userData.component_id;
      if (typeof id === "string") {
        if (components.has(id)) duplicates.add(id);
        components.set(id, obj);
      }
      if (obj instanceof Mesh) {
        geometries.add(obj.geometry);
        for (const mat of Array.isArray(obj.material)
          ? obj.material
          : [obj.material])
          materials.add(mat);
        obj.castShadow = true;
        obj.receiveShadow = true;
      }
    });
  for (const mat of materials)
    for (const v of Object.values(mat))
      if (v instanceof Texture) textures.add(v);
  return { geometries, materials, textures, components, duplicates };
}
export async function loadVehicle(v: Vehicle, tier: Tier, signal: AbortSignal) {
  const start = performance.now();
  const bytes = await (
    await fetchResource(v.resources[tier], signal)
  ).arrayBuffer();
  const download = performance.now() - start;
  signal.throwIfAborted();
  const model = await new GLTFLoader()
    .setMeshoptDecoder(MeshoptDecoder)
    .parseAsync(bytes, "");
  const { geometries, materials, textures, components, duplicates } =
    inventory(model);
  const mixer = new AnimationMixer(model.scene);
  function dispose() {
    // React DOM and Fiber commit independently. Retire the root before releasing its
    // buffers so a final demand frame cannot upload a disposed mesh again.
    model.scene.visible = false;
    mixer.stopAllAction();
    mixer.uncacheRoot(model.scene);
    for (const geo of geometries) geo.dispose();
    for (const mat of materials) mat.dispose();
    const images = new Set<ImageBitmap>();
    for (const tex of textures) {
      if (
        typeof ImageBitmap !== "undefined" &&
        tex.image instanceof ImageBitmap
      )
        images.add(tex.image);
      tex.dispose();
    }
    for (const image of images) image.close();
  }
  try {
    signal.throwIfAborted();
    if (duplicates.size || model.scenes.length !== 1)
      throw new Error("Ambiguous component or scene.");
    const nodes = new Map(
      Object.entries(v.components).map(([id, binding]) => {
        const node = components.get(binding.node);
        if (!node)
          throw new Error(
            `${v.label} ${v.assetVersion} (${tier}): ${id} requires missing component_id "${binding.node}".`,
          );
        return [id, node] as const;
      }),
    );
    const names = new Set([...materials].map((m) => m.name));
    for (const name of inspectionMaterials(v))
      if (!names.has(name)) throw Error(`Missing inspection surface: ${name}`);
    const slots = new Map(
      v.materials.map((s) => {
        const matches = [...materials].filter(
          (m): m is MeshStandardMaterial =>
            m instanceof MeshStandardMaterial && m.name === s.material,
        );
        if (
          !matches.length ||
          (s.properties.some(
            (p) =>
              p === "clearcoat" ||
              p === "clearcoatRoughness" ||
              p === "iridescence",
          ) &&
            matches.some((m) => !(m instanceof MeshPhysicalMaterial)))
        )
          throw new Error(`Unsupported material binding ${s.id}.`);
        return [s.id, matches] as const;
      }),
    );
    // Thin, alpha-blended laminate uses the vehicle's authored glass binding.
    // Preserve opaque and transmissive glazing supplied by other definitions.
    for (const mat of materials) {
      if (
        !(mat instanceof MeshStandardMaterial) ||
        !mat.transparent ||
        !v.guide?.glazing?.includes(mat.name) ||
        (mat instanceof MeshPhysicalMaterial && mat.transmission > 0)
      )
        continue;
      mat.depthWrite = false;
      mat.onBeforeCompile = (shader) => {
        shader.fragmentShader = shader.fragmentShader.replace(
          "#include <opaque_fragment>",
          `float incidence = 1.0 - clamp(abs(dot(normalize(vViewPosition), normal)), 0.0, 1.0);
           diffuseColor.a *= 0.70 + 0.30 * pow(incidence, 2.0);
           #include <opaque_fragment>`,
        );
      };
    }
    const patterns = new Map<MeshStandardMaterial, { value: number }>();
    for (const slot of v.materials.filter((s) =>
      s.properties.includes("surface"),
    )) {
      for (const material of slots.get(slot.id) ?? []) {
        // Object-space grain also works on prepared meshes without a UV set.
        const pattern = { value: 0 };
        patterns.set(material, pattern);
        const cabin = {
          value: Number(
            v.id === "sr1" &&
              (slot.id === "upholstery" || slot.id === "dashboard"),
          ),
        };
        material.onBeforeCompile = (shader) => {
          shader.uniforms.uSurface = pattern;
          shader.uniforms.uCabin = cabin;
          shader.vertexShader = shader.vertexShader
            .replace(
              "#include <common>",
              "#include <common>\nvarying vec3 vGrain;",
            )
            .replace(
              "#include <begin_vertex>",
              "#include <begin_vertex>\nvGrain=position;",
            );
          shader.fragmentShader = shader.fragmentShader
            .replace(
              "#include <common>",
              "#include <common>\nvarying vec3 vGrain; uniform float uSurface; uniform float uCabin;",
            )
            .replace(
              "#include <color_fragment>",
              `#include <color_fragment>
          float textileRelief = 0.0;
          if(uSurface>0.5 || uCabin>0.5){
            vec2 uv=vec2(vGrain.x+vGrain.z*.57,vGrain.y-vGrain.z*.73)*1600.;
            float fade=1.-smoothstep(1.1,4.8,max(fwidth(uv.x),fwidth(uv.y)));
            float weave=sin(uv.x+uv.y*.42)*cos(uv.y-uv.x*.42);
            float grain=sin(uv.x*.57+cos(uv.y))*sin(uv.y*1.3);
            float folds = sin(uv.y*.47+sin(uv.x*.38))*cos(uv.x*.79+cos(uv.y*.71));
            float cabinGrain = mix(grain, folds, .58);
            bool twill = uSurface>.5 && uSurface<1.5;
            textileRelief = fade * (twill ? weave : mix(grain, cabinGrain, uCabin));
            float strength = twill ? .22 : (uSurface>2.5 ? .07 : .13);
            diffuseColor.rgb*=1.+textileRelief*strength;
          }`,
            )
            .replace(
              "#include <roughnessmap_fragment>",
              `#include <roughnessmap_fragment>
              roughnessFactor = clamp(roughnessFactor + textileRelief * 0.065, 0.045, 1.0);`,
            );
        };
      }
    }
    const bounds = new Box3().setFromObject(model.scene, true);
    for (const k of ["min", "max"] as const)
      if (bounds[k].distanceTo(new Vector3(...v.bounds[k])) > 0.01)
        throw new Error("Geometry differs from declared bounds.");
    const motions = v.motions.map((m) => {
      const clip = model.animations.find((c) => c.name === m.clip);
      const pivot = nodes.get(m.pivot);
      if (
        !clip ||
        !pivot ||
        pivot
          .getWorldPosition(new Vector3())
          .distanceTo(new Vector3(...m.origin)) > 0.002 ||
        !clip.tracks.some((t) => t.name.startsWith(`${pivot.name}.`))
      )
        throw new Error(`Invalid motion binding ${m.id}.`);
      const action = mixer.clipAction(clip);
      action.setLoop(LoopOnce, 1);
      action.clampWhenFinished = true;
      action.play();
      action.paused = true;
      return { id: m.id, action, duration: clip.duration, pivot };
    });
    function apply(config: Configuration) {
      for (const [id, bindings] of slots) {
        const value = config.materials[id];
        if (!value) continue;
        for (const mat of bindings) {
          if (value.color) mat.color.set(value.color);
          if (value.metalness !== undefined) mat.metalness = value.metalness;
          if (value.roughness !== undefined) mat.roughness = value.roughness;
          if (
            value.clearcoat !== undefined &&
            mat instanceof MeshPhysicalMaterial
          )
            mat.clearcoat = value.clearcoat;
          if (mat instanceof MeshPhysicalMaterial) {
            if (value.clearcoatRoughness !== undefined)
              mat.clearcoatRoughness = value.clearcoatRoughness;
            if (value.iridescence !== undefined)
              mat.iridescence = value.iridescence;
          }
          mat.userData.surface = value.surface;
          const pattern = patterns.get(mat);
          if (pattern && value.surface)
            pattern.value = ["plain", "twill", "grain", "suede"].indexOf(
              value.surface,
            );
        }
      }
      applyVariants(config.variants);
    }
    function applyVariants(variants: Configuration["variants"]) {
      for (const variant of v.variants)
        for (const option of variant.options)
          for (const id of option.components) {
            const node = nodes.get(id);
            if (node) node.visible = variants[variant.id] === option.id;
          }
    }
    apply(v.defaults);
    const buffers = new Set<ArrayBufferLike>();
    for (const geometry of geometries) {
      for (const att of [
        ...Object.values(geometry.attributes),
        geometry.index,
      ]) {
        if (att)
          buffers.add(
            (att instanceof InterleavedBufferAttribute
              ? att.data.array
              : att.array
            ).buffer,
          );
      }
    }
    const geometryBytes = [...buffers].reduce(
      (sum, b) => sum + b.byteLength,
      0,
    );
    return {
      scene: model.scene,
      mixer,
      motions,
      nodes,
      slots,
      bounds,
      apply,
      applyVariants,
      dispose,
      geometryBytes,
      bytes: bytes.byteLength,
      download,
      decode: performance.now() - start - download,
    };
  } catch (error) {
    dispose();
    throw error;
  }
}
export type LoadedVehicle = Awaited<ReturnType<typeof loadVehicle>>;
