# 今天吃什么｜陕科大干饭助手 · 多端版

基于 uni-app、Vue 3 和 Vite 的校园食堂应用。H5 学生端与管理后台可通过同一台 Node.js 服务运行。微信小程序和 App 可使用内置菜单，也可连接已部署的后台。

[项目首页](../README.md) · [更新日志](../CHANGELOG.md) · [投稿、导入与审核](docs/management.md) · [贡献指南](../CONTRIBUTING.md)

## 从本地开始

下列命令在 `campus-canteen/` 内执行。建议使用 Node.js 24 和 npm。Windows PowerShell 可使用 `npm.cmd`。

```sh
npm ci
npm test
npm run build:h5
npm run start:backend
```

打开 [本地入口](http://127.0.0.1:5181/) 或 [管理后台](http://127.0.0.1:5181/admin/)。开发环境默认监听 `127.0.0.1:5181`。本机未配置管理密钥时，可留空进入后台。请仅使用测试数据。

| 目的 | 命令 | 结果 |
| --- | --- | --- |
| 调整页面和交互 | `npm run dev:h5` | 使用终端打印的开发地址。仅启动前端时可浏览内置菜单 |
| 测试完整投稿与审核流程 | `npm run build:h5` 后运行 `npm run start:backend` | 使用 5181 端口的同源服务。修改页面后需重新构建并刷新 |
| 构建微信小程序 | `npm run build:mp-weixin` | 微信开发者工具导入 `dist/build/mp-weixin` |
| 构建 App 资源 | `npm run build:app` | 生成 `dist/build/app`。如需 APK，还需配置包名、签名并打包 |

微信小程序发布前需要在 `src/manifest.json` 中填入自己的 AppID。小程序或 App 需要访问后台时，构建前在本目录的 `.env.local` 中设置 `VITE_CANTEEN_API` 为可访问的 HTTPS 服务地址，微信端还需配置 request、uploadFile 等合法域名。客户端环境变量中不要放服务端密钥。

## 体验路径

- **菜单**　搜索菜名、窗口或标签。可按食堂、品类和价格筛选，价格按钮依次切换升序、降序和默认顺序。菜单和窗口页默认单列，可切换双列。
- **窗口与合集**　横向滑动查看菜品。详情页双击菜品可收藏，点实拍图可双指缩放，点缺图占位可补图。长按评价或点击「···」可回复、复制或举报。
- **随心**　选多个口味时需同时命中，价格区间单选。不设条件也可以直接摇骰子。抽取时先按忌口过滤，再优先选择符合喜好的候选，从可用窗口或合集随机选一组，再从组内随机抽一道菜。
- **我的**　可编辑资料、查看收藏、足迹和历史评价，设置忌口与喜好，补充食堂信息，或切换六套预设主题、暗色模式和自定义颜色。个人资料、偏好和收藏保存在当前设备。学号认证尚待接入。

随心根据屏幕可用空间通常展示 6 至 12 个标签。标签各自游动，选中或按住时暂停。换批保留选择，切到 A–Z 时骰子上移并缩小。系统开启减少动态效果时，网页端会关闭漂浮与过渡。

**配料提示**　自动标签来自菜名推断。当前菜单缺少完整配料表，涉及肉类或过敏原的忌口会排除配料不明的菜品，可能出现没有可选菜品的情况。请向窗口核实实际配料。

## 菜单与数据库

`npm run sync:menu` 从上级目录 `eat_helper.py` 中的 `food_data` 重新生成 [内置菜单](src/data/menu.js)。也可显式传入文件路径。

```sh
npm run sync:menu -- ../eat_helper.py
npm test
```

同步工具只读取兼容 JSON 的数据段。菜价变化不会改变已有条目的收藏 ID。自动生成的标签单独记录在 `autoTags` 中，合并后在 `tags` 中展示。未标明具体窗口的记录按食堂与品类分组，补图前使用本地插画。

**内置快照和已运行的数据库分开维护。** 首次启动会把菜单写入空的 SQLite 数据库。同步后需要重新构建客户端。已有数据库不会被覆盖，可通过后台的数据导入功能增补。测试全新初始化时，使用新的 `CANTEEN_DATA_DIR`，无需删除原数据库。

## 项目结构与验证

| 文件或目录 | 用途 |
| --- | --- |
| [src/pages](src/pages) | 测试入口、学生端、窗口详情 |
| [src/components/RandomPick.vue](src/components/RandomPick.vue) 和 [LuckyDie.vue](src/components/LuckyDie.vue) | 随心交互、标签布局切换和 3D 骰子 |
| [src/data](src/data) | 目录检索、菜品标签、偏好、推荐逻辑和主题 |
| [backend/server.mjs](backend/server.mjs) 和 [backend/admin](backend/admin) | 本地 API、SQLite 与图形化管理后台 |
| [scripts](scripts) | 读取菜品数据、检查同步结果与运行回归测试 |

`npm test` 顺序执行菜单一致性检查、自动标签测试和标签布局测试。布局测试用不同尺寸及随机种子检查运动范围，不涵盖真机渲染。

## 资源来源

- 工程基于 [DCloud uni-app Vue 3 Vite 模板](https://github.com/dcloudio/uni-preset-vue/tree/vite)。
- 图标字体来自 [uni-icons](https://github.com/dcloudio/uni-ui/tree/6b65db59f87f8c6e4bc0ba5a7b0c486e62b9b5dd/uni_modules/uni-icons)，附 [Apache 2.0 许可](src/static/icons/LICENSE.txt)。
- ZIP 解压使用 [fflate](https://github.com/101arrowz/fflate)，附 [MIT 许可](backend/admin/fflate.LICENSE.txt)。
