#!/usr/bin/env bash
# 本地自包含启动：不依赖 npx 拉取/全局 profile，直接在本仓库目录里跑 TUI。
#
# 结构：
#   vendor/dsh-runtime/  官方 CLI 依赖树（从 ~/.npm/_npx/*/node_modules 拷入，gitignore）
#   .dsh-dev/            本地开发 profile 家目录（gitignore），DSH_HOME 指到这里
#
# 首次运行自动装配：dsh-base（官方生态 base）+ 本插件（link: 本仓库）。
# 之后每次：node vendor CLI --profile tui，全离线。
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
CLI="$ROOT/vendor/dsh-runtime/node_modules/@deepseek-ai/dsh/lib/bin.js"

if [ ! -f "$CLI" ]; then
  echo "缺少 vendor/dsh-runtime（官方 CLI 依赖树）。请按 docs/LOCAL-DEV.md 用 pnpm（nodeLinker: hoisted + allowBuilds）重建到 vendor/dsh-runtime/node_modules。"
  exit 1
fi

export DSH_HOME="$ROOT/.dsh-dev"
PROFILE_DIR="$DSH_HOME/profiles/tui"

# S3 uses a separate local provider. Never send a personal key to the bridge.
S3_PATCH="$ROOT/scripts/tianshu-s3.patch.yml"
case "${TIANSHU_BACKEND:-s3}" in
  s3)
    S3_CONNECT="${TIANSHU_S3_CONNECT:-$ROOT/../tianshu-ide/training/latentcore_v3_1/s3_connect.py}"
    if [ ! -f "$S3_CONNECT" ]; then
      echo "找不到天枢本地桥，请指定 TIANSHU_S3_CONNECT。原版入口用 TIANSHU_BACKEND=deepseek ./scripts/dev.sh" >&2
      exit 1
    fi
    export TIANSHU_S3_LOOPBACK=local-only
    export DSH_TUI_SKIP_UPDATE=1
    unset DEEPSEEK_API_KEY
    python3 -B "$S3_CONNECT" --check >&2
    set -- --patch "$S3_PATCH" "$@"
    ;;
  deepseek) ;;
  *) echo "TIANSHU_BACKEND 必须是 s3 或 deepseek" >&2; exit 2 ;;
esac

# 加载 DeepSeek API key：优先已有环境变量，否则读机器级配置位 ~/.dsh/.env（不进仓库）
if [ "${TIANSHU_BACKEND:-s3}" = deepseek ] && [ -z "${DEEPSEEK_API_KEY:-}" ] && [ -f "$HOME/.dsh/.env" ]; then
  set -a; . "$HOME/.dsh/.env"; set +a
fi

if [ ! -f "$PROFILE_DIR/package.json" ]; then
  echo "首次运行：装配 profile tui（dsh-base 来自 CLI 锚点 + 本插件 link: 本仓库）..."
  node "$CLI" plugin --profile tui add "link:$ROOT"
fi

exec node "$CLI" --profile tui "$@"
