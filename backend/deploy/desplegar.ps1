# Despliega (o actualiza) el backend en la instancia EC2 desde Windows.
# Uso:  powershell -ExecutionPolicy Bypass -File backend\deploy\desplegar.ps1
param(
  [string]$Ip = '52.206.82.79',
  [string]$Llave = "$env:USERPROFILE\.ssh\inspecta-key.pem"
)
$ErrorActionPreference = 'Stop'

$backend = Split-Path $PSScriptRoot -Parent
$paquete = Join-Path $env:TEMP 'backend.tar.gz'

Write-Host "Empaquetando $backend ..."
tar -czf $paquete --exclude=node_modules --exclude=data --exclude=uploads --exclude=.env -C $backend .

Write-Host "Copiando al servidor $Ip ..."
scp -i $Llave $paquete (Join-Path $PSScriptRoot 'instalar-servidor.sh') "ec2-user@${Ip}:/tmp/"

Write-Host "Instalando ..."
ssh -i $Llave "ec2-user@$Ip" "sudo bash /tmp/instalar-servidor.sh"

Write-Host "Listo: http://$Ip/health"
