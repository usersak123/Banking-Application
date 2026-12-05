# Runs the same 50,000-request workload with 1, 5, 10 and 20 workers and saves the results.
# Run it from the bank folder, with the app already running:   .\run-benchmark.ps1
$ErrorActionPreference = 'Stop'
$base = 'http://localhost:8080'
$count = 50000

function Get-AuthHeader {
    $login = Invoke-RestMethod "$base/api/auth/login" -Method Post -ContentType 'application/json' `
        -Body '{"username":"admin","password":"Demo@12345"}'
    return @{ Authorization = "Bearer $($login.token)" }
}

function Reset-Simulation {
    docker compose exec -T db psql -U bank_owner -d bank -q -f /tmp/reset_sim.sql | Out-Null
}

docker compose cp db/reset_sim.sql db:/tmp/reset_sim.sql | Out-Null

Write-Host 'Warm-up run (not recorded)...'
Reset-Simulation
Invoke-RestMethod "$base/api/simulator/run?workers=5&count=5000" -Method Post `
    -Headers (Get-AuthHeader) -TimeoutSec 1800 | Out-Null

$rows = foreach ($w in 1, 5, 10, 20) {
    Write-Host "Running with $w worker(s)..."
    Reset-Simulation
    $r = Invoke-RestMethod "$base/api/simulator/run?workers=$w&count=$count" -Method Post `
        -Headers (Get-AuthHeader) -TimeoutSec 1800
    [pscustomobject]@{
        workers    = $r.workers
        seconds    = $r.seconds
        tps        = $r.tps
        success    = $r.counts.SUCCESS
        rejected   = $r.counts.REJECTED
        duplicates = $r.counts.DUPLICATE
        failed     = $r.counts.FAILED
        errors     = $r.counts.ERROR
        p95_ms     = $r.latencyMs.p95
        max_ms     = $r.latencyMs.max
        reconciled = $r.reconciliation.ok
    }
}

$rows | Format-Table -AutoSize
New-Item -ItemType Directory -Path docs -Force | Out-Null
$rows | Export-Csv docs/performance.csv -NoTypeInformation
Write-Host 'Saved docs/performance.csv'
