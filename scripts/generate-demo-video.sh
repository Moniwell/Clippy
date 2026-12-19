#!/usr/bin/env bash
# Generates public/demo/clippy-demo.mp4 — synthetic, clearly-labelled demo footage
# used by Clippy's demo projects. Requires ffmpeg with drawtext (libfreetype).
set -euo pipefail
FONT="${FONT:-/usr/share/fonts/opentype/inter/Inter-SemiBold.otf}"
FONT_REG="${FONT_REG:-/usr/share/fonts/opentype/inter/Inter-Regular.otf}"
OUT="$(dirname "$0")/../public/demo/clippy-demo.mp4"
DUR=240

# start end | speaker | topic line 1 | topic line 2   (text is centred so it survives a 9:16 crop)
SEGMENTS=(
  "0 8|Maya Chen · Host|Welcome to|The Creator Loop"
  "8 41|Jordan Ellis · Guest|Why creators|quit at day 90"
  "41 52|Maya Chen · Host|Follow-up|question"
  "52 80|Jordan Ellis · Guest|The 3-post|rule"
  "80 91|Maya Chen · Host|Audience|questions"
  "91 122|Jordan Ellis · Guest|Deleting|200 videos"
  "122 134|Maya Chen · Host|Short|break"
  "134 158|Jordan Ellis · Guest|Chase questions,|not trends"
  "158 170|Maya Chen · Host|Workshop|segment"
  "170 204|Jordan Ellis · Guest|A hook in|five seconds"
  "204 216|Maya Chen · Host|Final|round"
  "216 238|Jordan Ellis · Guest|The metric nobody|talks about"
  "238 240|Maya Chen · Host|Thanks for|listening"
)

esc() { printf '%s' "$1" | sed -e "s/'/\\\\'/g" -e 's/:/\\:/g'; }

F="drawbox=x=0:y=0:w=iw:h=ih:color=black@0.25:t=fill"
F+=",drawtext=fontfile=$FONT:text='CLIPPY DEMO FOOTAGE':fontsize=16:fontcolor=white@0.55:x=(w-tw)/2:y=120"
F+=",drawtext=fontfile=$FONT_REG:text='Synthetic sample · no audio':fontsize=15:fontcolor=white@0.4:x=(w-tw)/2:y=146"
F+=",drawtext=fontfile=$FONT_REG:text='%{pts\\:hms}':fontsize=16:fontcolor=white@0.45:x=(w-tw)/2:y=h-110"
for seg in "${SEGMENTS[@]}"; do
  IFS='|' read -r range speaker l1 l2 <<<"$seg"
  read -r a b <<<"$range"
  en="enable='gte(t,$a)*lt(t,$b)'"
  F+=",drawtext=fontfile=$FONT:text='$(esc "$l1")':fontsize=40:fontcolor=white@0.92:x=(w-tw)/2:y=h/2-70:$en"
  F+=",drawtext=fontfile=$FONT:text='$(esc "$l2")':fontsize=40:fontcolor=white@0.92:x=(w-tw)/2:y=h/2-20:$en"
  F+=",drawtext=fontfile=$FONT_REG:text='$(esc "$speaker")':fontsize=18:fontcolor=white@0.6:x=(w-tw)/2:y=h/2+45:$en"
done
# subtle "live" indicator bar that pulses, centred
F+=",drawbox=x=(iw-120)/2:y=h-140:w=8+112*abs(sin(t*2)):h=3:color=0x8B8EF7@0.8:t=fill"

ffmpeg -y -hide_banner -loglevel error \
  -f lavfi -i "gradients=s=1280x720:r=24:d=$DUR:c0=0x141418:c1=0x22203a:c2=0x14161c:n=3:speed=0.004:type=radial" \
  -vf "$F" -c:v libx264 -preset veryslow -crf 30 -pix_fmt yuv420p -movflags +faststart -an "$OUT"
echo "Wrote $OUT ($(du -h "$OUT" | cut -f1))"
