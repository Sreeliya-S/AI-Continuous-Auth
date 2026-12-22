$source = @'
using System;
using System.Runtime.InteropServices;

namespace GlobalInput {
    public static class NativeMethods {
        public delegate IntPtr HookProc(int nCode, IntPtr wParam, IntPtr lParam);

        [DllImport("user32.dll")]
        public static extern short GetAsyncKeyState(int vKey);

        [DllImport("user32.dll")]
        public static extern bool GetCursorPos(out POINT point);

        [DllImport("user32.dll", SetLastError=true)]
        public static extern IntPtr SetWindowsHookEx(int idHook, HookProc lpfn, IntPtr hMod, uint dwThreadId);

        [DllImport("user32.dll")]
        public static extern bool UnhookWindowsHookEx(IntPtr hhk);

        [DllImport("user32.dll")]
        public static extern IntPtr CallNextHookEx(IntPtr hhk, int nCode, IntPtr wParam, IntPtr lParam);

        [StructLayout(LayoutKind.Sequential)]
        public struct POINT {
            public int X;
            public int Y;
        }
    }
}
'@

Add-Type -TypeDefinition $source

$watchedKeys = 8, 13, 32
for ($key = 48; $key -le 90; $key++) { $watchedKeys += $key }
for ($key = 186; $key -le 222; $key++) { $watchedKeys += $key }

$keyState = @{}
foreach ($key in $watchedKeys) { $keyState[$key] = $false }

$lastMousePosition = $null
$lastMouseSent = [DateTime]::MinValue
$mouseHook = [IntPtr]::Zero

$mouseCallback = [GlobalInput.NativeMethods+HookProc] {
    param($nCode, $wParam, $lParam)
    if ($nCode -ge 0) {
        $message = [int]$wParam
        if ($message -eq 0x020A) {
            [Console]::WriteLine('{"type":"scroll","move":true}')
            [Console]::Out.Flush()
        }
    }
    return [GlobalInput.NativeMethods]::CallNextHookEx([IntPtr]::Zero, $nCode, $wParam, $lParam)
}

$mouseHook = [GlobalInput.NativeMethods]::SetWindowsHookEx(14, $mouseCallback, [IntPtr]::Zero, 0)

Add-Type -AssemblyName System.Windows.Forms

$timer = New-Object System.Windows.Forms.Timer
$timer.Interval = 50
$timer.Add_Tick({
    foreach ($key in $watchedKeys) {
        $pressed = ([GlobalInput.NativeMethods]::GetAsyncKeyState($key) -band 0x8000) -ne 0
        if ($pressed -and -not $keyState[$key]) {
            [Console]::WriteLine('{"type":"keyboard","keyDown":true}')
            [Console]::Out.Flush()
        }
        $keyState[$key] = $pressed
    }

    $point = New-Object GlobalInput.NativeMethods+POINT
    if ([GlobalInput.NativeMethods]::GetCursorPos([ref]$point)) {
        $positionChanged = $lastMousePosition -ne $null -and
            ($lastMousePosition.X -ne $point.X -or $lastMousePosition.Y -ne $point.Y)
        if ($positionChanged -and (([DateTime]::UtcNow - $script:lastMouseSent).TotalMilliseconds -ge 250)) {
            $script:lastMouseSent = [DateTime]::UtcNow
            [Console]::WriteLine('{"type":"mouse","move":true}')
            [Console]::Out.Flush()
        }
        $script:lastMousePosition = $point
    }
})

$timer.Start()
[System.Windows.Forms.Application]::Run([System.Windows.Forms.ApplicationContext]::new())
$timer.Stop()
if ($mouseHook -ne [IntPtr]::Zero) {
    [GlobalInput.NativeMethods]::UnhookWindowsHookEx($mouseHook)
}
