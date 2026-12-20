// An error the central handler answers with its status and message.
function httpError(status, message) {
    const err = new Error(message)
    err.status = status
    return err
}

module.exports = { httpError }
