package main

import (
	"archive/zip"
	"fmt"
	"io"
	"net/http"
	"os"
	"os/exec"
	"path/filepath"
	"strings"
	"time"
)

const spiceURL = "https://github.com/spicetify/cli/releases/download/v2.46.7/spicetify-2.46.7-windows-x64.zip"

func findSpice() string {
	local := os.Getenv("LOCALAPPDATA")
	for _, p := range []string{filepath.Join(local, "spicetify", "spicetify.exe"), filepath.Join(local, "Microsoft", "WinGet", "Links", "spicetify.exe")} {
		if s, e := os.Stat(p); e == nil && !s.IsDir() {
			return p
		}
	}
	if p, e := exec.LookPath("spicetify.exe"); e == nil && filepath.IsAbs(p) {
		return p
	}
	return ""
}
func ensureSpice(mode string) (string, error) {
	if p := findSpice(); p != "" {
		return p, nil
	}
	if mode == "restore" {
		return "", fmt.Errorf("Spicetify is missing; cannot restore with it.")
	}
	if dialog("Install Spicetify 2.46.7 from its official GitHub release? No WinGet required.", 4|32) != 6 {
		return "", fmt.Errorf("Installation cancelled.")
	}
	p, e := downloadSpice()
	if e != nil {
		return "", fmt.Errorf("Spicetify installation failed: %w", e)
	}
	return p, nil
}
func downloadSpice() (string, error) {
	local := os.Getenv("LOCALAPPDATA")
	if local == "" {
		return "", fmt.Errorf("LOCALAPPDATA is missing")
	}
	stage, e := os.MkdirTemp(local, "noctify-spice-")
	if e != nil {
		return "", e
	}
	defer os.RemoveAll(stage)
	client := &http.Client{Timeout: 180 * time.Second}
	resp, e := client.Get(spiceURL)
	if e != nil {
		return "", e
	}
	defer resp.Body.Close()
	if resp.StatusCode != 200 {
		return "", fmt.Errorf("GitHub HTTP %d", resp.StatusCode)
	}
	archive := filepath.Join(stage, "release.zip")
	f, e := os.Create(archive)
	if e != nil {
		return "", e
	}
	n, e := io.Copy(f, io.LimitReader(resp.Body, 128<<20))
	ce := f.Close()
	if e != nil {
		return "", e
	}
	if ce != nil {
		return "", ce
	}
	if n >= 128<<20 {
		return "", fmt.Errorf("Archive too large")
	}
	z, e := zip.OpenReader(archive)
	if e != nil {
		return "", e
	}
	defer z.Close()
	dst := filepath.Join(stage, "files")
	if e = os.Mkdir(dst, 0755); e != nil {
		return "", e
	}
	var total uint64
	for _, entry := range z.File {
		name := filepath.FromSlash(entry.Name)
		p := filepath.Join(dst, name)
		rel, e := filepath.Rel(dst, p)
		if e != nil || !filepath.IsLocal(name) || strings.ContainsAny(name, ":") || !filepath.IsLocal(rel) {
			return "", fmt.Errorf("Unsafe archive path")
		}
		if entry.FileInfo().IsDir() {
			if e = os.MkdirAll(p, 0755); e != nil {
				return "", e
			}
			continue
		}
		if !entry.Mode().IsRegular() {
			return "", fmt.Errorf("Unsupported archive entry")
		}
		if entry.UncompressedSize64 > 256<<20-total {
			return "", fmt.Errorf("Unpacked archive too large")
		}
		total += entry.UncompressedSize64
		if e = os.MkdirAll(filepath.Dir(p), 0755); e != nil {
			return "", e
		}
		if e = extractEntry(entry, p); e != nil {
			return "", e
		}
	}
	exe := filepath.Join(dst, "spicetify.exe")
	if e = run(exe, "--version"); e != nil {
		return "", e
	}
	target := filepath.Join(local, "spicetify")
	if _, e = os.Stat(target); !os.IsNotExist(e) {
		return "", fmt.Errorf("Existing incomplete Spicetify directory: %s. Rename it and retry.", target)
	}
	if e = os.Rename(dst, target); e != nil {
		return "", e
	}
	return filepath.Join(target, "spicetify.exe"), nil
}
func extractEntry(entry *zip.File, p string) error {
	r, e := entry.Open()
	if e != nil {
		return e
	}
	defer r.Close()
	w, e := os.OpenFile(p, os.O_CREATE|os.O_EXCL|os.O_WRONLY, 0644)
	if e != nil {
		return e
	}
	n, e := io.Copy(w, io.LimitReader(r, int64(entry.UncompressedSize64)+1))
	ce := w.Close()
	if e != nil {
		return e
	}
	if ce != nil {
		return ce
	}
	if uint64(n) != entry.UncompressedSize64 {
		return fmt.Errorf("Archive size mismatch")
	}
	return nil
}
