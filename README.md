# rsi-data-platform

## 任务三 · 工作台复现一题

本轮题库、原生流程、十题对照报告和结构检索拓展均汇总在[后端任务三入口](https://github.com/liutianyu269-cloud/rsi-data-spring-boot/tree/task3-llm-orchestration/work/skill-lab-v2/task3)。复现本轮时，前后端都切到 `task3-llm-orchestration` 分支。

先启动本机课程后端（默认 33479），再按下文启动前端（3105）。在 [工作台](http://127.0.0.1:3105/liutianyu-skill-lab/workflow) 选择 GitTaskBench、Eparse_02。页面展示自由编排和人工经验干预的原评分、请求数及正式运行编号。点击“载入人工经验干预流程”，再点击“运行工作流”，可查看新执行的三个节点及 JSON Lines 产物。两组正式试验此题均得 1 分。浏览、载入及回放均不调用模型；后端任务三说明中的 `experiment.py` 会调用付费模型。历史评分由后端 `export_workbench.py` 从正式试次结果导出。

第四周论文组 Skill 人工编排工作台。基于课程 [rsi-skill-platform](https://github.com/ymxiong/rsi-skill-platform) 的 `ff97757`。工作台连接 [rsi-data-spring-boot](https://github.com/liutianyu269-cloud/rsi-data-spring-boot)，支持注册、撤销、重载 Skill，手动排序、绑定节点输入，运行组合流程并查看产物。

| 仓库 | 内容 |
| --- | --- |
| [rsi-data-platform](https://github.com/liutianyu269-cloud/rsi-data-platform) | 前端工作台 |
| [rsi-data-spring-boot](https://github.com/liutianyu269-cloud/rsi-data-spring-boot) | Spring Boot 后端、10 条案例的原生编排与运行结果 |
| [rsi-data-visual](https://github.com/liutianyu269-cloud/rsi-data-visual) | 前端编排框架，含 Node.js 24 构建兼容修订 |

## 启动

在 PowerShell 中选一个空的项目父目录，克隆下面三个仓库，三个目录并排放置。

```powershell
git clone --branch task3-llm-orchestration https://github.com/liutianyu269-cloud/rsi-data-spring-boot.git
git clone --branch task3-llm-orchestration https://github.com/liutianyu269-cloud/rsi-data-platform.git
git clone https://github.com/liutianyu269-cloud/rsi-data-visual.git
```

先按[后端 README](https://github.com/liutianyu269-cloud/rsi-data-spring-boot/tree/task3-llm-orchestration#windows-从源码启动)在另一个 PowerShell 窗口启动后端。回到项目父目录，使用 nvm 安装和切换 Node.js 24，再构建编排框架并启动前端。Windows 需要先安装 nvm-windows。

```powershell
nvm install 24.18.0
nvm use 24.18.0
nvm current
node -v
Set-Location rsi-data-visual
npx --yes yarn@1.22.22 install --frozen-lockfile --non-interactive
npx --yes yarn@1.22.22 build:lib
Set-Location ../rsi-data-platform
npx --yes pnpm@10.34.9 install --frozen-lockfile
npx --yes pnpm@10.34.9 exec next dev --webpack --hostname 127.0.0.1 --port 3105
```

前端锁文件通过相对路径读取同级 `rsi-data-visual` 目录中的构建产物。后端默认地址为 `http://127.0.0.1:33479`。如果后端端口不同，在启动前端前设置 `NEXT_PUBLIC_LTY_WORKFLOW_BACKEND`。后端本地允许前端使用 3105 或 3106 端口。

## 运行 10 条人工编排案例

打开 [人工编排工作台](http://127.0.0.1:3105/liutianyu-skill-lab/workflow)，确认顶部显示「课程后端已连接」，然后：

1. 选择 GitTaskBench（案例 1–7）或 SkillGenBench（案例 8–10），再选择案例。演示 PDF 元数据可选案例 8。
2. 点「载入人工编排并注册 Skill」。节点顺序和输入绑定会显示在编辑区，仍可调整或导出为同编号的 `caseN.json`。
3. 点「运行工作流」，查看组合流程 ID、三个节点状态及产物。案例 8 应生成 `pdf_metadata.json`。

前端的 [case1–case10.json](app/liutianyu-skill-lab/workflow/cases) 与后端登记的组合流和实跑记录逐题对应。每题的输入、人工调整和现象解释见[案例分析](https://github.com/liutianyu269-cloud/rsi-data-workbench/blob/rsi-data-spring-boot/CASES.md)。
