set -e
V=$1; MSG=$2; G="git -c user.name=Deepspace000 -c user.email=Deepspace000@users.noreply.github.com"
git fetch -q; git merge-base --is-ancestor origin/main HEAD || { echo "REMOTE AHEAD"; exit 1; }
node tools/stamp.js; git add -A; npm run -s manifest | tail -1; git add -A
$G commit -q -m "$MSG

Co-Authored-By: ${3:-Claude Fable 5.2} <noreply@anthropic.com>"; git push -q origin HEAD:main; git log --oneline | head -1
npm run -s pack 2>&1 | tail -2
node tools/check_pack.js
for f in index.html style.css README.md app.webmanifest; do cp "$f" dist/itch-html5/; done; rm -rf dist/itch-html5/moreton dist/itch-html5/port dist/itch-html5/coottha dist/itch-html5/bardon dist/itch-html5/nudgee dist/itch-html5/churches dist/itch-html5/redair dist/itch-html5/stradbroke; for d in src lib icons sounds moreton port coottha bardon nudgee churches redair stradbroke; do cp -r "$d" dist/itch-html5/; done; mkdir -p dist/itch-html5/data; cp data/scene.json data/streets.json data/roofs.json data/people.bin data/fleet.bin data/river.bin data/terminals.bin data/gardens.bin data/harbour.bin data/boats.bin data/region.json data/region.hgt data/region.webp data/goldcoast.webp data/regionroads.bin data/cbd.bin data/west.bin data/westart.json data/westart.jpg data/cutwall.json data/redair.json data/busway.json data/decbay.json data/cliffs.json data/canopy.json data/mowers.json data/westfwy.json data/fwysigns.json data/bay.png data/riverwalk.json data/faces.webp data/timetable.json data/airfield.json data/planes.json dist/itch-html5/data/; rm -rf dist/itch-html5/data/lines dist/itch-html5/data/packs dist/itch-html5/data/rail; cp -r data/packs data/far dist/itch-html5/data/
cd dist; FILES=$(find itch-html5 -type f | wc -l); MB=$(du -sm itch-html5 | cut -f1)      # itch.io plays at most 1,000 files and 500 MB in the browser
if [ $FILES -le 1000 ] && [ $MB -le 500 ]; then ~/butler-dl/butler.exe push itch-html5 bickering-goat/brisbane-trains-the-exhibition-loop:html5 --userversion $V 2>&1 | tail -1; else echo "browser version on itch.io NOT updated: $FILES files, $MB MB"; fi
~/butler-dl/butler.exe push "Brisbane Trains - Exhibition Loop-win32-x64" bickering-goat/brisbane-trains-the-exhibition-loop:windows --userversion $V 2>&1 | tail -1
