# Garmin_Theo : le deuxième serveur Garmin, pour le compte de Théo

Le serveur Garmin de Hugo (« Garmin Connect ») est une **extension de l'appli Claude** qui lance le code de `C:\Users\hugom\mcp\garmin_mcp` avec `uvx`, jetons dans `C:\Users\hugom\.garminconnect`. Celui de Théo est **la même extension, une deuxième fois**, nommée « Garmin Theo », avec ses propres jetons :

| | Hugo | Théo |
|---|---|---|
| Extension | Garmin Connect | Garmin Theo (`tools/garmin-theo.dxt`) |
| Outils | `mcp__Garmin_Connect__*` | `mcp__Garmin_Theo__*` |
| Jetons | `C:\Users\hugom\.garminconnect` | `C:\Users\hugom\.garminconnect-theo` |
| Copie base64 | `C:\Users\hugom\.garminconnect_base64` | `C:\Users\hugom\.garminconnect-theo_base64` |

Les chemins de Théo sont **écrits en dur** dans l'extension (`tools/garmin-theo/manifest.json`) : elle ne peut pas retomber sur les jetons de Hugo. Le chemin base64 compte aussi : sans lui, la connexion de Théo écraserait la copie base64 de Hugo.

## 1. Installer l'extension (Hugo, 1 minute)
Double-cliquer sur `Coach-Theo\tools\garmin-theo.dxt` (ou, dans l'appli Claude : Réglages → Extensions → Paramètres avancés → Installer une extension…), confirmer, puis vérifier que « Garmin Theo » est activée. Ne pas toucher à « Garmin Connect ».

## 2. Première connexion (Théo tape lui-même, sur le PC de Hugo ou en partage d'écran)
Dans PowerShell, sur le PC de Hugo :

```powershell
$env:GARMINTOKENS = "C:\Users\hugom\.garminconnect-theo"; $env:GARMINTOKENS_BASE64 = "C:\Users\hugom\.garminconnect-theo_base64"; uvx --python 3.12 --from C:\Users\hugom\mcp\garmin_mcp python -m garmin_mcp.auth_cli
```

La commande demande l'**e-mail**, le **mot de passe** et, si son compte en a un, le **code** reçu par mail ou SMS : **Théo les tape lui-même**. Le mot de passe n'est enregistré nulle part : seuls des jetons de connexion (valables environ 6 mois) restent dans `.garminconnect-theo`. Théo peut les couper à tout moment en changeant son mot de passe Garmin.

À la fin, la commande affiche « OAuth tokens saved » et le nom du compte : ce doit être **celui de Théo**.

## 3. Vérifier
Redémarrer l'appli Claude (ou désactiver / réactiver « Garmin Theo »), puis, dans une session du projet Coach Théo : un seul appel de lecture, `mcp__Garmin_Theo__get_activities_by_date` sur les 7 derniers jours. Ce doivent être **ses** activités, pas celles de Hugo.

## Si les jetons expirent (vers juin 2027)
Le coach s'arrête et le dit. Refaire l'étape 2 avec Théo, en ajoutant `--force-reauth` à la fin de la commande.

## Si les serveurs Garmin ne démarrent plus (Windows)
Depuis le 21 décembre 2026, Smart App Control (Windows) bloque `garmin-mcp.exe`, qui n'est pas signé (« os error 4551 » dans le journal). Les deux extensions, version 0.1.1, lancent donc le même code avec `python -m garmin_mcp`, sans ce fichier. Ne pas revenir à la commande `garmin-mcp`. Les deux fichiers à installer sont dans `C:\Users\hugom\mcp` (`garmin-connect.dxt` et `garmin-theo.dxt`).
