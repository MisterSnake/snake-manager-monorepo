// An error the central handler answers with its status and message, plus any `details` the client acts on.
function httpError(status, message, details) {
    const err = new Error(message)
    err.status = status
    err.details = details
    return err
}

module.exports = { httpError }
