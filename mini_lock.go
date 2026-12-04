package main

import (
	"os"
	"os/exec"
	"path/filepath"
	"runtime"
	"strconv"
	"strings"
	"syscall"
	"time"
	"unsafe"
)

var (
	k32          = syscall.NewLazyDLL("kernel32.dll")
	queryImage   = k32.NewProc("QueryFullProcessImageNameW")
	createMutex  = k32.NewProc("CreateMutexW")
	enumWindows  = user32.NewProc("EnumWindows")
	isVisible    = user32.NewProc("IsWindowVisible")
	isWindow     = user32.NewProc("IsWindow")
	showWindow   = user32.NewProc("ShowWindow")
	getCursor    = user32.NewProc("GetCursorPos")
	getTitle     = user32.NewProc("GetWindowTextW")
	getPID       = user32.NewProc("GetWindowThreadProcessId")
	getAncestor  = user32.NewProc("GetAncestor")
	getStyle     = user32.NewProc("GetWindowLongPtrW")
	setStyle     = user32.NewProc("SetWindowLongPtrW")
	setPos       = user32.NewProc("SetWindowPos")
	getRect      = user32.NewProc("GetWindowRect")
	getClient    = user32.NewProc("GetClientRect")
	getDPI       = user32.NewProc("GetDpiForWindow")
	setDPI       = user32.NewProc("SetProcessDpiAwarenessContext")
	monitorRect  = user32.NewProc("MonitorFromRect")
	monitorInfo  = user32.NewProc("GetMonitorInfoW")
	setHook      = user32.NewProc("SetWinEventHook")
	unhook       = user32.NewProc("UnhookWinEvent")
	getMessage   = user32.NewProc("GetMessageW")
	setTimer     = user32.NewProc("SetTimer")
	killTimer    = user32.NewProc("KillTimer")
	setRegion    = user32.NewProc("SetWindowRgn")
	gdi          = syscall.NewLazyDLL("gdi32.dll")
	roundRegion  = gdi.NewProc("CreateRoundRectRgn")
	deleteRegion = gdi.NewProc("DeleteObject")
)

const (
	sizingBits   = 0x00040000 | 0x00010000
	eventMoveEnd = 0x000B
	eventShow    = 0x8002
	eventName    = 0x800C
	eventDestroy = 0x8001
	frameFlags   = 0x0001 | 0x0002 | 0x0004 | 0x0010 | 0x0020
	posFlags     = 0x0004 | 0x0010 // keep z order, do not steal focus
)

var styleIndex = ^uintptr(15)

type miniRect struct{ Left, Top, Right, Bottom int32 }
type miniMonitor struct {
	Size          uint32
	Monitor, Work miniRect
	Flags         uint32
}
type miniMessage struct {
	Hwnd           uintptr
	Message        uint32
	WParam, LParam uintptr
	Time           uint32
	X, Y           int32
	Private        uint32
}
type miniCommand struct {
	placement, action    string
	w, h, dx, dy, serial int
}
type miniState struct {
	cmd       miniCommand
	drag      miniRect
	dragging  bool
	hidden    bool
	idleSince time.Time
}

func startMiniGuard() {
	self, e := os.Executable()
	if e != nil {
		return
	}
	dir := filepath.Join(os.Getenv("LOCALAPPDATA"), "Noctify")
	guard := filepath.Join(dir, "NoctifyMiniGuard_1.0.0.exe")
	if _, err := os.Stat(guard); os.IsNotExist(err) {
		b, err := os.ReadFile(self)
		if err != nil {
			return
		}
		if err = os.WriteFile(guard, b, 0755); err != nil {
			return
		}
	} else if err != nil {
		return
	}
	c := exec.Command(guard, "mini-lock")
	c.SysProcAttr = &syscall.SysProcAttr{HideWindow: true}
	if c.Start() == nil {
		_ = c.Process.Release()
	}
}
func parseMiniTitle(title string) (miniCommand, bool) {
	var c miniCommand
	start := strings.Index(title, "Noctify Mini | NF100 | ")
	if start < 0 {
		return c, false
	}
	p := strings.Split(title[start:], " | ")
	if len(p) != 9 || p[0] != "Noctify Mini" || p[1] != "NF100" {
		return c, false
	}
	c.placement = p[2]
	c.action = p[5]
	if c.placement != "floating" && c.placement != "island" {
		return c, false
	}
	if c.action != "size" && c.action != "begin" && c.action != "drag" && c.action != "end" {
		return c, false
	}
	var e error
	for _, v := range []struct {
		i int
		n *int
	}{{3, &c.w}, {4, &c.h}, {6, &c.dx}, {7, &c.dy}, {8, &c.serial}} {
		part := p[v.i]
		if v.i == 8 {
			fields := strings.Fields(part)
			if len(fields) == 0 {
				return c, false
			}
			part = fields[0]
		}
		*v.n, e = strconv.Atoi(part)
		if e != nil {
			return c, false
		}
	}
	if c.w < 240 || c.w > 400 || c.h < 48 || c.h > 340 || c.dx < -20000 || c.dx > 20000 || c.dy < -20000 || c.dy > 20000 || c.serial < 1 {
		return c, false
	}
	return c, true
}
func titleCommand(hwnd uintptr) (miniCommand, bool) {
	var c miniCommand
	if hwnd == 0 {
		return c, false
	}
	var title [512]uint16
	n, _, _ := getTitle.Call(hwnd, uintptr(unsafe.Pointer(&title[0])), uintptr(len(title)))
	if n == 0 {
		return c, false
	}
	return parseMiniTitle(syscall.UTF16ToString(title[:]))
}
func spotifyWindow(hwnd uintptr) bool {
	if hwnd == 0 {
		return false
	}
	root, _, _ := getAncestor.Call(hwnd, 2)
	if root != hwnd {
		return false
	}
	var pid uint32
	getPID.Call(hwnd, uintptr(unsafe.Pointer(&pid)))
	if pid == 0 {
		return false
	}
	proc, e := syscall.OpenProcess(0x1000, false, pid)
	if e != nil {
		return false
	}
	defer syscall.CloseHandle(proc)
	var path [32768]uint16
	length := uint32(len(path))
	good, _, _ := queryImage.Call(uintptr(proc), 0, uintptr(unsafe.Pointer(&path[0])), uintptr(unsafe.Pointer(&length)))
	if good == 0 {
		return false
	}
	actual := syscall.UTF16ToString(path[:])
	return strings.EqualFold(actual, filepath.Join(os.Getenv("APPDATA"), "Spotify", "Spotify.exe")) || strings.EqualFold(actual, filepath.Join(os.Getenv("LOCALAPPDATA"), "Spotify", "Spotify.exe"))
}
func miniCandidate(hwnd uintptr) bool {
	visible, _, _ := isVisible.Call(hwnd)
	if visible == 0 {
		return false
	}
	ex, _, _ := getStyle.Call(hwnd, ^uintptr(19))
	if ex&8 == 0 {
		return false
	} // always-on-top PiP, never the normal Spotify window
	r, ok := rectOf(hwnd)
	if !ok {
		return false
	}
	dpi := dpiOf(hwnd)
	w, h := (r.Right-r.Left)*96/dpi, (r.Bottom-r.Top)*96/dpi
	return w >= 180 && w <= 650 && h >= 35 && h <= 550 && spotifyWindow(hwnd)
}
func readMini(hwnd uintptr) (miniCommand, bool) {
	c, ok := titleCommand(hwnd)
	return c, ok && miniCandidate(hwnd)
}
func rectOf(hwnd uintptr) (miniRect, bool) {
	var r miniRect
	ok, _, _ := getRect.Call(hwnd, uintptr(unsafe.Pointer(&r)))
	return r, ok != 0
}
func dpiOf(hwnd uintptr) int32 {
	if getDPI.Find() == nil {
		v, _, _ := getDPI.Call(hwnd)
		if v >= 96 && v <= 480 {
			return int32(v)
		}
	}
	return 96
}
func workOf(r miniRect) (miniRect, bool) {
	h, _, _ := monitorRect.Call(uintptr(unsafe.Pointer(&r)), 2)
	if h == 0 {
		return r, false
	}
	m := miniMonitor{Size: uint32(unsafe.Sizeof(miniMonitor{}))}
	ok, _, _ := monitorInfo.Call(h, uintptr(unsafe.Pointer(&m)))
	return m.Work, ok != 0
}
func clamp(v, lo, hi int32) int32 {
	if hi < lo {
		return lo
	}
	if v < lo {
		return lo
	}
	if v > hi {
		return hi
	}
	return v
}
func lockFrame(hwnd uintptr) {
	style, _, _ := getStyle.Call(hwnd, styleIndex)
	if style&sizingBits != 0 {
		setStyle.Call(hwnd, styleIndex, style&^sizingBits)
		setPos.Call(hwnd, 0, 0, 0, 0, 0, frameFlags)
	}
}
func targetMini(hwnd uintptr, c miniCommand) (miniRect, bool) {
	lockFrame(hwnd)
	r, ok := rectOf(hwnd)
	if !ok {
		return miniRect{}, false
	}
	var client miniRect
	if n, _, _ := getClient.Call(hwnd, uintptr(unsafe.Pointer(&client))); n == 0 {
		return miniRect{}, false
	}
	dpi := dpiOf(hwnd)
	w := int32(c.w)*dpi/96 + (r.Right - r.Left) - (client.Right - client.Left)
	h := int32(c.h)*dpi/96 + (r.Bottom - r.Top) - (client.Bottom - client.Top)
	if w < 1 || h < 1 {
		return miniRect{}, false
	}
	x, y := r.Left, r.Top
	if area, ok := workOf(r); ok {
		if c.placement == "island" {
			x = area.Left + (area.Right-area.Left-w)/2
			y = area.Top
		}
		x = clamp(x, area.Left, area.Right-w)
		y = clamp(y, area.Top, area.Bottom-h)
	}
	return miniRect{x, y, x + w, y + h}, true
}

// Restrict the native visible region without resizing the Chromium viewport.
// The activation zone is still calculated from the full window rectangle.
func maskMini(hwnd uintptr, r miniRect, fraction float64) {
	if fraction < .02 {
		fraction = .02
	}
	if fraction > 1 {
		fraction = 1
	}
	w, h := r.Right-r.Left, r.Bottom-r.Top
	if w <= 0 || h <= 0 {
		return
	}
	mw := int32(float64(w) * (.32 + .68*fraction))
	mh := int32(float64(h) * fraction)
	if mh < 1 {
		mh = 1
	}
	if mw < 1 {
		mw = 1
	}
	x := (w - mw) / 2
	diameter := int32(52) * dpiOf(hwnd) / 96
	if diameter > mh {
		diameter = mh
	}
	if diameter > mw {
		diameter = mw
	}
	region, _, _ := roundRegion.Call(uintptr(x), 0, uintptr(x+mw+1), uintptr(mh+1), uintptr(diameter), uintptr(diameter))
	if region != 0 {
		if ok, _, _ := setRegion.Call(hwnd, region, 1); ok == 0 {
			deleteRegion.Call(region)
		}
	}
}
func paintMini(hwnd uintptr, r miniRect, island bool) {
	w, h := r.Right-r.Left, r.Bottom-r.Top
	if w <= 0 || h <= 0 {
		return
	}
	if island {
		setPos.Call(hwnd, ^uintptr(0), uintptr(r.Left), uintptr(r.Top), uintptr(w), uintptr(h), 0x0010)
		maskMini(hwnd, r, 1)
	} else {
		setPos.Call(hwnd, 0, uintptr(r.Left), uintptr(r.Top), uintptr(w), uintptr(h), posFlags)
	}
}
func fitMini(hwnd uintptr, c miniCommand) {
	if r, ok := targetMini(hwnd, c); ok {
		paintMini(hwnd, r, c.placement == "island")
	}
}

type miniVeil struct {
	from, to float64
	start    time.Time
	duration float64
}

func veilFraction(v miniVeil, now time.Time) float64 {
	t := now.Sub(v.start).Seconds() / v.duration
	if t <= 0 {
		return v.from
	}
	if t >= 1 {
		return v.to
	}
	t = t * t * (3 - 2*t)
	return v.from + (v.to-v.from)*t
}

type miniAnimation struct {
	from, to miniRect
	start    time.Time
	duration float64
	island   bool
}

func blendRect(a, b miniRect, t float64) miniRect {
	f := func(x, y int32) int32 { return x + int32(float64(y-x)*t) }
	return miniRect{f(a.Left, b.Left), f(a.Top, b.Top), f(a.Right, b.Right), f(a.Bottom, b.Bottom)}
}
func dragTarget(hwnd uintptr, c miniCommand, start miniRect) (miniRect, bool) {
	r, ok := rectOf(hwnd)
	if !ok {
		return miniRect{}, false
	}
	dpi := dpiOf(hwnd)
	w, h := r.Right-r.Left, r.Bottom-r.Top
	x, y := start.Left+int32(c.dx)*dpi/96, start.Top+int32(c.dy)*dpi/96
	if area, ok := workOf(miniRect{x, y, x + w, y + h}); ok {
		x = clamp(x, area.Left, area.Right-w)
		y = clamp(y, area.Top, area.Bottom-h)
	}
	return miniRect{x, y, x + w, y + h}, true
}
func spotifyRunning() bool {
	snap, e := syscall.CreateToolhelp32Snapshot(2, 0)
	if e != nil {
		return true
	}
	defer syscall.CloseHandle(snap)
	var p syscall.ProcessEntry32
	p.Size = uint32(unsafe.Sizeof(p))
	if syscall.Process32First(snap, &p) != nil {
		return true
	}
	for {
		if strings.EqualFold(syscall.UTF16ToString(p.ExeFile[:]), "Spotify.exe") {
			return true
		}
		if syscall.Process32Next(snap, &p) != nil {
			return false
		}
	}
}
func miniGuard() {
	runtime.LockOSThread()
	defer runtime.UnlockOSThread()
	if setDPI.Find() == nil {
		setDPI.Call(^uintptr(3))
	} // per-monitor aware v2
	name, _ := syscall.UTF16PtrFromString("Local\\NoctifyMiniSizeGuard_v100")
	mutex, _, last := createMutex.Call(0, 0, uintptr(unsafe.Pointer(name)))
	if mutex == 0 {
		return
	}
	defer syscall.CloseHandle(syscall.Handle(mutex))
	if last == syscall.Errno(183) {
		return
	}
	states := make(map[uintptr]*miniState)
	animations := make(map[uintptr]miniAnimation)
	veils := make(map[uintptr]miniVeil)
	var animTimer, hoverTimer uintptr
	defer func() {
		if hoverTimer != 0 {
			killTimer.Call(0, hoverTimer)
		}
	}()
	updateHoverTimer := func() {
		active := false
		for _, st := range states {
			if st.cmd.placement == "island" {
				active = true
				break
			}
		}
		if active && hoverTimer == 0 {
			hoverTimer, _, _ = setTimer.Call(0, 0, 65, 0)
		}
		if !active && hoverTimer != 0 {
			killTimer.Call(0, hoverTimer)
			hoverTimer = 0
		}
	}
	stopAnimation := func(hwnd uintptr) {
		delete(animations, hwnd)
		if len(animations) == 0 && len(veils) == 0 && animTimer != 0 {
			killTimer.Call(0, animTimer)
			animTimer = 0
		}
	}
	animate := func(hwnd uintptr, c miniCommand) {
		from, ok := rectOf(hwnd)
		if !ok {
			return
		}
		to, ok := targetMini(hwnd, c)
		if !ok {
			return
		}
		if from == to {
			stopAnimation(hwnd)
			paintMini(hwnd, to, true)
			return
		}
		duration := .74
		if c.h <= 60 {
			duration = .62
		}
		animations[hwnd] = miniAnimation{from, to, time.Now(), duration, true}
		if animTimer == 0 {
			animTimer, _, _ = setTimer.Call(0, 0, 10, 0)
		}
		if animTimer == 0 {
			delete(animations, hwnd)
			paintMini(hwnd, to, true)
		}
	}
	startVeil := func(hwnd uintptr, reveal bool) {
		from, to := 1.0, 0.0
		if reveal {
			from, to = .02, 1
		}
		if old, ok := veils[hwnd]; ok {
			from = veilFraction(old, time.Now())
		}
		veils[hwnd] = miniVeil{from, to, time.Now(), .34}
		if animTimer == 0 {
			animTimer, _, _ = setTimer.Call(0, 0, 10, 0)
		}
		if animTimer == 0 {
			delete(veils, hwnd)
			if r, ok := rectOf(hwnd); ok {
				maskMini(hwnd, r, to)
			}
			if !reveal {
				if st := states[hwnd]; st != nil {
					st.hidden = true
				}
				showWindow.Call(hwnd, 0)
			}
		}
	}
	followDrag := func(hwnd uintptr, target miniRect, released bool) {
		from, ok := rectOf(hwnd)
		if !ok {
			return
		}
		if from == target {
			stopAnimation(hwnd)
			return
		}
		duration := .045
		if released {
			duration = .14
		}
		animations[hwnd] = miniAnimation{from, target, time.Now(), duration, false}
		if animTimer == 0 {
			animTimer, _, _ = setTimer.Call(0, 0, 10, 0)
		}
		if animTimer == 0 {
			delete(animations, hwnd)
			paintMini(hwnd, target, false)
		}
	}
	defer func() {
		if animTimer != 0 {
			killTimer.Call(0, animTimer)
		}
	}()

	apply := func(hwnd uintptr, c miniCommand) {
		s := states[hwnd]
		if s == nil {
			s = &miniState{}
			states[hwnd] = s
		}
		if s.cmd.serial >= c.serial {
			if s.hidden {
				return
			}
			if s.cmd.serial == c.serial && c.placement == "island" && c.action == "size" {
				if _, busy := animations[hwnd]; !busy {
					if want, ok := targetMini(hwnd, c); ok {
						if got, ok := rectOf(hwnd); ok && got != want {
							paintMini(hwnd, want, true)
						}
					}
				}
			}
			return
		}
		previous := s.cmd
		if _, ok := veils[hwnd]; ok {
			delete(veils, hwnd)
			if r, ok := rectOf(hwnd); ok {
				maskMini(hwnd, r, 1)
			}
		}
		s.cmd = c
		s.idleSince = time.Time{}
		if s.hidden && (c.placement != "island" || c.h > 60) {
			s.hidden = false
			showWindow.Call(hwnd, 4)
		}
		updateHoverTimer()
		if previous.placement == "island" && c.placement != "island" {
			stopAnimation(hwnd)
			setRegion.Call(hwnd, 0, 1)
		}
		switch c.action {
		case "size":
			s.dragging = false
			if c.placement == "island" && previous.placement == "island" {
				animate(hwnd, c)
			} else {
				stopAnimation(hwnd)
				fitMini(hwnd, c)
			}
		case "begin":
			stopAnimation(hwnd)
			s.drag, s.dragging = rectOf(hwnd)
		case "drag", "end":
			if !s.dragging {
				s.drag, s.dragging = rectOf(hwnd)
			}
			if s.dragging {
				if target, ok := dragTarget(hwnd, c, s.drag); ok {
					followDrag(hwnd, target, c.action == "end")
				}
			}
			if c.action == "end" {
				s.dragging = false
			}
		}
	}
	// Enumerate only for a marked Spotify session. A marker may be exposed on
	// the PiP itself or on its opener. Never touch a non-PiP or ambiguous window.
	var marked []struct {
		hwnd uintptr
		cmd  miniCommand
	}
	var candidates []uintptr
	enumCallback := syscall.NewCallback(func(hwnd, lparam uintptr) uintptr {
		if c, ok := titleCommand(hwnd); ok && spotifyWindow(hwnd) {
			marked = append(marked, struct {
				hwnd uintptr
				cmd  miniCommand
			}{hwnd, c})
		}
		if miniCandidate(hwnd) {
			candidates = append(candidates, hwnd)
		}
		return 1
	})
	scan := func() {
		marked = marked[:0]
		candidates = candidates[:0]
		enumWindows.Call(enumCallback, 0)
		if len(marked) == 0 {
			// A hidden island is not a new candidate. Release it if its opener marker is gone.
			for h, st := range states {
				if st.hidden {
					if alive, _, _ := isWindow.Call(h); alive != 0 {
						setRegion.Call(h, 0, 1)
						showWindow.Call(h, 4)
					}
					delete(states, h)
				}
			}
			updateHoverTimer()
			return
		}
		latest := marked[0]
		for _, m := range marked[1:] {
			if m.cmd.serial > latest.cmd.serial {
				latest = m
			}
		}
		for _, h := range candidates {
			if h == latest.hwnd {
				apply(h, latest.cmd)
				return
			}
		}
		// Hidden islands remain associated with the existing, validated HWND.
		for h, st := range states {
			if st.hidden && st.cmd.placement == "island" {
				if alive, _, _ := isWindow.Call(h); alive != 0 {
					apply(h, latest.cmd)
					return
				}
				delete(states, h)
			}
		}
		// If the opener holds the marker, use only a single eligible secondary window.
		if len(candidates) == 1 {
			apply(candidates[0], latest.cmd)
		}
	}
	callback := syscall.NewCallback(func(hook, event, hwnd, obj, child, thread, ms uintptr) uintptr {
		if obj != 0 || child != 0 {
			return 0
		}
		switch event {
		case eventDestroy:
			delete(veils, hwnd)
			stopAnimation(hwnd)
			delete(states, hwnd)
			updateHoverTimer()
		case eventShow, eventName:
			if c, ok := readMini(hwnd); ok {
				apply(hwnd, c)
			} else if _, ok := titleCommand(hwnd); ok {
				scan()
			} else if miniCandidate(hwnd) {
				scan()
			}
		case eventMoveEnd:
			if st := states[hwnd]; st != nil && miniCandidate(hwnd) {
				if _, busy := animations[hwnd]; !busy && !st.dragging {
					fitMini(hwnd, st.cmd)
				}
			}
		}
		return 0
	})
	for _, ev := range []uintptr{eventShow, eventName, eventDestroy, eventMoveEnd} {
		h, _, _ := setHook.Call(ev, ev, 0, callback, 0, 0, 0)
		if h != 0 {
			defer unhook.Call(h)
		}
	}
	scan()
	timer, _, _ := setTimer.Call(0, 0, 750, 0)
	if timer == 0 {
		return
	}
	defer killTimer.Call(0, timer)
	misses := 0
	lastProcessCheck := time.Now()
	for {
		var m miniMessage
		ret, _, _ := getMessage.Call(uintptr(unsafe.Pointer(&m)), 0, 0, 0)
		if int32(ret) <= 0 {
			return
		}
		if m.Message == 0x0113 && animTimer != 0 && m.WParam == animTimer {
			now := time.Now()
			for hwnd, a := range animations {
				t := now.Sub(a.start).Seconds() / a.duration
				if t >= 1 {
					paintMini(hwnd, a.to, a.island)
					stopAnimation(hwnd)
					continue
				}
				ease := t * t * t * (t*(t*6-15) + 10)
				if !a.island {
					ease = 1 - (1-t)*(1-t)*(1-t)
				}
				paintMini(hwnd, blendRect(a.from, a.to, ease), a.island)
			}
			for hwnd, v := range veils {
				if r, ok := rectOf(hwnd); ok {
					maskMini(hwnd, r, veilFraction(v, now))
				}
				if now.Sub(v.start).Seconds() >= v.duration {
					delete(veils, hwnd)
					if v.to == 0 {
						if st := states[hwnd]; st != nil {
							st.hidden = true
							st.idleSince = time.Time{}
						}
						showWindow.Call(hwnd, 0)
					}
				}
			}
			if len(veils) == 0 && len(animations) == 0 && animTimer != 0 {
				killTimer.Call(0, animTimer)
				animTimer = 0
			}
			continue
		}
		if m.Message == 0x0113 && hoverTimer != 0 && m.WParam == hoverTimer {
			now := time.Now()
			var pt struct{ X, Y int32 }
			if ok, _, _ := getCursor.Call(uintptr(unsafe.Pointer(&pt))); ok != 0 {
				for hwnd, st := range states {
					if st.cmd.placement != "island" {
						continue
					}
					if alive, _, _ := isWindow.Call(hwnd); alive == 0 {
						delete(states, hwnd)
						continue
					}
					if st.cmd.h > 60 {
						st.idleSince = time.Time{}
						continue
					}
					if _, busy := animations[hwnd]; busy {
						st.idleSince = time.Time{}
						continue
					}
					r, ok := rectOf(hwnd)
					if !ok {
						continue
					}
					area, ok := workOf(r)
					if !ok {
						continue
					}
					dpi := dpiOf(hwnd)
					padding := int32(9) * dpi / 96
					inside := pt.X >= r.Left-padding && pt.X < r.Right+padding && pt.Y >= area.Top && pt.Y < r.Bottom+padding
					if st.hidden {
						// Only the top-centre activation strip wakes the island.
						center := area.Left + (area.Right-area.Left)/2
						half := int32(137) * dpi / 96
						if pt.X >= center-half && pt.X <= center+half && pt.Y >= area.Top && pt.Y < area.Top+int32(48)*dpi/96 {
							st.hidden = false
							st.idleSince = time.Time{}
							fitMini(hwnd, st.cmd)
							if r, ok := rectOf(hwnd); ok {
								maskMini(hwnd, r, .02)
							}
							showWindow.Call(hwnd, 4)
							startVeil(hwnd, true)
						}
					} else if inside {
						if v, ok := veils[hwnd]; ok && v.to == 0 {
							startVeil(hwnd, true)
						}
						st.idleSince = time.Time{}
					} else if st.idleSince.IsZero() {
						st.idleSince = now
					} else if now.Sub(st.idleSince) >= 1350*time.Millisecond {
						if _, busy := veils[hwnd]; !busy {
							startVeil(hwnd, false)
						}
						st.idleSince = time.Time{}
					}
				}
			}
			updateHoverTimer()
			continue
		}
		if m.Message == 0x0113 && m.WParam == timer {
			scan()
			if time.Since(lastProcessCheck) < 10*time.Second {
				continue
			}
			lastProcessCheck = time.Now()
			if spotifyRunning() {
				misses = 0
			} else {
				misses++
				if misses >= 2 {
					return
				}
			}
		}
	}
}
