# Ultron AI for Windows

Ultron is a Windows desktop assistant with an animated 3D robot, a project editor, voice commands, screen text recognition, and local memory. You can start with offline commands and connect a model for coding and multi-step tasks.

## Quick start

Use Windows x64, Node.js 24 and npm. From the project folder, run the following in PowerShell.

```powershell
npm.cmd ci --ignore-scripts
node node_modules/electron/install.js
npm.cmd start
```

The first two commands download dependencies and Electron. The repository excludes compiled applications, provider credentials and model weights. For a portable build, run `npm.cmd run pack` and open `dist/Ultron AI/Ultron AI.exe`. Keep the adjacent DLLs and resources together. This build is unsigned.

## First session

1. In Console, enter "help", "system status", "calculator kholo", or "twenty plus seven". The command parser works without a model.
2. Select **Workspace → Open folder**. Choose a project, or choose a parent and select **New project**. The Node.js and Python starters include tests. The web starter provides HTML, CSS and JavaScript. Files in the editor are saved only when you choose Save.
3. Type "list files", "find files index", "read file index.js", "review file index.js", "write file TODO.md with Add tests", "run node tests", or "run python tests". The Python runner requires python.exe on PATH. Node tests use Electron's bundled Node runtime.
4. In **Desktop**, select an application window to maximize, restore, minimize or inspect named accessible buttons and fields. Support varies by application. Replacing a text field overwrites its previous value. Terminal and system controls have restrictions. Use **Routines** to save up to eight local commands, then enter "run routine work" for a routine called Work.
5. In **Memory**, add a note or enter "remember I prefer Python". Use "recall Python" to find it. Memories are searched by words. History displays saved messages. New chat resets the active context. Activity offers separate options to clear history and the activity log.
6. Use the microphone or Ctrl + Shift + Space when available to dictate into the input. Check the text, then press Enter. **Settings → Hey Ultron** arms a one-shot local listener. Say "Hey Ultron", pause for the beep, then give a command. That command submits automatically. The stop button or Esc cancels listening. Windows needs a speech recognizer, microphone permission and an audio device. Language support depends on the first installed System.Speech recognizer. Hindi and Hinglish typed commands work independently.
7. Use the top-right picture-in-picture button for the compact always-on-top window. Use the same button to restore.

## Models and vision

Local commands run first. On-device Qwen3 0.6B handles basic text questions, brief file reviews and project summaries when installed. This small CPU model can make mistakes. It does not execute model-generated tool calls. Local screen questions use Windows OCR. It uses up to 4,000 input characters, a short recent context, up to three matching notes and 512 generated tokens. Stop cancels the current process.

For more complex coding tasks, select the model button below the input. Set an OpenAI, Gemini, OpenRouter, Ollama or custom Chat Completions endpoint, with a model ID you have access to. The preset IDs are editable suggestions. Ollama and other local servers must already be running with the chosen model installed. Save, reopen Settings and select **Test saved model**. A separate vision model ID can route image requests. Use a model that understands JSON instructions and image inputs where needed.

Example request with a capable model and a selected folder

> Inspect this project, fix the failing unit test, show me each change and rerun the tests.

The agent can use up to 12 steps. It can propose targeted text replacements and read larger files in sections. It can also request a window inspection, ask you to review named controls before sharing them, and propose a single reviewed button press or field edit per scan. It can list and read files, propose complete file writes, run Node or Python tests, inspect system usage, open approved applications, manage windows, open HTTPS URLs and read direct public HTML pages. Review the current file and replacement carefully. Test processes run with your account's permissions and can have side effects. Only run trusted projects. A stop cannot undo actions already taken. The app does not install project dependencies automatically.

**Screen vision** hides Ultron briefly and takes a single primary-display screenshot. Review the preview before submitting. In local mode, “read screen” extracts text using Windows OCR. Try “find Save” to mark a unique matching label. Local interpretation only sees detected text. Recognized text or summaries can appear in saved chat history. With a vision provider, a second approval names the destination. Ask "Where should I click?" for a visual pointer. Remove the image with × to discard it. No continuous screen recording or automatic pointer clicks occur.

**Web search** opens Google or YouTube using the default browser after approval. "Read https://example.com/" fetches page text and "Summarize https://example.com/" requests a summary. The reader handles direct public IPv4 HTTPS HTML/text responses without login, redirect following or JavaScript execution. It does not operate authenticated browser sessions.

## Local data and limits

- Settings, project path, notes, routines, message history and activity are stored in ultron.sqlite under Electron's per-user data directory in %APPDATA%. API credentials are encrypted with Electron safeStorage. Chat, memory and activity are readable local data. Do not store secrets there. Offline generation uses a temporary prompt file removed on completion. A crash may leave that file in the Windows temporary directory.
- Using a provider sends your prompt and recent model conversation to the selected endpoint. The memory toggle includes matching notes. Project data, test output and screenshots require review before sharing. No automatic cloud fallback, telemetry service or embedded credentials.
- The editor accepts UTF-8 text up to 256 KiB and excludes hidden paths, known sensitive names, links and common generated directories. The explorer lists up to 1,200 files. A project read returns up to 16,000 characters at a time. Keep backups. This is not a sandbox for untrusted code.
- GPU utilization uses Windows 3D engine counters. A dash means a sample is unavailable. The animated waveform indicates state, not measured microphone audio.

## Optional offline chat

For local inference without a server, download the two dependencies below. Verify each download with `Get-FileHash` before use.

| Download | SHA-256 |
| --- | --- |
| [Windows x64 CPU runtime](https://github.com/ggml-org/llama.cpp/releases/download/b13547/llama-b13547-bin-win-cpu-x64.zip) | `7329563060509840fcfcb8ff527b4f2e446464c8cdc309c338343000444ec77a` |
| [Qwen3 0.6B Q8_0](https://huggingface.co/Qwen/Qwen3-0.6B-GGUF/resolve/23749fefcc72300e3a2ad315e1317431b06b590a/Qwen3-0.6B-Q8_0.gguf) | `9465e63a22add5354d9bb4b99e90117043c7124007664907259bd16d043bb031` |

1. Extract the runtime into `offline/runtime/` with `llama-completion.exe` directly inside. Save its [license](https://raw.githubusercontent.com/ggml-org/llama.cpp/b13547/LICENSE) as `offline/runtime/LICENSE-llama.cpp`.
2. Save the model as `offline/model/qwen.gguf` and its [license](https://huggingface.co/Qwen/Qwen3-0.6B-GGUF/resolve/23749fefcc72300e3a2ad315e1317431b06b590a/LICENSE) as `offline/model/LICENSE`.
3. Restart the app or rebuild the portable folder. Choose the on-device provider under Settings.

## Tests

Run `npm.cmd test` for project, storage, command and provider tests. The Python starter test requires Python on PATH. Use `npm.cmd run smoke` to exercise Electron in a temporary profile with a hidden window and sample project. Its screenshots contain only the app.
