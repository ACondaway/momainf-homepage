# Project MoMaInf

[English](README.md) · 简体中文

[项目主页](https://acondaway.github.io/momainf-homepage/) · [论文](https://arxiv.org/abs/2612.35350) · [开发者文档](https://acondaway.github.io/momainf-homepage/developers.html) · [PyPI](https://pypi.org/project/momainf/) · [机器人技能库](https://www.modelscope.ai/datasets/MoMaInf-Galaxy/MoMaInf-Skills) · [场景库](https://www.modelscope.ai/datasets/MoMaInf-Galaxy/MoMaInf-Scene)

MoMaInf 是面向具身智能体的仿真平台。你可以搭建可交互的环境、采集机器人示范数据、并行评测策略，再根据评测结果设计下一轮任务和场景。

## 快速开始

在 Linux 或搭载 Apple 芯片的 Mac 上，使用独立的 Python 3.10 及以上环境。安装和检查运行时无需克隆仓库或登录 ModelScope。

```bash
python -m pip install momainf
momainf doctor
```

[PyPI 安装包](https://pypi.org/project/momainf/) 提供命令行工具、Python 接口、物理仿真、渲染、数据采集和评测功能。从 0.0.3 开始，新工作区的技能和任务列表默认为空。你可以使用自己的内容，也可以按需下载下面的资源。默认工作区为 `~/.momainf`。如需为项目建立独立工作区，将环境变量 `MOMAINF_ROOT` 指向已有的可写目录即可。

在 Linux x86_64、glibc 2.35 及以上、CPython 3.10–3.13 环境中，平台专用安装包默认安装 OVRTX 依赖。下载量约 1.5 GB，需能访问 `pypi.nvidia.com`。检测到可见的 NVIDIA GPU 且依赖齐备时，运行时默认选择 RTX，否则使用 MuJoCo。

## 按需获取 ModelScope 资源

技能库和场景库分别授权。请在所需数据集的页面申请访问，获批后在终端将该账号的令牌设为环境变量 `MODELSCOPE_API_TOKEN`。命令行无法直接使用浏览器的登录状态。下载时如遇 403 或 404，请先核对数据集权限和令牌。

### 机器人技能库

[MoMaInf-Galaxy/MoMaInf-Skills](https://www.modelscope.ai/datasets/MoMaInf-Galaxy/MoMaInf-Skills) 的 **v1.0.0** 版包含 53 个标记为 active 的技能和 13 个仅定义规格的条目。请在尚未安装技能库的工作区执行以下命令，校验下载包、检查技能库并检索抓取技能。检查和检索时可能执行 Python 代码，请只使用可信来源。

```bash
momainf galaxy pull skills --repo MoMaInf-Galaxy/MoMaInf-Skills \
  --revision v1.0.0 --file packs/skills.zip \
  --sha256 22999bf812927b2dd3fce46cac8f34a884980b33a46772159fc8bfd4ece4d607
momainf skills check
momainf skills find --goal grasp
```

### Kitchen 场景

[MoMaInf-Galaxy/MoMaInf-Scene](https://www.modelscope.ai/datasets/MoMaInf-Galaxy/MoMaInf-Scene) 提供仿真环境。以下命令会先列出可用场景，再下载 Kitchen。

```bash
momainf scene fetch --list
momainf scene fetch kitchen
```

场景包定义了房间和其中的物体。在 Kitchen10 上评测策略还需单独准备任务定义和兼容的机器人模型包。AutoBench 等编程 Agent 工作流保留在源码仓库中，与机器人技能库独立分发。

## 网站与 Galaxy

本仓库包含项目主页和 Galaxy 交互式场景浏览器。每颗星对应一个 SceneSpec 场景预览。在网站目录中执行 `python -m http.server 8000`，打开 [localhost:8000](http://localhost:8000/) 即可本地预览。也可以查看[论文摘要](https://acondaway.github.io/momainf-homepage/technical-report.html)或下载 [BibTeX](citation.bib)。

## 许可

- 机器人技能代码采用 Apache 2.0。技能库中的 DexX-Force 参考数据保留其 [CC BY-NC 4.0](https://creativecommons.org/licenses/by-nc/4.0/) 许可。
- 网站代码及 Galaxy 浏览器的渲染和动画代码采用 [Apache 2.0](LICENSE)。
- 图片、视频和标志由各权利人保留所有权利，包括嵌入代码中的视觉素材。详见[媒体与标志权利声明](MEDIA-RIGHTS.md)。

复用网站代码时，请使用自己的视觉素材和品牌标志，或确保已取得许可或具有其他合法使用依据。
