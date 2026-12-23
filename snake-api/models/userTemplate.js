const mongoose = require('mongoose')
const { GRAPHIC_TYPES } = require('../templates/graphics')

const TEMPLATE_TYPES = ['fruit_item', 'fail_strategy_list', ...GRAPHIC_TYPES]

const userTemplateSchema = new mongoose.Schema({
    userId: { type: String, required: true },
    name: { type: String, required: true, maxlength: 100 },
    // the name as compared for uniqueness: trimmed and lowercased
    nameKey: { type: String, required: true },
    public_name: { type: String, default: '' },
    enabled: { type: Boolean, required: true, default: true },
    description: { type: String, default: '', maxlength: 2000 },
    template_type: { type: String, required: true, enum: TEMPLATE_TYPES, immutable: true },
    template: { type: mongoose.Schema.Types.Mixed, required: true },
    // its own building blocks: `{ template_name, _editor: { kind }, template_value }`, usable only by it
    inner_templates: { type: [mongoose.Schema.Types.Mixed], default: [] },
    // graphic types only: `{ name, label, type, min?, max?, step? }` for the parameters of the body
    parameter_info: { type: [mongoose.Schema.Types.Mixed], default: [] },
    template_hash: { type: String, required: true },
    last_published_hash: { type: String, default: '' },
    last_published_version: { type: Number, default: 0 },
    template_dependency_list: { type: [mongoose.Schema.Types.Mixed], default: [] }
}, {
    // a template body may hold empty objects
    minimize: false,
    timestamps: { createdAt: 'creation_date', updatedAt: 'modification_date' }
})

userTemplateSchema.index({ userId: 1, nameKey: 1 }, { unique: true })

const nameKey = name => name.trim().toLowerCase()

module.exports = mongoose.model('UserTemplate', userTemplateSchema, 'user_templates')
module.exports.TEMPLATE_TYPES = TEMPLATE_TYPES
module.exports.nameKey = nameKey
