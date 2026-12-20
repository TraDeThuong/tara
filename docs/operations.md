# Operations

What to do when production (`https://tara-thanhtra.id.vn`) raises an alert. Tooling and privacy rules: `DEC-067`.

## 1. Connect

```bash
ssh -i ~/.ssh/tara-prod-v2-key.pem azureuser@85.211.246.122   # backup address: 85.211.240.30
cd /opt/tara
```

Secrets live only in `/opt/tara/.env.prod`. After changing a value used by a container, recreate that container by re-running the **Build & Deploy Production** workflow. Heartbeat URLs are read by the scripts on every run.

## 2. Alerts

| Alert | Source | Meaning | First step |
| :--- | :--- | :--- | :--- |
| `/healthz` | Better Stack monitor | Nginx or the Nuxt server is down | `docker ps`, then logs of `tara-nginx-prod` and `tara-web-prod` |
| `/` | Better Stack monitor | The homepage fails | Logs of `tara-web-prod`, then `tara-api-prod` |
| `/health` | Better Stack monitor | The API or PostgreSQL is down | Logs of `tara-api-prod` and `tara-postgres-prod` |
| `/health/queues` | Better Stack monitor | Redis or a background worker is down; the public site still works | Logs of `tara-redis-prod` |
| Backup heartbeat | `backup-postgres.sh`, daily 02:15 UTC | The backup or its R2 upload failed, or never ran | `tail -30 backups/backup.log` |
| Certificate heartbeat | `renew-certificate.sh`, Sunday 03:00 UTC | Renewal failed, or the served certificate expires within 7 days | `tail -30 backups/certbot.log` |
| Disk heartbeat | `check-disk.sh`, hourly | Root disk is 80% full or more, or the server is not running cron | `df -h /`, then `docker system df` |
| New issue | Sentry | The API hit an unexpected error, or a background job failed for good | Open the issue and search the logs for its `requestId` |

AI calls are traced in Langfuse (metadata only, no email alerts): open it to see which model answered, how long it took, and whether a fallback was used. For a summary per task and per model (calls, errors, fallbacks, P95, tokens, cost, time lost on failed attempts), run:

```bash
docker exec tara-api-prod node dist/scripts/llm-report.js 7     # last 7 days
```

If traces stop arriving, search the API logs for `Langfuse` or `LLM trace`.

A short outage alert during a deploy is expected: the containers are recreated.

## 3. First Commands

```bash
docker ps
free -h; df -h /
docker logs --tail 100 tara-api-prod
docker logs --since 1h tara-api-prod 2>&1 | grep <requestId>     # same ID as rid= in the Nginx log
docker logs --since 1h tara-nginx-prod 2>&1 | grep <requestId>
```

Logs are kept for 3 × 10 MB per container and are lost when the container is recreated.

## 4. Roll Back a Bad Deploy

Revert the commit and push to `main`; the workflow redeploys. Check first whether the commit contains a Prisma migration: reverting code does not undo a database change.

```bash
git revert <commit>
git push origin main
```

## 5. Backup and Restore

```bash
bash infra/scripts/backup-postgres.sh /opt/tara
bash infra/scripts/restore-postgres.sh /opt/tara/backups/<file>.sql.gz <scratch_db>   # drill: use a scratch database
```

Local copies are kept for 14 days; every backup is also uploaded to the private R2 bucket. Read the restore script before restoring over the live database.

## 6. Cron Jobs

Expected `crontab -l` for `azureuser` (times in UTC):

```cron
15 2 * * * /opt/tara/infra/scripts/backup-postgres.sh /opt/tara >> /opt/tara/backups/backup.log 2>&1
0 3 * * 0 /opt/tara/infra/scripts/renew-certificate.sh /opt/tara >> /opt/tara/backups/certbot.log 2>&1
5 * * * * /opt/tara/infra/scripts/check-disk.sh /opt/tara >> /opt/tara/backups/disk.log 2>&1
```

## 7. Gemini Stops Working: `400 User location is not supported`

Containers must reach the Internet through `85.211.246.122` (`DEC-066`):

```bash
systemctl status tara-egress --no-pager
docker exec tara-api-prod node -e "fetch('https://api.ipify.org').then(r=>r.text()).then(console.log)"
sudo systemctl restart tara-egress
```

If the address is correct and the error remains, Google has probably reclassified this IP too, and a new one is needed. Do not delete `ipconfig-test` or `tara-ip-test` in Azure: the site's DNS points to that address.
