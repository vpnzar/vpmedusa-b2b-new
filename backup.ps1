# ==========================================
# MEDUSA STORE BACKUP SCRIPT (Windows PowerShell)
# ==========================================

$BackupDir = "E:\medusaStore\data\backup"
$ProjectDir = "E:\medusaStore"
$LogFile = "$BackupDir\backup.log"
$Timestamp = Get-Date -Format "yyyy-MM-dd_HH-mm-ss"
$RetentionDays = 7

# Docker контейнери
$MedusaDbContainer = "medusa_db"
$StrapiDbContainer = "strapi_db"

# Дані для підключення
$MedusaDbUser = "medusa"
$MedusaDbName = "medusa_db"
$StrapiDbUser = "strapi"
$StrapiDbName = "strapi_db"

# Створи папку для бекапів
New-Item -ItemType Directory -Force -Path $BackupDir | Out-Null

# Функція логування
function Log {
    param([string]$Message)
    $LogMessage = "$(Get-Date -Format 'yyyy-MM-dd HH:mm:ss') - $Message"
    Add-Content -Path $LogFile -Value $LogMessage
    Write-Host $LogMessage
}

Log "=== START BACKUP ==="

# 1. ПЕРЕВІРКА Docker
if (-not (docker info 2>$null)) {
    Log "ERROR: Docker Desktop не запущений!"
    exit 1
}

Log "Docker Desktop OK"

# 2. БЕКАП MEDUSA БАЗИ
# Замінити секцію 2. БЕКАП MEDUSA на:

Log "Backing up Medusa database..."
$MedusaBackupFile = "$BackupDir\medusa_db_${Timestamp}.sql"

try {
    docker exec medusa_db pg_dump -U medusa medusa_db > $MedusaBackupFile 2>$null
    if (Test-Path $MedusaBackupFile) {
        $FileSize = (Get-Item $MedusaBackupFile).Length / 1KB
        Log "✅ Medusa DB: medusa_db_${Timestamp}.sql ($($FileSize.ToString('F2')) KB)"
    }
} catch {
    Log "❌ Medusa backup failed"
}

# І секцію 3. БЕКАП STRAPI на:

Log "Backing up Strapi database..."
$StrapiBackupFile = "$BackupDir\strapi_db_${Timestamp}.sql"

try {
    docker exec strapi_db pg_dump -U strapi strapi_db > $StrapiBackupFile 2>$null
    if (Test-Path $StrapiBackupFile) {
        $FileSize = (Get-Item $StrapiBackupFile).Length / 1KB
        Log "✅ Strapi DB: strapi_db_${Timestamp}.sql ($($FileSize.ToString('F2')) KB)"
    }
} catch {
    Log "❌ Strapi backup failed"
}

# 3. БЕКАП STRAPI БАЗИ
Log "Backing up Strapi database..."
$StrapiBackupFile = "$BackupDir\strapi_db_${Timestamp}.sql"

try {
    docker exec $StrapiDbContainer pg_dump -U $StrapiDbUser $StrapiDbName > $StrapiBackupFile 2>$null
    if (Test-Path $StrapiBackupFile) {
        $FileSize = (Get-Item $StrapiBackupFile).Length / 1MB
        if ($FileSize -gt 0.01) {
            gzip -f $StrapiBackupFile
            Log "✅ Strapi DB: strapi_db_${Timestamp}.sql.gz ($(($FileSize).ToString('F2')) MB)"
        }
    }
} catch {
    Log "❌ Strapi backup failed"
}

# 4. БЕКАП ФАЙЛІВ
Log "Archiving project files..."
$FilesBackupFile = "$BackupDir\project_files_${Timestamp}.tar.gz"

try {
    $TarPath = Get-Command tar -ErrorAction SilentlyContinue
    if ($TarPath) {
        tar --exclude="data/backup" --exclude="node_modules" --exclude=".git" `
            -czf $FilesBackupFile -C (Split-Path $ProjectDir) (Split-Path $ProjectDir -Leaf) 2>$null
        
        if (Test-Path $FilesBackupFile) {
            $FileSize = (Get-Item $FilesBackupFile).Length / 1MB
            Log "✅ Project files: project_files_${Timestamp}.tar.gz ($($FileSize.ToString('F2')) MB)"
        }
    }
} catch {
    Log "❌ Project files backup failed"
}

# 5. ОЧИЩЕННЯ СТАРИХ
Log "Cleaning up old backups..."
$CutoffDate = (Get-Date).AddDays(-$RetentionDays)
Get-ChildItem -Path $BackupDir -Filter "*.gz" -File | 
    Where-Object { $_.LastWriteTime -lt $CutoffDate } | 
    ForEach-Object {
        Remove-Item $_.FullName -Force
        Log "Deleted: $($_.Name)"
    }

Log "=== BACKUP COMPLETE ==="
Write-Host "`n✅ Backup успішно завершено! Файли в: $BackupDir"