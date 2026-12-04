package main

import (
	"fmt"
	"os"
	"os/exec"
	"path/filepath"
	"syscall"
)

var isUserAnAdmin = syscall.NewLazyDLL("shell32.dll").NewProc("IsUserAnAdmin")

func ensureNormalUser() (bool, error) {
	admin, _, _ := isUserAnAdmin.Call()
	if admin == 0 {
		return false, nil
	}
	if handled, e := offerUAC(); handled || e != nil {
		return handled, e
	}
	mode := "install"
	if len(os.Args) > 1 {
		mode = os.Args[1]
	}
	switch mode {
	case "install", "launch", "repair", "restore":
	default:
		return true, fmt.Errorf("Неизвестный режим запуска")
	}
	if len(os.Args) > 2 && os.Args[2] == "--shell-relaunch" {
		return true, fmt.Errorf("Windows снова запустила Noctify с правами администратора.\n\nВероятно, Проводник также запущен с повышенными правами или отключён UAC.\nNoctify не будет изменять Spotify с такими правами.\n\nВключите UAC, если он отключён, и перезагрузите компьютер. Затем запустите Noctify обычным двойным щелчком.")
	}
	self, e := os.Executable()
	if e != nil {
		return true, e
	}
	if dialog("Noctify запущен с правами администратора.\n\nДля безопасной установки Spicetify нужен обычный пользовательский режим. Перезапустить Noctify через Проводник?", 4|48) != 6 {
		return true, nil
	}
	script := `$ErrorActionPreference='Stop'; $shell=New-Object -ComObject Shell.Application; $desktop=$shell.Windows().FindWindowSW(0,0,8,0,1); if ($null -eq $desktop) {throw 'Desktop shell not found'}; $desktop.Document.Application.ShellExecute($env:NOCTIFY_RELAUNCH_EXE,$env:NOCTIFY_RELAUNCH_ARGS,'','open',1)`
	ps := filepath.Join(os.Getenv("SystemRoot"), "System32", "WindowsPowerShell", "v1.0", "powershell.exe")
	c := exec.Command(ps, "-NoProfile", "-NonInteractive", "-Command", script)
	c.SysProcAttr = &syscall.SysProcAttr{HideWindow: true}
	c.Env = append(os.Environ(), "NOCTIFY_RELAUNCH_EXE="+self, "NOCTIFY_RELAUNCH_ARGS="+mode+" --shell-relaunch")
	if b, e := c.CombinedOutput(); e != nil {
		return true, fmt.Errorf("Не удалось запустить Noctify через Проводник.\nПроверьте, что Windows работает с обычными правами пользователя.\n\n%v\n%s", e, ansi.ReplaceAllString(string(b), ""))
	}
	return true, nil
}
