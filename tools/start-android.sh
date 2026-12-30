#!/usr/bin/env bash
# start-android.sh <version d'API> : démarre un téléphone simulé sur une machine GitHub. Mêmes réglages que apk.yml.
set -euo pipefail
echo 'KERNEL=="kvm", GROUP="kvm", MODE="0666", OPTIONS+="static_node=kvm"' | sudo tee /etc/udev/rules.d/99-kvm.rules
sudo udevadm control --reload-rules && sudo udevadm trigger --name-match=kvm
tools="$ANDROID_HOME/cmdline-tools"
# Les outils fournis sont trop anciens pour les images actuelles.
(yes || true) 2>/dev/null | "$tools/latest/bin/sdkmanager" --install "cmdline-tools;latest" | tail -n 2
export PATH="$tools/latest-2/bin:$ANDROID_HOME/emulator:$ANDROID_HOME/platform-tools:$PATH"
echo "$ANDROID_HOME/platform-tools" >> "$GITHUB_PATH"
image="system-images;android-$1;google_apis;x86_64"
(yes || true) 2>/dev/null | sdkmanager --install emulator platform-tools "$image" | tail -n 2
echo no | avdmanager create avd -n demo -k "$image" -d pixel_6
nohup emulator -avd demo -no-window -no-audio -no-boot-anim -no-snapshot -cores 4 -gpu swiftshader_indirect > emulator.log 2>&1 &
timeout 300 adb wait-for-device shell 'while [ "$(getprop sys.boot_completed)" != 1 ]; do sleep 2; done' || { cat emulator.log; exit 1; }
