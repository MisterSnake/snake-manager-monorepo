// The settings of the generation of graphics, which change without a deployment: from Azure App Configuration when
// APP_CONFIGURATION_ENDPOINT is set, read with the API's managed identity, or else from environment variables.
const EFFORTS = ['low', 'medium', 'high', 'xhigh', 'max']
const MAX_DAILY_LIMIT = 1000

const text = pattern => value => pattern.test(value) ? value : undefined
const FIELDS = [
    { name: 'enabled', key: 'graphics:enabled', variable: 'GRAPHICS_ENABLED', initial: true, read: value => ({ true: true, false: false })[value] },
    { name: 'model', key: 'graphics:model', variable: 'GRAPHICS_MODEL', initial: 'claude-opus-5-6', read: text(/^[\w.:-]+$/) },
    { name: 'effort', key: 'graphics:effort', variable: 'GRAPHICS_EFFORT', initial: 'medium', read: value => EFFORTS.includes(value) ? value : undefined },
    {
        name: 'dailyLimit', key: 'graphics:daily-limit', variable: 'GRAPHICS_DAILY_LIMIT', initial: 10,
        read: value => /^\d{1,4}$/.test(value) && Number(value) <= MAX_DAILY_LIMIT ? Number(value) : undefined
    }
]
const INITIAL = Object.fromEntries(FIELDS.map(({ name, initial }) => [name, initial]))

const FRESH_MS = 5 * 60 * 1000
// after a failure the store is not asked again for a while; the free tier has a daily limit of requests
const RETRY_MS = 60 * 1000
const READ_TIMEOUT_MS = 10 * 1000

// `values` (a text for each `source` of the fields) over the settings in use. What is missing or not valid keeps the
// one in use.
function apply(values, source, current) {
    const next = { ...current }
    for (const field of FIELDS) {
        const value = values[field[source]]
        if (value === undefined) continue
        const read = field.read(String(value).trim())
        if (read === undefined) console.error(`The setting ${field[source]} is not valid and was ignored`)
        else next[field.name] = read
    }
    return next
}

/**
 * Returns a function that gives the settings `{ enabled, model, effort, dailyLimit }`. `readStore` gives the values of
 * the store by key. Without a store they come from `env`.
 */
function createSettings({ readStore = null, env = process.env, now = Date.now }) {
    if (readStore === null) {
        const settings = apply(env, 'variable', INITIAL)
        return async () => settings
    }
    // off until the store says otherwise, so that a failure cannot override the switch
    let settings = { ...INITIAL, enabled: false }
    let nextRead = -Infinity
    let reading = null
    const refresh = async () => {
        try {
            settings = apply(await readStore(), 'key', settings)
            nextRead = now() + FRESH_MS
        } catch (err) {
            console.error('The settings could not be read; the last ones stay in use:', err.message)
            nextRead = now() + RETRY_MS
        }
    }
    return async () => {
        if (now() >= nextRead) {
            reading ??= refresh().finally(() => { reading = null })
            await reading
        }
        return settings
    }
}

function azureStore(endpoint) {
    const { AppConfigurationClient } = require('@azure/app-configuration')
    const { ManagedIdentityCredential } = require('@azure/identity')
    const client = new AppConfigurationClient(endpoint, new ManagedIdentityCredential({ clientId: process.env.AZURE_CLIENT_ID }))
    return async () => {
        const values = {}
        const settings = client.listConfigurationSettings({ keyFilter: 'graphics:*', abortSignal: AbortSignal.timeout(READ_TIMEOUT_MS) })
        for await (const { key, value } of settings) values[key] = value
        return values
    }
}

let current = null

// The settings in use, and whether generation is `available`: switched on, and with a key for the model.
async function getSettings() {
    const endpoint = process.env.APP_CONFIGURATION_ENDPOINT
    current ??= createSettings({ readStore: endpoint ? azureStore(endpoint) : null })
    const settings = await current()
    return { ...settings, available: settings.enabled && Boolean(process.env.ANTHROPIC_API_KEY) }
}

module.exports = { createSettings, getSettings }
