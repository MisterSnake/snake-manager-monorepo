// Azure resources of the Snake Manager: the database on DocumentDB, the API on
// Container Apps and the site on Static Web Apps, all within their free allowances, and
// what generating graphics needs: a key vault (cents a year) and a settings store (free).
// See README.md in this folder.

@description('Region of the database and the API. The free database tier exists only in some regions.')
param location string = resourceGroup().location

@description('Region of the Static Web App, which only exists in a few regions.')
@allowed([ 'centralus', 'eastus2', 'westus2', 'westeurope', 'eastasia' ])
param swaLocation string = 'eastus2'

@description('API image to run. Redeploying this template sets it again: pass the one in use.')
param apiImage string = 'ghcr.io/mistersnake/snake-api:latest'

@description('Auth0 tenant domain.')
param oauthDomain string

@description('Auth0 API audience.')
param oauthAudience string

@description('Comma-separated Auth0 client ids allowed to call the API. Empty accepts any client of the tenant.')
param oauthAllowedClients string = ''

@description('Comma-separated origins allowed by CORS. Empty means the Static Web App only.')
param corsOrigins string = ''

@description('Password of the database administrator.')
@secure()
@minLength(16)
@maxLength(128)
param databasePassword string

@description('Lets the API generate graphics. The vault must already hold the secret anthropic-api-key: see step 9 of README.md.')
param graphicsGeneration bool = false

var apiPort = 3000

// Free tier: one per subscription. The values besides the name are the only ones it takes.
resource database 'Microsoft.DocumentDB/mongoClusters@2026-06-01' = {
  name: 'snake-db-${uniqueString(resourceGroup().id)}'
  location: location
  properties: {
    // Azure may assign another user name on the free tier; it is read back below.
    administrator: {
      userName: 'snakeadmin'
      password: databasePassword
    }
    serverVersion: '8.0'
    compute: { tier: 'Free' }
    storage: { sizeGb: 32 }
    sharding: { shardCount: 1 }
    highAvailability: { targetMode: 'Disabled' }
    publicNetworkAccess: 'Enabled'
  }
}

// Container Apps has no fixed outbound address. 0.0.0.0 admits Azure services only.
resource databaseFirewall 'Microsoft.DocumentDB/mongoClusters/firewallRules@2026-06-01' = {
  parent: database
  name: 'AllowAllAzureServices'
  properties: {
    startIpAddress: '0.0.0.0'
    endIpAddress: '0.0.0.0'
  }
}

// Azure gives the string with <user> and <password> placeholders and no database name.
var databaseUrl = replace(
  replace(
    replace(database.properties.connectionString, '/?', '/snakeDb?'),
    '<user>', uriComponent(database.properties.administrator.userName)),
  '<password>', uriComponent(databasePassword))

resource site 'Microsoft.Web/staticSites@2024-04-01' = {
  name: 'snake-web'
  location: swaLocation
  sku: {
    name: 'Free'
    tier: 'Free'
  }
  properties: {}
}

// No appLogsConfiguration: a Log Analytics workspace could be billed. Logs are
// still available live with `az containerapp logs show`.
resource environment 'Microsoft.App/managedEnvironments@2024-03-01' = {
  name: 'snake-env'
  location: location
  properties: {}
}

// ---------- generating graphics ----------
// The identity has its roles before the API uses it, so the API is given both only with `graphicsGeneration`.

resource graphicsIdentity 'Microsoft.ManagedIdentity/userAssignedIdentities@2024-11-30' = {
  name: 'snake-api-identity'
  location: location
}

// It holds the key of the language model, which is stored by hand and never passes through this template.
resource vault 'Microsoft.KeyVault/vaults@2026-02-01' = {
  name: 'snake-kv-${uniqueString(resourceGroup().id)}'
  location: location
  properties: {
    tenantId: subscription().tenantId
    sku: { family: 'A', name: 'standard' }
    enableRbacAuthorization: true
  }
}

// Its values are not here because redeploying would reset them. The free tier refuses requests over its daily limit.
resource settings 'Microsoft.AppConfiguration/configurationStores@2024-06-01' = {
  name: 'snake-config-${uniqueString(resourceGroup().id)}'
  location: location
  sku: { name: 'free' }
  properties: {
    disableLocalAuth: true
  }
}

var keyVaultSecretsUser = subscriptionResourceId('Microsoft.Authorization/roleDefinitions', '4633458b-17de-408a-b874-0445c86b69e6')
var appConfigurationDataReader = subscriptionResourceId('Microsoft.Authorization/roleDefinitions', '516239f1-63e1-4d78-a4de-a74fb236a071')

resource readsSecrets 'Microsoft.Authorization/roleAssignments@2022-04-01' = {
  scope: vault
  name: guid(vault.id, graphicsIdentity.id, keyVaultSecretsUser)
  properties: {
    roleDefinitionId: keyVaultSecretsUser
    principalId: graphicsIdentity.properties.principalId
    principalType: 'ServicePrincipal'
  }
}

resource readsSettings 'Microsoft.Authorization/roleAssignments@2022-04-01' = {
  scope: settings
  name: guid(settings.id, graphicsIdentity.id, appConfigurationDataReader)
  properties: {
    roleDefinitionId: appConfigurationDataReader
    principalId: graphicsIdentity.properties.principalId
    principalType: 'ServicePrincipal'
  }
}

// Without a version, the app takes a new one by itself.
var graphicsSecrets = graphicsGeneration ? [
  { name: 'anthropic-api-key', keyVaultUrl: '${vault.properties.vaultUri}secrets/anthropic-api-key', identity: graphicsIdentity.id }
] : []

var graphicsEnv = graphicsGeneration ? [
  { name: 'ANTHROPIC_API_KEY', secretRef: 'anthropic-api-key' }
  { name: 'APP_CONFIGURATION_ENDPOINT', value: settings.properties.endpoint }
  { name: 'AZURE_CLIENT_ID', value: graphicsIdentity.properties.clientId }
] : []

// ---------- API ----------

var requiredEnv = [
  { name: 'DATABASE_URL', secretRef: 'database-url' }
  { name: 'OAUTH_DOMAIN', value: oauthDomain }
  { name: 'OAUTH_AUDIENCE', value: oauthAudience }
  { name: 'CORS_ORIGINS', value: empty(corsOrigins) ? 'https://${site.properties.defaultHostname}' : corsOrigins }
  { name: 'PORT', value: string(apiPort) }
]

var optionalEnv = empty(oauthAllowedClients) ? [] : [
  { name: 'OAUTH_ALLOWED_CLIENTS', value: oauthAllowedClients }
]

var healthProbe = {
  path: '/health'
  port: apiPort
}

resource api 'Microsoft.App/containerApps@2024-03-01' = {
  name: 'snake-api'
  location: location
  dependsOn: [ databaseFirewall, readsSecrets, readsSettings ]
  identity: graphicsGeneration ? {
    type: 'UserAssigned'
    userAssignedIdentities: { '${graphicsIdentity.id}': {} }
  } : null
  properties: {
    managedEnvironmentId: environment.id
    configuration: {
      activeRevisionsMode: 'Single'
      ingress: {
        external: true
        targetPort: apiPort
        allowInsecure: false
      }
      secrets: concat([
        { name: 'database-url', value: databaseUrl }
      ], graphicsSecrets)
    }
    template: {
      containers: [
        {
          name: 'snake-api'
          image: apiImage
          resources: {
            cpu: json('0.25')
            memory: '0.5Gi'
          }
          env: concat(requiredEnv, optionalEnv, graphicsEnv)
          probes: [
            { type: 'Liveness', httpGet: healthProbe, initialDelaySeconds: 5, periodSeconds: 30 }
            { type: 'Readiness', httpGet: healthProbe, periodSeconds: 10 }
          ]
        }
      ]
      scale: {
        minReplicas: 0
        maxReplicas: 1
      }
    }
  }
}

// Still with its placeholders, so it holds no secret.
output databaseConnectionTemplate string = database.properties.connectionString
output apiUrl string = 'https://${api.properties.configuration.ingress.fqdn}'
output siteUrl string = 'https://${site.properties.defaultHostname}'
output vaultName string = vault.name
output settingsStoreName string = settings.name
