# Builds design_handoff_party_games/dc-jld-round2-pack.zip: the files a Claude Design session needs for Justice League
# Dark's second design round (see docs/briefs/dc-jld-round2.md). Run from the repo root:
#   powershell -File tools/dc-jld/design-pack-round2.ps1
$ErrorActionPreference = 'Stop'
$handoff = 'design_handoff_party_games/final_A/dc-jld'
$stage = 'design_handoff_party_games/dc-jld-round2-pack'
$zip = 'design_handoff_party_games/dc-jld-round2-pack.zip'

if (Test-Path $stage) { Remove-Item -Recurse -Force $stage }
New-Item -ItemType Directory -Force "$stage/code/motion", "$stage/art" | Out-Null

# round 1's handoff as it was sent
Copy-Item -Recurse $handoff "$stage/handoff"

# the code as built
foreach ($f in 'JldViews.tsx', 'Views.tsx', 'CardFace.tsx', 'LineUp.tsx', 'Hand.tsx', 'jldMarks.tsx', 'tokens.ts') {
  Copy-Item "src/components/dc/$f" "$stage/code/$f"
}
Copy-Item 'src/components/dc/motion/beats.tsx' "$stage/code/motion/beats.tsx"
Copy-Item 'src/components/dc/motion/pieces.tsx' "$stage/code/motion/pieces.tsx"
Copy-Item 'src/design/motion-dc.css' "$stage/code/motion-dc.css"
Copy-Item 'src/screens/DcGameScreen.tsx' "$stage/code/DcGameScreen.tsx"
Copy-Item 'src/types/dc.ts' "$stage/code/dc-types.ts"

# the docs and the data
Copy-Item 'docs/games/dc-jld.md' "$stage/dc-jld.md"
Copy-Item 'docs/games/dc.md' "$stage/dc.md"
Copy-Item 'docs/design-context.md' $stage
Copy-Item 'docs/briefs/dc-jld-round2.md' "$stage/brief.md"
Copy-Item 'docs/data/jld/cards.json' "$stage/jld-cards.json"
Copy-Item 'docs/data/jld/nemeses.json' "$stage/jld-nemeses.json"
Copy-Item 'docs/data/jld/characters.json' "$stage/jld-characters.json"

# a few real pictures, large
foreach ($id in 'mysticRitual', 'zatannaZataraJld', 'hecate', 'billyBatsonChosen', 'shazamChampionOfMagic', 'magicalShield') {
  $src = "public/dc-art/$id-1024.webp"
  if (Test-Path $src) { Copy-Item $src "$stage/art/$id.webp" }
}

if (Test-Path $zip) { Remove-Item -Force $zip }
Compress-Archive -Path "$stage/*" -DestinationPath $zip
Remove-Item -Recurse -Force $stage
Write-Output "Wrote $zip ($([math]::Round((Get-Item $zip).Length / 1MB, 1)) MB)"
