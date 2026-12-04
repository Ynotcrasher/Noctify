package main

import (
	"embed"
	"fmt"
	"os"
	"os/exec"
	"path/filepath"
	"regexp"
	"strings"
	"syscall"
	"unsafe"
)

//go:embed theme/*
var assets embed.FS
var user32 = syscall.NewLazyDLL("user32.dll")
var msg = user32.NewProc("MessageBoxW")

func dialog(s string, flags uintptr) uintptr {
	a, _ := syscall.UTF16PtrFromString(s)
	b, _ := syscall.UTF16PtrFromString("Noctify 1.0.0")
	r, _, _ := msg.Call(0, uintptr(unsafe.Pointer(a)), uintptr(unsafe.Pointer(b)), flags)
	return r
}

var ansi = regexp.MustCompile(`\x1b\[[0-?]*[ -/]*[@-~]`)

func run(name string, args ...string) error {
	c := exec.Command(name, args...)
	c.SysProcAttr = &syscall.SysProcAttr{HideWindow: true}
	b, e := c.CombinedOutput()
	if e != nil {
		return fmt.Errorf("%s: %v\n%s", name, e, ansi.ReplaceAllString(string(b), ""))
	}
	return nil
}
func main() {
	if len(os.Args) > 1 && os.Args[1] == "mini-lock" {
		miniGuard()
		return
	}
	handled, e := ensureNormalUser()
	if e != nil {
		dialog(e.Error(), 16)
		return
	}
	if handled {
		return
	}
	if e := work(); e != nil {
		dialog(e.Error(), 16)
	}
}
func work() error {
	root := filepath.Join(os.Getenv("LOCALAPPDATA"), "Noctify")
	spotify := filepath.Join(os.Getenv("APPDATA"), "Spotify", "Spotify.exe")
	if _, e := os.Stat(spotify); e != nil {
		return fmt.Errorf("Install desktop Spotify from spotify.com and open it once (Store edition is not supported).")
	}
	mode := "install"
	if len(os.Args) > 1 {
		mode = os.Args[1]
	}
	if mode == "install" {
		if dialog("Установить или обновить Noctify 1.0.0? Spotify должен быть полностью закрыт.", 4) != 6 {
			return nil
		}
	}
	spice, e := ensureSpice(mode)
	if e != nil {
		return e
	}
	if e = os.MkdirAll(root, 0755); e != nil {
		return e
	}
	state := filepath.Join(root, "version.txt")
	info, e := os.Stat(spotify)
	if e != nil {
		return e
	}
	version := fmt.Sprintf("1.0.0:%d:%d", info.Size(), info.ModTime().UnixNano())
	old, _ := os.ReadFile(state)
	launch := func() error {
		if e := exec.Command(spotify).Start(); e != nil {
			return e
		}
		startMiniGuard()
		return nil
	}
	if mode == "launch" && string(old) == version {
		return launch()
	}
	c := exec.Command("tasklist.exe", "/FI", "IMAGENAME eq Spotify.exe", "/NH")
	c.SysProcAttr = &syscall.SysProcAttr{HideWindow: true}
	out, e := c.Output()
	if e != nil {
		return e
	}
	if strings.Contains(strings.ToLower(string(out)), "spotify.exe") {
		if mode == "launch" {
			return launch()
		}
		return fmt.Errorf("Close Spotify completely, including its tray icon, and retry.")
	}
	if mode == "restore" {
		if e = run(spice, "restore"); e != nil {
			return e
		}
		os.Remove(state)
		dialog("Original Spotify restored.", 0)
		return nil
	}
	if mode != "install" && mode != "launch" && mode != "repair" {
		return fmt.Errorf("Unknown mode")
	}
	dest := filepath.Join(os.Getenv("APPDATA"), "spicetify", "Themes", "Noctify")
	if e = os.MkdirAll(dest, 0755); e != nil {
		return e
	}
	for _, n := range []string{"color.ini", "user.css"} {
		b, e := assets.ReadFile("theme/" + n)
		if e != nil {
			return e
		}
		if e = os.WriteFile(filepath.Join(dest, n), b, 0644); e != nil {
			return e
		}
	}
	ext := filepath.Join(os.Getenv("APPDATA"), "spicetify", "Extensions")
	if e = os.MkdirAll(ext, 0755); e != nil {
		return e
	}
	js, e := assets.ReadFile("theme/noctify.js")
	if e != nil {
		return e
	}
	mini, e := assets.ReadFile("theme/mini.js")
	if e != nil {
		return e
	}
	js = append(append(js, '\n'), mini...)
	if e = os.WriteFile(filepath.Join(ext, "noctify.js"), js, 0644); e != nil {
		return e
	}
	if e = run(spice, "config", "extensions", "noctify.js", "expose_apis", "1"); e != nil {
		return e
	}
	if e = run(spice, "config", "current_theme", "Noctify", "color_scheme", "Nocturne", "inject_css", "1", "replace_colors", "1"); e != nil {
		return e
	}
	if e = run(spice, "apply"); e != nil {
		e = run(spice, "backup", "apply")
	}
	if e != nil {
		os.Remove(state)
		r := run(spice, "restore")
		if r != nil {
			return fmt.Errorf("Apply failed: %v\nRestore also failed: %v", e, r)
		}
		if mode == "launch" {
			dialog("Theme failed; original Spotify restored.", 48)
			return exec.Command(spotify).Start()
		}
		return e
	}
	if e = os.WriteFile(state, []byte(version), 0644); e != nil {
		return e
	}
	if mode == "install" {
		self, e := os.Executable()
		if e != nil {
			return e
		}
		target := filepath.Join(root, "Noctify.exe")
		if !strings.EqualFold(self, target) {
			b, e := os.ReadFile(self)
			if e != nil {
				return e
			}
			if e = os.WriteFile(target, b, 0755); e != nil {
				return e
			}
		}
		for _, p := range []struct{ name, arg string }{{"Noctify", "launch"}, {"Noctify Repair", "repair"}, {"Noctify Restore", "restore"}} {
			script := `$s=New-Object -ComObject WScript.Shell; $l=$s.CreateShortcut((Join-Path ([Environment]::GetFolderPath('Desktop')) '` + p.name + `.lnk')); $l.TargetPath=(Join-Path $env:LOCALAPPDATA 'Noctify\Noctify.exe'); $l.Arguments='` + p.arg + `'; $l.Save()`
			if e = run("powershell.exe", "-NoProfile", "-NonInteractive", "-Command", script); e != nil {
				return e
			}
		}
	}
	return launch()
}
