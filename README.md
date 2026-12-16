# Caret IME for VS Code

在 VS Code 里写代码用英文，写注释用中文。光标进入字符串时，Caret IME 会根据字符串的内容切换微软拼音的中英文模式。

[**下载 Windows 安装包**](https://github.com/fan389569/caret-ime-vscode/releases/download/v0.2.0/caret-ime-0.2.0.vsix) · [版本记录](https://github.com/fan389569/caret-ime-vscode/releases) · [IntelliJ IDEA 版](https://github.com/fan389569/caret-ime)

## 安装

适用于 Windows 桌面版 VS Code 1.90 及以上，建议使用微软拼音。安装前请停用其他自动切换输入法的扩展，避免重复切换。

1. 下载上方的 `caret-ime-0.2.0.vsix`，无需解压。
2. 在 VS Code 中按 `Ctrl + Shift + P`，执行 **Extensions: Install from VSIX…**，选择下载的文件。
3. 打开 Java 或 Python 文件，选用微软拼音，把光标从代码移到注释里试试。

也可以在安装包所在目录运行 `code --install-extension .\caret-ime-0.2.0.vsix`。

## 什么时候会切换？

表格里的 `▏` 表示光标。中文模式下，插入点会显示一条与主题注释同色的竖线。

| 光标位置 | 目标模式 |
| --- | --- |
| `String ▏name = "张三";` | 英文 |
| `// ▏` 或 `# ▏` | 中文 |
| `message = "▏"` | 中文 |
| `message = "欢迎▏回来"` | 中文 |
| `key = "user▏Id"` | 英文 |

- 拖选文本或使用多个光标时，扩展暂停切换。恢复单光标并取消选区后重新判断。
- 想在注释里写英文，可以手动切换。扩展检测到后，会在当前语境内让你继续使用所选模式。
- 点击右下角的 **Caret 中** 或 **Caret EN** 可以暂停。再次点击即可恢复。也可在命令面板运行 **Caret IME: 暂停或恢复切换**。

## 工作方式与限制

扩展使用 VS Code 已安装的 TextMate 语法识别注释和字符串。[Windows 助手](Bridge.cs)在本机读取、设置输入法状态，不模拟 Shift 按键。扩展与助手之间只传递控制指令和窗口、输入法状态，代码文本留在扩展进程内。

- Java 和 Python 有测试用例。另启用了 JavaScript、TypeScript、JSX、TSX、C、C++、Kotlin、Groovy、YAML、Properties 和 SQL，识别效果取决于本机语法包。
- 多行字符串按光标所在行判断。扩展没有专门检测尚未上屏的拼音候选词。
- 彩色竖线由编辑器装饰绘制，可能与原生光标的闪烁节奏不同。扩展不改全局主题设置。
- 若状态栏显示 `Caret –` 或 `Caret 未确认`，请先检查是否选中了简体中文输入法，并确认编辑器窗口位于前台。其他输入法兼容性尚未验证。

## 从源码构建

在 64 位 Windows 上准备 Node.js 22、npm 和 .NET Framework 4.x 的 C# 编译器。在仓库根目录打开 PowerShell，运行以下命令。

```powershell
npm ci --ignore-scripts
.\build.ps1
```

脚本先将 `Bridge.cs` 编译为 `bridge.exe`，再把助手和扩展打包成 VSIX。安装已发布的 VSIX 时无需自行编译。

测试需要能在命令行运行 `code`。脚本会打开独立的 VS Code 测试窗口，使用 Light Modern 主题。

| 命令 | 检查内容 | 结果文件 |
| --- | --- | --- |
| `.\check.ps1 colorTest` | Java 和 Python 的语境判断、插入点颜色和选区 | `color.log` |
| `.\check.ps1 integration` | 实际输入法切换、暂停和恢复。测试时请让测试窗口保持前台并选用微软拼音 | `results.log` |

[MIT 许可证](LICENSE)
