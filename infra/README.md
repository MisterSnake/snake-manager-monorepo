# Azure setup (one time)

Creates what `.github/workflows/` deploys to. Run the commands from the repository root in Git Bash (or any POSIX shell), in order. Everything stays within free allowances; step 1 adds a budget alert in case it doesn't.

Set these once per terminal:

```
export RG=snake-rg
export LOCATION=eastus        # the free database tier exists only in some regions
export REPO=MisterSnake/snake-manager-monorepo
export MSYS_NO_PATHCONV=1   # Git Bash: keep /subscriptions/... as written
```

## 1. Azure account and budget alert

```
az login
az account show --query "{subscription:name, id:id, tenant:tenantId}"
az provider register --namespace Microsoft.DocumentDB --wait
az provider register --namespace Microsoft.App --wait
az provider register --namespace Microsoft.Web --wait
az group create --name $RG --location $LOCATION
```

Budget, in the portal: **Cost Management → Budgets → Add**, scope the subscription, amount **1 USD** monthly, with an email alert.

## 2. Database password

The database (Azure DocumentDB, free tier) is created by the deployment in step 4. Choose its administrator password now, at least 16 characters, and keep it in a password manager: for example `openssl rand -base64 24`.

Know the limits of the free tier: one per subscription, 32 GB, no backups, and the cluster is **paused after 60 days without connections** (resume it in the portal).

## 3. First API image

The Container App needs an image to start. From a GitHub **classic** token with `write:packages` (https://github.com/settings/tokens):

```
docker login ghcr.io -u <github user>          # paste the token as the password
docker build -t ghcr.io/mistersnake/snake-api:latest snake-api
docker push ghcr.io/mistersnake/snake-api:latest
```

Then make the package public: on GitHub, **your profile → Packages → snake-api → Package settings → Change visibility → Public**. Also under **Manage Actions access**, add the repository with the **Write** role, or the workflow cannot push new images. Check it without credentials:

```
docker logout ghcr.io
docker pull ghcr.io/mistersnake/snake-api:latest
```

## 4. Infrastructure

The password is read without echoing it, so it stays out of the shell history:

```
read -rsp "Database password: " DB_PASSWORD; echo
az deployment group create --resource-group $RG --template-file infra/main.bicep \
  --parameters oauthDomain=dev-a7qrfvf5.au.auth0.com \
               oauthAudience=https://snake-test-api-endpoint \
               databasePassword="$DB_PASSWORD" \
  --query properties.outputs
```

Note the outputs `apiUrl` and `siteUrl`. In the portal, check that the new DocumentDB cluster shows **Free tier**. Check the API (the first answer can take a while):

```
curl <apiUrl>/health      # {"status":"ok","db":"connected"}
```

To restrict the API to the editor's Auth0 application add `oauthAllowedClients=<client id>`. CORS allows only `siteUrl` unless `corsOrigins` is given. Running the deployment again sets the image back to `apiImage`, so pass the one in use, and the same password.

## 5. Auth0, production

At https://manage.auth0.com, tenant `dev-a7qrfvf5`, in the editor's production application (`environment.prod.ts` has its client id):
1. **Settings**: add `<siteUrl>` to **Allowed Callback URLs**, **Allowed Logout URLs** and **Allowed Web Origins**.
2. **Settings**: turn on **Refresh Token Rotation**.
3. **Connections**: `google-oauth2` enabled.
4. **API Access**: `https://snake-test-api-endpoint` with user access granted. In that API's settings, turn on **Allow Offline Access**.

## 6. Identity for GitHub Actions (OIDC, no client secret)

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

The last command prints the site's deployment token (`SWA_DEPLOYMENT_TOKEN`). It is a secret.

## 7. GitHub secrets and variables

In this repository, **Settings → Secrets and variables → Actions**.

| Secret | Value |
|---|---|
| `AZURE_CLIENT_ID`, `AZURE_TENANT_ID`, `AZURE_SUBSCRIPTION_ID` | From step 6 |
| `SWA_DEPLOYMENT_TOKEN` | From step 6 |
| `GAME_REPO_TOKEN` | Fine-grained token: repository `snake-game` only, **Contents: read**, with an expiry date |

| Variable | Value |
|---|---|
| `API_URL` | `apiUrl` from step 4, without a trailing slash |
| `AZURE_RESOURCE_GROUP` | `snake-rg` |
| `CONTAINERAPP_NAME` | `snake-api` |

In the **game** repository, the secret `MONOREPO_DISPATCH_TOKEN`: a fine-grained token on `snake-manager-monorepo` only, **Contents: read and write**.

## 8. Point the editor at the new API

1. `snake-manager/src/environments/environment.prod.ts`: set `baseUrl` to `apiUrl`.
2. `snake-manager/staticwebapp.config.json`: in `connect-src`, replace the old API address with `apiUrl`.

Commit both. The merge to `main` deploys the site.
