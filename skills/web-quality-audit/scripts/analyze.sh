#!/bin/bash
set -euo pipefail
# No temporary files. Windows can invoke analyze.py directly.
for runtime in python3 python; do
  if command -v "$runtime" >/dev/null 2>&1 && "$runtime" -c 'import sys; sys.exit(sys.version_info < (3, 10))' 2>/dev/null; then
    exec "$runtime" "$(dirname "$0")/analyze.py" "$@"
  fi
done
printf '%s\n' '{"success":false,"status":"no-data","error":{"type":"missing_dependency","message":"Python 3.10+ required","retryable":false,"suggestion":"Install Python 3"}}'
exit 1
