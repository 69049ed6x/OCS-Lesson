"""Create release archives from one clean Git snapshot. Run with Python 3.11+."""
import hashlib
import json
import os
from pathlib import Path
import subprocess
import time
import zipfile

os.chdir(Path(__file__).resolve().parents[1])
def git(*args):
    return subprocess.check_output(["git", *args])

commit = git("rev-parse", "HEAD").decode().strip()
if git("status", "--porcelain", "--untracked-files=no"):
    raise SystemExit("Commit or restore tracked changes before packaging.")
names = git("ls-tree", "-rz", "--name-only", commit).decode().strip("\0").split("\0")
files = {name:git("show", commit + ":" + name) for name in names}
version = json.loads(files["package.json"])["version"]
prefix = f"OCS-Lesson-{version}"
stamp = time.gmtime(int(git("show", "-s", "--format=%ct", commit)))[:6]
dist = Path("dist")
dist.mkdir(exist_ok=True)
hashes = []
def archive(kind, mapping):
    target = dist / f"{prefix}-{kind}.zip"
    with zipfile.ZipFile(target, "w") as z:
        for name, source in sorted(mapping.items()):
            info = zipfile.ZipInfo(name, stamp)
            info.external_attr = 0o100644 << 16
            z.writestr(info, files[source], compress_type=zipfile.ZIP_DEFLATED, compresslevel=9)
    with zipfile.ZipFile(target) as z:
        if z.testzip() or any(z.read(n) != files[s] for n,s in mapping.items()):
            raise RuntimeError("ZIP verification failed")
    hashes.append(hashlib.sha256(target.read_bytes()).hexdigest() + "  " + target.name)
    print(target.name, len(mapping), "files")
desktop = {Path(n).name:n for n in names if n.startswith("OCS-Windows/app/")}
desktop.update({n:n for n in ("Check-Setup.ps1", "DEPLOY-Windows.txt")})
for filename, source in desktop.items():
    if filename.endswith((".exe", ".dll")):
        digest = hashlib.sha256(files[source]).hexdigest().upper()
        if f"'{filename}' = '{digest}'" not in files["Check-Setup.ps1"].decode("utf-8"):
            raise SystemExit(f"Update Check-Setup.ps1 after verifying the new {filename}.")
archive("windows-x64", desktop)
archive("userscript", {n:"OCS-DeepSeek/"+n for n in ["README.md","LICENSE","OCS-DeepSeek.user.js","font_ref_cx.bin"]})
archive("full", {prefix+"/"+n:n for n in names})
(dist/"SHA256SUMS.txt").write_text("\n".join(hashes)+"\n", encoding="ascii", newline="\n")
print("Verified archives from", commit)
