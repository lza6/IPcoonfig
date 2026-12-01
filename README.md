# IPcoonfig

输入 IP 或域名，查询归属地、ASN、运营商、风险评分与安全分析，并在地图上定位。

## 预览

桌面（纸面亮色 / 夜航暗色，跟随系统自动切换）：

![桌面端亮色](docs/screenshots/desktop.png)

![桌面端暗色](docs/screenshots/desktop-dark.png)

小屏自动切换单列布局，信息卡与地图纵向排布：

<p>
<img src="docs/screenshots/mobile.png" width="390" alt="移动端亮色" />
<img src="docs/screenshots/mobile-dark.png" width="390" alt="移动端暗色" />
</p>

## 功能

- **归属查询**：IP / 域名 → 归属地（省/市/区）、ASN、运营商、经纬度、Scamalytics 风险评分、三源安全分析（ipapi / ip-api / scamalytics）
- **地图定位**：Leaflet 双底图（高德 GCJ-02 / OSM WGS-84），自动完成坐标系转换，打点精确到 IP 库坐标
- **地址增强**：OpenStreetMap 反向地理编码，补充村/路级参考地址
- **多源兜底**：antping 主接口不可用时自动切换 ipwho.is / ip-api，并标注数据来源
- **本机 IP**：一键查询当前出口 IP
- **深链**：`http://localhost:5173/?ip=8.8.8.8` 直接出结果，可分享、可收藏
- **历史记录**：本地 localStorage 保存最近 8 条查询
- **键盘快捷键**：`/` 聚焦搜索框，`Esc` 清空输入
- 深浅色自动适配（跟随系统），桌面/移动端响应式

## 快速开始

Windows 一键启动：双击根目录 `启动.bat`（自动检测 Node、首次自动装依赖、自动打开浏览器；端口已被占用时直接开浏览器）。

或手动执行：

```bash
npm install
npm run dev        # http://localhost:5173
npm run build      # 产物在 dist/，可托管到任意静态服务器
```

在线地址：<https://lza6.github.io/IPcoonfig/>（GitHub Pages，push main 自动构建部署）

无需任何 API Key，无需后端。

## 技术栈

- Vue 3 + TypeScript + Vite
- Leaflet（地图）
- 纯静态部署，全部请求由浏览器直连数据源（各源 CORS 已实测放行）

## 数据源与降级策略

| 优先级 | 数据源 | 提供内容 | CORS |
|---|---|---|---|
| 主 | antping.com `getIpAddress` | 归属/ASN/经纬度/风险/三源安全分析 | 放行（回显 Origin） |
| 兜底 1 | ipwho.is | 国家/省/市/ISP/ASN/坐标 | `*` |
| 兜底 2 | ip-api.com | 同左（仅 http 页面可用，https 下自动跳过） | `*` |
| 地址增强 | Nominatim (OpenStreetMap) | 村/路级参考地址 | `*` |

antping 接口使用匿名 JWT（`auth/publicKey` 签发，绑定访客 IP，有效期 1 小时，自动续签），详见 [docs/antping-api.md](docs/antping-api.md)。

## 目录结构

```
src/
  lib/ipQuery.ts     # 数据层：token 管理、主查询、兜底合并、地址增强
  lib/geo.ts         # WGS84 → GCJ-02 坐标转换、IP 格式判断
  lib/types.ts       # 统一数据模型
  components/
    SearchBar.vue    # 搜索框 + 快捷项 + 历史
    ResultPanel.vue  # 归属信息卡 + 复制
    SecurityTable.vue# 三源安全分析表
    MapView.vue      # Leaflet 双底图打点
  App.vue            # 页面编排
  style.css          # 设计变量 + 全局样式（亮/暗）
docs/antping-api.md  # antping 接口说明（逆向所得）
```

## 已知限制

- IP 定位精度为区县/城市级（数据源本身的粒度），不代表设备真实位置
- ip-api.com 免费接口不支持 https，部署为 https 站点时该兜底自动跳过（ipwho.is 仍可用）
- 高德瓦片仅用于个人/内部工具场景，商用请遵守高德服务条款或改用官方 API

## 许可证

[MIT](LICENSE)
