<div align="center">

<img src="ui/icon.png" width="76" alt="">

# Ultron AI

**A voice and text assistant for Windows that works alongside your code.**

Open apps, read your screen, edit files and run tests from one desktop console.<br>
Use local commands without an API key, or connect a model for multi-step tasks.

[Install](#installation) · [Features](#features) · [Screenshots](#screenshots) · [Model setup](#model-setup) · [Troubleshooting](#troubleshooting)

</div>

![Ultron AI console with the 3D assistant, live system graphs, quick actions and command input](docs/screenshots/console.png)

## Installation

You need **Windows x64**, **[Node.js 24](https://nodejs.org/en/download)** with npm, and an internet connection for the initial download.

### 1. Get the app

With [Git for Windows](https://git-scm.com/downloads/win) installed, run these commands in PowerShell.

```powershell
git clone https://github.com/Akash9564-bit/UltronAI.git
Set-Location UltronAI
```

Alternatively, [download the ZIP](https://github.com/Akash9564-bit/UltronAI/archive/refs/heads/main.zip), extract it and open PowerShell in the folder containing `package.json`.

### 2. Install and launch

```powershell
node --version
npm.cmd ci --ignore-scripts
node node_modules/electron/install.js
npm.cmd start
```

Check for `v24.x.x` on the first line. The next two commands install dependencies and the desktop runtime. **On subsequent launches**, run only `npm.cmd start` from the same folder.

### 3. Check that it works

Type `system status` in **Console** and press <kbd>Enter</kbd>. You should see CPU usage, memory, GPU activity when available, and uptime. Enter `help` for more examples.

<details>
<summary><strong>Build a portable Windows app</strong></summary>

Close any running copy of the portable build. From the project folder, run the following in PowerShell.

```powershell
npm.cmd run pack
Start-Process -FilePath ".\dist\Ultron AI\Ultron AI.exe"
```

Keep the entire `dist\Ultron AI` folder together, including its DLLs and resources. The build is unsigned. If you want on-device chat in the portable app, [install the local model](#on-device-chat) before packaging.

</details>

## Features

| Area | What you can do |
| --- | --- |
| **Console** | Type or dictate requests, chain supported commands, calculate with spoken numbers, and use common English, Hindi and Hinglish phrases. Copy replies or have Ultron read them aloud. |
| **3D interface** | The animated robot follows your pointer and reacts to voice input. Choose cyan or violet, toggle sound effects and monitor CPU, memory and GPU usage. |
| **Workspace** | Browse and edit files, create web, Node.js or Python projects, and review test results in chat. |
| **Coding agent** | Inspect code, review proposed edits and rerun tests in up to 12 steps with a connected model. |
| **Desktop** | Launch supported apps and folders. Minimize, maximize or restore a window. Inspect named controls, activate a button or replace an editable field after review. |
| **Routines** | Save up to eight supported commands as a named sequence. Run it from the Desktop tab or by voice. Ultron validates the sequence before starting. |
| **Screen vision** | Capture the primary display once. Extract text with Windows OCR, mark a unique label, or send the preview to a vision model after approval. A marker shows where to click. |
| **Web** | Open Google or YouTube searches in your browser, read a public HTTPS page or ask a model to summarize its text. |
| **Memory and history** | Save, search and forget notes. Revisit messages, start a fresh chat, and use Activity to inspect recent steps or clear stored chats and logs. |

## Screenshots

These screenshots use a sample workspace and notes. Select an image to enlarge it.

| Workspace | Action review |
| :--- | :--- |
| [![Project files beside the editor for a focus timer](docs/screenshots/workspace.png)](docs/screenshots/workspace.png) | [![Ultron asking for permission to run Node tests in the selected folder](docs/screenshots/review.png)](docs/screenshots/review.png) |
| **Memory** | **Settings** |
| [![Searchable local notes and preferences](docs/screenshots/memory.png)](docs/screenshots/memory.png) | [![Model selection, theme, speech and sound controls](docs/screenshots/settings.png)](docs/screenshots/settings.png) |

## Everyday workflows

### Create and test a project

1. In **Workspace → Open folder**, choose a parent folder.
2. Select **New project**, choose **Node.js with tests**, and enter `focus-timer`. Approve the proposed files.
3. Enter `list files` in Console. Open `index.js` in Workspace, edit it and choose **Save**.
4. Enter `run node tests`. Check the folder and command before selecting **Approve once**. The results appear in chat.

Python projects include unit tests. Web projects include HTML, CSS and JavaScript.

> [!WARNING]
> Tests run with your Windows account permissions. Only run code you trust. Tests time out after 60 seconds. Canceling a task cannot undo changes already made.

### Run a routine

Choose **Desktop → Routines → New routine**. Name it `Work` and enter one command per line.

```text
open VS Code
open browser
system status
```

Save the routine, then type or say `run routine Work`. Review the sequence and approve each launch.

### Voice and compact mode

<img align="right" src="docs/screenshots/compact.png" alt="Ultron in its compact always-on-top window" width="285">

Select the picture-in-picture button in the upper right to keep Ultron above your other windows. Select it again to return to the full console.

| Shortcut | Action |
| --- | --- |
| <kbd>Ctrl</kbd> + <kbd>Shift</kbd> + <kbd>Space</kbd> | Start dictation when the shortcut is available |
| <kbd>Enter</kbd> | Send the message |
| <kbd>Shift</kbd> + <kbd>Enter</kbd> | Insert a line break |
| <kbd>Esc</kbd> | Stop an active task or dismiss a dialog |

<br clear="right">

**Dictation** places your words in the input so you can check them before sending. **Settings → Hey Ultron** arms a one-shot listener. Say “Hey Ultron”, wait for the beep and speak your request. This mode submits the recognized command automatically.

### More commands

| Request | Example |
| --- | --- |
| Open two apps | `open notepad and open calculator` |
| Use Hinglish | `calculator kholo` |
| Calculate | `twenty plus seven` |
| Remember a preference | `remember I prefer Python` then `recall Python` |
| Search the current project | `find files index` then `read file index.js` |
| Propose a file write | `write file TODO.md with Add timer tests` |
| Read a screenshot locally | Choose **Screen vision** in local mode, then enter `read screen` or `find Save` |
| Search or read a page | `search YouTube for ambient music` or `read https://example.com/` |

## Model setup

Ultron checks for a built-in command first. Other requests go to the selected model. You can switch modes with the model button below the message box.

| Mode | Best for | Requirements |
| --- | --- | --- |
| **Local commands** | App and window control, files, tests, routines, saved notes and screen text | Default installation. Web requests still need internet access. |
| **On-device chat** | General questions, short file reviews and summaries of pages or recognized text | Optional CPU runtime and model download. Text replies only. |
| **Connected model** | Multi-step coding and desktop tasks, image analysis and visual guidance | A local server or hosted provider with a compatible model. Image analysis requires vision support. |

### Connect a model

1. Open **Settings** and choose **Ollama**, **OpenAI**, **Google Gemini**, **OpenRouter** or **Custom**.
2. Enter a model ID available to your account or local server. Supply an API key if required. For a local server, start it and install the chosen model first. The default Ollama address is `http://127.0.0.1:11434/v1`.
3. For **Custom**, use a Chat Completions base URL. Use HTTPS for remote servers. HTTP is supported on loopback addresses.
4. Optionally enter a separate **Vision model** ID. Otherwise the selected chat model receives image requests.
5. Select **Save settings**, reopen Settings and choose **Test saved model**. The test checks that the model returns text. Agent tasks also require reliable JSON responses.

With a project open, try asking Ultron to work through a specific problem.

> Read the failing test and the function it covers. Explain the cause, propose the smallest fix and rerun the tests after I approve the change.

### On-device chat

<details>
<summary><strong>Install the optional CPU model and verify both downloads</strong></summary>

The repository excludes model weights and runtime binaries. Download the [Windows x64 CPU runtime](https://github.com/ggml-org/llama.cpp/releases/download/b13547/llama-b13547-bin-win-cpu-x64.zip) and [Qwen3 0.6B Q8_0](https://huggingface.co/Qwen/Qwen3-0.6B-GGUF/resolve/23749fefcc72300e3a2ad315e1317431b06b590a/Qwen3-0.6B-Q8_0.gguf) (about 639 MB). Keep the original filenames in your Downloads folder.

Run this block from the UltronAI folder in PowerShell. Adjust `$downloads` if needed.

```powershell
& {
    $downloads = Join-Path $HOME 'Downloads'
    $runtime = Join-Path $downloads 'llama-b13547-bin-win-cpu-x64.zip'
    $model = Join-Path $downloads 'Qwen3-0.6B-Q8_0.gguf'

    if ((Get-FileHash -LiteralPath $runtime -Algorithm SHA256).Hash -ne '7329563060509840fcfcb8ff527b4f2e446464c8cdc309c338343000444ec77a') {
        throw 'Runtime verification failed. Download the linked version again.'
    }
    if ((Get-FileHash -LiteralPath $model -Algorithm SHA256).Hash -ne '9465e63a22add5354d9bb4b99e90117043c7124007664907259bd16d043bb031') {
        throw 'Model verification failed. Download the linked version again.'
    }

    New-Item -ItemType Directory -Force -Path offline/model | Out-Null
    Expand-Archive -LiteralPath $runtime -DestinationPath offline/runtime
    Copy-Item -LiteralPath $model -Destination offline/model/qwen.gguf
}
```

Save the [runtime license](https://raw.githubusercontent.com/ggml-org/llama.cpp/b13547/LICENSE) as `offline/runtime/LICENSE-llama.cpp` and the [model license](https://huggingface.co/Qwen/Qwen3-0.6B-GGUF/resolve/23749fefcc72300e3a2ad315e1317431b06b590a/LICENSE) as `offline/model/LICENSE`.

Restart Ultron. Choose **On device · Qwen3 0.6B** in Settings, save, and test the model. Try `explain this project` or `review file index.js`. File reviews use the first 3,000 characters of the file.

</details>

## Privacy and approvals

- **Screen capture** hides Ultron briefly and takes one screenshot of the primary display. You can remove the attachment before sending. With a connected model, Ultron asks before sharing the image. Recognized text or a summary may appear in chat history.
- **Model requests** include your prompt and recent conversation. Sharing matching notes with a connected provider is optional. Ultron asks before sharing file contents, test output or a list of window controls. It does not automatically switch to a cloud model.
- **Local storage** keeps settings, notes, routines, the project path, chat history and activity in `ultron.sqlite` under the app’s data directory in `%APPDATA%`. API keys use encrypted storage. Notes and conversations are readable locally, so keep secrets out of them. Offline chat uses a temporary prompt file that may remain after a crash.
- **Project scope** limits the editor to UTF-8 text files up to 256 KiB and the explorer to 1,200 files. Hidden paths, links, common build folders and some sensitive filenames are excluded. Use **Activity** to clear chats or logs and **Memory** to remove individual notes.

## Troubleshooting

<details>
<summary><strong>Startup, voice, model and workspace issues</strong></summary>

| Symptom | What to check |
| --- | --- |
| The app fails to start | Confirm `node --version` shows 24.x, open PowerShell beside `package.json`, and repeat the two installation commands. |
| Only local commands are available | Configure a provider, or check for `offline/runtime/llama-completion.exe` and `offline/model/qwen.gguf`. Rebuild the portable copy after adding these files. |
| Voice input is unavailable | Check Windows microphone permissions and the default input device. Speech recognition uses the first installed Windows speech recognizer. If the shortcut is unavailable, use the microphone button. |
| Screen text or a control is missing | Install Windows OCR for the relevant language. Use a unique label. Some apps expose few named controls, and Ultron restricts terminal and system controls. |
| A web page cannot be read | Use a direct public HTTPS link that serves HTML or plain text over IPv4. The reader does not follow redirects, execute page scripts or use browser sign-ins. |
| A test will not start | Open a project folder first. Python tests require `python.exe` on PATH. Node tests use the app’s bundled Node runtime. |
| GPU usage shows a dash | The Windows 3D engine counters have not returned a sample. |

</details>

### Development checks

Run `npm.cmd test` for the automated suite, including the Python starter test. Run `npm.cmd run smoke` for a hidden-window test with a temporary profile and sample workspace. Use `.\scripts\test-ocr.ps1` to verify text recognition with a generated image.

[Back to top](#ultron-ai)
