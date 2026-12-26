# pack.sh <light.jpg>: glb for the game
cd "$(dirname "$0")"; export MAPKIT=${MAPKIT:-$PWD/../map}; P="nice -n 15 ${PYTHON:-../map/v/bin/python}"; $P hexp.py tmp/raw.glb $1 && nice -n 15 node hsmall.mjs tmp/raw.glb pack/town.glb
