#!/usr/bin/env python3
"""
Patches a Clay-built Android APK to add:
  - Launcher mipmap icons (mdpi..xxxhdpi) + Android 8+ adaptive icon from assets/icon.png
  - Monotonic versionCode + clay.json versionName
  - sensorLandscape orientation lock (playroom/habitat are designed for 16:9 landscape)
  - Persistent keystore signing (v1+v2+v3) so future updates install in place with no uninstall

Uses Android SDK build-tools directly (aapt2 + zipalign + apksigner) — no apktool needed.
"""
import json
import os
import re
import shutil
import subprocess
import sys
import tempfile
import zipfile


def run(cmd, env=None):
    print("+", " ".join(cmd))
    subprocess.run(cmd, check=True, env=env)


def find_tool(bt_dir, name):
    for ext in ("", ".exe", ".bat"):
        p = os.path.join(bt_dir, name + ext)
        if os.path.exists(p):
            return p
    raise FileNotFoundError(f"Could not find {name} in {bt_dir}")


def resize_png(src, dst, size):
    os.makedirs(os.path.dirname(dst), exist_ok=True)
    if sys.platform == "darwin":
        run(["sips", "-z", str(size), str(size), src, "--out", dst])
    elif sys.platform == "win32":
        ps = (
            "Add-Type -AssemblyName System.Drawing; "
            f"$s=[Drawing.Image]::FromFile('{src}'); "
            f"$b=New-Object Drawing.Bitmap({size},{size}); "
            "$g=[Drawing.Graphics]::FromImage($b); "
            "$g.InterpolationMode=[Drawing.Drawing2D.InterpolationMode]::HighQualityBicubic; "
            f"$g.DrawImage($s,0,0,{size},{size}); "
            "$g.Dispose(); $s.Dispose(); "
            f"$b.Save('{dst}',[Drawing.Imaging.ImageFormat]::Png); $b.Dispose()"
        )
        subprocess.run(["pwsh", "-NoProfile", "-Command", ps], check=True)
    else:
        from PIL import Image
        Image.open(src).resize((size, size), Image.LANCZOS).save(dst)


CONFIG_FLAGS = [
    (0x0001, "mcc"),
    (0x0002, "mnc"),
    (0x0004, "locale"),
    (0x0008, "touchscreen"),
    (0x0010, "keyboard"),
    (0x0020, "keyboardHidden"),
    (0x0040, "navigation"),
    (0x0080, "orientation"),
    (0x0100, "screenLayout"),
    (0x0200, "uiMode"),
    (0x0400, "screenSize"),
    (0x0800, "smallestScreenSize"),
    (0x1000, "density"),
    (0x2000, "layoutDirection"),
    (0x4000, "colorMode"),
]


def decode_config_changes(raw):
    if not raw:
        return "density|screenSize|orientation|keyboardHidden"
    val = int(raw, 16) if raw.startswith(("0x", "0X")) else int(raw)
    names = [name for bit, name in CONFIG_FLAGS if val & bit]
    return "|".join(names) if names else "density|screenSize|orientation|keyboardHidden"


def parse_manifest_meta(aapt2, apk_path):
    """Extracts activity class, configChanges, minSdk, targetSdk from Clay's binary manifest."""
    out = subprocess.check_output([aapt2, "dump", "xmltree", apk_path, "--file", "AndroidManifest.xml"], text=True)
    act = re.search(r'E: activity .*?android:name\(0x[0-9a-f]+\)="([^"]+)"', out, re.S)
    cfg = re.search(r'android:configChanges\(0x[0-9a-f]+\)=(0x[0-9a-f]+|\d+)', out)
    min_sdk = re.search(r'android:minSdkVersion\(0x[0-9a-f]+\)=(\d+)', out)
    tgt_sdk = re.search(r'android:targetSdkVersion\(0x[0-9a-f]+\)=(\d+)', out)
    lib_nm = re.search(r'android:value\(0x[0-9a-f]+\)="([^"]+)"', out)
    return {
        "activity": act.group(1) if act else "org.clayengine.mobilecheck.ClayActivity",
        "configChanges": decode_config_changes(cfg.group(1) if cfg else ""),
        "minSdk": min_sdk.group(1) if min_sdk else "26",
        "targetSdk": tgt_sdk.group(1) if tgt_sdk else "35",
        "libName": lib_nm.group(1) if lib_nm else "main",
    }


def main():
    if len(sys.argv) < 2:
        print("Usage: patch-apk.py <raw-apk-path>")
        sys.exit(2)

    raw_apk = os.path.abspath(sys.argv[1])
    out_apk = os.path.abspath(os.environ.get("OUT_APK", raw_apk))
    sdk = os.environ.get("ANDROID_HOME") or os.environ.get("ANDROID_SDK_ROOT")
    if not sdk:
        raise RuntimeError("ANDROID_HOME / ANDROID_SDK_ROOT is not set")

    bt_root = os.path.join(sdk, "build-tools")
    bt_versions = sorted(os.listdir(bt_root), reverse=True)
    bt_dir = os.path.join(bt_root, os.environ.get("BUILD_TOOLS_VERSION", bt_versions[0]))
    android_jar = os.path.join(sdk, "platforms", "android-36", "android.jar")
    if not os.path.exists(android_jar):
        raise FileNotFoundError(f"Missing {android_jar}")

    aapt2 = find_tool(bt_dir, "aapt2")
    zipalign = find_tool(bt_dir, "zipalign")
    apksigner = find_tool(bt_dir, "apksigner")

    with open("clay.json", "r", encoding="utf-8") as f:
        cfg = json.load(f)
    pkg = cfg["bundleId"]
    title = cfg.get("title", "Dino Builder")
    vname = cfg["version"]
    vcode = str(max(2, int(os.environ.get("VERSION_CODE", "2"))))
    icon_src = os.path.abspath(cfg.get("icon", "assets/icon.png"))

    meta = parse_manifest_meta(aapt2, raw_apk)
    print(f"Patching {pkg} v{vname} (code {vcode}) activity={meta['activity']}")

    work = tempfile.mkdtemp(prefix="dino-apk-")
    try:
        res_dir = os.path.join(work, "res")
        has_icon = os.path.exists(icon_src)
        if has_icon:
            for dens, sz in [("mdpi", 48), ("hdpi", 72), ("xhdpi", 96), ("xxhdpi", 144), ("xxxhdpi", 192)]:
                resize_png(icon_src, os.path.join(res_dir, f"mipmap-{dens}", "ic_launcher.png"), sz)
                resize_png(icon_src, os.path.join(res_dir, f"mipmap-{dens}", "ic_launcher_round.png"), sz)
            resize_png(icon_src, os.path.join(res_dir, "mipmap-xxxhdpi", "ic_launcher_foreground.png"), 432)

            os.makedirs(os.path.join(res_dir, "values"), exist_ok=True)
            with open(os.path.join(res_dir, "values", "ic_launcher_background.xml"), "w", encoding="utf-8") as f:
                f.write('<?xml version="1.0" encoding="utf-8"?>\n<resources>\n    <color name="ic_launcher_background">#57c4ed</color>\n</resources>\n')

            anydpi = os.path.join(res_dir, "mipmap-anydpi-v26")
            os.makedirs(anydpi, exist_ok=True)
            adaptive_xml = (
                '<?xml version="1.0" encoding="utf-8"?>\n'
                '<adaptive-icon xmlns:android="http://schemas.android.com/apk/res/android">\n'
                '    <background android:drawable="@color/ic_launcher_background"/>\n'
                '    <foreground android:drawable="@mipmap/ic_launcher_foreground"/>\n'
                '</adaptive-icon>\n'
            )
            with open(os.path.join(anydpi, "ic_launcher.xml"), "w", encoding="utf-8") as f:
                f.write(adaptive_xml)
            with open(os.path.join(anydpi, "ic_launcher_round.xml"), "w", encoding="utf-8") as f:
                f.write(adaptive_xml)

        icon_attrs = ' android:icon="@mipmap/ic_launcher" android:roundIcon="@mipmap/ic_launcher_round"' if has_icon else ""
        manifest_xml = (
            '<?xml version="1.0" encoding="utf-8"?>\n'
            f'<manifest xmlns:android="http://schemas.android.com/apk/res/android"\n'
            f'    package="{pkg}"\n'
            f'    android:versionCode="{vcode}"\n'
            f'    android:versionName="{vname}">\n'
            f'    <uses-sdk android:minSdkVersion="{meta["minSdk"]}" android:targetSdkVersion="{meta["targetSdk"]}" />\n'
            '    <uses-permission android:name="android.permission.INTERNET" />\n'
            '    <uses-feature android:glEsVersion="0x00030000" android:required="true" />\n'
            f'    <application android:label="{title}"{icon_attrs} android:hasCode="true" android:extractNativeLibs="true">\n'
            f'        <activity android:name="{meta["activity"]}"\n'
            '            android:exported="true"\n'
            '            android:screenOrientation="sensorLandscape"\n'
            f'            android:configChanges="{meta["configChanges"]}">\n'
            f'            <meta-data android:name="android.app.lib_name" android:value="{meta["libName"]}" />\n'
            '            <intent-filter>\n'
            '                <action android:name="android.intent.action.MAIN" />\n'
            '                <category android:name="android.intent.category.LAUNCHER" />\n'
            '            </intent-filter>\n'
            '        </activity>\n'
            '    </application>\n'
            '</manifest>\n'
        )
        manifest_path = os.path.join(work, "AndroidManifest.xml")
        with open(manifest_path, "w", encoding="utf-8") as f:
            f.write(manifest_xml)

        base_apk = os.path.join(work, "base.apk")
        link_cmd = [aapt2, "link", "-o", base_apk, "-I", android_jar, "--manifest", manifest_path, "--auto-add-overlay"]
        if has_icon:
            res_zip = os.path.join(work, "res.zip")
            run([aapt2, "compile", "--dir", res_dir, "-o", res_zip])
            link_cmd.append(res_zip)
        run(link_cmd)

        # Merge compiled manifest/res/resources.arsc with Clay's untouched dex, native libs & assets.
        merged_apk = os.path.join(work, "merged.apk")
        with zipfile.ZipFile(merged_apk, "w") as out_z:
            with zipfile.ZipFile(base_apk, "r") as base_z:
                for info in base_z.infolist():
                    out_z.writestr(info, base_z.read(info.filename))
            with zipfile.ZipFile(raw_apk, "r") as src_z:
                for info in src_z.infolist():
                    nm = info.filename
                    if nm in ("AndroidManifest.xml", "resources.arsc") or nm.startswith("META-INF/") or nm.startswith("res/"):
                        continue
                    out_z.writestr(info, src_z.read(nm))

        aligned_apk = os.path.join(work, "aligned.apk")
        run([zipalign, "-p", "-f", "4", merged_apk, aligned_apk])

        ks_path = os.environ["KS_PATH"]
        ks_alias = os.environ["ANDROID_KEY_ALIAS"]
        signed_apk = os.path.join(work, "signed.apk")
        run([
            apksigner, "sign",
            "--ks", ks_path,
            "--ks-key-alias", ks_alias,
            "--ks-pass", "env:KS_PASS",
            "--key-pass", "env:KEY_PASS",
            "--v1-signing-enabled", "true",
            "--v2-signing-enabled", "true",
            "--v3-signing-enabled", "true",
            "--out", signed_apk,
            aligned_apk,
        ])
        run([apksigner, "verify", "--print-certs", signed_apk])
        badging = subprocess.check_output([aapt2, "dump", "badging", signed_apk], text=True)
        for line in badging.splitlines():
            if line.startswith(("package:", "application:", "application-icon")):
                print(line)
        shutil.copy2(signed_apk, out_apk)
        print(f"Wrote signed APK -> {out_apk} ({os.path.getsize(out_apk)} bytes)")
    finally:
        shutil.rmtree(work, ignore_errors=True)


if __name__ == "__main__":
    main()
