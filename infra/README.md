# Azure setup (one time)

Creates what `.github/workflows/` deploys to. Follow the steps in order. Everything stays within free allowances; step 1 adds a budget alert in case it doesn't.

Each step starts with **Where**: either the **terminal** described below or a website in your **browser**.

## The terminal

You need the [Azure CLI](https://learn.microsoft.com/cli/azure/install-azure-cli) (`az`), [Docker Desktop](https://www.docker.com/products/docker-desktop/) and Git, which includes Git Bash.

Open **Git Bash** (not PowerShell or CMD: the commands use Bash syntax) and go to the repository root, the folder that contains `infra/` and `snake-api/`:

```
cd "<path to>/snake-manager-monorepo"     # keep the quotes if the path has spaces
ls infra/main.bicep                       # must find the file
```

Then set these variables:

```
export RG=snake-rg
export LOCATION=eastus        # the free database tier exists only in some regions
export REPO=MisterSnake@36684081/snake-manager-monorepo@1492868726   # owner@id/repository@id, see step 6
export MSYS_NO_PATHCONV=1     # Git Bash: keep /subscriptions/... as written
```

They last only while that terminal is open. **In a new terminal, run `cd` and the four `export` lines again.**

## 1. Azure account and budget alert

**Where:** terminal.

```
az login                      # opens the browser to sign in
az account show --query "{subscription:name, id:id, tenant:tenantId}"
az provider register --namespace Microsoft.DocumentDB --wait
az provider register --namespace Microsoft.App --wait
az provider register --namespace Microsoft.Web --wait
az group create --name $RG --location $LOCATION
```

If `az account show` shows a different subscription from the one you want, choose it with `az account set --subscription <name or id>` before going on.

**Where:** browser, https://portal.azure.com. **Cost Management → Budgets → Add**, scope the subscription, amount **1 USD** monthly, with an email alert.

## 2. Database password

The database (Azure DocumentDB, free tier) is created by the deployment in step 4. Here you only choose its administrator password: at least 16 characters, with at least 3 of these 4 kinds (lowercase, uppercase, numbers, symbols), kept in a password manager.

**Where:** terminal, if you want one generated (it is printed, not stored):

```
openssl rand -base64 24
```

Know the limits of the free tier: one per subscription, 32 GB, no backups, and the cluster is **paused after 60 days without connections** (resume it in the portal).

## 3. First API image

The Container App needs an image to start, so build it on your computer and upload it to the GitHub Container Registry.

**Where:** browser, to create a token. Open https://github.com/settings/tokens → **Generate new token (classic)**, check only `write:packages`, set **Expiration** to 7 days (it is only needed for this step), and copy it (it is shown once).

**Where:** terminal, with **Docker Desktop** running.

```
docker login ghcr.io -u <github user>          # at "Password:", paste the token (nothing is shown) and press Enter
docker build -t ghcr.io/mistersnake/snake-api:latest snake-api
docker push ghcr.io/mistersnake/snake-api:latest
```

The login answers `Login Succeeded` and the push ends with a line starting `latest: digest:`.

**Where:** browser, the settings of the **package** (not of the repository): https://github.com/users/MisterSnake/packages/container/snake-api/settings
1. **Manage Actions access**: `snake-manager-monorepo` must be listed with the **Write** or **Admin** role (add it if it isn't), or the workflow cannot push new images.
2. **Danger Zone → Change visibility → Public**.

**Where:** terminal. Check that the image downloads without credentials:

```
docker logout ghcr.io
docker pull ghcr.io/mistersnake/snake-api:latest
```

## 4. Infrastructure

**Where:** terminal (signed in with `az login`, variables set). It takes several minutes. The password from step 2 is read without echoing it, so it stays out of the shell history:

```
read -rsp "Database password: " DB_PASSWORD; echo
az deployment group create --resource-group $RG --template-file infra/main.bicep \
  --parameters oauthDomain=dev-a7qrfvf5.au.auth0.com \
               oauthAudience=https://snake-test-api-endpoint \
               databasePassword="$DB_PASSWORD" \
  --query properties.outputs
```

Note the outputs `apiUrl` and `siteUrl`: steps 5, 7 and 8 use them. Then check the API (the first answer can take a while):

```
curl <apiUrl>/health      # {"status":"ok","db":"connected"}
```

**Where:** browser, https://portal.azure.com → resource group `snake-rg` → the `snake-db-…` cluster. It must show **Free tier**.

To restrict the API to the editor's Auth0 application add `oauthAllowedClients=<client id>`. CORS allows only `siteUrl` unless `corsOrigins` is given. Running the deployment again sets the image back to `apiImage`, so pass the one in use, and the same password.

## 5. Auth0, production

**Where:** browser, https://manage.auth0.com, tenant `dev-a7qrfvf5`, **Applications**, the editor's production application (its client id is in `snake-manager/src/environments/environment.prod.ts`).

1. **Settings**: add `<siteUrl>` to **Allowed Callback URLs**, **Allowed Logout URLs** and **Allowed Web Origins**.
2. **Settings**: turn on **Refresh Token Rotation**.
3. **Connections**: `google-oauth2` enabled.
4. **API Access**: `https://snake-test-api-endpoint` with user access granted. In that API's settings (**Applications → APIs**), turn on **Allow Offline Access**.

## 6. Identity for GitHub Actions (OIDC, no client secret)

**Where:** terminal (variables set). Run it once: the first command creates a new app registration each time.

The `subject` must match exactly what GitHub sends, which includes the numeric ids of the owner and the repository. For another repository, `curl -s https://api.github.com/repos/<owner>/<name>` shows them (`owner.id` and `id`). If `azure/login` fails with `AADSTS700213`, the error shows the subject GitHub sent.

```
APP_ID=$(az ad app create --display-name snake-github-actions --query appId -o tsv)
az ad sp create --id $APP_ID
az ad app federated-credential create --id $APP_ID --parameters "{
  \"name\": \"main\",
  \"issuer\": \"https://token.actions.githubusercontent.com\",
  \"subject\": \"repo:$REPO:ref:refs/heads/main\",
  \"audiences\": [\"api://AzureADTokenExchange\"]
}"
az role assignment create --assignee $APP_ID --role Contributor \
  --scope $(az group show --name $RG --query id -o tsv)

echo "AZURE_CLIENT_ID=$APP_ID"
az account show --query "{AZURE_TENANT_ID:tenantId, AZURE_SUBSCRIPTION_ID:id}"
az staticwebapp secrets list --name snake-web --resource-group $RG --query properties.apiKey -o tsv
```

The last command prints the site's deployment token (`SWA_DEPLOYMENT_TOKEN`). It is a secret: don't share it or save it in a file of the repository.

## 7. GitHub secrets and variables

**Where:** browser.

First create the token that reads the game: https://github.com/settings/personal-access-tokens → **Generate new token** (fine-grained), with an expiry date, **Only select repositories → `snake-game`**, permission **Contents: Read-only**.

Then, in **this** repository, https://github.com/MisterSnake/snake-manager-monorepo/settings/secrets/actions, add these. The page has one tab for **Secrets** and another for **Variables**.

| Secret | Value |
|---|---|
| `AZURE_CLIENT_ID`, `AZURE_TENANT_ID`, `AZURE_SUBSCRIPTION_ID` | From step 6 |
| `SWA_DEPLOYMENT_TOKEN` | From step 6 |
| `GAME_REPO_TOKEN` | The token you just created |

| Variable | Value |
|---|---|
| `API_URL` | `apiUrl` from step 4, without a trailing slash |
| `AZURE_RESOURCE_GROUP` | `snake-rg` |
| `CONTAINERAPP_NAME` | `snake-api` |

Then create a second fine-grained token, on `snake-manager-monorepo` only, permission **Contents: Read and write**, and save it as the secret `MONOREPO_DISPATCH_TOKEN` in the **game** repository: https://github.com/MisterSnake/snake-game/settings/secrets/actions

Note both expiry dates: see [Token expiration](#token-expiration).

## 8. Point the editor at the new API

**Where:** your code editor, on the branch of the pull request (not `main`).

1. `snake-manager/src/environments/environment.prod.ts`: set `baseUrl` to `apiUrl`.
2. `snake-manager/staticwebapp.config.json`: in `connect-src`, replace the old API address with `apiUrl`.

Commit both and push.

**Before merging to `main`**, the game repository must have published a release (it does so on each push to its `main`): the site includes it. Then merge the pull request. The merge deploys the API and the site; follow it in https://github.com/MisterSnake/snake-manager-monorepo/actions.

## Token expiration

You choose the expiry date when you create a token. GitHub emails you before it arrives.

| Token | Where it is used | Suggested expiry | When it expires |
|---|---|---|---|
| Classic, `write:packages` (step 3) | `docker push` from your computer, once | 7 days | Nothing breaks: `deploy-api` uses the automatic `GITHUB_TOKEN` |
| `GAME_REPO_TOKEN` (secret in this repository) | `deploy-web` downloads the game release | 90 days to 1 year | `deploy-web` fails at the download; the published site stays as it is |
| `MONOREPO_DISPATCH_TOKEN` (secret in the game repository) | The game release notifies this repository | 90 days to 1 year | The game release is published, but the site is not redeployed |

**After step 3:** `docker logout ghcr.io`, then delete the classic token at https://github.com/settings/tokens.

**To renew one of the other two:**
1. In the browser, https://github.com/settings/personal-access-tokens, open the token and **Regenerate** it with a new expiry date. Copy the value.
2. In the repository that holds the secret, **Settings → Secrets and variables → Actions**, edit the secret and paste it.
3. Run `deploy-web` by hand (**Actions → Deploy site → Run workflow**) to check it, or to publish a release that was missed.
