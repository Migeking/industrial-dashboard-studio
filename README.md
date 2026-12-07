# Industrial Dashboard Studio

> 工业大屏产品化工作区 · 34 套离线可运行样板 + 可复用运行时 + SCADA 设计器 + 7 个可交付 Skill

[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](LICENSE)
[![Canvas: 1920×1080](https://img.shields.io/badge/canvas-1920%C3%971080-0ea5e9)](docs/architecture.md)
[![Offline Ready](https://img.shields.io/badge/offline-ready-brightgreen)](docs/offline-delivery.md)
[![Vue 3](https://img.shields.io/badge/Vue-3-4FC08D)](vendor/vue.global.prod.js)
[![ECharts 5](https://img.shields.io/badge/ECharts-5-AA344D)](vendor/echarts.min.js)
[![Three.js](https://img.shields.io/badge/Three.js-r160-black)](vendor/three.min.js)

[简体中文](README.md) | [English](README_EN.md)

![Showcase 总览](docs/screenshots/showcase.png)

**一键打开即演示，无需安装依赖。** 所有 Vue 3 / ECharts 5 / Three.js 已固化在 `vendor/`，1920×1080 基准画布等比缩放至 1366×768 / 3840×2160 与拼接屏，横屏优先，演示数据内置。

---

## 简介

`industrial-dashboard-studio` 把水务全流程、设备健康、化工安全、工艺控制、智能楼宇自控与现场 DCS 就地控制屏多类工业监控样板沉淀为**可复用运行时、场景配置、HMI/SCADA 基础能力**和**可交付 Skill** 的产品化仓库。

- **离线可运行**：零 CDN，`vendor/` 固化全部依赖，`release/industrial-dashboard-offline.zip` 解压即用
- **信息层级优先**：克制的工业精密视觉，状态色唯一语义（青蓝主数据 / 绿正常 / 琥珀预警 / 红报警 / 灰离线）
- **只读演示**：内置工况脚本（稳态/高负荷/故障/恢复），明确 `quality` / `timestamp` / 通信状态，不伪造现场接入
- **渐进式产品化**：`scenarios/` 独立可演示，`packages/` 逐步抽取运行时与适配器，不破坏现有样板

> 原始成果与运营素材保留在 `MyWord`，本仓库是产品开发唯一工作目录。

---

## 效果总览

> 以下截图基于 Playwright 在 1920×1080 视口下自动生成（`docs/screenshots/`），覆盖全部本地可运行页面。

| 入口 | 预览 |
|------|------|
| **Showcase 横屏互动入口 (34 套全量)** `apps/showcase/index.html` | ![showcase](docs/screenshots/showcase.png) |
| **SCADA 场景设计器** `apps/scada-designer/index.html` | ![scada-designer](docs/screenshots/scada-designer.png) |

<details open>
<summary><b>展开查看 34 套场景全量分类与截图</b></summary>

### 双格调节池提升泵站 · 经典上位 SCADA（最新）

| 场景 | 文件 | 预览 |
|------|------|------|
| 34 双格调节池经典上位 SCADA | `scenarios/water-treatment/34-双格调节池经典上位SCADA.html` | ![34](docs/screenshots/34-dual-cell-classic-scada.png) |

### 高效沉淀池及紫外消毒渠 · CAD 工艺 2.5D 组态 HMI（最新上线）

| 场景 | 文件 | 预览 |
|------|------|------|
| 33 高效沉淀池及紫外消毒渠 2.5D 组态 HMI | `scenarios/water-treatment/33-高效沉淀池及紫外消毒渠2.5D组态HMI.html` | ![33](docs/screenshots/33-high-sed-uv-25d.png) |

### 加药加氯间 · DWG 竣工图转 2.5D 组态 HMI（最新上线）

| 场景 | 文件 | 预览 |
|------|------|------|
| 32 污水厂加药加氯间 2.5D 组态 HMI | `scenarios/water-treatment/32-污水厂加药加氯间2.5D组态HMI.html` | ![32](docs/screenshots/32-dosing-chlorination-25d.png) |

### 污水处理厂全厂总览 · 3D 数字孪生工艺控制（最新上线）

| 场景 | 文件 | 预览 |
|------|------|------|
| 31 污水处理厂全厂工艺总览 3D 数字孪生 | `scenarios/water-treatment/31-污水处理厂全厂工艺总览3D数字孪生.html` | ![31](docs/screenshots/31-wwtp-plant-overview-3d.png) |

### 单机就地操作 · 鼓风机控制屏（最新上线）

| 场景 | 文件 | 预览 |
|------|------|------|
| 28 曝气鼓风机就地控制屏 | `scenarios/water-treatment/28-曝气鼓风机就地控制屏.html` | ![28](docs/screenshots/28-blower-local-control-panel.png) |

### 鼓风曝气供风 · 能效优化驾驶舱（最新上线）

| 场景 | 文件 | 预览 |
|------|------|------|
| 27 曝气鼓风机房智能供风能效驾驶舱 | `scenarios/water-treatment/27-曝气鼓风机房智能供风能效驾驶舱.html` | ![27](docs/screenshots/27-blower-efficiency.png) |

### 水质时序推演与 AI Copilot · 智能研判驾驶舱

| 场景 | 文件 | 预览 |
|------|------|------|
| 26 东湖智慧水质时序预测与Aqua-Agent数字驾驶舱 | `scenarios/water-treatment/26-东湖智慧水质时序预测与Aqua-Agent数字驾驶舱.html` | ![26](docs/screenshots/26-lake-water-quality-ai-cockpit.png) |

### 污泥处理 · 浓缩脱水全流程监控中心

| 场景 | 文件 | 预览 |
|------|------|------|
| 25 污泥浓缩脱水全流程智能监控中心 | `scenarios/water-treatment/25-污泥浓缩脱水全流程智能监控中心.html` | ![25](docs/screenshots/25-sludge-dewatering.png) |

### 现场就地控制屏 · DCS 与极简扁平触控

| 场景 | 文件 | 预览 |
|------|------|------|
| 24 A²O 生化反应池现场极简就地控制屏 | `scenarios/water-treatment/24-A2O生化反应池现场就地控制屏.html` | ![24](docs/screenshots/24-biochemical-local-hmi.png) |
| 23 冶炼与水务循环水泵站现场 DCS 就地控制屏 | `scenarios/process-control/23-冶炼与水务循环水泵站现场DCS就地控制屏.html` | ![23](docs/screenshots/23-weintek-dcs-local-hmi.png) |

### 楼宇自控 · 空间与动环数字孪生

| 场景 | 文件 | 预览 |
|------|------|------|
| 22 智能楼宇自控与空间微气候数字孪生 | `scenarios/building-automation/22-智能楼宇自控与空间微气候数字孪生.html` | ![22](docs/screenshots/22-building-automation.png) |
| 30 智慧园区多建筑集群运营管控数字孪生 | `scenarios/building-automation/30-智慧园区多建筑集群运营管控数字孪生.html` | ![30](docs/screenshots/30-smart-campus-multi-building.png) |

### 水处理 · 工艺驾驶舱与全流程 SCADA

| 场景 | 文件 | 预览 |
|------|------|------|
| 01 A2O 脱氮除磷精准调控驾驶舱 | `scenarios/water-treatment/01-A2O脱氮除磷精准调控驾驶舱.html` | ![01](docs/screenshots/01-a2o-overview.png) |
| 04 污泥回流泵联动控制驾驶舱 | `scenarios/water-treatment/04-污泥回流泵联动控制驾驶舱.html` | ![04](docs/screenshots/04-sludge-pump.png) |
| 05 污泥回流泵站 SCADA 操作终端 | `scenarios/water-treatment/05-污泥回流泵站SCADA操作终端.html` | ![05](docs/screenshots/05-pump-station-scada.png) |
| 06 A2O 脱氮除磷 SCADA 操作终端 | `scenarios/water-treatment/06-A2O脱氮除磷SCADA操作终端.html` | ![06](docs/screenshots/06-a2o-scada.png) |
| 07 A2O 脱氮除磷经典上位 SCADA | `scenarios/water-treatment/07-A2O脱氮除磷经典上位SCADA.html` | ![07](docs/screenshots/07-a2o-classic-scada.png) |
| 21 粗格栅及进水提升泵房数字孪生SCADA | `scenarios/water-treatment/21-粗格栅及进水提升泵房数字孪生SCADA.html` | 经典 SCADA 集中监控 |

### 水处理 · 3D / 2.5D 数字孪生与工艺单元

| 场景 | 文件 | 预览 |
|------|------|------|
| 08 预处理进水井 3D 交互 HMI | `scenarios/water-treatment/08-预处理进水井3D交互HMI.html` | ![08](docs/screenshots/08-pretreatment-3d.png) |
| 09 预处理进水井浅色 3D 数字孪生 HMI | `scenarios/water-treatment/09-预处理进水井浅色3D数字孪生HMI.html` | ![09](docs/screenshots/09-pretreatment-light3d.png) |
| 10 地下调蓄池水力冲洗数字孪生 HMI | `scenarios/water-treatment/10-地下调蓄池水力冲洗数字孪生HMI.html` | ![10](docs/screenshots/10-storage-flush.png) |
| 11 MBR 膜生物反应池抽吸清洗数字孪生 HMI | `scenarios/water-treatment/11-MBR膜生物反应池抽吸清洗数字孪生HMI.html` | ![11](docs/screenshots/11-mbr-clean.png) |
| 12 调蓄池格栅预处理 3D 数字孪生 HMI | `scenarios/water-treatment/12-格栅预处理3D-HMI.html` | 格栅联动控制 |
| 13 高密度絮凝沉淀池 Densadeg 数字孪生 HMI | `scenarios/water-treatment/13-高密度絮凝沉淀池Densadeg数字孪生HMI.html` | 高效澄清工艺 |
| 14 A2O 生化处理 2.5D 工艺场景 | `scenarios/water-treatment/14-A2O生化处理2.5D工艺场景.html` | 轴测生化工艺 |
| 16 MBR 膜池上位监控画面 | `scenarios/water-treatment/16-MBR膜池上位监控画面.html` | 膜反应器上位 |
| 17 污水处理沉淀单元 2.5D 上位画面 | `scenarios/water-treatment/17-污水处理沉淀单元2.5D上位画面.html` | 现场写实上位 |
| 18 园区供水管网多节点平衡监控数字看板 | `scenarios/water-treatment/18-园区供水管网多节点平衡监控数字看板.html` | 水力平衡拓扑 |
| 19 PAM 三槽式全自动加药熟化微单元 | `scenarios/water-treatment/19-PAM三槽式全自动加药熟化微单元.html` | 精密加药微单元 |
| 20 紫外线渠式消毒与余氯闭环调控微单元 | `scenarios/water-treatment/20-紫外线渠式消毒与余氯闭环调控微单元.html` | 明渠紫外消毒 |
| 29 生物除臭系统 2.5D 数字孪生 HMI | `scenarios/water-treatment/29-生物除臭系统2.5D数字孪生HMI.html` | ![29](docs/screenshots/29-bio-deodorization-twin.png) |

### 设备维护 / 反应安全 / 连续分离

| 场景 | 文件 | 预览 |
|------|------|------|
| 02 关键机组预测性维护驾驶舱 | `scenarios/predictive-maintenance/02-关键机组预测性维护驾驶舱.html` | ![02](docs/screenshots/02-predictive-maintenance.png) |
| 03 反应釜热失控安全联锁舱 | `scenarios/reactor-safety/03-反应釜热失控安全联锁舱.html` | ![03](docs/screenshots/03-reactor-safety.png) |
| 15 连续分离工艺驾驶舱 | `scenarios/process-control/15-连续分离工艺驾驶舱.html` | 精馏分离工艺 |

### 三维模型

| 模型 | 预览 |
|------|------|
| NGT200 空气悬浮鼓风机 参数化模型 `assets/models/ngt200/preview.html` | ![ngt200](docs/screenshots/ngt200-model.png) |

</details>

> `works/` 目录另保留 11 张设计过程稿（1366/1920/3840 多分辨率），`release/` 保留投标用预览图 `showcase-preview.png` / `scada-designer-preview.png`。

---

## 快速开始

```bash
# 1. 克隆
git clone https://github.com/Migeking/industrial-dashboard-studio.git
cd industrial-dashboard-studio

# 2. 直接用浏览器打开（无需 npm install）
# Windows
start apps/showcase/index.html
# macOS / Linux
open apps/showcase/index.html
# 或直接双击文件
```

**手机/平板请横屏使用**，竖屏会自动提示旋转。入口层负责方向提示与全屏，场景层专注 1920×1080 信息层级。

```bash
# 体验 SCADA 设计器
open apps/scada-designer/index.html
# 可编辑标题、主题色、设备与状态，导出 JSON 配置
```

---

## 场景详解

### 34 双格调节池提升泵站经典上位 SCADA
- **工艺布局**：A/B 双格调节池独立液位；每格独立进水与池外卧式提升泵，池壁水下吸入口接泵头轴向入口，泵顶出水经止回阀和隔离阀汇入总管。
- **交互**：点击设备查看位号；同一泵可比较 A 参数卡片、B 给定反馈同行、C 紧凑操作三版。操作仅改变浏览器演示状态。
- **演示边界**：参数、状态、变频和布置均是假设；不连现场，不执行液位控制或完整联锁。
- **文件**：`scenarios/water-treatment/34-双格调节池经典上位SCADA.html`

| 主画面 | 面板 A | 面板 B | 面板 C |
|---|---|---|---|
| ![34 主画面](docs/screenshots/34-dual-cell-classic-scada.png) | ![34 A](docs/screenshots/states/34-panel-a.png) | ![34 B](docs/screenshots/states/34-panel-b.png) | ![34 C](docs/screenshots/states/34-panel-c.png) |

### 33 高效沉淀池及紫外消毒渠 2.5D 组态 HMI（最新上线）
- **工程来源与架构**：对照高效沉淀池及紫外消毒渠工艺 CAD 图纸与自控设备清册，采用 `scada-25d-builder` 2.5D 组态视觉规范构建（全部运行数据为前端模拟仿真，已去除项目专有标识）。
- **核心能力**：完整呈现**混合池（PAC投加）→ 1#/2# 絮凝反应池（带反应筒与加药环管）→ 1#/2# 高效沉淀池（中心传动浓缩刮泥机 + 60°斜管沉淀区 + 电动撇渣器）→ 6台污泥回流及剩余排泥螺杆泵 → 紫外消毒渠（12模块96灯管）与巴氏计量槽 → 中水及恒压供水泵组**；支持按混凝絮凝/1#高沉/2#高沉/污泥泵/紫外渠/中水区视角飞镜、污泥回流泵故障自动切换、高泥位排泥联动与离线模式。
- **文件**：`scenarios/water-treatment/33-高效沉淀池及紫外消毒渠2.5D组态HMI.html`

<details>
<summary>查看 33 多视角与特写截图</summary>

| 全工段总览 | 1#高沉池特写 | 紫外消毒渠特写 | 污泥泵故障切换 |
|---|---|---|---|
| ![33 main](docs/screenshots/33-high-sed-uv-25d.png) | ![33 sed1](docs/screenshots/states/33-sed1-closeup.png) | ![33 uv](docs/screenshots/states/33-uv-closeup.png) | ![33 fault](docs/screenshots/states/33-fault-switch.png) |

</details>

### 32 污水厂加药加氯间 2.5D 组态 HMI
- **工程来源与架构**：依据加药间工艺平面图、设备一览表及自控设备清册构建，采用 `scada-25d-builder` 2.5D 组态视觉规范与台账仿真架构。
- **核心能力**：按展开式布局完整还原**碳源投加间（2×25m³乙酸钠）、除磷剂投加区（2×15m³带搅拌）、PAM一体化制备投加区（2000L/h）、加氯间（2×6m³次氯酸钠）、高浓度复合颗粒载体间（10m³料仓）与配电室**；内置 15 台计量泵/螺杆泵/卸料泵台账、2用1备/1用1备故障自动切换、点击 3D 设备弹出手/自动控制与铭牌详情卡、分级标签显隐、分区视角飞镜、仅场景全屏与离线模式演示。
- **文件**：`scenarios/water-treatment/32-污水厂加药加氯间2.5D组态HMI.html`

<details>
<summary>查看 32 多工况与特写截图</summary>

| 全车间总览 | 除磷剂投加区特写 | 模拟泵故障与备用切换 | 通信离线模式 |
|---|---|---|---|
| ![32 main](docs/screenshots/32-dosing-chlorination-25d.png) | ![32 pac](docs/screenshots/states/32-pac-closeup.png) | ![32 fault](docs/screenshots/states/32-fault-switch.png) | ![32 offline](docs/screenshots/states/32-offline.png) |

</details>

### 31 污水处理厂全厂工艺总览 3D 数字孪生
- **布局与定位**：全厂工艺控制总览 — 64px 深蓝主导航栏 + 顶部通栏与二级 9 工段标签 + 中央全幅 3D 厂区数字孪生画布 + 左右可收起毛玻璃数据面板 + 底部 8 工段快捷飞镜卡片。
- **核心能力**：程序化构建 16 处水工构筑物与建筑群（预处理、1#/2# 生化系列、二沉池、1#/2# 高沉、紫外消毒与生态排口、鼓风机房、加药间与污泥脱水区）及 6 色动态流光工艺管网；支持 45° 轴测/顶视/侧视/复位/构筑物透视/隐藏标注、1#/2# 工况切换、进出水对照、日夜双主题及 4 类可复现模拟工况（稳态/雨季高峰/水质预警/通信离线）。
- **文件**：`scenarios/water-treatment/31-污水处理厂全厂工艺总览3D数字孪生.html`

<details>
<summary>查看 31 多视角与日夜主题特写截图</summary>

| 全厂总览（暗夜主题） | 1# 生化聚焦 + 进出水对照 | 日间浅色主题 + 雨季高峰 |
|---|---|---|
| ![31 main](docs/screenshots/31-wwtp-plant-overview-3d.png) | ![31 bio1](docs/screenshots/states/31-bio1-focus-compare.png) | ![31 light](docs/screenshots/states/31-light-theme-storm.png) |

</details>

### 01 A2O 脱氮除磷精准调控驾驶舱
- **布局**：`process-overview` — 中央 52%~60% SVG 工艺流程，左翼入口条件/质量指标，右翼设备群/报警，底部达标趋势
- **信息问题**：介质从哪里来、流向哪里、哪个环节偏离、控制策略是否有效
- **文件**：`scenarios/water-treatment/01-A2O脱氮除磷精准调控驾驶舱.html`

<details>
<summary>查看 01 多工况演练截图</summary>

| 标准稳态 | 高峰负荷 | 低温补偿 |
|---|---|---|
| ![01 stable](docs/screenshots/states/01-state-stable.png) | ![01 peak](docs/screenshots/states/01-state-peak.png) | ![01 lowtemp](docs/screenshots/states/01-state-lowtemp.png) |

> 点击顶部工况 Tab 切换，ECharts 趋势与 SVG 流速联动，`scenarioData` 驱动固定脚本而非随机数。

</details>

### 02 关键机组预测性维护驾驶舱
- **布局**：`asset-health` — 左翼风险排序设备列表，中央结构图+测点，中央下部频谱/RUL，右翼诊断证据与工单
- **信息问题**：哪台设备、什么异常、证据是什么、还能运行多久、需要采取什么动作

### 03 反应釜热失控安全联锁舱
- **布局**：`safety-interlock` — 顶部安全态势与最高报警，中央危险源+联锁链，左翼阈值/SIS，右翼事件时间线，底部关键趋势
- **信息问题**：风险是否发生、由什么触发、保护是否动作、当前是否受控、下一步做什么
- **安全语义**：红色仅用于报警与联锁动作，不作为主题色

### 04 污泥回流泵联动控制驾驶舱
- 厂区全景联动视角，泵组启停联动与回流比控制策略可视化

<details>
<summary>查看 04 多工况演练截图</summary>

| PID 智能变频稳态 | 洪峰增泵演练 | 分级液位备用 | 超限联锁演练 |
|---|---|---|---|
| ![04 pid](docs/screenshots/states/04-state-pid.png) | ![04 flood](docs/screenshots/states/04-state-flood.png) | ![04 level](docs/screenshots/states/04-state-level.png) | ![04 interlock](docs/screenshots/states/04-state-interlock.png) |

> 覆盖稳态/洪峰/液位/联锁四工况，验证泵组联锁链与回流比策略。

</details>

### 05 污泥回流泵站 SCADA 操作终端
- 经典 SCADA 终端形态，泵站工艺图 + 实时点位 + 报警条

### 06 A2O 脱氮除磷 SCADA 操作终端
- 生化池 SCADA 集中监控，支持手自动模式与 PID 回路

### 07 A2O 脱氮除磷经典上位 SCADA
- ISA-101 灰度低疲劳风格，西门子 Faceplate 规范，垂直彩色棒图与立体下凹 I/O 域

### 08 预处理进水井 3D 交互 HMI（深色）
- Three.js 程序化白模 + 混凝土/金属/水体材质差异，OrbitControls 交互，流动与格栅动作绑定运行状态

<details>
<summary>查看 08 交互细节与多分辨率</summary>

**Faceplate 阀门小面板（点击阀位触发）**

![08 faceplate](docs/screenshots/states/08-faceplate.png)

**多分辨率（1366 / 3840）**

| 1920 基准 | 1366×768 | 3840×2160 |
|---|---|---|
| ![08 1920](docs/screenshots/08-pretreatment-3d.png) | ![08 1366](docs/screenshots/responsive/08-1366.png) | ![08 3840](docs/screenshots/responsive/08-3840.png) |

> 深色主题，1.8–3.2s 管道循环，停机暂停，支持 `prefers-reduced-motion`。

**设计过程稿 `works/08-*`**

| 1366 | 1920 | 3840 |
|---|---|---|
| ![works 08 1366](works/08-hmi-1366.png) | ![works 08 1920](works/08-hmi-1920.png) | ![works 08 3840](works/08-hmi-3840.png) |

</details>

### 09 预处理进水井浅色 3D 数字孪生 HMI（浅色）
- 浅灰蓝单主题，双层顶栏，右侧单一控制面板，底部连续状态模块，长期值守低疲劳

<details>
<summary>查看 09 多分辨率与设计稿</summary>

| 1920 基准 | 1366×768 | 3840×2160 |
|---|---|---|
| ![09 1920](docs/screenshots/09-pretreatment-light3d.png) | ![09 1366](docs/screenshots/responsive/09-1366.png) | ![09 3840](docs/screenshots/responsive/09-3840.png) |

**设计过程稿 `works/`（1366/1920/3840 迭代）**

| 1366 v1 | 1366 v2 | 1920 v1 | 1920 v2 |
|---|---|---|---|
| ![works 1366 v1](works/09-light-hmi-1366.png) | ![works 1366 v2](works/09-light-hmi-1366-v2.png) | ![works 1920 v1](works/09-light-hmi-1920.png) | ![works 1920 v2](works/09-light-hmi-1920-v2.png) |

| 3840 v1 | 3840 v2 | 可读性优化 | 工艺精细化 |
|---|---|---|---|
| ![works 3840 v1](works/09-light-hmi-3840.png) | ![works 3840 v2](works/09-light-hmi-3840-v2.png) | ![works readable](works/09-readable-labels.png) | ![works refined](works/09-refined-process.png) |

</details>

### 10 地下调蓄池水力冲洗数字孪生 HMI
- 调蓄池冲洗工艺数字孪生，水力路径与阀位联动

### 11 MBR 膜生物反应池抽吸清洗数字孪生 HMI
- MBR 膜池抽吸与反洗工艺，高品质再生水产水链路，浅色 3D 数字孪生风格

### 21 粗格栅及进水提升泵房数字孪生 SCADA
- **定位**：污水厂进水总渠及提升泵房集中监控与防误操作 SCADA 操作站。
- **架构**：5 路粗格栅渠液位差监视、4 台大流量混流提升泵与 7 台潜污泵群控，集成工业级西门子/博途风格 Faceplate 微操弹窗与 SBO（Select-Before-Operate）双重确认防误闭环。
- **文件**：`scenarios/water-treatment/21-粗格栅及进水提升泵房数字孪生SCADA.html`

### 22 智能楼宇自控与空间微气候数字孪生（全新全面精细化重构）
- **布局**：`spatial-twin` — 顶部楼层与动环状态栏，中央 2.5D/3D 空间孪生视界，左翼能源动力与舒适度面板，右翼 iCooling 智控与空间微气候中枢，右下垂直楼层快速滑块，左右侧栏支持平滑无折行展开/收拢。
- **信息问题**：高层建筑微气候分布如何、是否存在局部热岛过热、VAV 末端与冷热源系统如何动态匹配、IDC 机房动环与冷源动力机组运行效能如何。
- **多楼层专属三维切面解耦**：
  1. **27F 高阶智慧办公与空间微气候**：开放工位矩阵（双屏工作站与人体工学椅）、落地玻璃会议室、VAV 变风量末端箱与镀锌送风主管、**3D 连续空间温度场等温云图**（会议室内局部 36℃ 高温热岛实时起伏渲染）、倒锥形空间警报信标与一键强冷处置；
  2. **2F IDC 核心数据机房**：42U 刀片服务器机柜群、中心幽蓝发光超算机柜、**透明亚克力冷通道闭式密封顶棚（Cold Aisle Containment）**、列间空调（CRAC）、PDU 配电柜及机柜局部热点浮牌；
  3. **-1F 地下冷源动力站**：大型双筒离心冷水机组、变频冷冻循环水泵组、分集水器与双色大口径供回水管动态流动脉冲粒子；
  4. **全楼与标准办公总览**：全楼 32 层恒温恒湿整体态势感知与标准办公层。
- **双侧面板交互**：专为 1920×1080 工业大屏优化的单行防折行排版（`white-space: nowrap`），配备精致浮动把手，支持一键收拢进入超宽沉浸式三维视野。
- **联动体系**：楼层切换、受控区域（A~H 网格）、设备联动、工况演练、左右工业面板与顶部告警横幅 100% 严密同步。
- **文件**：`scenarios/building-automation/22-智能楼宇自控与空间微气候数字孪生.html`

- **写实资产与渲染（2026-11）**：会议室采用 CC0 精细皮革座椅与绿植模型，配合扫描木饰面、灰色织物、浅色石材的颜色／法线／粗糙度贴图、HDR 环境反射、SSAO 接触阴影和 FXAA 抗锯齿。近景增加完整吊顶与灯盘，机房／泵房补充设备构造，园区细化幕墙和树冠。支持「精细／流畅画质」「沉浸观景」「空间近景」和独立温度场；保留 DDC 演示。约 16 MB 的本地资源包支持 file:// 与 HTTP 离线加载，来源和校验值见 `assets/models/building22/manifest.json`。模型为概念示意，不代表实楼竣工模型；截图用于展示当前效果，不作 3A 品质认证。

| 会议室空间近景 | IDC 机柜细节 |
|---|---|
| ![22-office-detail](docs/screenshots/states/22-office-detail.png) | ![22-engine-detail](docs/screenshots/states/22-engine-detail.png) |

<details open>
<summary><b>查看 22 号场景四大精细化三维切面画廊</b></summary>

| 全楼综合总览 · 摩天大楼与园区建筑群 | 27F 智慧办公 · 完整室内与 3D 等温云图 |
|---|---|
| ![22-tower](docs/screenshots/states/22-state-building-tower.png) | ![22-office](docs/screenshots/22-building-automation.png) |

| 2F IDC 核心数据机房 · 冷通道微模块与配电 | -1F 地下冷源动力站 · 离心冷机泵组闭环管网 |
|---|---|
| ![22-datacenter](docs/screenshots/22-datacenter.png) | ![22-chiller](docs/screenshots/22-chiller-plant.png) |

> 垂直楼层选择器与顶部药丸导航支持在全楼综合大厦、27F智慧办公、2F核心机房、-1F冷源动力站间平滑飞跃切换相机与专属精细化三维场景，并实时联动左侧 BAS 矩阵与右侧 DDC 闭环微控中枢。

</details>

### 23 冶炼与水务循环水泵站现场 DCS 就地控制屏（威纶通 HMI 风格）
- **定位**：还原钢铁冶炼（高炉/转炉冷却水）与市政水务加压泵房中，配电柜及现场控制箱普遍使用的**威纶通（Weintek / Weinview cMT / MT 系列）触控屏**。
- **威纶通拟真硬件设计**：
  - 经典工业冷灰蓝（`#324154`）基调，搭配铝合金外壳、面板铆钉与内嵌凹槽（Sunken Bevel）GroupBox 框；
  - 拟真 **3D 凸凹立体按键**（启动 START 绿色微凸、停止 STOP 红色下沉、点动 -0.5Hz/+0.5Hz、复位 RESET）；
  - 物理级黑胶木旋转旋钮（`就地 LOCAL / 远程 REMOTE`、`手动 MANUAL / 自动 AUTO`）；
  - 金属镀铬外圈圆型凸面透镜指示灯（运行、停止、故障、就地模式灯）；
  - 右上角带黄色警示底座的**红色大蘑菇头急停按钮 (Emergency Stop)**，拍下瞬间强切回路并声光告警，旋转顺时针解锁复位。
- **真实就地控制与安全闭锁**：
  - **远程闭锁保护**：当旋钮置于【远程 REMOTE】时，就地控制回路硬件级锁死，所有启停调频按键禁用并浮现“受中央 DCS 远程锁定中”，杜绝现场误操作；
  - **启停水锤联锁**：起泵时延时 3 秒自动开阀，停泵时先关出水电动阀再停泵，保护管网止回阀；
  - **威纶通触控弹出数字小键盘 (Numeric Keypad)**：点击目标频率、阀门开度、压力阈值时，屏幕居中弹出 1:1 还原的威纶通灰白立体小键盘，支持有效区间校验（Min/Max 限制提示）、清除（CLR）、退格（BS）、确认（ENT）与取消（ESC）。
- **底栏 F1~F5 多窗口系统**：`[F1 工艺主控]` `[F2 参数整定]` `[F3 报警一览]` `[F4 实时趋势]` `[F5 通信诊断]`。
- **文件**：`scenarios/process-control/23-冶炼与水务循环水泵站现场DCS就地控制屏.html`

<details open>
<summary><b>查看 23 号威纶通现场控制屏与交互特写画廊</b></summary>

| 威纶通工艺主控全屏 (F1) | 触控弹出数字小键盘 (Keypad) | 远程模式安全防误闭锁蒙层 |
|---|---|---|
| ![23-main](docs/screenshots/23-weintek-dcs-local-hmi.png) | ![23-numpad](docs/screenshots/states/23-state-numpad.png) | ![23-lock](docs/screenshots/states/23-state-remote-lock.png) |

> 纯 CSS 打造拟真物理按键、金属透镜与旋转旋钮，具备完整的启停联锁、急停强切与数字键盘闭环。

</details>

### 24 A²O 生化反应池现场极简就地控制屏（现代工业扁平触控风格）
- **定位**：污水处理厂生化池走道旁现场防爆触控箱（如 Siemens Comfort / Advantech 工业平板），专为现场巡检值班员打造的“极简就地控制台”。不同于 23 号威纶通冷灰蓝拟真硬件与复杂键盘，24 号遵循“单屏全景直控、零多层菜单嵌套、58px 超大触控热区、支持戴绝缘手套直接单手盲操”。
- **核心工艺与动态仿真**：
  - **大型立面剖切动态视图**：生化反应池 1100×480 立体切面，清晰呈现缺氧反硝化区与好氧硝化曝气区水体；
  - **动态推流与微孔曝气涌动**：缺氧区推流搅拌机带三叶桨叶旋转动画与回旋流线；好氧区底部微孔曝气头根据电动风阀实时开度动态涌动升腾气泡列，直观反馈气量；
  - **大字号水质与能耗直读**：右侧专设 44px 超大字号核心指标卡片，包含好氧区 DO 溶解氧（带 1.80~2.50mg/L 安全色标动态进度条）、缺氧区 ORP 氧化还原电位（-148mV）、MLSS 污泥浓度与曝气风量。
- **极简大触控操作台 (Big Touch Console)**：
  - **推流机/内回流泵直控**：1# / 2# 潜水推流机与 200% 硝化液内回流泵配备 58px 高度高饱和【启动 / 停止】大按键，触控反馈灵敏清晰；
  - **好氧风阀大号步进微调**：中央核心区设置 `[-5%] [-1%] [42%] [+1%] [+5%]` 大号微调按键，开度直读大框居中，巡检人员按动即可高频微调曝气；
  - **DO 自动闭环恒定模式**：一键切换“DO 自动闭环”，系统根据 2.0mg/L 目标值自主寻优动态微调风阀开度；
  - **旋钮权限与物理急停**：右上角极简旋钮切换就地/远程模式（远程时全屏下部浮现半透明锁定遮罩，杜绝现场误动作）；右下角红色安全蘑菇头支持一键物理级急停切断。
- **通信与状态标准**：底部状态栏明确 `Modbus-TCP 正常 (28ms)`、`数据质量: GOOD (100.0%)`、毫秒级 `lastSeen` 刷新。
- **文件**：`scenarios/water-treatment/24-A2O生化反应池现场就地控制屏.html`

<details open>
<summary><b>查看 24 号生化池就地控制屏与工况特写画廊</b></summary>

| 极简就地控制屏全屏 (1920×1080) | 曝气风阀微调与 DO 自动闭环工况 | 远程中控模式就地回路安全锁定 |
|---|---|---|
| ![24-main](docs/screenshots/24-biochemical-local-hmi.png) | ![24-valve](docs/screenshots/states/24-state-valve-step.png) | ![24-lock](docs/screenshots/states/24-state-remote-locked.png) |

> 扁平大色块、超大触控热区、零弹窗干扰，完美契合恶劣工况下戴绝缘手套直接操作的工业人机交互需求。

</details>

### 25 污泥浓缩脱水全流程智能监控中心（浓缩—调理—脱水—外运）
- **定位**：面向污泥处理工段运行岗的浅色监控操作台。冷灰底色、低饱和绿与设备线稿形成清晰的阅读层级，集中展示浓缩、PAM 调理、离心脱水与泥饼外运；覆盖常规运行、高含固冲击、单机故障、雨季稀释四种离线演示工况。视觉设计依据 `frontend-design` Skill。
- **核心技术与工业机制**：
  1. **工艺线稿**：两座重力浓缩池、两台螺杆泵、静态混合器、PAM 三槽制备、双离心机与泥饼仓；污泥、药液、上清液/分离液和泥饼管线分别标识，可聚焦 1# 线；
  2. **设备详情抽屉**：点击或使用 Enter/空格查看参数；支持 Escape 关闭、焦点约束与返回设备，运行/备用/故障状态使用文字和颜色共同表达；
  3. **故障演示**：1# 离心机故障锁定时对应进泥泵停机，2# 线继续运行；事件确认仅改变记录状态，不复位故障。实际就地控制、设备启停和联锁绑定未接入；
  4. **PAM 配比演示**：±0.1 步进，边界为 3.0–6.0 kg/tDS；仅改变模拟设定值，不推算脱水效果或向现场下发；
  5. **指标与趋势**：进泥量、含固率、泥饼含水率、模拟累计干固体和单位电耗，配合 8/24 h 双轴模拟时序；可暂停模拟采样或恢复初始演示。
- **文件**：`scenarios/water-treatment/25-污泥浓缩脱水全流程智能监控中心.html`

<details open>
<summary><b>查看 25 号污泥浓缩脱水交互画廊</b></summary>

| 浅色操作台：1920×1080 原生视口主视图 | 设备详情：高含固冲击工况 |
| :---: | :---: |
| ![25-main](docs/screenshots/25-sludge-dewatering.png) | ![25-line](docs/screenshots/states/25-state-dewater-line.png) |

![25-fault](docs/screenshots/states/25-state-fault-isolation.png)

> Vue + SVG + ECharts 本地资源实现，数据质量标记为 DEMO。工艺图为演示示意，未经现场点表和工艺协议确认。

</details>

### 28 曝气鼓风机就地控制屏（单机触控 · 离线状态演示）
- **工业背景与边界**：作为 27 号鼓风机房综合驾驶舱的单机配套画面，聚焦一台示例鼓风机和现场人员常用的状态、模式与启停操作。设备位号和实际点表未确认，名称明确标为示例。
- **实现结构**：以 Vue 管理演示状态、SVG 表达设备外形；1920×1080 保持原生布局，1024×768 使用紧凑重排，确保现场触控按钮与读数可读。
- **运行参数显示**：频率设定以 0.5 Hz 步进作页面交互演示，运行时叶轮同步旋转，并显示模拟频率反馈及 A/B/C 三相电流；停机时叶轮停止、反馈显示横线。动效与数值都不代表现场设备状态、设备限值、真实采样或现场写入。
- **就地/远程控制机制**：模式选择只改变本页面的演示选择；REMOTE 下本地启动、停止和复位按钮禁用。没有模拟远程控制。
- **故障锁存与复位**：演示故障注入会停止页面运行状态并锁存；切回 LOCAL 后人工复位，复位后保持停机，不自动重启。
- **现场信号边界**：PLC、运行反馈和保护输入均标记为未接入；实体急停和电气保护由现场硬件回路实施，页面不提供旁路。
- **文件**：`scenarios/water-treatment/28-曝气鼓风机就地控制屏.html`

<details open>
<summary><b>查看 28 号鼓风机就地控制屏与状态画廊</b></summary>

| 就地停机：1920×1080 原生视口 | REMOTE：本地按钮禁用 |
| :---: | :---: |
| ![28-main](docs/screenshots/28-blower-local-control-panel.png) | ![28-remote](docs/screenshots/states/28-state-remote-mode.png) |

| 演示运行：频率反馈与三相电流为页面模拟值 | 故障锁存：人工复位后保持停机 |
| :---: | :---: |
| ![28-running](docs/screenshots/states/28-state-running.png) | ![28-fault](docs/screenshots/states/28-state-fault-latched.png) |

| 1K 紧凑布局：1024×768 |
| :---: |
| ![28-1024x768](docs/screenshots/responsive/28-local-control-panel-1024x768.png) |

> 全部按钮只改变页面演示状态；没有现场通信、真实 PLC 回读或设备控制。

</details>

### 27 曝气鼓风机房智能供风能效驾驶舱（去 AI 化工业 SCADA · 智能供风与能效对标）
- **定位**：面向大型水质净化厂鼓风机房与能源管理中枢的“供风—曝气—能效”一体化工控驾驶舱。彻底去除 AI 模板化刺眼高光青色与浮夸切角，全面转向 ISA-101 工业深色玄武岩与精工钢蓝规范。围绕 3 台空气悬浮离心鼓风机（2用1备），将多机变频并联拓扑、防喘振旁通放风回路、干管压力工况表、好氧生化池 DO 智能闭环与吨水电耗对标融为一体，覆盖常规、高峰负荷与夜间低峰三档演示工况。
- **核心技术与工业机制**：
  1. **高保真 P&ID 工艺拓扑仿真**：精细绘制空气悬浮离心机组吸风过滤箱、高速永磁电机散热鳍片、金属蜗壳、涡轮叶片动效、止回阀与电动隔离阀；集成集气主管（DN800）、防喘振快速放空旁通回路、4 路电动调节蝶阀与好氧生化池微孔曝气盘阵列、高保真水下微气泡升腾动画与水质浸没探头；
  2. **DCS 级单机运行 Faceplate**：点击任意机组无缝切换 6 维工况仪表槽（变频频率/轴功率/风压/风量/电机轴温/水平振动），带高亮微光包络与热备置灰停机保护；
  3. **干管压力防喘振安全表**：量程 0~100 kPa 仪表盘精准标定低压区、经济运行区（翡翠绿）、警戒区（琥珀橙）与喘振危险区（警戒红 78.0 kPa），高峰工况自动带出接近喘振安全裕度报警；
  4. **好氧池 DO 智能闭环调控器**：目标值 ±0.1 步进调节（1.0~3.0 mg/L），实测值一阶滞后闭环动态跟踪，实时显示 4 阀平均开度；
  5. **能效与双碳精益对标体系**：总供气量/总功率/吨水电耗（国标优级 ≤0.260）/综合等熵效率四 KPI + 三台机组单机比功率阶梯柱图（标定国标一级能效 4.8 基线）+ 24h 智能供气量与 DO 闭环耦合双轴趋势图（标定 2.4/1.6 mg/L 警戒带）。
- **文件**：`scenarios/water-treatment/27-曝气鼓风机房智能供风能效驾驶舱.html`

<details open>
<summary><b>查看 27 号鼓风机房供风能效交互画廊</b></summary>

| 全景驾驶舱：1920×1080 原生视口主视图 | 单机 Faceplate：点击风机组的运行小面板 |
| :---: | :---: |
| ![27-main](docs/screenshots/27-blower-efficiency.png) | ![27-faceplate](docs/screenshots/states/27-state-faceplate.png) |

> 100% 离线闭环运行，符合 ISA-101 工业人机工程标准，纯 2D SVG + ECharts 实现，无三维依赖，低配置工控一体机也可极致流畅运行。

</details>

---

### 26 东湖智慧水质时序预测与Aqua-Agent数字驾驶舱（AI 时序推演与 Copilot 研判）
- **定位**：面向武汉东湖水环境治理中枢与智慧水务生态防汛监管大厅的“水质时序预测与 AI Copilot 决策驾驶舱”。改变传统大屏仅停留在“现状监测”的滞后被动模式，将深度学习（LSTM 时序推演模型）与水务大模型智能体（Aqua-Agent 水灵助手）融为一体，构建具备前瞻预警、置信区间评估、环境因子驱动分析与闭环调控建议的全景指挥中枢。
- **核心技术与工业机制**：
  1. **进出水 12 项水质指标滚动推演**：进水 6 项（COD、TP、TN、NH4、pH、SS）与出水 6 项，依据 GB3838 湖库标准与一级A排放限值，实时呈现 72h 历史拟合、当前监测值与未来 24~48h 预测值；
  2. **95% 动态置信区间与数据质控**：ECharts 英雄视图结合双层堆叠渐变带呈现模型 95% 置信区间上/下界，配合“Normal 正常置信 / Degraded 退化补偿”数据质量判定，直观呈现推演可靠度；
  3. **Aqua-Agent 水灵助手（多模态 AI Copilot）**：常驻右下角呼吸光晕水球，支持语音/文字双模对话、水务专家知识库问答（TP升高峰值诊断、降雨流量冲击、曝气调控策略），且回答能直接向大屏发出 `focus_prop` 动作联动聚焦切换走势；
  4. **原生 Canvas 60 格发光准确率环与 6 维综合雷达图**：60 格精密刻度与平滑生长弧线展示模型高精度综合准确率（94.68%+），雷达图进行出水指标归一化达标裕度监控；
  5. **东湖治理成效基线时间轴与环境协变量**：2018 劣Ⅴ类 → 2020 Ⅴ类 → 2023 Ⅳ类 → 2026 预测维持Ⅳ类历史锚点，联动进水流量、水温与面源降雨量实时驱动推演。
- **文件**：`scenarios/water-treatment/26-东湖智慧水质时序预测与Aqua-Agent数字驾驶舱.html`

<details open>
<summary><b>查看 26 号水质预测驾驶舱与 Aqua-Agent 交互画廊</b></summary>

| 全景驾驶舱：1920×1080 原生视口主视图 | Aqua-Agent 水灵助手：水质诊断与大屏联动对话 |
| :---: | :---: |
| ![26-main](docs/screenshots/26-lake-water-quality-ai-cockpit.png) | ![26-chat](docs/screenshots/states/26-state-aqua-agent-chat.png) |

| 开屏动效：HUD 自适应加载进程 | 指标切换动效：光带扫掠与置信度指示 |
| :---: | :---: |
| ![26-hud](docs/screenshots/states/26-state-hud-loader.png) | ![26-switch](docs/screenshots/states/26-state-prop-switch-fx.png) |

> 100% 离线闭环运行，支持微波动仿真与实测 API 容灾热切换，极致的科技蓝绿预测视觉体系。

</details>

---

## 应用入口

### 29 生物除臭系统 2.5D 数字孪生 HMI（生物滤池除臭 · 废气净化工况全流程）
- **定位**：面向污水厂恶臭废气处理工段与空间环保安全调控的 2.5D 数字孪生 HMI。采用工业质感浅灰底色（`#dfe8f3`）与清爽天蓝，将预洗涤喷淋塔、生物滴滤池、填料滤层阻力、引风机与排气筒监控融为一体。
- **核心技术与工业机制**：
  1. **Three.js 2.5D 轴测工段建模**：精细呈现除臭风管网流向、生物滴滤箱体、循环喷淋水流与填料床，支持三维旋转视角与工段部件高亮聚焦；
  2. **多级微操面板与回路调节**：预洗水泵启停、排风机变频调速（50Hz / 60%）、循环喷淋泵联控与补水阀度调节；
  3. **废气关键理化指标矩阵**：进出风 H2S（硫化氢）、NH3（氨气）浓度实时脱臭净化率计算（≥99.2%）、滤床压差（ΔP 180Pa）、喷淋液 pH 与循环箱液位；
  4. **全工段健康评估雷达**：设备健康度综合评分（96 分）、振动/温升/腐蚀裕度多维度指标直读。
- **文件**：`scenarios/water-treatment/29-生物除臭系统2.5D数字孪生HMI.html`

<details open>
<summary><b>查看 29 号生物除臭系统 2.5D 数字孪生交互画廊</b></summary>

| 2.5D 数字孪生全景主视图 (1920×1080) |
| :---: |
| ![29-main](docs/screenshots/29-bio-deodorization-twin.png) |

> 100% 离线闭环运行，支持 2.5D 漫游交互与微操指令下发演示。

</details>

---

### 30 智慧园区多建筑集群运营管控数字孪生（写实园区 · 四维运管）
- **定位**：面向科技园区运管演示的建筑与机电空间沙盘。保留停车、电梯、照明、暖通四条业务路径，明确显示离线演示状态。
- **建筑与环境重构（2026-11）**：A 座双塔补齐逐层玻璃幕墙、金属竖梃、遮阳构件、空中连廊、入口雨棚与屋顶机电；B 座具有工业采光顶与装卸口；C 座展馆补齐玻璃穹顶结构肋与入口台阶；D 座能源站具有四组冷却塔、风机、百叶和外接管道；P 区补齐光伏车棚、停车标线与地库坡道。园区同时增加分离道路与步行空间、树木种植池、水庭、廊架、座椅、路灯、车辆及行人。
- **材质与空间层次**：本地 HDR 环境反射、扫描沥青／混凝土／草地表面贴图、柔和投影、SSAO 接触阴影及 FXAA 抗锯齿；重复构件通过 GPU 实例化绘制。支持精细／流畅画质、沉浸观景和建筑近景。
- **四维演示交互**：
  - **停车**：18 个代表性泊位与三维车辆、红绿蓝探测指示灯同步；入口道闸联动指示牌与信号灯。地库包含消防管线、通风设施、电梯厅与五个专属镜头。
  - **电梯**：A 座四组代表性梯井透视，轿厢位置与楼层显示同步；异常演练中 A-L03 轿厢泊停，恢复日间工况后解除演示异常。
  - **照明**：日光、黄昏、夜景、低碳四个预设联动窗格、轮廓及路径照明，低碳模式减少亮灯。
  - **暖通**：D 座至 A／B／C 座的供水与回水双干管、分支及反向流动标识，作为可透视的管网示意图层。
- **边界**：建筑和数据均为概念演示设定，无现场连接；演示按钮不向真实设备下发操作。模型不代表实测竣工几何，画面不作为 3A 品质认证或设备验收依据。
- **离线资产**：约 10 MB 的自包含资源包位于 `assets/models/campus30/`，支持直接双击 HTML 与本地 HTTP；来源、许可与 SHA-256 见该目录的 `README.md` 和 `manifest.json`。
- **文件**：`scenarios/building-automation/30-智慧园区多建筑集群运营管控数字孪生.html`

<details open>
<summary><b>查看 30 号智慧园区多建筑集群运营管控画廊</b></summary>

| 园区多建筑集群宏观数字孪生全景 (1920×1080) |
| :---: |
| ![30-main](docs/screenshots/30-smart-campus-multi-building.png) |

| 幕墙与屋顶设备近景 | D 座冷却塔与机电构造 |
| :---: | :---: |
| ![30-facade](docs/screenshots/states/30-research-facade.png) | ![30-energy](docs/screenshots/states/30-energy-centre.png) |

| B1 地库空间 | 道闸与入口信号 |
| :---: | :---: |
| ![30-parking](docs/screenshots/states/30-parking-layer.png) | ![30-gate](docs/screenshots/states/30-garage-gate-closed.png) |

| 夜景照明 | 暖通供回水示意 |
| :---: | :---: |
| ![30-night](docs/screenshots/states/30-lighting-night.png) | ![30-hvac](docs/screenshots/states/30-hvac-layer.png) |

| 电梯透视与预警泊停 | 沉浸观景 |
| :---: | :---: |
| ![30-elevator](docs/screenshots/states/30-alarm-scenario.png) | ![30-immersive](docs/screenshots/states/30-immersive-campus.png) |

</details>

---

### Showcase 横屏互动体验入口 `apps/showcase/index.html`
- 三场景切换、横屏方向提示、全屏体验、1920×1080 等比缩放
- 源码 `12304` 字节，零构建，离线可直接投标演示

### SCADA 场景设计器 `apps/scada-designer/index.html`
- 可编辑：标题、主题色、设备列表、设备状态
- 能力：实时预览、导出 JSON 配置、与 `packages/runtime` 联动
- 适合：快速拼装新场景、客户现场参数化配置

![SCADA Designer](docs/screenshots/scada-designer.png)

<details>
<summary><b>Showcase 多分辨率适配（点击展开）</b></summary>

| 1920×1080（基准） | 1366×768 | 3840×2160 |
|---|---|---|
| ![showcase 1920](docs/screenshots/showcase.png) | ![showcase 1366](docs/screenshots/responsive/showcase-1366.png) | ![showcase 3840](docs/screenshots/responsive/showcase-3840.png) |

> 基准画布 1920×1080 等比缩放，安全边距 16–24px，拼接屏直接可用。

</details>

---

## 三维与素材

### NGT200 空气悬浮鼓风机 `assets/models/ngt200/`
- 参数化三维模型 `ngt200-model.js` + 预览页 `preview.html`，用于 01/04 等场景的鼓风机设备可视化
- 本地 Three.js + OrbitControls，无外部模型依赖

```
assets/models/ngt200/
  ngt200-model.js   # 参数化几何与材质
  preview.html      # 独立预览
  README.md
assets/models/water-process/water-process.js  # 水处理构筑物白模
```

---

## 目录结构

```
apps/
  showcase/            # 横屏互动体验入口
  scada-designer/      # SCADA 场景设计器
scenarios/
  building-automation/ # 22 智能楼宇自控与空间微气候数字孪生、30 智慧园区多建筑集群运营管控
  water-treatment/     # 01,04,05,06,07,08,09,10,11,12,13,14,16,17,18,19,20,21,24,25,26,27,28,29,31,32,33,34 (水务全流程，含31号全厂工艺总览3D数字孪生)
  predictive-maintenance/ # 02 关键机组预测性维护
  reactor-safety/      # 03 反应釜热失控安全联锁
  process-control/     # 15 连续分离工艺驾驶舱, 23 现场DCS就地控制屏
packages/
  runtime/             # 场景加载、主题、缩放、时钟、全屏、质量标签
  components/          # 工业组件样式 (industrial-components.css)
  data-adapters/       # demo / rest / websocket 三类适配器
  design-system/       # Token (tokens.css)
skills/                # 6 个可复用 Skill（工业大屏、经典HMI、SCADA、就地控制屏、轻量3D、SCADA网关）
vendor/                # 固化依赖：vue.global.prod.js / echarts.min.js / three.min.js / OrbitControls.js
assets/models/         # 三维模型
docs/
  architecture.md      # 架构基线
  offline-delivery.md  # 离线交付说明
  screenshots/         # 截图资产（含 states/ 多工况 + responsive/ 多分辨率）
    states/            # 01/04 多工况演练 + 08 Faceplate + 23/24/25/26/27/28 交互特写
    responsive/        # showcase/08/09 的 1366/3840 适配
  works/               # 11 张设计过程稿（本 README 画廊引用）
tests/interaction_check.py
release/               # 离线交付包与预览图
works/                 # 11 张设计过程稿（多分辨率）
```

---

## Skill 完整说明

> Skill 的主说明位于 `skills/<skill-name>/SKILL.md`；按需附带 references、校验脚本或 Agent 配置。

### 1) industrial-dashboard — 工业精密驾驶舱

**定位**：创建或重构可交付、可离线运行的工业监控大屏，输出 1920×1080 自适应单文件 HTML。适用于水处理、设备健康、化工安全、能源和制造驾驶舱。**不用于**需要真实控制写入的 SCADA/HMI 操作界面或普通商业 BI 报表。

**前置阅读**：
1. `references/design-system.md` — 状态色、字号、动效边界
2. `references/scene-layouts.md` — 按任务选 `process-overview` / `asset-health` / `safety-interlock`
3. `references/data-contract.md` — 实时点位与工况脚本契约
4. `assets/base-dashboard.html` — 基础骨架（勿覆盖用户成品）

**输出契约**：
- 单文件 HTML：2 个本地资源（Vue 3 + ECharts 5）+ 1 个内联 IIFE = 3 对 `script`；需 3D 时追加 Three.js/控制器/模型，总数 ≤6 对，**禁止 CDN 为运行前提**
- 1920×1080 固定画布等比缩放，保留拼接屏安全边距
- 必须包含：顶部态势栏、唯一主视觉、关键 KPI、报警/事件区、数据质量与更新时间状态栏
- 颜色语义唯一：青蓝主数据、绿正常、琥珀预警、红报警、灰离线；主视觉优先内联 SVG
- 动效对应流动/旋转/扫描/报警；停机设备停止动画；模拟数据使用可重复工况脚本

**使用方法**：

```bash
# 在任意 Codex / OpenCode 会话中加载 Skill
# 1. 复制骨架
cp skills/industrial-dashboard/assets/base-dashboard.html my-dashboard.html

# 2. 按 scene-layouts 选择布局并开发

# 3. 校验（支持多文件）
node skills/industrial-dashboard/scripts/validate-dashboard.js scenarios
node skills/industrial-dashboard/scripts/validate-dashboard.js my-dashboard.html
```

**校验项**：ECharts 容器高度、`safeInit`、空值检查、`try/catch`、quality/timestamp 展示、控制台零错误、文字无裁切。

---

### 2) industrial-hmi-classic — 经典工业上位机 SCADA（水务版）

**定位**：面向市政水务（污水厂/自来水厂/泵站/调蓄池）的西门子博途（TIA Portal / WinCC）风格经典 SCADA。服务于**值守 8~12 小时**的操作员与工艺工程师。

**核心特征**：
- **ISA-101 灰度哲学**：`#DDE2E8` 冷灰基底，正常低饱和静默，异常高对比激活
- **城镇水务管网色标**：污水/回流污泥/清水/曝气/碳源药液行业标准色 + 正交走线 + 跨线弧（Jumper）
- **P&ID 图元库**：池体侧立面剖面带米标尺、潜水泵/离心鼓风机/隔膜计量泵、AIT/FIT/LIT 气泡、立体下凹 I/O 域
- **西门子 Faceplate**：0~100% 量程、HH/H/L/LL 标尺、SP 黄金三角游标、±0.1 点动、手自动、PID 曲线、SBO 两步确认
- **中控交互**：工艺工段切换树、三级权限锁、S7-1500 看门狗、多笔同轴 Trend、常驻报警消音确认栏

**前置阅读**：
1. `references/isa101-style-guide.md`
2. `references/water-treatment-pid-library.md`
3. `references/siemens-water-faceplate.md`

**使用方法**：
```bash
node skills/industrial-hmi-classic/scripts/validate-hmi.js scenarios/water-treatment/07-*.html
```

---

### 3) industrial-scada — Web SCADA / HMI 操作终端

**定位**：面向过程控制、设备操作与中控监视的 **Web SCADA**。与只读驾驶舱不同，以**闭环控制、操作防误、状态回读与安全联锁**为核心。

**核心契约**：
- **双向数据流**：点位 `writable` 属性，写入与回读分离，禁止假更新
- **SBO 两步确认**：点击设备 → Faceplate 小面板 → 危险指令二级确认 → 看门狗计时 → ACK 更新
- **Faceplate 体系**：泵/风机/电机（手自动/启停/复位/工时/联锁）、变频器（28.0~50.0 Hz 限幅）、PID 回路（PV/SP/OP + 趋势）
- **告警条**：顶部常驻最高等级，未确认红色闪烁+蜂鸣，提供消音/确认
- **审计追踪**：底部流水日志记录时间/工号/对象/旧值/新值/结果

**安全要求**：前端硬限幅、1.5s 看门狗超时回退、控制权指示（中控/就地/锁定）、控制台零错误。

**前置阅读**：
1. `references/control-safety-contract.md`
2. `references/faceplate-specification.md`
3. `references/tag-point-table.md`（DI/DO/AI/AO 读写与量程）
4. `references/alarm-lifecycle.md`（ISA-18.2 状态机）

**使用方法**：
```bash
node skills/industrial-scada/scripts/validate-scada.js scenarios/water-treatment/05-*.html
node skills/industrial-scada/scripts/validate-scada.js scenarios/water-treatment/06-*.html
```

---

### 4) light-3d-water-hmi — 浅色 3D 水务 HMI

**定位**：浅灰蓝、白模三维水工构筑物为主视觉的数字孪生 HMI。适用于污水厂/自来水厂/泵站预处理 1920×1080 监控页。**不用于**深色驾驶舱或经典 P&ID。

**输出要求**：
- 浅色单主题，双层顶栏，中部白模构筑物，右侧单一控制面板，底部连续状态模块
- 混凝土/金属/水体/管道材质清晰区分，整体低饱和，蓝色仅选中/主数据，绿色仅正常
- 3D 动效仅表达水流/阀位/泵组/格栅，停机关停；明确标注演示模式

**使用方法**：
```bash
node skills/light-3d-water-hmi/scripts/validate-light-3d-hmi.js scenarios/water-treatment/08-*.html
# 再以 1920×1080 / 1366×768 / 3840×2160 检查构图与相机视野
```

**参考**：`references/visual-system.md`

---

### 5) industrial-local-control-panel — 工业设备就地控制屏

**定位**：面向单台设备或一个就地柜的简明触控 HMI，例如泵、风机和阀门。聚焦设备状态、LOCAL/REMOTE 选择和必要的就地操作，不扩展成综合驾驶舱。

**核心约束**：
- 没有设备身份、点表和通信协议依据时，设备名称标为示例，现场输入标记为未接入
- LOCAL/REMOTE 选择只代表演示页面状态；REMOTE 下禁用本地演示操作，不伪造远程控制
- 演示故障停止页面状态并锁存，要求人工复位，复位后不自动重启
- 实体急停和电气保护由硬件回路实施，页面不提供旁路或真实写入端点

**前置阅读与校验**：仓库 `AGENTS.md`、`industrial-dashboard` 设计系统；场景含交互时运行 `python -X utf8 tests/interaction_check.py`。

---

### Skill 在 Codex / OpenCode 中的加载

```yaml
# skills/industrial-dashboard/agents/openai.yaml 已提供 Agent 配置
# 在支持 Skill 的环境中可直接引用：
# - industrial-dashboard
# - industrial-hmi-classic
# - industrial-scada
# - light-3d-water-hmi
```

---

## 运行时与数据适配器

### Runtime `packages/runtime/dashboard-runtime.js`
```js
DashboardRuntime.isLandscape()              // 横竖屏判断
DashboardRuntime.requestFullscreen(el)      // 全屏切换
DashboardRuntime.bindFullscreen(btn, el)    // 绑定全屏按钮
DashboardRuntime.createClock(el)            // 1s 时钟，返回取消函数
DashboardRuntime.qualityLabel(value)        // GOOD/DEGRADED/UNKNOWN 标签
```

### Data Adapters `packages/data-adapters/`
| 适配器 | 场景 | 说明 |
|--------|------|------|
| `demo-adapter.js` | 演示/投标 | 本地定时工况脚本，默认 |
| `rest-adapter.js` | 轻量交付 | REST 轮询，统一契约 |
| `websocket-adapter.js` | 实时接入 | WebSocket 推送，需确认字段/频率/权限 |

统一数据契约见 `skills/industrial-dashboard/references/data-contract.md`：

```json
{
  "tagId": "A2O.DO.AEROBIC_01",
  "value": 2.3,
  "unit": "mg/L",
  "quality": "GOOD",
  "timestamp": "2026-09-19T17:30:00+08:00",
  "alarmState": "NORMAL",
  "writable": false
}
```

> 在数据契约确认前，不将演示页宣称为现场 SCADA。控制写入需转入 `industrial-scada` 安全设计。

---

## 设计系统

Token 见 `packages/design-system/tokens.css` 与 `skills/industrial-dashboard/references/design-system.md`：

```css
:root {
  --bg: #071019; --surface-1: #0b1622; --surface-2: #0f1d2a;
  --line: #20394a; --accent: #36c2ff;
  --success: #35d07f; --warning: #ffb547; --danger: #ff5d5d; --offline: #708594;
  --text-1: #f2f7fa; --text-2: #a8bac8;
  --radius: 8px; --gap: 14px;
}
```

- 标题 34–40px / KPI 36–52px（`tabular-nums`）/ 面板标题 18–20px
- 面板 1px 低对比边框 + 8px 圆角 + 轻内高光，禁止霓虹外发光
- 网格：12 栏，间距 12–16px，顶部 72–80px，底部状态栏 40–48px，安全边距 16–24px
- 动效：管道 1.8–3.2s 循环，竖轴搅拌器用横向投影模拟绕竖轴旋转（非平面 360° 旋转），支持 `prefers-reduced-motion`

---

## 验证与离线交付

### 验证

```bash
# 全部场景
node skills/industrial-dashboard/scripts/validate-dashboard.js scenarios
python -X utf8 tests/interaction_check.py

# 单 Skill 校验
node skills/industrial-hmi-classic/scripts/validate-hmi.js <file>
node skills/industrial-scada/scripts/validate-scada.js <file>
node skills/light-3d-water-hmi/scripts/validate-light-3d-hmi.js <file>

# 截图（已用于本 README）
node scripts/screenshot.js
# 视口 1920×1080，输出至 docs/screenshots/
```

### 离线交付

```powershell
./scripts/build-release.ps1
# 输出 -> release/industrial-dashboard-offline.zip (约 1.07 MB)
```

解压后打开 `apps/showcase/index.html` 即可。交付包含：体验入口与设计器、三套样板、本地依赖、三维模型、运行时与 Skill、产品文档。详见 `docs/offline-delivery.md`。

---

## 技术栈

- Vue 3 (CDN prod 本地固化) · ECharts 5 · Three.js r160 + OrbitControls
- 纯 HTML/CSS/JS，单文件自包含输出，`safeInit` / 空值检查 / `try/catch` / `quality` 与 `timestamp` 显式展示

---

## 路线图

- [x] 11 套离线样板与横屏互动入口
- [x] 运行时/组件/适配器骨架与 SCADA 配置编辑器
- [x] 4 个 Skill 与校验脚本
- [x] 离线交付包与全量截图（14 张，含 NGT200）
- [ ] 接入经确认的 REST / WebSocket 数据契约
- [ ] 现场部署与权限/降级策略

---

## 贡献

欢迎 Issue / PR。提交前请跑通两项验证：

```bash
node skills/industrial-dashboard/scripts/validate-dashboard.js scenarios
python -X utf8 tests/interaction_check.py
```

---

## 许可

[MIT](LICENSE) © 2026 Migeking

---

## English Version

Full English documentation lives in **[README_EN.md](README_EN.md)** — same structure, galleries, Skill contracts and usage as the Chinese version above.

