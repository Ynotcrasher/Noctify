package main

import (
 "fmt"
 "os"
 "os/exec"
 "path/filepath"
)

func findSpice() string {
 if p, err := exec.LookPath("spicetify.exe"); err == nil { return p }
 local := os.Getenv("LOCALAPPDATA")
 paths := []string{filepath.Join(local,"spicetify","spicetify.exe"),filepath.Join(local,"Microsoft","WinGet","Links","spicetify.exe"),filepath.Join(os.Getenv("ProgramFiles"),"WinGet","Links","spicetify.exe")}
 for _, root := range []string{local,os.Getenv("ProgramFiles")} {
  prefix := filepath.Join(root,"Microsoft","WinGet","Packages")
  if root != local { prefix=filepath.Join(root,"WinGet","Packages") }
  for _, pattern := range []string{"Spicetify.Spicetify*\\spicetify.exe","Spicetify.Spicetify*\\*\\spicetify.exe"} {
   found,_:=filepath.Glob(filepath.Join(prefix,pattern)); paths=append(paths,found...)
  }
 }
 for _,p:=range paths {if info,e:=os.Stat(p);e==nil&&!info.IsDir(){return p}}
 return ""
}

func ensureSpice(mode string)(string,error){
 if p:=findSpice();p!=""{return p,nil}
 if mode=="restore"{return "",fmt.Errorf("Spicetify is missing; cannot restore the original client with it.")}
 if dialog("Spicetify is missing. Download and install the official package using Windows Package Manager?",4|32)!=6{return "",fmt.Errorf("Installation cancelled. Spotify was not modified.")}
 winget,err:=exec.LookPath("winget.exe")
 if err!=nil{winget=filepath.Join(os.Getenv("LOCALAPPDATA"),"Microsoft","WindowsApps","winget.exe")}
 if err=run(winget,"install","--id","Spicetify.Spicetify","--exact","--source","winget","--scope","user","--silent","--accept-source-agreements","--accept-package-agreements","--disable-interactivity");err!=nil{
  return "",fmt.Errorf("Could not install Spicetify automatically. Check App Installer and your Internet connection.\n%v",err)
 }
 if p:=findSpice();p!=""{return p,nil}
 return "",fmt.Errorf("Spicetify installation finished but its executable was not found. Restart Noctify and retry.")
}
