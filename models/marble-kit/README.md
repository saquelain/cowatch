# marble_music model kit

Put `kit.blend` into `shortsgen/marble/assets/`. `blender_render.py` picks it up by itself.
Made and tested with Blender 5.0.1 (the `bpy` 5.0 wheel). Older versions may not open the file.
All shapes and materials are original work, made by `make_kit.py`. No textures, no downloads.

| Object | What |
|---|---|
| `INST_GlassTube` | clear glass tube, coloured core with a brass spiral, brass caps, two steel clamps |
| `INST_XylophoneBar` | lacquered bar with wood inlays on felt, resonator pipe under it |
| `INST_BellPlate` | enamel plate with a brass rim on swan-neck rods, a bell under it |
| `INST_DrumPad` | long drum pad, black shell, light line, chrome hoop, one strong arm |
| `INST_TongueDrum` | steel tongue drum in two cradles |
| `INST_CrystalBar` | cut glass with a twisted coloured heart, brass claws |
| `MARBLE` | clear glass, ribbons inside in blue, white and green, 0.44 m |
| `WALL` | only in `kit-with-wall.blend`: dark blue-green stone slabs, 60 x 400 m |

36,932 faces in all, about 7 s a frame at half size on 4 cores, the same as the plain tubes. Every instrument is 1.0 m long, its mounts end 0.622 m behind it.

**Song colour: material slot 0 of every `INST_` object.** Its material name starts with `TONE`. Set Base Color and Emission Color;
nothing is linked to them. All other materials have a black Emission Color, because the renderer drives Emission Strength on every material:
this way screws and metal stay dark.

`kit-with-wall.blend` hides the plain walls, so every video gets the same wall. To use it, rename it to `kit.blend`.
It is 400 m high, not 200, because the marble falls 130 to 155 m in the three song plans tested.

## The axes: the code and the spec text do not agree

The spec says the marble strikes local **+Z**, with the origin on that surface. `blender_render.py` turns local +Z to the **camera**;
the marble lands on local **+Y**, 0.12 m (`rt`) from the origin. The kit follows the code: X along the instrument, +Y the landing side at 0.12,
-Z to the wall. Checked over three song plans: the gap between marble and instrument at each note is 0.000. So do not change the rotation in the code.

## Things in the renderer to fix (`renderer_fixes.patch`)

`patch shortsgen/marble/blender_render.py < renderer_fixes.patch`, made against commit 116b0f2, rendered and checked:

1. **No bloom in Blender 5.0.** The log says `no bloom: 'Scene' object has no attribute 'node_tree'`. The compositor is a node group now.
2. **Song colours** for the kit (slot 0), as the stand-ins have them.
3. **Instrument length.** The plan shortens some bars to 0.58 m, the kit pieces stayed 1 m. Now `scale.x = len`.
4. **Teal tiles** came out as one huge strip, because the wall is a 1 x 1 plane scaled up.

Not in the patch, it is in the plan (`marble_music.py`, `_plan_path`): **at some notes the marble passes through the bar it has just hit or is about to hit.**
It happens in the same way with the plain tubes. `fit()` leaves out the time right before and after each note, so it does not see it, and when none of the
candidates is `ok`, the last one is used anyway; some bars then hang upside down (angle -180). Notes, counted from 0:
seed 1: 6, 15, 26, 41, 54; seed 2: 1, 3, 5, 7, 8, 23, 36, 53; seed 3: 1, 14, 27, 38.
