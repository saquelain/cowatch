# build.sh: layout -> meshes -> boxes and walking grid -> checks (no light yet)
cd "$(dirname "$0")"; export MAPKIT=${MAPKIT:-$PWD/../map}; P="nice -n 15 ${PYTHON:-../map/v/bin/python}"
$P harbor.py > tmp/b1.txt && tail -1 tmp/b1.txt && $P hgame.py > tmp/b2.txt && $P hfin.py > tmp/b3.txt && head -1 tmp/b3.txt && $P huv.py 7.8 3072 && $P hdata.py && nice -n 15 node hwalk.mjs | grep -v "no path"
