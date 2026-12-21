$ErrorActionPreference='Stop'
[Console]::InputEncoding=[Text.UTF8Encoding]::new($false)
[Console]::OutputEncoding=[Text.UTF8Encoding]::new($false)
$request = ConvertFrom-Json ([Console]::ReadLine())
function Send-Result($value) { [Console]::WriteLine((ConvertTo-Json -InputObject $value -Depth 5 -Compress)) }
try {
 if($request.mode -eq 'ocr') {
   Add-Type -AssemblyName System.Runtime.WindowsRuntime
   $null=[Windows.Graphics.Imaging.BitmapDecoder,Windows.Graphics.Imaging,ContentType=WindowsRuntime]
   $null=[Windows.Graphics.Imaging.SoftwareBitmap,Windows.Graphics.Imaging,ContentType=WindowsRuntime]
   $null=[Windows.Media.Ocr.OcrEngine,Windows.Foundation,ContentType=WindowsRuntime]
   $null=[Windows.Media.Ocr.OcrResult,Windows.Foundation,ContentType=WindowsRuntime]
   $bridge=[System.WindowsRuntimeSystemExtensions].GetMethods() | Where-Object {
     $_.Name -eq 'AsTask' -and $_.IsGenericMethod -and $_.GetParameters().Length -eq 1 -and $_.GetParameters()[0].ParameterType.Name -like 'IAsyncOperation?1'
   } | Select-Object -First 1
   function Receive-WinResult($operation, [Type]$kind) {
     $task=$bridge.MakeGenericMethod($kind).Invoke($null,@($operation))
     return $task.GetAwaiter().GetResult()
   }
   $ocr=[Windows.Media.Ocr.OcrEngine]::TryCreateFromUserProfileLanguages()
   if(!$ocr){throw 'Install OCR for a Windows language or choose a vision provider.'}
   $mem=[IO.MemoryStream]::new([Convert]::FromBase64String($request.image))
   $stream=[System.IO.WindowsRuntimeStreamExtensions]::AsRandomAccessStream($mem)
   try {
     $decoder=Receive-WinResult ([Windows.Graphics.Imaging.BitmapDecoder]::CreateAsync($stream)) ([Windows.Graphics.Imaging.BitmapDecoder])
     $bitmap=Receive-WinResult ($decoder.GetSoftwareBitmapAsync()) ([Windows.Graphics.Imaging.SoftwareBitmap])
     $result=Receive-WinResult ($ocr.RecognizeAsync($bitmap)) ([Windows.Media.Ocr.OcrResult])
     $lines=@(foreach($line in $result.Lines){
       $words=@(foreach($word in $line.Words){
         $b=$word.BoundingRect
         @{word=$word.Text;x=[int](1000*($b.X+$b.Width/2)/$bitmap.PixelWidth);y=[int](1000*($b.Y+$b.Height/2)/$bitmap.PixelHeight)}
       })
       @{text=$line.Text;words=$words}
     })
     Send-Result $lines
   }finally{if($bitmap){$bitmap.Dispose()};$stream.Dispose();$mem.Dispose()}
   exit
 }
 if ($request.mode -eq 'gpu') {
   $engines=Get-CimInstance -ClassName Win32_PerfFormattedData_GPUPerformanceCounters_GPUEngine -Filter "Name LIKE '%engtype_3D%'" -ErrorAction Stop
   if(!$engines){Send-Result $null;exit}
   $max=($engines | Group-Object { $_.Name -replace '^pid_\d+_', '' } | ForEach-Object { ($_.Group | Measure-Object -Property UtilizationPercentage -Sum).Sum } | Measure-Object -Maximum).Maximum
   Send-Result ([math]::Min(100.0,[double]$max))
   exit
 }
 if($request.mode -eq 'speak'){
   Add-Type -AssemblyName System.Speech
   $speaker=[System.Speech.Synthesis.SpeechSynthesizer]::new()
   try { $speaker.Speak([string]$request.text) } finally { $speaker.Dispose() }
   exit
 }
 if($request.mode -in 'listen','wake','speechCheck'){
   Add-Type -AssemblyName System.Speech
   $rec=[System.Speech.Recognition.SpeechRecognitionEngine]::InstalledRecognizers() | Select-Object -First 1
   if(!$rec){throw 'Install Windows Speech Recognition in Language settings first.'}
   $engine=[System.Speech.Recognition.SpeechRecognitionEngine]::new($rec)
   try {
     $dictation=[System.Speech.Recognition.DictationGrammar]::new()
     $engine.LoadGrammar($dictation)
     if($request.mode -eq 'speechCheck'){Send-Result $rec.Culture.Name;exit}
     $engine.SetInputToDefaultAudioDevice()
     if($request.mode -eq 'wake'){
       $engine.UnloadAllGrammars()
       $builder=[System.Speech.Recognition.GrammarBuilder]::new()
       $builder.Culture=$rec.Culture
       $builder.Append('Hey Ultron')
       $engine.LoadGrammar([System.Speech.Recognition.Grammar]::new($builder))
       Send-Result @{phase='armed'}
       while($true){
         $r=$engine.Recognize([TimeSpan]::FromSeconds(5))
         if($r -and $r.Confidence -ge 0.78){break}
       }
       $engine.UnloadAllGrammars()
       $engine.LoadGrammar($dictation)
       [Console]::Beep(900,100)
     }
     Send-Result @{phase='listening'}
     $r=$engine.Recognize([TimeSpan]::FromSeconds(9))
     if($r -and $r.Confidence -ge 0.48){Send-Result @{text=$r.Text}}else{Send-Result @{text=''}}
   } finally {$engine.Dispose()}
   exit
 }
 function Get-WindowInfo($proc) {
  return @{id=$proc.Id; handle=$proc.MainWindowHandle.ToInt64().ToString(); title=$proc.MainWindowTitle; app=$proc.ProcessName; started=$proc.StartTime.ToFileTimeUtc().ToString()}
 }
 if($request.mode -eq 'windows'){
   $result=@(Get-Process | Where-Object { $_.Id -ne $request.owner -and $_.MainWindowTitle -and $_.MainWindowHandle -ne 0 } | ForEach-Object {try{Get-WindowInfo $_}catch{}})
   Send-Result $result
   exit
 }
 $win=$request.window
 $proc=Get-Process -Id $win.id
 $fresh=Get-WindowInfo $proc
 if(!$fresh.handle -or $fresh.handle -eq '0' -or $fresh.handle -ne $win.handle -or $fresh.started -ne $win.started -or $fresh.title -cne $win.title -or $proc.Id -eq $request.owner){throw 'Window changed. Refresh the list.'}
 $handle=$proc.MainWindowHandle
 if($request.mode -in 'minimize','maximize','restore'){
  Add-Type -TypeDefinition 'using System;using System.Runtime.InteropServices;public static class NativeWin{[DllImport("user32.dll")]public static extern bool ShowWindowAsync(IntPtr hwnd,int cmd);}'
  $cmd=@{minimize=6;maximize=3;restore=9}[$request.mode]
  if(![NativeWin]::ShowWindowAsync($handle,$cmd)){throw 'Window refused the request.'}
  Send-Result 'Window action requested.'
  exit
 }
 if($proc.ProcessName -match '^(?:cmd|conhost|powershell|pwsh|WindowsTerminal|regedit|Code|devenv|Taskmgr)$'){throw 'Use the application directly for terminal and system controls.'}
 Add-Type -AssemblyName UIAutomationClient,UIAutomationTypes
 $root=[System.Windows.Automation.AutomationElement]::FromHandle($handle)
 $all=$root.FindAll([System.Windows.Automation.TreeScope]::Descendants,[System.Windows.Automation.Condition]::TrueCondition)
 $buttons=@()
 foreach($el in $all){
   if($buttons.Count -ge 80){break}
   try {
     $c=$el.Current
     if($c.IsOffscreen -or !$c.IsEnabled -or $c.IsPassword -or $c.ProcessId -ne $proc.Id){continue}
     $role=$c.ControlType.ProgrammaticName.Replace('ControlType.','')
     $name=$c.Name
     if(!$name -or $name.Length -gt 140 -or $name -match 'password|credential|secret|passcode|credit card'){continue}
     if($role -in 'Button','Hyperlink','MenuItem'){$pattern=[System.Windows.Automation.InvokePattern]::Pattern}
     elseif($role -eq 'Edit'){$pattern=[System.Windows.Automation.ValuePattern]::Pattern}
     else {continue}
     $action=$el.GetCurrentPattern($pattern)
     if($role -eq 'Edit' -and $action.Current.IsReadOnly){continue}
     $id=$el.GetRuntimeId() -join '-'
   } catch {continue}
   $buttons+=@{id=$id;name=$name;role=$role}
   if($request.mode -eq 'invoke' -and $request.control.id -ceq $id -and $request.control.name -ceq $name -and $request.control.role -eq $role){
    $proc.Refresh()
    if($proc.MainWindowHandle -ne $handle -or $proc.MainWindowTitle -cne $win.title -or $el.Current.IsPassword -or $el.Current.IsOffscreen -or !$el.Current.IsEnabled -or $el.Current.Name -cne $name){throw 'The target changed.'}
    if($role -eq 'Edit'){$action.SetValue([string]$request.text)}else{$action.Invoke()}
    Send-Result 'Control activated.'
    exit
   }
 }
 if($request.mode -eq 'controls'){Send-Result $buttons;exit}
 throw 'The target changed. Select a control again.'
} catch { Send-Result @{error=$_.Exception.Message}; exit 1 }
