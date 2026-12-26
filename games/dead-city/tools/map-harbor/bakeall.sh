# bakeall.sh <atlas size> <texels per metre> <samples sky> <samples sun> <samples ao> : uv set, three bakes one after the other with 2 threads, picture of the light
cd "$(dirname "$0")"; P="nice -n 15 ../map/v/bin/python"; export MAPKIT=${MAPKIT:-$PWD/../map}; rm -f BAKED
$P huv.py $2 $1 && $P hbake.py sky $1 $3 2 && $P hbake.py sun $1 $4 2 && $P hbake.py ao $1 $5 2 && $P hlight.py 88 && touch BAKED
