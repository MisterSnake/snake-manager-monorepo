const test = require('node:test')
const assert = require('node:assert')
const { readImage } = require('../images')
const { imageFile } = require('./helpers')

const still = (type, width = 800, height = 500) => ({ type, width, height, animated: false })

test('reads the type and size of real files, whatever their form', () => {
    for (const name of ['still.webp', 'lossless.webp', 'transparent.webp']) {
        assert.deepStrictEqual(readImage(imageFile(name)), still('image/webp'), name)
    }
    for (const name of ['still.jpg', 'progressive.jpg']) {
        assert.deepStrictEqual(readImage(imageFile(name)), still('image/jpeg'), name)
    }
    assert.deepStrictEqual(readImage(imageFile('small.webp')), still('image/webp', 400, 250))
})

test('tells an animated WebP', () => {
    assert.deepStrictEqual(readImage(imageFile('animated.webp')), { ...still('image/webp'), animated: true })
})

test('refuses anything else', () => {
    assert.strictEqual(readImage(imageFile('still.png')), null)
    assert.strictEqual(readImage(Buffer.from('RIFF, not an image WEBP')), null)
    assert.strictEqual(readImage(Buffer.alloc(0)), null)
})

test('refuses a file cut at any point, without failing', () => {
    for (const name of ['still.webp', 'transparent.webp', 'animated.webp', 'still.jpg']) {
        const file = imageFile(name)
        for (let length = 0; length < file.length; length++) {
            assert.strictEqual(readImage(file.subarray(0, length)), null, `${name}, ${length} bytes`)
        }
    }
})

test('refuses a WebP that declares another size than its picture has', () => {
    const file = Buffer.from(imageFile('transparent.webp'))
    assert.strictEqual(file.toString('latin1', 12, 16), 'VP8X')
    file.writeUIntLE(399, 24, 3)
    assert.strictEqual(readImage(file), null)
})
