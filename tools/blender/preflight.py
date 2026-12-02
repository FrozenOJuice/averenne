"""Check the pinned authoring tool and export API without touching scene data."""

import bpy


def main():
    expected = (5, 1, 1)
    if bpy.app.version != expected:
        raise RuntimeError(f"Expected Blender {expected}, found {bpy.app.version}")

    properties = bpy.ops.export_scene.gltf.get_rna_type().properties
    required = {
        "export_format",
        "export_yup",
        "export_extras",
        "export_animations",
        "use_selection",
    }
    missing = required.difference(properties.keys())
    if missing:
        raise RuntimeError(f"Missing glTF export settings: {sorted(missing)}")
    # Blender populates the format enum dynamically. Exercise the public RNA
    # setter in this disposable process without invoking the export operator.
    options = bpy.context.window_manager.operator_properties_last("EXPORT_SCENE_OT_gltf")
    options.export_format = "GLB"
    assert options.export_format == "GLB"
    print(f"Blender {bpy.app.version_string}: GLB preflight passed")


if __name__ == "__main__":
    main()
