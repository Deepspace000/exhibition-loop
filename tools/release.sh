set -e
V=$1; MSG=$2; G="git -c user.name=Deepspace000 -c user.email=Deepspace000@users.noreply.github.com"
git fetch -q; git merge-base --is-ancestor origin/main HEAD || { echo "REMOTE AHEAD"; exit 1; }
node tools/stamp.js; git add -A; npm run -s manifest | tail -1; git add -A
$G commit -q -m "$MSG

Co-Authored-By: ${3:-Claude Fable 5.2} <noreply@anthropic.com>"; git push -q origin HEAD:main; git log --oneline | head -1
npm run -s pack 2>&1 | tail -2
node tools/check_pack.js
cd dist      # itch.io has only the Windows version; the browser version was taken down
~/butler-dl/butler.exe push "Brisbane Trains - From Gympie to Coolangatta - City to Coast Train Simulator-win32-x64" bickering-goat/brisbane-trains-the-exhibition-loop:windows --userversion $V 2>&1 | tail -1
