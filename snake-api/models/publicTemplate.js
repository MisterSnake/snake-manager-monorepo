// One published version of a user template. Only `state` ever changes.
const mongoose = require('mongoose')
const { TEMPLATE_TYPES } = require('./userTemplate')

const STATES = ['available', 'disabled', 'removed']

const frozen = (type, extra) => ({ type, required: true, immutable: true, ...extra })

const publicTemplateSchema = new mongoose.Schema({
    template_name: frozen(String),
    nameKey: frozen(String),
    description: { type: String, default: '', immutable: true },
    template_type: frozen(String, { enum: TEMPLATE_TYPES }),
    template_version: frozen(Number),
    creator_name: frozen(String),
    creatorKey: frozen(String),
    user_id: frozen(String),
    user_template_id: frozen(String),
    publication_date: frozen(Date, { default: Date.now }),
    state: { type: String, required: true, enum: STATES, default: 'available' },
    template: frozen(mongoose.Schema.Types.Mixed),
    // the user templates it used, and its own inner templates, as inner templates of this version
    inner_templates: { type: [mongoose.Schema.Types.Mixed], default: [], immutable: true },
    template_dependency_list: { type: [mongoose.Schema.Types.Mixed], default: [], immutable: true },
    // taken from the body at publication, for the detail page
    parameters: { type: [mongoose.Schema.Types.Mixed], default: [], immutable: true },
    // as the user template had it (graphic types)
    parameter_info: { type: [mongoose.Schema.Types.Mixed], default: [], immutable: true }
}, { minimize: false })

publicTemplateSchema.index({ user_template_id: 1, template_version: 1 }, { unique: true })
publicTemplateSchema.index({ state: 1, template_type: 1, nameKey: 1, template_version: 1 })
publicTemplateSchema.index({ user_id: 1, nameKey: 1 })

module.exports = mongoose.model('PublicTemplate', publicTemplateSchema, 'public_templates')
module.exports.STATES = STATES
