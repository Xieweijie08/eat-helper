<p align="center">
  <img src="campus-canteen/src/static/lucky-bowl.svg" width="126" alt="一碗热腾腾的饭">
</p>

# 今天吃什么｜陕科大干饭助手

在陕西科技大学选一顿饭。先选食堂和预算，再按口味筛选。拿不定主意时，可以让程序从候选菜品中随机推荐。

**测试使用** · 4 个食堂 · 268 条菜品记录 · 15 个菜品合集

[多端版说明](campus-canteen/README.md) · [更新日志](CHANGELOG.md) · [参与贡献](CONTRIBUTING.md)

## 多端版预览

| 按预算找菜 | 点亮标签摇骰子 | 管理个人偏好 |
| :---: | :---: | :---: |
| ![菜单筛选与单品价格](campus-canteen/docs/images/menu.png) | ![随心标签、骰子和预算选择](campus-canteen/docs/images/lucky.png) | ![我的收藏、忌口与喜好、投稿入口](campus-canteen/docs/images/profile.png) |

以上为 390 × 844 网页端手机视口截图。菜品插画用于缺图占位。

## 选一个版本开始

| 想做什么 | 入口 | 运行环境 |
| --- | --- | --- |
| 选一家食堂，按人均预算和口味随机推荐最多 3 道菜 | [Streamlit 版](eat_helper.py) | Python 和 Streamlit |
| 跨食堂查价、看标签、摇骰子、收藏或评价 | [多端学生端](campus-canteen/src/pages) | Node.js 24 和 npm |
| 补录窗口、导入图片、处理投稿与评价 | [管理后台](campus-canteen/backend/admin) | 与多端学生端共用本地服务 |

两个版本可以分别运行。只体验原版时，无需安装 Node.js。多端版已带有菜单快照，首次运行也无需安装 Python 或配置 AI 服务。

### 运行 Streamlit 版

在仓库根目录打开终端。建议使用 Python 3.11 或 3.12。

```sh
python -m venv .venv
```

Windows PowerShell 下运行

```powershell
.\.venv\Scripts\python.exe -m pip install streamlit
.\.venv\Scripts\python.exe -m streamlit run eat_helper.py
```

macOS 和 Linux 下运行

```sh
.venv/bin/python -m pip install streamlit
.venv/bin/python -m streamlit run eat_helper.py
```

打开 [本地推荐页](http://localhost:8501)，选择食堂，设置预算和口味，点击「给我推荐」。

### 运行多端版和管理后台

从仓库根目录运行以下命令。Windows PowerShell 如遇脚本执行限制，可将 `npm` 写成 `npm.cmd`。

```sh
cd campus-canteen
npm ci
npm run build:h5
npm run start:backend
```

打开 [本地入口](http://127.0.0.1:5181/)，选择「学生端」或「管理后台」。首次启动会在本机建立 SQLite 数据库。默认仅监听本机，未设置管理密钥时后台可留空登录。**请勿将默认配置直接暴露到公网。**

想试试「随心」？选中「面食」和「≤¥10」，点骰子即可抽取。点「换一批」保留已选条件，点「A–Z 全部标签」可以按拼音查找口味。抽取结果可跳转到对应的菜单。

微信小程序与 App 构建、图片导入、审核流程和 API 配置见[多端版说明](campus-canteen/README.md)。

## 菜单从哪里来

内置菜单来自 [eat_helper.py](eat_helper.py) 中的 `food_data`。

| 食堂 | 记录数 |
| --- | ---: |
| 沁园一餐厅 | 58 |
| 沁园二餐厅 | 78 |
| 沁园三餐厅 | 126 |
| 馨园餐厅 | 6 |
| **合计** | **268** |

- 按记录计数，同名不同价的条目会保留。多端版将缺少窗口信息的菜品按餐厅和品类归入合集。合集的评分只对应这个合集。
- 无实拍图时显示分类插画。自动标签根据菜名推断，不能用来确认配料或排除过敏原。价格和供应情况以食堂现场为准。
- 修改内置数据后，在 `campus-canteen/` 下运行 `npm run sync:menu` 和 `npm test`，再重新构建。脚本只读取 Python 中的数据，不执行应用。
- 后台审核通过的内容写入运行中的数据库。菜单同步不会覆盖已有数据库，数据库内容也不会自动回写 Python 文件。

## 一起维护

欢迎提交菜品勘误、窗口位置、交互改进和测试用例。普通补图可直接使用「我的 → 补充食堂信息」。代码和内置数据变更请按[贡献指南](CONTRIBUTING.md)提交 Pull Request。
