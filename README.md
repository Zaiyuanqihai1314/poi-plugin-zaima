# poi-plugin-zaima（在吗?）

一个面向 [poi](https://github.com/poooi/poi) 舰队 Collection 浏览器的零依赖插件：

- **自动拉取 Wiki 常规图 & 活动图掉落**
  - 常规图结合 **KCWiki (`Template:常规图稀有掉落`)**（基于 Poi 掉落统计自动生成，带图鉴号与精准 Boss/道中点位）与 **Zekamashi (`regularmaps-limited-drops`)**（识别当期小活动如秋刀鱼祭典、持续限时掉落及已结束的 `<del>` 项）。
  - 活动图自动读取 **KCWiki 首页 Banner** 与最新活动页面（如 `2026年夏季活动`），解析前段/后段各海域掉落与活动新船，并支持下拉切换往期或自定义输入活动页名。
- **自动结合母港标注未持有舰娘**
  - 实时读取 poi Redux 中的母港舰船（`shipsSelector`）与主数据（`constSelector`），按完整改造链（含改二、改三、宗谷循环、光荣双舰种等）自动去重。
  - 红/橙色醒目标出未持有舰娘及掉落点位，已持有淡化显示并在悬停提示当前持有数与最高等级；支持「只显示未持有」「隐藏全齐海域」「仅计已锁船」及点击反查。
- **下方自动生成推荐打捞地图**
  - 采用贪心最大边际覆盖算法，综合未持有数量、限时/新船紧迫度与海域出击消耗，自动排序生成不重复的推荐打捞顺序，并提供 **综合推荐 / 一图多捞 / 限时优先 / 低耗优先** 四种策略切换。

## 安装到 poi

插件为纯 CommonJS + 原生 poi 运行时模块，**无需 `npm install` 或额外编译**：

### 方式一：在 poi 设置中直接本地安装（推荐）
1. 打开 poi → **设置（Settings）** → **扩展程序（Plugins）**。
2. 滚动到底部「**手动安装 / 从本地文件夹安装**」，选择本插件目录（`poi-plugin-zaima`）。
3. 重启或重载插件后，在 poi 插件栏即可看到 **「在吗?」**。

### 方式二：复制到 poi 本地扩展目录（推荐，poi 更新插件时不会被覆盖）
将整个 `poi-plugin-zaima` 文件夹复制到：
```
%APPDATA%\poi\plugins-extra\node_modules\poi-plugin-zaima
```
然后重启 poi，在「设置 → 扩展程序」中确认启用即可。

### 方式三：通过 `npm install` 安装进 `plugins` 目录（正式写入 `package.json`）
在 `%APPDATA%\poi\plugins` 目录下打开终端运行：
```bash
# 从 Releases 下载的 .tgz 本地安装
npm install --legacy-peer-deps /path/to/poi-plugin-zaima-1.0.0.tgz

# 或直接从 GitHub 安装
npm install --legacy-peer-deps github:Zaiyuanqihai1314/poi-plugin-zaima
```
重启 poi 即可生效。

## 本地测试

```bash
node test/test-all.js
```
