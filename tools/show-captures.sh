#!/usr/bin/env bash
# Écrit les captures d'écran, réduites, dans le journal : on peut ainsi les relire sans télécharger l'artefact.
set -euo pipefail
venv=$(mktemp -d)
python3 -m venv "$venv" && "$venv/bin/pip" -q install pillow
echo "::group::Captures réduites, en base64"
"$venv/bin/python" - "$1" <<'PY'
import base64, glob, io, os, sys
from PIL import Image
for path in sorted(glob.glob(os.path.join(sys.argv[1], "*.png"))):
    image = Image.open(path).convert("RGB")
    out = io.BytesIO()
    image.resize((330, image.height * 330 // image.width)).save(out, "JPEG", quality=55)
    print("IMG", os.path.basename(path), base64.b64encode(out.getvalue()).decode())
PY
echo "::endgroup::"
