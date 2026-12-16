#!/usr/bin/env bash
# Run only in a clean checkout, against local disposable MongoDB.
set -euo pipefail
root=$(cd "$(dirname "$0")/.." && pwd)
cd "$root"
if find client server -maxdepth 1 -name '.env*' ! -name '*.example' | grep -q .; then
 echo 'Use a clean copy without environment files for browser testing.'
 exit 1
fi
for port in 3000 5000;do
 if (echo >/dev/tcp/127.0.0.1/$port) 2>/dev/null;then echo "Test port $port must be free";exit 1;fi
done
port=${TEST_MONGO_PORT:-27071}
[[ "$port" =~ ^[0-9]{4,5}$ ]]
name=tracker_browser_$(node -p "require('node:crypto').randomBytes(12).toString('hex')")
uri="mongodb://127.0.0.1:$port/$name"
secret=$(node -p "require('node:crypto').randomUUID()")
(cd client; env -i PATH="$PATH" HOME="$HOME" VITE_API_URL=http://localhost:5000/api npm run build)
(cd server;exec env -i PATH="$PATH" HOME="$HOME" NODE_ENV=test MONGODB_URI="$uri" JWT_SECRET="$secret" node src/server.js) &
api=$!
(cd client;exec env -i PATH="$PATH" HOME="$HOME" node node_modules/vite/bin/vite.js preview --host 127.0.0.1 --strictPort) &
web=$!
cleanup(){
 kill "$api" "$web" 2>/dev/null || true
 wait || true
 (cd "$root/server"; env -i PATH="$PATH" HOME="$HOME" node --input-type=module -e 'import mongoose from "mongoose"; const url=process.argv[1];if(!/^mongodb:\/\/127\.0\.0\.1:\d+\/tracker_browser_[0-9a-f]{24}$/.test(url))throw Error();await mongoose.connect(url,{serverSelectionTimeoutMS:3000});await mongoose.connection.dropDatabase();await mongoose.disconnect()' "$uri")
}
trap cleanup EXIT
for attempt in {1..60};do
 if curl --noproxy '*' -fs http://localhost:5000/api/health >/dev/null;then break;fi
 sleep .25
done
kill -0 "$api" "$web"
mkdir -p tests/output
cd tests/output
python -u ../browser.py
