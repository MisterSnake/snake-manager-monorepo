// Azure resources of the Snake Manager: the API on Container Apps and the site on
// Static Web Apps, both within their free allowances. See README.md in this folder.

@description('Region of the Container Apps environment and the API.')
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

@description('MongoDB connection string.')
@secure()
param databaseUrl string

var apiPort = 3000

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
  properties: {
    managedEnvironmentId: environment.id
    configuration: {
      activeRevisionsMode: 'Single'
      ingress: {
        external: true
        targetPort: apiPort
        allowInsecure: false
      }
      secrets: [
        { name: 'database-url', value: databaseUrl }
      ]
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
          env: concat(requiredEnv, optionalEnv)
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

output apiUrl string = 'https://${api.properties.configuration.ingress.fqdn}'
output siteUrl string = 'https://${site.properties.defaultHostname}'
