#!/data/data/com.termux/files/usr/bin/bash
# 안드로이드 폰에서 AI 를 직접 돌린다. Termux 안에서 실행한다.
#   bash phone.sh          설치하고 켜기 (다시 실행하면 새 버전으로 바꾸고 켠다)
#   bash phone.sh speed    이 폰에서 얼마나 빠른지 재기
set -e
MODE=${1:-run}
ZIP=https://github.com/minjun000220/tossKing/archive/refs/heads/claude/gallant-tesla-gb3lre.zip
if [ -z "$INSIDE" ]; then
  [ -n "$TERMUX_VERSION" ] || { echo "Termux 앱 안에서 실행하세요."; exit 1; }
  termux-wake-lock || true # 화면이 꺼져도 멈추지 않게
  command -v proot-distro >/dev/null || { pkg upgrade -y -o Dpkg::Options::=--force-confnew && pkg install -y proot-distro; }
  SELF=$(cat "$0")
  proot-distro login ubuntu -- true 2>/dev/null || proot-distro install ubuntu:24.04 || proot-distro install ubuntu
  exec proot-distro login ubuntu -- env INSIDE=1 bash -c "$SELF" phone.sh "$MODE"
fi

# ---------- 여기부터는 폰 안의 우분투 ----------
export DEBIAN_FRONTEND=noninteractive
for c in curl unzip xz bzip2; do command -v $c >/dev/null || NEED=1; done
if [ -n "$NEED" ]; then apt-get update && apt-get install -y --no-install-recommends ca-certificates curl unzip xz-utils bzip2 libstdc++6; fi
NODE=/opt/g2-node
if [ ! -x $NODE/bin/node ]; then
  base=https://nodejs.org/dist/latest-v22.x
  sums=$(curl -fsSL $base/SHASUMS256.txt)
  line=$(echo "$sums" | grep "linux-arm64.tar.xz")
  curl -fL "$base/${line##* }" -o /tmp/node.tar.xz
  echo "${line%% *}  /tmp/node.tar.xz" | sha256sum -c -
  rm -rf $NODE.new && mkdir -p $NODE.new && tar xJf /tmp/node.tar.xz -C $NODE.new --strip-components=1
  mv $NODE.new $NODE && rm /tmp/node.tar.xz
fi
export PATH=$NODE/bin:$PATH
# 받은 모델과 배운 말투, 설치한 부품은 그대로 두고 프로그램만 새것으로 덮는다
APP=/opt/g2-translator
if curl -fL "$ZIP" -o /tmp/g2.zip; then
  rm -rf /tmp/g2 && mkdir /tmp/g2 && unzip -q /tmp/g2.zip -d /tmp/g2 && mkdir -p $APP
  cp -r /tmp/g2/*/g2-translator/. $APP/ && rm -rf /tmp/g2 /tmp/g2.zip
elif [ ! -f $APP/start.mjs ]; then echo "프로그램을 받지 못했습니다. 인터넷을 확인하세요."; exit 1; fi
cd $APP
export AI_GPU=off AI_THREADS=${AI_THREADS:-4}
if [ "$MODE" = speed ]; then
  node start.mjs --small --prepare
  rm -rf /tmp/g2-speed
  cd ai && AI_SIZE=small AI_MEMORY=/tmp/g2-speed/memory.json exec node scripts/speed.js
fi
echo "
'자체 AI 준비 완료' 가 나오면:
  1) 먼저 이 폰의 크롬에서 http://localhost:8787 을 열어 시험하세요.
  2) 안경에서 쓰려면 다른 화면에 폰용 QR(docs/phone-qr.png)을 띄우고 Even 앱의 Even Hub 에서 찍으세요.
"
exec node start.mjs --small --no-open
