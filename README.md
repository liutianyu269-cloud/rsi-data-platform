# rsi-data-platform

第四周论文组 Skill 人工编排工作台。基于课程 [rsi-skill-platform](https://github.com/ymxiong/rsi-skill-platform) 的 `ff97757`。工作台连接 [rsi-data-spring-boot](https://github.com/liutianyu269-cloud/rsi-data-workbench/tree/rsi-data-spring-boot)，支持注册、撤销、重载 Skill，手动排序、绑定节点输入，运行组合流程并查看产物。

| 分支 | 内容 |
| --- | --- |
| [rsi-data-platform](https://github.com/liutianyu269-cloud/rsi-data-workbench/tree/rsi-data-platform) | 前端工作台，默认分支 |
| [rsi-data-spring-boot](https://github.com/liutianyu269-cloud/rsi-data-workbench/tree/rsi-data-spring-boot) | Spring Boot 后端、24 道选题的 Skill 与工作流 |
| [rsi-data-visual](https://github.com/liutianyu269-cloud/rsi-data-workbench/tree/rsi-data-visual) | 前端编排框架，含 Node.js 24 构建兼容修订 |

## 启动

在 PowerShell 中选一个空的项目父目录，分别检出三个分支。三个目录并排，且目录名和分支名一致。

```powershell
$repo = 'https://github.com/liutianyu269-cloud/rsi-data-workbench.git'
git clone --single-branch --branch rsi-data-spring-boot $repo rsi-data-spring-boot
git clone --single-branch --branch rsi-data-platform $repo rsi-data-platform
git clone --single-branch --branch rsi-data-visual $repo rsi-data-visual
```

先按[后端 README](https://github.com/liutianyu269-cloud/rsi-data-workbench/tree/rsi-data-spring-boot#windows-从源码启动)在另一个 PowerShell 窗口启动后端。回到项目父目录，使用 nvm 安装和切换 Node.js 24，再构建编排框架并启动前端。Windows 需要先安装 nvm-windows。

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

## 运行 PDF 元数据示例

打开 [人工编排工作台](http://127.0.0.1:3105/liutianyu-skill-lab/workflow)，确认顶部显示「课程后端已连接」，然后：

1. 选择 `SkillGenBench / PyPDF2_gtb03`。
2. 注册并装配「解析 PDF 文档信息」「PDF 元数据与页提取」「验收 PDF 元数据 JSON」，依次添加三个节点。
3. 将第一步绑定到场景输入，再把后续两步各绑定到上一节点的产物。
4. 点「运行工作流」，确认三个节点成功并出现 `pdf_metadata.json`。需要演示动态装配时，撤销其中一个 Skill，再重载并重新执行。

历史回归记录入口位于 `/liutianyu-skill-lab`。第四周证据以[实验报告](https://github.com/liutianyu269-cloud/research/tree/week4-skill-defense/week4/skill-benchmark)和上述人工编排入口为准。
