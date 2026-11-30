# Henter kommunegrensene fra Geonorge (Kartverket, CC BY 4.0) til en lokal mappe.
# Bruk (PowerShell, fra prosjektmappa): .\tools\hent-grenser.ps1 -Ut C:\temp\grenser ; node tools/lag-kart.mjs C:\temp\grenser
param([Parameter(Mandatory = $true)][string]$Ut)
New-Item -ItemType Directory -Force $Ut | Out-Null
$k = Invoke-RestMethod "https://ws.geonorge.no/kommuneinfo/v1/kommuner"
foreach ($x in $k) {
  $f = Join-Path $Ut "$($x.kommunenummer).json"
  if (Test-Path $f) { continue }
  try { Invoke-WebRequest "https://ws.geonorge.no/kommuneinfo/v1/kommuner/$($x.kommunenummer)/omrade?utkoordsys=4326" -UseBasicParsing -OutFile $f } catch { "FEIL $($x.kommunenummer)" }
}
"Ferdig: " + (Get-ChildItem $Ut).Count + " kommuner"
