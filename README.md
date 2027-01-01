# OCS Lesson · 学习通课程助手

[**下载 Windows x64 便携版**](https://github.com/69049ed6x/OCS-Lesson/releases/download/v1.6.6/OCS-Lesson-1.6.6-windows-x64.zip) · [浏览器脚本](https://github.com/69049ed6x/OCS-Lesson/releases/download/v1.6.6/OCS-Lesson-1.6.6-userscript.zip) · [完整项目](https://github.com/69049ed6x/OCS-Lesson/releases/download/v1.6.6/OCS-Lesson-1.6.6-full.zip) · [校验值](https://github.com/69049ed6x/OCS-Lesson/releases/download/v1.6.6/SHA256SUMS.txt)

**v1.6.6** 支持在学习通章节页面检查视频和练习、核对题目、保留已有作答及记录待补项目。本版新增 Windows 环境检查，修复连续打开多个空白拓展页时因内容加载较慢而提前停止的问题。

> 项目公开，下载和克隆无需登录 GitHub。使用课程仍需自己的学习通账号。请遵守课程规定，只在允许的练习中使用 AI。自动提交可能计分或消耗次数，建议初次使用保持手动提交。

## 在新电脑上运行

**Windows 11 x64** 推荐下载便携版，右键选择「全部提取」，进入文件夹双击 **Lesson.exe**。同目录的三个 DLL 要一起保留。桌面版为本地程序，无需搭建服务器、安装数据库或配置环境变量。运行预编译版本不需要 Git、Python、Node.js 或 Visual Studio。

| 检查项 | 要求及处理方法 |
| --- | --- |
| 操作系统 | 已测试 Windows 11 x64。未验证 ARM64、32 位、精简系统或所有 Windows 10 版本 |
| .NET | 推荐 [.NET Framework 4.8 或 4.8.1](https://dotnet.microsoft.com/download/dotnet-framework)。仅安装 .NET 8 等现代 .NET 运行时不能替代它 |
| 网页引擎 | 需要 [Microsoft Edge WebView2 Runtime](https://developer.microsoft.com/microsoft-edge/webview2/)。常规联网安装选 Evergreen Bootstrapper，离线安装选 Evergreen Standalone Installer x64。自带的三个 DLL 用于连接运行时 |
| 网络与本地权限 | 需要能访问学习通、学校登录及课程媒体站点，当前用户可写入 `%LOCALAPPDATA%\OCSLesson`。正常运行无需管理员权限，安装系统组件可能需要管理员权限 |
| 可选功能 | 视频文字识别依赖 Windows OCR 语言支持。仅 AI 功能需要自己的 DeepSeek 密钥、可用余额和 `api.deepseek.com` 网络访问。直连优先使用系统 curl，缺少 curl 或使用系统代理时回退到 .NET |

第一次打开后在学习通官方页面扫码，进入 **我学的课 → 课程 → 章节 → 小节**，点击 **检查本页**。该操作在本机完成，不请求模型。若需要 AI，再在顶部配置 [DeepSeek 密钥](https://platform.deepseek.com/api_keys)。连接测试会发送一道自拟题，可能计费。使用 **仅分析本页** 可以查看建议和预填，不提交或切页。

### 可选的环境检查

在 Windows 便携版解压目录或仓库根目录打开 PowerShell，运行以下命令。脚本支持 Windows PowerShell 5.1 和 PowerShell 7，不会修改系统设置。

```powershell
.\Check-Setup.ps1
.\Check-Setup.ps1 -SelfTest -Network
```

第一条检查系统、框架、WebView2 注册信息及官方包四个二进制文件的 SHA-256。第二条还会运行内置模拟页，并检查两个 HTTPS 端点。网络检查不使用账号和密钥，DeepSeek 返回 HTTP 401 仅表示已连通。退出码 0 表示通过，1 表示失败，2 表示有警告。若电脑策略不允许脚本，请按[新电脑部署指南](DEPLOY-Windows.txt)手动检查。程序及脚本未签名，请核对来源和校验值。

### Git 克隆与备用下载

```powershell
git clone https://github.com/69049ed6x/OCS-Lesson.git
cd OCS-Lesson
.\OCS-Windows\app\Lesson.exe
```

无需安装 Git 也可直接下载 [main 分支 ZIP](https://codeload.github.com/69049ed6x/OCS-Lesson/zip/refs/heads/main)。完整项目包、Git 克隆和分支 ZIP 都包含 `OCS-Windows/app/Lesson.exe`。版本固定的包见 [v1.6.6 Releases](https://github.com/69049ed6x/OCS-Lesson/releases/tag/v1.6.6)。

若 Git for Windows 连接被重置，可仅对本次克隆尝试系统 TLS 组件。不要关闭证书验证。

```powershell
git -c http.sslBackend=schannel clone https://github.com/69049ed6x/OCS-Lesson.git
```

### 浏览器脚本

在支持 GM 存储、资源接口和跨域请求的用户脚本管理器中，导入解压后的 [OCS-DeepSeek.user.js](OCS-DeepSeek/OCS-DeepSeek.user.js)，允许脚本访问学习通和 DeepSeek。安装时需要能从 `cdn.ocsjs.com` 加载字形表。进入[学习通个人空间](https://i.chaoxing.com/)中的具体小节后使用。脚本页面整页刷新后需要重新设置密钥。请勿与桌面助手或其他同类脚本同时运行。

macOS 和 Linux 可尝试浏览器版。没有原生桌面版，未实测所有浏览器组合。Windows OCR 和桌面版的整页重载恢复不适用于脚本版。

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

环境检查中的 SHA-256 对应官方发布文件，自行编译的二进制可能不同。发布新构建时，请先验证文件来源和功能，再更新 `Check-Setup.ps1` 中的校验值。

在已提交的项目根目录运行 `python scripts/package.py`，将当前 Git 提交中的内容打包到 `dist/`。如工作区存在未提交的已跟踪修改，打包会停止。构建与发布时请在独立工作目录中操作。

## 来源与许可

任务识别和目录逻辑参考 [OCS 5.10.5](https://github.com/ocsjs/ocsjs/releases/tag/5.10.5)，保留上游 [MIT 许可](LICENSE)。字形数据来自 [OCS FRB2 参考表](https://cdn.ocsjs.com/resources/font/font_ref_cx.bin)。Microsoft WebView2 组件适用其[许可](OCS-Windows/app/LICENSE.txt)和[第三方声明](OCS-Windows/app/NOTICE.txt)。
