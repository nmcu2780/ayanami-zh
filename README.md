# ayanami-zh

《绫波育成计划 Master Edition》网页版（[rei.ayanami.date](https://rei.ayanami.date/)）的简体中文浏览器扩展。

安装后照常打开游戏网站，语言列表里会多出“简体中文”。浏览器首选语言是中文时自动选中，否则在标题画面选一次，游戏会记住。游戏本体、图片、音乐和存档都沿用原网站。

支持 Chromium 132 及以上（Chrome、Edge、Helium 等）、Firefox 142 及以上和 Zen。

## 当前进度

在 `translation/` 里运行 `npm run check` 查看。界面、绫波篇和明日香篇的剧情、DS 版剧情差异已翻译（少数条目有意保留日语原文）；答题部分的台词和神话、教科书、新世纪福音战士、科学四类题目已翻译，军事、铁路、酒三类尚未翻译；没有译文的句子显示日语原文，可在扩展面板里改为英语。

## 目录

| 目录 | 内容 |
|---|---|
| `extension/` | 扩展（WXT + TypeScript） |
| `translation/` | 译文、检查工具和线上资源的生成脚本。翻译规范见 [`translation/STYLE.md`](translation/STYLE.md) |

两个工程只共用一份格式定义：`extension/lib/format.ts`。改译文不需要重新发布扩展。

## 工作方式

- 游戏自带多语言结构，语言列表是 `data/lang/index.json`。扩展在页面脚本运行前接管 `fetch`，只改这份列表和 `zh-CN*.json` 四个文件，其他请求原样放行。
- 扩展内置一份译文，离线或服务器故障时也能用。配置了在线地址时，每次打开游戏后在后台检查更新（最多每小时一次），下次打开生效。
- 更新只下载有变动的文件，通过 SHA-256 和结构校验后才整体替换缓存。只接收 JSON 文本，不执行远程代码。
- 扩展没有响应、网站改了格式、或游戏自己加入了中文时，扩展不介入。
- 只申请 `storage` 权限，不读取存档，不收集任何数据。

## 开发

需要 Node.js 24 或更高版本。

```sh
cd extension
npm ci
npm run dev            # 或 npm run dev:firefox
npm run check          # 类型检查
npm test               # 单元测试
npm run test:e2e       # 在 Chromium 里打开真实网站测试
npm run build
FIREFOX=/usr/bin/firefox npm run test:firefox
```

构建时可用两个环境变量（也可写在 `extension/.env`）：

| 变量 | 作用 |
|---|---|
| `WXT_LOCALE_URL` | 在线译文的地址。不设置时只用内置译文 |
| `WXT_REPOSITORY_URL` | 项目主页。设置后面板显示“GitHub”和“反馈问题” |

## 翻译

```sh
cd translation
npm run source                      # 下载原文到 .source/（不入库）
npm run -s todo -- story            # 各场景剩余条数
npm run -s todo -- story scr_ea003  # 某个场景的待译原文
npm run check                       # 检查编号、占位符、长度和残留假名
npm run source -- --update          # 跟进游戏更新，列出需要复查的译文
npm run upstream                    # 导出成原项目的翻译格式
```

发布译文前修改 `translation/package.json` 的版本号，再运行 `npm run build`，把 `translation/dist/` 部署为静态网站（例如 Cloudflare Pages，构建命令 `node translation/scripts/build.ts`，输出目录 `translation/dist`）。

## 打包与安装

`npm run zip` 在 `extension/.output/` 生成 Chromium 的 ZIP、未签名的 Firefox XPI，以及供 Firefox 审核用的源码包。

- **Chromium**：解压后在 `chrome://extensions` 打开开发者模式，选择“加载已解压的扩展程序”。
- **Firefox、Zen 临时安装**：在 `about:debugging#/runtime/this-firefox` 选择“临时载入附加组件”。重启浏览器后失效。
- **Firefox 正式安装**：正式版 Firefox 只接受 Mozilla 签名的 XPI。在 [addons.mozilla.org](https://addons.mozilla.org/developers/) 申请 API 凭据，然后运行：

  ```sh
  npx web-ext sign --source-dir .output/firefox-mv3 --channel unlisted --api-key "$AMO_KEY" --api-secret "$AMO_SECRET"
  ```

  `unlisted` 表示自行分发，不上架商店。签名后的 XPI 在 `web-ext-artifacts/`。

## 权利说明

非官方爱好者作品，与权利人及原网站无关。《新世纪福音战士》和原版游戏的权利归各权利人所有。

`LICENSE`（MIT）只适用于本仓库的程序代码，不适用于 `translation/zh-CN/` 里的译文：译文是游戏文本的衍生内容，本仓库无权对其授权。
