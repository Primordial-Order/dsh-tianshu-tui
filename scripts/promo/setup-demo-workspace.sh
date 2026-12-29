#!/usr/bin/env bash
# setup-demo-workspace.sh — 构建干净、可重复录制的宣传片演示沙盒工程（/tmp/tianshu-demo）
# 不含任何个人路径或敏感配置，包含真实 Git 分支与可触发结构化 Diff 审批的示例源码。
set -euo pipefail

DEMO_DIR="${1:-/tmp/tianshu-demo}"

if [ -d "$DEMO_DIR" ]; then
  find "$DEMO_DIR" -mindepth 1 -delete 2>/dev/null || true
fi
mkdir -p "$DEMO_DIR/src" "$DEMO_DIR/tests"

cat > "$DEMO_DIR/package.json" <<'EOF'
{
  "name": "edge-kv-cache",
  "version": "0.1.0",
  "type": "module",
  "scripts": {
    "test": "node --test tests/lru-cache.test.ts"
  }
}
EOF

cat > "$DEMO_DIR/src/lru-cache.ts" <<'EOF'
export interface CacheEntry<V> {
  value: V
  expiresAt: number
}

export class TtlLruCache<K, V> {
  private readonly store = new Map<K, CacheEntry<V>>()

  constructor(private readonly maxEntries = 256) {}

  get(key: K, now = Date.now()): V | undefined {
    const hit = this.store.get(key)
    if (!hit) return undefined
    // BUG: expired entry returns undefined without evicting from Map, leaking memory
    if (now > hit.expiresAt) {
      return undefined
    }
    this.store.delete(key)
    this.store.set(key, hit)
    return hit.value
  }

  set(key: K, value: V, ttlMs: number, now = Date.now()): void {
    if (this.store.has(key)) this.store.delete(key)
    else if (this.store.size >= this.maxEntries) {
      const oldest = this.store.keys().next().value
      if (oldest !== undefined) this.store.delete(oldest)
    }
    this.store.set(key, { value, expiresAt: now + ttlMs })
  }

  get size(): number {
    return this.store.size
  }
}
EOF

cat > "$DEMO_DIR/src/router.ts" <<'EOF'
import { TtlLruCache } from './lru-cache.js'

export const routeCache = new TtlLruCache<string, Response>(512)
EOF

cat > "$DEMO_DIR/tests/lru-cache.test.ts" <<'EOF'
import test from 'node:test'
import assert from 'node:assert/strict'
import { TtlLruCache } from '../src/lru-cache.ts'

test('evicts expired key from backing Map on get()', () => {
  const cache = new TtlLruCache<string, string>(16)
  cache.set('token', 'abc', 100, 1_000)
  assert.equal(cache.get('token', 1_100), undefined)
  assert.equal(cache.size, 0)
})
EOF

cd "$DEMO_DIR"
git init -q -b main
git config user.name "tianshu-demo"
git config user.email "demo@tianshuharness.com"
git add .
if ! git diff --cached --quiet; then
  git commit -q -m "feat: initial TTL LRU cache"
fi

echo "$DEMO_DIR"
