// Headless Chrome CDP acceptance check for the IPcoonfig UI rework.
// Zero dependencies: node >= 22 global WebSocket + fetch.
import { spawn } from 'node:child_process'
import { mkdtempSync, writeFileSync, mkdirSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, dirname } from 'node:path'

const CHROME = 'C:/Program Files/Google/Chrome/Application/chrome.exe'
const PORT = 9333
const BASE = 'http://localhost:5173'
const results = []
const shotsDir = join(process.cwd(), 'docs', 'screenshots')
const verifyDir = join(process.cwd(), '.verify')
mkdirSync(shotsDir, { recursive: true })
mkdirSync(verifyDir, { recursive: true })

const chrome = spawn(CHROME, [
  '--headless=new',
  `--remote-debugging-port=${PORT}`,
  `--user-data-dir=${mkdtempSync(join(tmpdir(), 'ipcoonfig-verify-'))}`,
  '--no-first-run',
  '--no-default-browser-check',
  '--disable-extensions',
  '--user-agent=Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
  'about:blank',
], { stdio: 'ignore' })

const sleep = (ms) => new Promise((r) => setTimeout(r, ms))

async function waitForCDP() {
  for (let i = 0; i < 60; i++) {
    try {
      const res = await fetch(`http://127.0.0.1:${PORT}/json/version`)
      if (res.ok) return
    } catch {}
    await sleep(200)
  }
  throw new Error('CDP endpoint not ready')
}

async function openTarget(url) {
  const res = await fetch(`http://127.0.0.1:${PORT}/json/new?${encodeURIComponent(url)}`, { method: 'PUT' })
  return res.json()
}

function connect(wsUrl) {
  return new Promise((resolve, reject) => {
    const ws = new WebSocket(wsUrl)
    let id = 0
    const pending = new Map()
    ws.onopen = () => {
      resolve({
        send(method, params = {}) {
          return new Promise((res, rej) => {
            const mid = ++id
            pending.set(mid, { res, rej })
            ws.send(JSON.stringify({ id: mid, method, params }))
            setTimeout(() => {
              if (pending.has(mid)) {
                pending.delete(mid)
                rej(new Error('CDP timeout: ' + method))
              }
            }, 20000)
          })
        },
        close: () => ws.close(),
      })
    }
    ws.onerror = (e) => reject(new Error('WS error: ' + e.message))
    ws.onmessage = (ev) => {
      const msg = JSON.parse(ev.data)
      if (msg.id && pending.has(msg.id)) {
        const { res, rej } = pending.get(msg.id)
        pending.delete(msg.id)
        if (msg.error) rej(new Error(msg.error.message))
        else res(msg.result)
      }
    }
  })
}

function assert(name, ok, detail = '') {
  results.push({ name, ok: !!ok, detail: String(detail) })
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? '  → ' + detail : ''}`)
}

async function main() {
  await waitForCDP()
  const target = await openTarget('about:blank')
  const cdp = await connect(target.webSocketDebuggerUrl)
  const send = cdp.send

  const evalJs = async (expression) => {
    const r = await send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true })
    if (r.exceptionDetails) {
      throw new Error('eval failed: ' + (r.exceptionDetails.exception?.description || r.exceptionDetails.text))
    }
    return r.result.value
  }

  const shot = async (file) => {
    let lastErr
    for (let i = 0; i < 3; i++) {
      try {
        const { data } = await send('Page.captureScreenshot', { format: 'png' })
        writeFileSync(file, Buffer.from(data, 'base64'))
        console.log('shot →', file)
        return
      } catch (e) {
        lastErr = e
        await sleep(600)
      }
    }
    throw lastErr
  }

  const waitFor = async (expr, label, tries = 70) => {
    for (let i = 0; i < tries; i++) {
      if (await evalJs(expr)) return true
      await sleep(300)
    }
    throw new Error('timeout waiting: ' + label)
  }

  const waitTiles = async (min = 4, tries = 40) => {
    for (let i = 0; i < tries; i++) {
      const n = await evalJs(`document.querySelectorAll('.leaflet-tile-loaded').length`)
      if (n >= min) return n
      await sleep(250)
    }
    return await evalJs(`document.querySelectorAll('.leaflet-tile-loaded').length`)
  }

  await send('Page.enable')
  await send('Runtime.enable')
  await send('Emulation.setDeviceMetricsOverride', { width: 1440, height: 900, deviceScaleFactor: 1, mobile: false })

  // ---- 1. desktop light, deep link query ----
  await send('Page.navigate', { url: `${BASE}/?ip=8.8.8.8` })
  await waitFor(`!!document.querySelector('.info-row') || !!document.querySelector('.alert-error')`, 'query result')
  const tiles = await waitTiles(4)
  assert('地图瓦片已加载', tiles >= 4, `tiles=${tiles}`)
  await sleep(800) // fonts settle

  const hasResult = await evalJs(`!!document.querySelector('.info-row')`)
  assert('深链查询出结果', hasResult)
  const rowCount = await evalJs(`document.querySelectorAll('.info-row').length`)
  assert('信息行数量 >= 3', rowCount >= 3, `rows=${rowCount}`)
  const secRows = await evalJs(`document.querySelectorAll('.sec-table tbody tr').length`)
  assert('安全表有数据行', secRows >= 1, `rows=${secRows}`)
  const markerCount = await evalJs(`document.querySelectorAll('.map-pin').length`)
  assert('地图 marker 已渲染', markerCount >= 1, `markers=${markerCount}`)

  const fontsOk = await evalJs(
    `document.fonts.check('700 20px "Space Grotesk Variable"') && document.fonts.check('500 13px "JetBrains Mono Variable"')`
  )
  assert('字体已加载(space-grotesk / jetbrains-mono)', fontsOk)
  const h1Font = await evalJs(`getComputedStyle(document.querySelector('.search-title')).fontFamily`)
  assert('h1 使用 display 字体', /Space Grotesk/.test(h1Font), h1Font)
  const ipFont = await evalJs(`getComputedStyle(document.querySelector('.ip-address')).fontFamily`)
  assert('IP 读数使用 mono 字体', /JetBrains Mono/.test(ipFont), ipFont)

  const accentLight = await evalJs(`getComputedStyle(document.documentElement).getPropertyValue('--accent').trim()`)
  assert('亮色 accent = #c2410c', accentLight === '#c2410c', accentLight)
  const gridBg = await evalJs(`getComputedStyle(document.body).backgroundImage`)
  assert('背景含网格纹理', /repeating-linear-gradient/.test(gridBg), gridBg.slice(0, 80))
  const tick = await evalJs(`getComputedStyle(document.querySelector('.panel'), '::before').backgroundImage`)
  assert('面板角标已渲染', tick && tick !== 'none', String(tick).slice(0, 60))
  const eyebrowText = await evalJs(`document.querySelector('.eyebrow')?.textContent`)
  assert('eyebrow 设备标签存在', eyebrowText && eyebrowText.length > 0, eyebrowText)

  // 切到 OSM 底图：真实鼠标路径（hover 展开图层控件 → 点击 OSM radio）。
  // 高德瓦片在 headless 下返回防盗链占位图，OSM 无限制，且顺带回归双底图切换。
  const togglePos = await evalJs(`(() => {
    const t = document.querySelector('.leaflet-control-layers-toggle')
    if (!t) return null
    const r = t.getBoundingClientRect()
    return { x: r.x + r.width / 2, y: r.y + r.height / 2 }
  })()`)
  await send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: togglePos.x, y: togglePos.y })
  await sleep(400)
  const osmPos = await evalJs(`(() => {
    const inputs = document.querySelectorAll('.leaflet-control-layers-base input')
    if (inputs.length < 2) return null
    const r = inputs[1].getBoundingClientRect()
    return { x: r.x + r.width / 2, y: r.y + r.height / 2 }
  })()`)
  await send('Input.dispatchMouseEvent', { type: 'mousePressed', x: osmPos.x, y: osmPos.y, button: 'left', clickCount: 1 })
  await send('Input.dispatchMouseEvent', { type: 'mouseReleased', x: osmPos.x, y: osmPos.y, button: 'left', clickCount: 1 })
  await sleep(500)
  const attribution = await evalJs(`document.querySelector('.leaflet-control-attribution')?.textContent || ''`)
  assert('底图已切换至 OSM', /OpenStreetMap/.test(attribution), String(attribution).slice(0, 60))
  const osmTiles = await waitTiles(4)
  assert('OSM 瓦片已加载', osmTiles >= 4, `tiles=${osmTiles}`)
  await sleep(600)
  const markerStill = await evalJs(`!!document.querySelector('.map-pin')`)
  assert('切换底图后 marker 仍在', markerStill)

  await shot(join(shotsDir, 'desktop.png'))

  // ---- 2. desktop dark ----
  await send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-color-scheme', value: 'dark' }] })
  await sleep(900)
  const accentDark = await evalJs(`getComputedStyle(document.documentElement).getPropertyValue('--accent').trim()`)
  assert('暗色 accent = #ff8a3d', accentDark === '#ff8a3d', accentDark)
  const bgDark = await evalJs(`getComputedStyle(document.documentElement).getPropertyValue('--bg').trim()`)
  assert('暗色背景令牌 = #0d1210', bgDark === '#0d1210', bgDark)
  const mapH = await evalJs(`document.querySelector('.map-wrap').getBoundingClientRect().height`)
  assert('地图容器高度正常(>=400px)', mapH >= 400, `h=${mapH}`)
  const tileFilter = await evalJs(
    `getComputedStyle(document.querySelector('.leaflet-tile-pane')).filter !== 'none'`
  )
  assert('暗色瓦片滤镜生效', tileFilter)
  await shot(join(shotsDir, 'desktop-dark.png'))

  // ---- 3. mobile light / dark ----
  await send('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 2, mobile: true })
  await send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-color-scheme', value: 'light' }] })
  await sleep(500)
  const overflow = await evalJs(`document.documentElement.scrollWidth <= window.innerWidth + 1`)
  assert('移动端无横向滚动', overflow, `scrollW=${await evalJs('document.documentElement.scrollWidth')}`)
  await shot(join(shotsDir, 'mobile.png'))
  await send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-color-scheme', value: 'dark' }] })
  await sleep(400)
  await shot(join(shotsDir, 'mobile-dark.png'))

  // ---- 4. error state (desktop light) ----
  await send('Emulation.setDeviceMetricsOverride', { width: 1440, height: 900, deviceScaleFactor: 1, mobile: false })
  await send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-color-scheme', value: 'light' }] })
  await send('Page.navigate', { url: `${BASE}/?ip=%%%bad%%%` })
  await waitFor(`!!document.querySelector('.alert-error')`, 'error alert')
  await sleep(400)
  const errText = await evalJs(`document.querySelector('.alert-error')?.textContent?.trim()`)
  assert('错误态展示 alert', !!errText, String(errText).slice(0, 60))
  await shot(join(verifyDir, 'error-state-v2.png'))

  // ---- 5. 真实交互路径（键盘输入 + 鼠标点击）----
  const clickAt = async (expr) => {
    const pos = await evalJs(`(() => { const el = (${expr}); if (!el) return null; const r = el.getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2 } })()`)
    if (!pos) throw new Error('element not found: ' + expr)
    await send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: pos.x, y: pos.y })
    await sleep(70)
    await send('Input.dispatchMouseEvent', { type: 'mousePressed', x: pos.x, y: pos.y, button: 'left', clickCount: 1 })
    await sleep(70)
    await send('Input.dispatchMouseEvent', { type: 'mouseReleased', x: pos.x, y: pos.y, button: 'left', clickCount: 1 })
    await sleep(70)
  }

  const typeText = async (text) => {
    await send('Input.insertText', { text })
    await sleep(120)
    const v = await evalJs(`document.activeElement?.value ?? ''`)
    if (v.includes(text)) return
    for (const ch of text) {
      await send('Input.dispatchKeyEvent', { type: 'char', text: ch, key: ch })
      await sleep(30)
    }
  }

  await send('Page.navigate', { url: `${BASE}/` })
  await waitFor(`!!document.querySelector('.search-input')`, 'fresh page')
  await send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-color-scheme', value: 'light' }] })
  await sleep(400)

  // 键盘路径聚焦（从文档起点 Tab 到输入框）后键入，再用鼠标点击查询按钮
  let inputFocused = false
  for (let i = 0; i < 3 && !inputFocused; i++) {
    await send('Input.dispatchKeyEvent', { type: 'rawKeyDown', key: 'Tab', code: 'Tab', windowsVirtualKeyCode: 9, nativeVirtualKeyCode: 9 })
    await send('Input.dispatchKeyEvent', { type: 'keyUp', key: 'Tab', code: 'Tab', windowsVirtualKeyCode: 9, nativeVirtualKeyCode: 9 })
    await sleep(120)
    inputFocused = await evalJs(`document.activeElement === document.querySelector('.search-input')`)
  }
  assert('键盘 Tab 到达输入框（页面初始）', inputFocused)
  await typeText('1.1.1.1')
  await sleep(200)
  const typedVal = await evalJs(`document.querySelector('.search-input').value`)
  assert('真实键盘输入生效', typedVal === '1.1.1.1', typedVal)

  await clickAt(`document.querySelector('.btn-primary')`)
  await waitFor(`document.querySelector('.ip-address')?.textContent?.includes('1.1.1.1')`, 'real query')
  assert('真实点击查询按钮出结果', true, 'ip=1.1.1.1')

  await clickAt(`Array.from(document.querySelectorAll('.search-row .btn')).find((b) => b.textContent.includes('我的 IP'))`)
  await waitFor(`(() => { const v = document.querySelector('.search-input')?.value || ''; const ip = document.querySelector('.ip-address')?.textContent || ''; return v.length >= 7 && ip === v })()`, 'my ip')
  const myIp = await evalJs(`document.querySelector('.search-input').value`)
  assert('「我的 IP」按钮出结果', /^[0-9a-fA-F.:]+$/.test(myIp) && myIp.length >= 7, myIp)

  const histCount = await evalJs(`document.querySelectorAll('.history .chip').length`)
  assert('历史记录 chips ≥ 2', histCount >= 2, `chips=${histCount}`)

  // 键盘焦点：从当前位置连续 Tab，验证可从键盘路径到达输入框且焦点样式可见
  let tabReached = false
  let focusStyleSeen = false
  for (let i = 0; i < 28 && !tabReached; i++) {
    await send('Input.dispatchKeyEvent', { type: 'rawKeyDown', key: 'Tab', code: 'Tab', windowsVirtualKeyCode: 9, nativeVirtualKeyCode: 9 })
    await send('Input.dispatchKeyEvent', { type: 'keyUp', key: 'Tab', code: 'Tab', windowsVirtualKeyCode: 9, nativeVirtualKeyCode: 9 })
    await sleep(60)
    const st = await evalJs(`(() => {
      const ae = document.activeElement
      const cs = ae ? getComputedStyle(ae) : null
      return { cls: String(ae?.className || ''), outlineW: cs?.outlineWidth || '0px', shadow: cs?.boxShadow || 'none' }
    })()`)
    if (/search-input/.test(st.cls)) tabReached = true
    if (parseFloat(st.outlineW) >= 2 || (st.shadow && st.shadow !== 'none')) focusStyleSeen = true
  }
  assert('Tab 键盘可到达输入框', tabReached)
  assert('键盘焦点样式可见', focusStyleSeen)

  // ---- 6. 双主题对比度审计（8 组主要文本）----
  const contrastAudit = async (label, threshold = 4.5) => {
    const rows = await evalJs(`(() => {
      const lum = (rgb) => { const [r, g, b] = rgb.map((v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4) }); return 0.2126 * r + 0.7152 * g + 0.0722 * b }
      const nums = (c) => (c.match(/[0-9.]+/g) || []).map(Number)
      const effBg = (el) => {
        let n = el
        while (n) {
          const c = getComputedStyle(n).backgroundColor
          const v = nums(c)
          if (v.length >= 3 && (v.length < 4 || v[3] > 0.5)) return c
          n = n.parentElement
        }
        return 'rgb(255, 255, 255)'
      }
      const ratio = (fg, bg) => { const L1 = lum(nums(fg).slice(0, 3)), L2 = lum(nums(bg).slice(0, 3)); const hi = Math.max(L1, L2), lo = Math.min(L1, L2); return (hi + 0.05) / (lo + 0.05) }
      const pairs = [
        ['正文', '.info-value'],
        ['次要文本', '.search-subtitle'],
        ['muted 标签', '.info-label'],
        ['eyebrow', '.eyebrow'],
        ['表头', '.sec-table th'],
        ['主按钮文字', '.btn-primary'],
        ['风险徽章', '.risk-badge'],
        ['页脚', '.footer span'],
      ]
      return pairs.map(([name, sel]) => {
        const el = document.querySelector(sel)
        if (!el) return { name, ratio: null }
        const fg = getComputedStyle(el).color
        const bg = effBg(el)
        return { name, ratio: Number(ratio(fg, bg).toFixed(2)), fg, bg }
      })
    })()`)
    for (const r of rows) {
      assert(`对比度[${label}] ${r.name} ≥ ${threshold}`, r.ratio !== null && r.ratio >= threshold, `ratio=${r.ratio} fg=${r.fg || ''}`)
    }
    return rows
  }
  await contrastAudit('亮色')
  await send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-color-scheme', value: 'dark' }] })
  await sleep(500)
  await contrastAudit('暗色')

  // ---- 7. prefers-reduced-motion ----
  await send('Emulation.setEmulatedMedia', { features: [
    { name: 'prefers-color-scheme', value: 'dark' },
    { name: 'prefers-reduced-motion', value: 'reduce' },
  ] })
  await sleep(400)
  const motion = await evalJs(`(() => {
    const chip = document.querySelector('.chip')
    const t = chip ? parseFloat(getComputedStyle(chip).transitionDuration) : 0
    const anims = document.getAnimations().filter((a) => a.playState === 'running').map((a) => a.effect?.getTiming?.().duration ?? 1e9)
    return { transition: t, animCount: anims.length, maxAnim: Math.max(0, ...anims) }
  })()`)
  assert('reduced-motion 下过渡 ≤ 0.05s', motion.transition <= 0.05, `transition=${motion.transition}s`)
  assert('reduced-motion 下运行中动画 ≤ 50ms', motion.maxAnim <= 50, `anims=${motion.animCount} max=${motion.maxAnim}ms`)
  await send('Emulation.setEmulatedMedia', { features: [
    { name: 'prefers-color-scheme', value: 'light' },
    { name: 'prefers-reduced-motion', value: 'no-preference' },
  ] })

  // ---- 8. 移动端真实点击查询 ----
  await send('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 2, mobile: true })
  await sleep(500)
  await clickAt(`document.querySelector('.clear-btn')`)
  await clickAt(`document.querySelector('.search-input')`)
  await typeText('223.5.5.5')
  await clickAt(`document.querySelector('.btn-primary')`)
  await waitFor(`document.querySelector('.ip-address')?.textContent?.includes('223.5.5.5')`, 'mobile query')
  const noOverflow2 = await evalJs(`document.documentElement.scrollWidth <= window.innerWidth + 1`)
  assert('移动端真实点击查询成功且无横向滚动', noOverflow2, 'ip=223.5.5.5')

  cdp.close()
}

main()
  .catch((e) => {
    assert('脚本执行', false, e.message)
  })
  .finally(() => {
    chrome.kill()
    const failed = results.filter((r) => !r.ok)
    console.log(`\n=== ${results.length - failed.length}/${results.length} passed ===`)
    writeFileSync(join(verifyDir, 'verify-ui-result.json'), JSON.stringify(results, null, 2))
    process.exit(failed.length ? 1 : 0)
  })
