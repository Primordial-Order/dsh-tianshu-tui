#!/usr/bin/env bash
# record-warp-promo.sh — 在 Warp 中录制 dsh-tianshu-tui 60fps 全能力实机宣传片并编码产出三件套：
#   1. /tmp/tianshu-promo-out/promo-warp.mp4  (高清 60fps H.264 母片，用于 GitHub Release 与社媒分发)
#   2. docs/promo-demo.gif                    (README 与 npm 首页零点击自动循环播放的高清动图)
#   3. docs/promo.png                         (更新至 v1.0.0-rc.11 的高清实机头图海报)
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "$0")" && pwd)"
REPO_ROOT="$(cd "$SCRIPT_DIR/../.." && pwd)"
OUT_DIR="${PROMO_OUT_DIR:-/tmp/tianshu-promo-out}"
SNAP_DIR="$OUT_DIR/snapshots"
RECORDER_BIN="$OUT_DIR/warp-window-recorder"
RAW_MP4="$OUT_DIR/raw-warp.mp4"
FINAL_MP4="$OUT_DIR/promo-warp.mp4"
STOP_FILE="$OUT_DIR/stop.flag"
MARKERS_FILE="$OUT_DIR/markers.json"
STATUS_FILE="$OUT_DIR/done.status"

mkdir -p "$OUT_DIR" "$SNAP_DIR"
rm -f "$STOP_FILE" "$RAW_MP4" "$FINAL_MP4" "$MARKERS_FILE" "$STATUS_FILE"

# 1. 编译原生 ScreenCaptureKit Warp 单窗口采集器
if [ ! -x "$RECORDER_BIN" ] || [ "$SCRIPT_DIR/warp-window-recorder.swift" -nt "$RECORDER_BIN" ]; then
  swiftc -O -parse-as-library -suppress-warnings "$SCRIPT_DIR/warp-window-recorder.swift" -o "$RECORDER_BIN"
fi

# 2. 检查屏幕录制权限与 Warp 窗口可见性
if ! "$RECORDER_BIN" --check >"$OUT_DIR/window-check.txt" 2>&1; then
  cat "$OUT_DIR/window-check.txt" >&2
  echo "TCC_NEEDED" > "$STATUS_FILE"
  exit 2
fi

# 保持用户当前已调好的 Warp 黄金窗口尺寸（如 1064x720），不发送任何窗口缩放指令

# 3. 准备干净演示工程与环境变量
DEMO_DIR="$(bash "$SCRIPT_DIR/setup-demo-workspace.sh" /tmp/tianshu-demo)"
export PROMO_REPO_ROOT="$REPO_ROOT"
export PROMO_DEMO_DIR="$DEMO_DIR"
export PROMO_STOP_FILE="$STOP_FILE"
export PROMO_MARKERS_FILE="$MARKERS_FILE"
export DSH_HOME="$REPO_ROOT/.dsh-dev"
export DSH_TUI_SKIP_UPDATE=1

if [ -z "${DEEPSEEK_API_KEY:-}" ] && [ -f "$HOME/.dsh/.env" ]; then
  set -a; . "$HOME/.dsh/.env"; set +a
fi

# 4. 清屏并启动后台单窗口 60fps 录制（全程零并发截图抢占 SCStream）
printf '\033]0;dsh-tianshu-tui · DeepSeek Harness\007'
clear

"$RECORDER_BIN" --record "$RAW_MP4" --stop-file "$STOP_FILE" --fps 60 >"$OUT_DIR/recorder.log" 2>&1 &
REC_PID=$!

for _ in $(seq 1 40); do
  if grep -q "RECORDING_STARTED" "$OUT_DIR/recorder.log" 2>/dev/null; then
    break
  fi
  if ! kill -0 "$REC_PID" 2>/dev/null; then
    cat "$OUT_DIR/recorder.log" >&2
    exit 1
  fi
  sleep 0.1
done

export PROMO_RECORD_START_MS="$(node -p 'Date.now()')"
node "$SCRIPT_DIR/warp-promo-driver.mjs" || true

touch "$STOP_FILE"
wait "$REC_PID" || true

# 5. ffmpeg 后制：生成 60fps MP4 母片 + README 首屏高清自动循环 WebP + 从母片无损抽帧更新 promo.png
ffmpeg -y -i "$RAW_MP4" \
  -vf "fps=60,scale='min(1920,iw)':-2:flags=lanczos" \
  -c:v libx264 -preset slow -crf 18 -pix_fmt yuv420p -movflags +faststart \
  "$FINAL_MP4" </dev/null >/dev/null 2>&1

ffmpeg -y -i "$RAW_MP4" \
  -vf "setpts=PTS/1.3,fps=15,scale='min(1200,iw)':-1:flags=lanczos,split[s0][s1];[s0]palettegen=max_colors=256:stats_mode=full[p];[s1][p]paletteuse=dither=bayer:bayer_scale=5:diff_mode=rectangle" \
  -loop 0 "$REPO_ROOT/docs/promo-demo.gif" </dev/null >/dev/null 2>&1

# 按 markers.json 从 60fps 母片无损抽取关键静帧，并用流式回答高光帧更新 docs/promo.png
if [ -f "$MARKERS_FILE" ]; then
  HERO_TS="$(node -p "const m=require('$MARKERS_FILE'); m.streamedAnswer || m.themeTianshu || m.welcome || 2")"
  WELCOME_TS="$(node -p "const m=require('$MARKERS_FILE'); m.welcome || 1.5")"
  DIFF_TS="$(node -p "const m=require('$MARKERS_FILE'); m.diffApproval || m.streamedAnswer || 8")"
  THEME_TS="$(node -p "const m=require('$MARKERS_FILE'); m.themeTianshu || m.streamedAnswer || 25")"
  ffmpeg -y -ss "$WELCOME_TS" -i "$RAW_MP4" -frames:v 1 "$SNAP_DIR/01-welcome.png" </dev/null >/dev/null 2>&1 || true
  ffmpeg -y -ss "$DIFF_TS" -i "$RAW_MP4" -frames:v 1 "$SNAP_DIR/03-diff-approval.png" </dev/null >/dev/null 2>&1 || true
  ffmpeg -y -ss "$HERO_TS" -i "$RAW_MP4" -frames:v 1 "$SNAP_DIR/04-streamed-answer.png" </dev/null >/dev/null 2>&1 || true
  ffmpeg -y -ss "$THEME_TS" -i "$RAW_MP4" -frames:v 1 "$SNAP_DIR/11-theme-tianshu.png" </dev/null >/dev/null 2>&1 || true
fi

if [ -f "$SNAP_DIR/04-streamed-answer.png" ]; then
  cp "$SNAP_DIR/04-streamed-answer.png" "$REPO_ROOT/docs/promo.png"
fi

echo "SUCCESS" > "$STATUS_FILE"
