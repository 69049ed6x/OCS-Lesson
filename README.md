# OCS Lesson · 学习通课程助手

**v1.6.5** · Windows x64 桌面版 · 浏览器用户脚本 · 可选 DeepSeek 搜索与练习分析

在学习通章节里查看视频和测验、核对题目、保留作答并整理待补清单。可以只在本地检查页面，也可以自行配置 DeepSeek。两种版本选一个使用即可。

> 本项目是独立开发的非官方工具。请遵守课程和学校的使用要求，只在允许使用辅助工具的练习中启用 AI。自动提交可能计分并消耗作答次数。建议首次使用先关闭自动提交和随机选项。

## 下载与运行

打开 [v1.6.5 发布页](https://github.com/69049ed6x/OCS-Lesson/releases/tag/v1.6.5) 下载以下文件。也可以直接点击绿色 **Code → Download ZIP** 下载整个项目。完整项目包和 Git 克隆都包含可运行的 Windows 版。

| 下载文件 | 适用场景 | 如何打开 |
| --- | --- | --- |
| [OCS-Lesson-1.6.5-windows-x64.zip](https://github.com/69049ed6x/OCS-Lesson/releases/download/v1.6.5/OCS-Lesson-1.6.5-windows-x64.zip) | 只用 Windows 程序 | 完整解压，双击 `Lesson.exe` |
| [OCS-Lesson-1.6.5-userscript.zip](https://github.com/69049ed6x/OCS-Lesson/releases/download/v1.6.5/OCS-Lesson-1.6.5-userscript.zip) | 已有用户脚本管理器 | 导入 `OCS-DeepSeek.user.js` |
| [OCS-Lesson-1.6.5-full.zip](https://github.com/69049ed6x/OCS-Lesson/releases/download/v1.6.5/OCS-Lesson-1.6.5-full.zip) | 运行、阅读源码或二次开发 | 解压后打开 `OCS-Windows/app/Lesson.exe` |
| [SHA256SUMS.txt](https://github.com/69049ed6x/OCS-Lesson/releases/download/v1.6.5/SHA256SUMS.txt) | 验证下载完整性 | 对比 `Get-FileHash` 输出和对应文件的 SHA-256 |

### Windows 桌面版

1. 在 64 位 Windows 上解压到可写目录，保留所有 DLL。需要 .NET Framework 4.8 系列和 [Edge WebView2 运行时](https://developer.microsoft.com/microsoft-edge/webview2/)。已在 Windows 11 x64 上测试。程序未签名。
2. 打开 `Lesson.exe`，在学习通官方网页扫码登录，进入 **我学的课 → 课程 → 章节 → 小节**。
3. 点击左下角 **检查本页**，核对任务及题目数量。此操作不调用模型。
4. 如果课程允许使用 AI，在顶部设置 [DeepSeek API Key](https://platform.deepseek.com/api_keys)，再点 **测试 DeepSeek**。测试会消耗 API 额度。
5. 用 **仅分析本页** 查看建议。默认可以预填，不会自动提交或切换章节。用 **开始 / 继续** 按当前选项运行，随时可点 **停止**。

### 浏览器脚本

在支持所需 GM 接口的脚本管理器中安装 [OCS-DeepSeek.user.js](OCS-DeepSeek/OCS-DeepSeek.user.js)，确认已允许用户脚本和 DeepSeek 网络请求。打开[学习通个人空间](https://i.chaoxing.com/)，进入具体小节。脚本仅在匹配的学习页上启用。每次整页刷新后需要重新配置密钥。

macOS 和 Linux 可尝试浏览器版。没有原生桌面版，未实测所有浏览器组合。桌面版特有的 Windows OCR 和整页重载恢复不适用于脚本版。

## 功能与限制

- 支持单选、多选、判断、填空和简答。按编号核对多空填空的展示框、编辑器与隐藏保存框。已有答案会保留，多选建议与原选冲突时需要核对。
- 开启联网搜索后，按题干和部分选项查询 DeepSeek，最多用四条摘要辅助分析。模型为 `deepseek-flash`。复核可能追加检索。答案和引用都需要人工判断。
- **自动提交并继续** 会同时开启预填、自动提交和继续下一项。答齐且页面核对通过后进入三秒倒计时，提交后等待平台回执。网站限制、登录失效、锁屏或平台未确认进度可能导致暂停。
- **记录并跳过** 在自动模式下默认开启，优先于随机选择。遇到未识别题或复核后仍无答案时，记录章节与题号，整份测验不提交，尝试进入下一节。跳过仍属未完成，已写入内容可能由网站暂存。下一节锁定时需要按课程要求完成前置任务。
- 想停留补题时，关闭跳过及随机选项。可手动补齐或点击 **只重试未答题**。请勿同时运行多个同类脚本。

## 数据、费用与故障排查

API 密钥仅在本次程序运行或当前脚本页面使用。不要将密钥写进源码、提交记录或截图。DeepSeek 请求会发送题干、选项、检索词及必要的参考资料。关闭搜索仍会向模型发送题目。模型、检索及重试都可能计费。

桌面版的独立登录状态可能保留在本机，共用电脑请退出登录。桌面版数据目录为 `%LOCALAPPDATA%\OCSLesson`。脚本版的待补记录保存在脚本管理器中。

| 现象 | 检查位置或处理方法 |
| --- | --- |
| 查找跳过的题 | 桌面版顶部 **待补记录** 或本机 `待补记录.txt`，脚本版菜单 **查看待补记录** |
| 题目未填或没有提交 | `last-quiz.json` 里的 `unsupported`、`uncertain`、`missing` 和 `phase` |
| 接口请求失败 | `last-network.json` 里的 HTTP 状态和 `failure`。401 检查密钥，402 检查余额，429 等待限流解除 |
| 播放或跳转停止 | 检查 `last-navigation.json`、平台弹窗、任务锁和视频完成标记 |
| 打开程序失败 | 完整解压，确认系统为 x64，检查 WebView2 和同目录 DLL |

## 源码与测试

| 目录 | 内容 |
| --- | --- |
| [OCS-Windows](OCS-Windows/) | WinForms、WebView2、网络请求、OCR、编译脚本和 [Windows 使用说明](OCS-Windows/app/使用说明.txt) |
| [OCS-DeepSeek](OCS-DeepSeek/) | 共享用户脚本、测试数据、浏览器回归测试和[详细说明](OCS-DeepSeek/README.md) |
| [scripts](scripts/) | 本地测试入口及发布打包工具 |

以下命令从项目根目录运行。只使用预编译版无需安装开发依赖。开发环境建议使用 Windows x64、PowerShell 7、Python 3.11 或更新版本、Node.js 22 或更新版本、npm 和 Edge。

```powershell
python -m pip install -r requirements.txt
npm ci
./OCS-Windows/build.ps1
npm run test:quick
npm test
./OCS-Windows/network-test.ps1
```

`prepare.py` 从共享脚本生成桌面面板、提示词和资源。请编辑源文件，重新生成后构建。编译脚本使用系统 .NET Framework C# 编译器和 Windows 元数据，构建前检查 Microsoft DLL 签名。构建时请先关闭同一目录的程序。

`npm test` 使用合成页面、模拟接口和独立的无头 Edge。不会登录真实课程，也不需要密钥。首次安装依赖需要联网。另附的 `live.py`、`search-check.py` 是需另行运行的付费 API 检查，不属于默认测试。

在已提交的项目根目录运行 `python scripts/package.py`，将当前 Git 提交中的内容打包到 `dist/`。未提交的修改不会进入发布包。

## 来源与许可

任务识别和目录逻辑参考 [OCS 5.10.5](https://github.com/ocsjs/ocsjs/releases/tag/5.10.5)，保留上游 [MIT 许可](LICENSE)。字形数据来自 [OCS FRB2 参考表](https://cdn.ocsjs.com/resources/font/font_ref_cx.bin)。Microsoft WebView2 组件适用其[许可](OCS-Windows/app/LICENSE.txt)和[第三方声明](OCS-Windows/app/NOTICE.txt)。
