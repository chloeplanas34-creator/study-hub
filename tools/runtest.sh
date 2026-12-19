#!/bin/bash
# usage: tools/runtest.sh [page.html[?query]] [budget_ms]  -> exécute une page de test dans Edge headless (serveur :8080 requis)
E="/c/Program Files (x86)/Microsoft/Edge/Application/msedge.exe"
P="${1:-test.html}"; PROF="/tmp/edgeprof-$$"
timeout 100 "$E" --headless=new --disable-gpu --no-first-run --user-data-dir="$(cygpath -w $PROF)" --virtual-time-budget=${2:-30000} --dump-dom "http://localhost:8080/tools/$P" 2>/dev/null > /tmp/test_out.html
# nettoyage des processus de CE profil uniquement
powershell -NoProfile -Command "Get-CimInstance Win32_Process -Filter \"Name='msedge.exe'\" | Where-Object { \$_.CommandLine -match 'edgeprof-$$' } | ForEach-Object { Stop-Process -Id \$_.ProcessId -Force -ErrorAction SilentlyContinue }" >/dev/null 2>&1
sed -n '/<pre id="out">/,/<\/pre>/{p;/<\/pre>/q}' /tmp/test_out.html | sed 's/<[^>]*>//g;s/&lt;/</g;s/&gt;/>/g;s/&amp;/\&/g'
