How the zombies were made (Blender as a Python module, one folder of working files next to the scripts; the paths in the scripts point to that folder).

`hi.py <kind>` detailed body, clothes and blood; `low.py <kind>` light mesh and baked pictures; `moves.py` the clips; `ZK=<kind> make.py <kind>` skin weights, clips and the
`.glb`, plus the positions of head, neck, hips, feet and hands for `js/moves.js`. Then `node ../pack.mjs <folder> <packages> zombies`.
