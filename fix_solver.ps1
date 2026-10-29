
$filePath = "c:\Users\boern\.gemini\antigravity\scratch\stigler-optimizer\solver_logic.js"
$content = Get-Content $filePath -Raw

# 1. Restore totalConstraints definition
$oldString = '  proofEl.innerHTML = `'
$newString = "  const totalConstraints = Object.values(appState.constraints).filter(c => c.enabled).length + Object.values(appState.ratios).filter(r => r && r.enabled).length;`r`n  proofEl.innerHTML = `"

# Using literal replace to avoid regex pitfalls with special chars like `
# But PowerShell -replace is regex-based. I'll use String.Replace
if ($content.Contains($oldString)) {
    $content = $content.Replace($oldString, $newString)
    $content | Set-Content $filePath
    Write-Output "Successfully updated $filePath"
} else {
    Write-Error "Could not find target string in $filePath"
}
