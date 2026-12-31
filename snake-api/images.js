// Reads the headers of WebP and JPEG files, to know what they are whatever type a request declares.

// { type, width, height, animated } of a whole file, or null for anything else.
function readImage(file) {
    return readWebp(file) ?? readJpeg(file)
}

const text = (file, start) => file.toString('latin1', start, start + 4)

// RIFF: chunks of a name, a length and their bytes, one after the other to the end of the file.
function readWebp(file) {
    if (file.length < 12 || text(file, 0) !== 'RIFF' || text(file, 8) !== 'WEBP' || file.readUInt32LE(4) + 8 !== file.length) return null
    let canvas = null
    let picture = null
    let animated = false
    let at = 12
    while (at + 8 <= file.length) {
        const name = text(file, at)
        const start = at + 8
        const length = file.readUInt32LE(at + 4)
        if (start + length > file.length) return null
        const chunk = file.subarray(start, start + length)
        if (name === 'VP8X') {
            if (length < 10) return null
            animated ||= (chunk[0] & 0x02) !== 0
            canvas = { width: chunk.readUIntLE(4, 3) + 1, height: chunk.readUIntLE(7, 3) + 1 }
        } else if (name === 'ANIM' || name === 'ANMF') {
            animated = true
        } else if (name === 'VP8 ' || name === 'VP8L') {
            if (picture !== null) return null
            picture = name === 'VP8 ' ? lossySize(chunk) : losslessSize(chunk)
            if (picture === null) return null
        }
        at = start + length + length % 2
    }
    if (at !== file.length) return null
    // the frames of an animated one are not read: it is never accepted
    if (animated) return canvas && { type: 'image/webp', ...canvas, animated }
    if (picture === null || (canvas !== null && (canvas.width !== picture.width || canvas.height !== picture.height))) return null
    return { type: 'image/webp', ...picture, animated }
}

function lossySize(chunk) {
    if (chunk.length < 10 || chunk.readUIntBE(3, 3) !== 0x9d012a) return null
    return { width: chunk.readUInt16LE(6) & 0x3fff, height: chunk.readUInt16LE(8) & 0x3fff }
}

function losslessSize(chunk) {
    if (chunk.length < 5 || chunk[0] !== 0x2f) return null
    const bits = chunk.readUInt32LE(1)
    return { width: (bits & 0x3fff) + 1, height: ((bits >>> 14) & 0x3fff) + 1 }
}

// Marks that start a frame, which has the size: C0 to CF but the three that define tables or extensions.
const isFrame = mark => mark >= 0xc0 && mark <= 0xcf && ![0xc4, 0xc8, 0xcc].includes(mark)

// Segments of a mark, a length and their bytes, up to the picture itself, which ends the file with its own mark.
function readJpeg(file) {
    if (file.length < 4 || file.readUInt16BE(0) !== 0xffd8 || file.readUInt16BE(file.length - 2) !== 0xffd9) return null
    let size = null
    let at = 2
    while (at + 4 <= file.length) {
        if (file[at] !== 0xff) return null
        const mark = file[at + 1]
        if (mark === 0xff) {
            at++
            continue
        }
        const length = file.readUInt16BE(at + 2)
        if (length < 2 || at + 2 + length > file.length) return null
        if (isFrame(mark)) {
            if (size !== null || length < 8) return null
            size = { width: file.readUInt16BE(at + 7), height: file.readUInt16BE(at + 5) }
        }
        if (mark === 0xda) return size && { type: 'image/jpeg', ...size, animated: false }
        at += 2 + length
    }
    return null
}

module.exports = { readImage }
