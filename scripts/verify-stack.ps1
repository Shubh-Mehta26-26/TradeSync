$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent $PSScriptRoot
Push-Location -LiteralPath $root
try {
    docker compose ps
    if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }
    docker compose exec -T backend alembic check
    if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }
    node --test tests/smoke.mjs
    if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }
} finally {
    Pop-Location
}
