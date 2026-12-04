package main

import (
	"fmt"
	"os"
	"os/exec"
	"path/filepath"
	"strings"
	"syscall"
)

func offerUAC() (bool, error) {
	reg := filepath.Join(os.Getenv("SystemRoot"), "System32", "reg.exe")
	key := "HKLM\\SOFTWARE\\Microsoft\\Windows\\CurrentVersion\\Policies\\System"
	c := exec.Command(reg, "query", key, "/v", "EnableLUA")
	c.SysProcAttr = &syscall.SysProcAttr{HideWindow: true}
	b, e := c.Output()
	if e != nil {
		return false, nil
	}
	fields := strings.Fields(string(b))
	if len(fields) == 0 || fields[len(fields)-1] != "0x0" {
		return false, nil
	}
	if dialog("В Windows отключён UAC. Spicetify не может безопасно работать в этом режиме.\n\nРазрешить Noctify включить стандартную защиту UAC? Потребуется перезагрузка компьютера. Другие настройки не изменяются.", 4|48) != 6 {
		return true, nil
	}
	self, e := os.Executable()
	if e != nil {
		return true, e
	}
	root := filepath.Join(os.Getenv("LOCALAPPDATA"), "Noctify")
	if e = os.MkdirAll(root, 0755); e != nil {
		return true, e
	}
	target := filepath.Join(root, "NoctifyResume.exe")
	data, e := os.ReadFile(self)
	if e != nil {
		return true, e
	}
	if e = os.WriteFile(target, data, 0755); e != nil {
		return true, e
	}
	once := "HKCU\\Software\\Microsoft\\Windows\\CurrentVersion\\RunOnce"
	if e = run(reg, "add", once, "/v", "NoctifyResume", "/t", "REG_SZ", "/d", fmt.Sprintf("%q install", target), "/f"); e != nil {
		return true, e
	}
	if e = run(reg, "add", key, "/v", "EnableLUA", "/t", "REG_DWORD", "/d", "1", "/f"); e != nil {
		_ = run(reg, "delete", once, "/v", "NoctifyResume", "/f")
		return true, e
	}
	if dialog("UAC включён. Сохраните открытые документы. Перезагрузить компьютер сейчас? Noctify продолжит установку после входа в Windows.", 4|32) == 6 {
		return true, run(filepath.Join(os.Getenv("SystemRoot"), "System32", "shutdown.exe"), "/r", "/t", "0")
	}
	return true, nil
}
