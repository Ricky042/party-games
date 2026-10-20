# Builds design_handoff_party_games/dc-jld-pack.zip: the files a Claude Design session needs to draw Justice League
# Dark in the DC game's Newsstand look (see docs/briefs/dc-jld.md). Run from the repo root:
#   powershell -File tools/dc-jld/design-pack.ps1
$ErrorActionPreference = 'Stop'
$handoff = 'design_handoff_party_games/final_A/dc'
$stage = 'design_handoff_party_games/dc-jld-pack'
$zip = 'design_handoff_party_games/dc-jld-pack.zip'

if (Test-Path $stage) { Remove-Item -Recurse -Force $stage }
New-Item -ItemType Directory -Force "$stage/code" | Out-Null

Copy-Item "$handoff/HANDOFF_DC.md" $stage
Copy-Item -Recurse "$handoff/canvases" $stage
Copy-Item -Recurse "$handoff/svg" $stage
Copy-Item 'src/components/dc/tokens.ts' "$stage/code/tokens.ts"
Copy-Item 'src/design/motion-dc.css' "$stage/code/motion-dc.css"
Copy-Item 'docs/games/dc.md' "$stage/dc.md"
Copy-Item 'docs/design-context.md' $stage
Copy-Item 'docs/briefs/dc-jld.md' "$stage/brief.md"
Copy-Item 'docs/data/jld/cards.json' "$stage/jld-cards.json"
Copy-Item 'docs/data/jld/nemeses.json' "$stage/jld-nemeses.json"
Copy-Item 'docs/data/jld/characters.json' "$stage/jld-characters.json"

if (Test-Path $zip) { Remove-Item -Force $zip }
Compress-Archive -Path "$stage/*" -DestinationPath $zip
Remove-Item -Recurse -Force $stage
Write-Output "Wrote $zip ($([math]::Round((Get-Item $zip).Length / 1MB, 1)) MB)"
