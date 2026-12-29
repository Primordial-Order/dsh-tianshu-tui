#!/usr/bin/env node
/**
 * warp-promo-driver.mjs — 基于 node-pty 的原生 UTF-8 无损透传 6 幕宣传片驱动器。
 *
 * 解决 Tcl/Expect 在 macOS 下把 4 字节 UTF-8 Emoji（如 📁/🧭）转码损坏的问题，
 * 并避免录制中途并发调用 SCScreenshotManager 抢占 SCStream；改为记录精确毫秒时间锚点
 * （markers.json），录制结束后由 ffmpeg 直接从 60fps 母片无损抽帧。
 */
import { writeFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { join } from 'node:path'

const require = createRequire(import.meta.url)

const repoRoot = process.env.PROMO_REPO_ROOT || process.cwd()
const demoDir = process.env.PROMO_DEMO_DIR || '/tmp/tianshu-demo'
const markersPath = process.env.PROMO_MARKERS_FILE || '/tmp/tianshu-promo-out/markers.json'
const stopFile = process.env.PROMO_STOP_FILE || ''
const recordStartMs = Number(process.env.PROMO_RECORD_START_MS || Date.now())

const pty = require(join(repoRoot, 'vendor', 'dsh-runtime', 'node_modules', 'node-pty', 'lib', 'index.js'))
const cli = join(repoRoot, 'vendor', 'dsh-runtime', 'node_modules', '@deepseek-ai', 'dsh', 'lib', 'bin.js')

const cols = process.stdout.isTTY && process.stdout.columns > 60 ? process.stdout.columns : 108
const rows = process.stdout.isTTY && process.stdout.rows > 18 ? process.stdout.rows : 30

let cleanBuf = ''
const markers = {}

function stripAnsi(str) {
  return str.replace(/\x1b\[[0-9;?]*[a-zA-Z]|\x1b\][^\x07\x1b]*(\x07|\x1b\\)/g, '')
}

function mark(name) {
  markers[name] = Number(((Date.now() - recordStartMs) / 1000).toFixed(2))
}

function sleep(ms) {
  return new Promise(resolve => setTimeout(resolve, ms))
}

async function waitFor(regex, timeoutMs = 45_000) {
  const deadline = Date.now() + timeoutMs
  while (Date.now() < deadline) {
    if (regex.test(cleanBuf)) return true
    await sleep(60)
  }
  return false
}

const proc = pty.spawn(process.execPath, [cli, '--profile', 'tui'], {
  name: 'xterm-256color',
  cols,
  rows,
  cwd: demoDir,
  env: {
    ...process.env,
    LANG: 'en_US.UTF-8',
    LC_ALL: 'en_US.UTF-8',
    COLORTERM: 'truecolor',
    DSH_TUI_SKIP_UPDATE: '1',
  },
})

if (process.stdout.isTTY) {
  process.stdout.on('resize', () => {
    try {
      proc.resize(process.stdout.columns, process.stdout.rows)
    } catch {
      // ignore resize after exit
    }
  })
}

let exited = false
const exitPromise = new Promise(resolve => {
  proc.onExit(() => {
    exited = true
    resolve()
  })
})

proc.onData(chunk => {
  process.stdout.write(chunk)
  cleanBuf += stripAnsi(chunk)
  if (cleanBuf.length > 24_000) {
    cleanBuf = cleanBuf.slice(-16_000)
  }
})

async function typeHuman(text, delayMs = 36) {
  for (const ch of text) {
    proc.write(ch)
    await sleep(delayMs)
  }
}

async function runShowcase() {
  // Act 1: 欢迎页（像素蓝鲸抱星 + 三栏终端座舱）
  await waitFor(/ctrl\+p/i, 30_000)
  await waitFor(/❯/, 15_000)
  await sleep(1600)
  mark('welcome')

  // Act 2: @ 路径模糊补全 + 毫秒级流式推理 + 内联红绿 Diff + 6 档审批卡
  cleanBuf = ''
  await typeHuman('@src/lru', 46)
  await sleep(850)
  mark('atCompletion')
  proc.write('\t')
  await sleep(420)

  cleanBuf = ''
  await typeHuman('修复 get() 过期键未删除且缺少 >= 的泄漏 bug，运行 npm test 验证后用 3 行总结', 28)
  await sleep(400)
  proc.write('\r')

  const turnDeadline = Date.now() + 50_000
  let approved = false
  while (Date.now() < turnDeadline) {
    if (!approved && /允许一次|记住此工具|本会话放行/.test(cleanBuf)) {
      approved = true
      await sleep(1700)
      mark('diffApproval')
      cleanBuf = ''
      proc.write('y')
    }
    if (approved && /缓存\s+\d+%/.test(cleanBuf) && /●1/.test(cleanBuf)) {
      // 给最后几个流式 token 落稳
      await sleep(1200)
      break
    }
    if (!approved && /Edit\s+.*lru-cache\.ts/.test(cleanBuf) && /缓存\s+\d+%/.test(cleanBuf) && /●1/.test(cleanBuf)) {
      await sleep(1400)
      break
    }
    await sleep(120)
  }
  mark('streamedAnswer')
  await sleep(900)

  // Ctrl+O 展开/收起思考推理块
  proc.write('\x0f')
  await sleep(1100)
  mark('reasoningExpanded')
  proc.write('\x0f')
  await sleep(650)

  // Act 3: Shift+Tab 三态自主权限流转（normal → plan → always-approve → normal）
  proc.write('\x1b[Z')
  await sleep(650)
  proc.write('\x1b[Z')
  await sleep(650)
  proc.write('\x1b[Z')
  await sleep(600)

  // Act 4: Ctrl+P 全局模糊命令面板 + /preset 预设矩阵 + /status 状态面板
  proc.write('\x10')
  await sleep(800)
  await typeHuman('preset', 50)
  await sleep(850)
  mark('commandPalette')
  proc.write('\r')
  await sleep(300)
  proc.write('\r')
  await sleep(1500)

  await typeHuman('/status', 38)
  await sleep(250)
  proc.write('\r')
  await sleep(1500)
  mark('statusPanel')
  proc.write('\x1b')
  await sleep(600)

  // Act 5: 16 套主题选择器实时预览 + 整屏历史转录毫秒级换肤
  await typeHuman('/theme', 40)
  await sleep(250)
  proc.write('\r')
  await sleep(750)
  proc.write('\x1b[B')
  await sleep(450)
  proc.write('\x1b[B')
  await sleep(450)
  mark('themePicker')
  proc.write('\x1b')
  await sleep(450)

  await typeHuman('/theme ziwei', 32)
  proc.write('\r')
  await sleep(1100)
  mark('themeZiwei')

  await typeHuman('/theme cyberpunk', 32)
  proc.write('\r')
  await sleep(1100)
  mark('themeCyberpunk')

  await typeHuman('/theme tianshu', 32)
  proc.write('\r')
  await sleep(1250)
  mark('themeTianshu')

  // Act 6: 双击 Esc 两阶段时间回溯（Rewind）+ Ctrl+. 全键位浮层收官
  proc.write('\x1b')
  await sleep(160)
  proc.write('\x1b')
  await sleep(1650)
  mark('rewind')
  proc.write('\x1b')
  await sleep(550)

  proc.write('\x1e')
  await sleep(1250)
  mark('keymap')
  proc.write('\x1b')
  await sleep(1500)
  mark('finalHold')

  try {
    writeFileSync(markersPath, JSON.stringify(markers, null, 2))
  } catch {
    // ignore marker write failures
  }

  // 在完整 TUI 画面定格时先停录视频，避免录进退出后的 shell 提示符
  if (stopFile) {
    try {
      writeFileSync(stopFile, 'done\n')
    } catch {
      // ignore
    }
    await sleep(450)
  }

  proc.write('/exit\r')
  await Promise.race([exitPromise, sleep(2500)])
  if (!exited) {
    proc.write('\x11')
    await Promise.race([exitPromise, sleep(1500)])
  }
}

runShowcase()
  .catch(() => {
    if (stopFile) {
      try {
        writeFileSync(stopFile, 'error\n')
      } catch {
        // ignore
      }
    }
  })
  .finally(() => {
    if (!exited) {
      try {
        proc.kill()
      } catch {
        // ignore
      }
    }
    process.exit(0)
  })
