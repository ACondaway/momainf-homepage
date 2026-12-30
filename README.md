# Project MoMaInf

English · [简体中文](README.zh-CN.md)

[Website](https://acondaway.github.io/momainf-homepage/) · [Paper](https://arxiv.org/abs/2612.35350) · [Developer guide](https://acondaway.github.io/momainf-homepage/developers.html) · [PyPI](https://pypi.org/project/momainf/) · [Robot skills](https://www.modelscope.ai/datasets/MoMaInf-Galaxy/MoMaInf-Skills) · [Scenes](https://www.modelscope.ai/datasets/MoMaInf-Galaxy/MoMaInf-Scene)

MoMaInf is a simulation platform for embodied agents. Build interactive environments, collect robot demonstrations and evaluate policies in parallel. Evaluation results guide the next round of task and scene generation.

## Quick start

Use a fresh Python 3.10+ environment on Linux or a Mac with Apple silicon. Install the runtime and check your environment without cloning a repository or signing in to ModelScope.

```bash
python -m pip install momainf
momainf doctor
```

The [PyPI package](https://pypi.org/project/momainf/) includes the CLI, Python APIs, simulation and rendering backends, data collection and evaluation tools. From version 0.0.3, a fresh workspace has empty skill and task lists. You can use your own content or add the optional libraries below. The default workspace is `~/.momainf`. To isolate a project, set `MOMAINF_ROOT` to an existing writable directory.

On Linux x86_64 with glibc 2.35+ and CPython 3.10–3.13, the platform wheel installs OVRTX dependencies by default. Allow about 1.5 GB and access to `pypi.nvidia.com`. The runtime selects RTX when it detects a visible NVIDIA GPU and the required packages. Otherwise it selects MuJoCo.

## Optional libraries on ModelScope

Request access separately on each dataset page you need. Once approved, set the environment variable `MODELSCOPE_API_TOKEN` in your shell using a token from the approved account. Browser sign-in alone does not authenticate the CLI. If a download returns 403 or 404, check both the dataset approval and the token.

### Robot skills

[MoMaInf-Galaxy/MoMaInf-Skills](https://www.modelscope.ai/datasets/MoMaInf-Galaxy/MoMaInf-Skills) **v1.0.0** contains 53 active skills and 13 specification-only entries. Use an empty skill directory. The following commands verify the archive, check the library and find skills for grasping. Only load trusted skills because checks and searches can execute Python code.

```bash
momainf galaxy pull skills --repo MoMaInf-Galaxy/MoMaInf-Skills \
  --revision v1.0.0 --file packs/skills.zip \
  --sha256 22999bf812927b2dd3fce46cac8f34a884980b33a46772159fc8bfd4ece4d607
momainf skills check
momainf skills find --goal grasp
```

### Kitchen scene

[MoMaInf-Galaxy/MoMaInf-Scene](https://www.modelscope.ai/datasets/MoMaInf-Galaxy/MoMaInf-Scene) provides simulation environments. List the available scenes and download Kitchen.

```bash
momainf scene fetch --list
momainf scene fetch kitchen
```

The scene defines the room and its objects. To evaluate a policy on Kitchen10, supply the task definitions and a compatible robot model bundle separately. Coding Agent workflows such as AutoBench live in the source repository and are distributed separately from robot skills.

## Website and Galaxy

This repository hosts the project website and interactive Galaxy viewer. Each star opens a SceneSpec preview. For local development, run `python -m http.server 8000` in the website directory and open [localhost:8000](http://localhost:8000/). You can also [read the abstract](https://acondaway.github.io/momainf-homepage/technical-report.html) and [download BibTeX](citation.bib).

## License

- **Robot skills** — MoMaInf skill code uses Apache 2.0. The bundled DexX-Force reference data retains its [CC BY-NC 4.0](https://creativecommons.org/licenses/by-nc/4.0/) license.
- **Website code** — The HTML, CSS and JavaScript, including the code that renders and animates the Galaxy viewer, are licensed under the [Apache License, Version 2.0](LICENSE).
- **Images, videos and logos** — All rights reserved by the respective rights holders, including for artwork embedded in the code. See the [media and logo rights notice](MEDIA-RIGHTS.md).

If you reuse the site code, replace the visual assets and branding with your own unless you have permission or another legal basis to use them.
