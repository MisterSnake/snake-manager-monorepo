# Design

## Context

See proposal.md for the motivation. What shapes the approach:

- The lists carry no `configuration`, and every read of the API needs a session: an `<img>` cannot send the token.
- The API is one container of 0.25 CPU and 0.5 GB that stops when idle. The database is the free tier: 32 GB, no backups.
- `express.json()` keeps its default limit of 100 KB, so an image inside the `PATCH` of an adventure could make a save fail.
- The Description panel sends `ready` with every save, also when only the description changed.
- The site's CSP allows `data:` images, not `blob:` ones.
- `AdventureContext` holds the configuration as last loaded or saved, and its expanded form.

## Goals / Non-Goals

**Goals:**
- Lists as light as today for who sees no card, and no request for an adventure without an image.
- The rule for publishing holds in the API, not only in the editor.

**Non-Goals:**
- Images uploaded by the author, made by the AI or composed of several maps.
- Any order of the images but which one is the cover.
- Images without a session, for example for links shared elsewhere.
- Generating images by itself, or for adventures already published.
- Proving that an image shows the map: see Risks.

## Decisions

### 1. The author's browser draws it

The engine runs only in a browser. The author generates the image, and everybody downloads the same small file.

*Alternatives*: each visitor draws the maps (up to 20 expanded configurations per page, and a random map would look different on each visit); the API draws them (a canvas and the private engine in a small container). Rejected.

### 2. Images in a collection of their own

Collection `adventure_previews`, one document per image: `_id` (its `version`, random), `adventure_id` (indexed), `image` (binary) and `content_type`. An image never changes: another one is another document. The adventure gets the list `previews`, at most 5 of `{ version, map_id, map_index, fingerprint }`, which the lists and the publishing rule read without touching the images. The first one is the cover.

The image is written first and the adventure after it, with one conditional update of that list only, so it cannot overwrite a save of the configuration, and the limit and the rules hold with requests at the same time. When the update does not apply, the new image is deleted. What is taken out of the list is deleted afterwards: a failure in between leaves at worst an image that nobody asks for. The list has no default value: a default would be written by the next save of an old adventure. Deleting the adventure deletes its images.

At 5 images of 100 KB at most, 10,000 adventures take 5 GB at worst, and about 1 GB with the usual sizes. If they are lost, each author can generate theirs again.

*Alternative*: Azure Blob Storage. Rejected for now: a storage account, a role and an identity (today the API has one only with `graphicsGeneration=true`), a second place to delete from, an emulator for local work, and no longer free. It would make sense with much more traffic or public images; only the routes below would change.

### 3. Routes

All under `/adventures/:id/preview-images`. The ones that change something are the owner's and answer `{ previews }`, the whole list.

| Route | What |
|---|---|
| `POST /` | Adds an image at the end. 409 `preview_images_full` when there are 5 |
| `PUT /:version` | Replaces one, in its place |
| `POST /:version/cover` | Moves one to the first place |
| `DELETE /:version` | Deletes one. 409 `preview_image_required` for the only one of a published adventure |
| `GET /:version` | The bytes: to the owner, and to anybody signed in while the adventure is published. 404 otherwise, without saying why |

- The body of `POST /` and `PUT` is the bytes of the image; the query has `fingerprint`, and `map_id` or `map_index` (neither: the first map). They have a parser and a limit of their own (100 KB), apart from the JSON one.
- They accept WebP and JPEG of exactly 800 x 500, still, judged by their bytes and not by the declared type: a small reader of both headers, without a new dependency. The size is checked because a small file can declare an enormous picture.
- The `GET` answers `Cache-Control: private, max-age=31536000, immutable`, since an address never gives another image, with `X-Content-Type-Options: nosniff`.
- The lists add `preview_versions` to each item, in order: the cover is known without another request, and a click knows which others to ask for. `GET /adventures/:id` gives `previews` only to the owner.

### 4. Publishing

`PATCH /adventures/:id` answers 409 with `code: 'preview_image_required'`, saving nothing, when it would change `ready` from false to true without any image. Comparing with the stored value matters: the panel always sends `ready`, and an adventure published before this change must still be able to save its description.

For the same reason a published adventure keeps at least one image once it has some: its only one can be replaced, not deleted.

The editor disables the switch, or the button that deletes, with the reason beside it, and also understands the 409.

### 5. Generating in the panel

`adventure-preview` gets a `preview-images` component (its look is decision 12). A strip has a small picture of each stored image, in order, the cover marked, and "Add image" while there are fewer than 5. The chosen one is shown large, with its map and its actions: generate it again (the accepted picture replaces it in its place), use it as the cover, delete it (asks first, in the same place). "Add image" shows an empty frame whose accepted picture is added at the end.

The large frame has four states: none or stored, generating, proposed and saving. The component keeps the proposal in memory; the stored images stay until "Use this image". With a proposal the strip is disabled, so none is lost by accident.

1. It shows the message and waits for a painted frame, because drawing blocks the page.
2. It takes `AdventureContext`'s expanded configuration, the one as last loaded or saved. Unsaved sections are not in it, and the panel says so when there are some (`unsavedSections`).
3. The engine draws the map for desktop on a canvas outside the page, larger than the image (decision 11).
4. The author frames it: the whole board, or an area, on an 800 x 500 canvas over the dark blue of the site.
5. "Use this image" encodes that canvas, as below.

"Use this image" sends it by itself: it does not depend on the panel's Save Changes, nor saves its other fields.

*Alternative*: a dialog. Rejected by the user: the choice of map, the image and the switch are better seen together.

### 6. WebP, or JPEG where the browser cannot make it

Safari shows WebP but does not encode it from a canvas: it returns a PNG without an error, and a PNG of a board does not fit in 100 KB. So the editor asks for WebP, looks at the type it got, and asks for JPEG when it is another one. Both start at quality 0.8, and go down in steps while the file is over the limit.

Measured with the four generic boards at 800 x 500: 11 KB in WebP, 25 KB in JPEG, 124 to 136 KB in PNG; with a much more detailed picture, 27, 48 and 514 KB.

### 7. Which map

`map_id` is the map's `_editor.id`, so the choice survives a new order or name. A map saved before those ids existed has none until its next save, so `map_index` is kept instead. The first map is stored as neither: it is always the one that is first. A chosen map that no longer exists counts as the first one, and the selector shows it so.

The list of maps is the one of the saved configuration, the same that is drawn. An adventure without maps offers only "First map", which the engine generates.

### 8. Knowing that the map has changed

The fingerprint is a SHA-256 of what the engine's resolver gives for that map on desktop: its sections and the global ones, templates applied, with the keys in order and without the editor's own data. The editor compares it when the panel opens and after each save; the API only keeps it. As it uses the expanded configuration, it also sees a change in a user template. Without the engine, or while the configuration cannot be expanded, there is no notice.

It can warn about something that is not in the picture, such as the lives. That is accepted, because it does not block; a list of the keys that are visible would be wrong with each new engine.

### 9. In the lists

`map-thumbnail` gets the adventure's id and the version of its cover. It asks for the image only once the card is in view (`injectVisible`), through `AdventureService`, and shows it as a `data:` address. A root service keeps the ones already read, by version. Without a version, while it loads or if it fails, it shows the generic board. The zoom that hides the margins of the generic pictures does not apply to the real ones.

### 10. All the images of an adventure

`adventure-images` shows one image at its size, 800 x 500: smaller where the screen is, never larger. With more than one it has arrows, small pictures to choose and "2 of 5". It asks for the images that are not kept yet when it is created, which is on the click.

- In the author's list it is in the details that a click already opens below the row.
- In the published list, which has no details, a click on a card (except on PLAY) opens a dialog with the name, the images, the whole description and PLAY. The picture of the card is a button, for the keyboard. An adventure without images shows its generic board there.

*Alternative*: the other images in the lists' answer, or asked for with the cover. Rejected: up to 5 times the traffic for adventures nobody opens.

### 11. Framing an area of the map

A board of 40 x 25 cells has cells of 20 pixels in the image and of 6 in a card: it says little. So the proposal can be zoomed, from the whole board to 4 times, and moved. Only the editor changes: the engine takes the size of the picture, which does not change the board, and the API still gets 800 x 500.

- The map is drawn once, at 4 times the size of the image (3 on a touch device, to spare its memory: the last steps of the zoom are slightly enlarged there), and every framing is a part of that drawing. Drawing again for each one would change what is random and block the page.
- The canvas on the page is the 800 x 500 one that is encoded, so what is seen is what is stored. A framing is a zoom and the point of the board at the centre, always corrected so that the board fills what it can: no empty side that the zoom could avoid.
- It starts with cells of at least 32 pixels, centred: a board of up to 25 x 15 whole, one of 40 x 25 at 1.6. The columns come from the engine (`variablesIniciales`). "Generate again" over a proposal of the same map keeps the framing.
- Mouse: drag, and the wheel, which zooms at the pointer (asked for by the user). Where the zoom ends, such as zooming out of the whole map, it scrolls the page. Touch: one finger moves, two zoom and move. While the board is whole, one finger scrolls the page (`touch-action: pan-y`), so the image is no trap; zoomed, it moves the image (`none`). Keyboard: arrows, + and -. For everybody, a slider and "Whole map".
- The framing is not stored: another one of a stored image means generating it again.
- The fingerprint is still of the whole map.

*Alternatives*: a rectangle marked over the whole map (too small in the panel, worse on a phone); the best area chosen by the editor (hard to get right); centring on the snake (the engine would have to say where it is).

### 12. Look of the Description panel

It looks like a section of the editor: a `group-title` with its gold line over white tiles, with a picture on a tile of color. At the left the adventure: name, description and publishing, a tile each, with their Save and Cancel. At the right the images: the chosen one always large, a strip of the 5 places beside it, as high as it, and below the map and the actions. On a phone it is one column, with the strip below the image.

*Alternatives*: dark headers with framed cards, and mock-ups of other styles (a game cover, a collectible card, a level selection, a mosaic, a journal, a photo studio). Rejected by the user: they did not look like the rest of the editor, or the image was not in view.

## Risks / Trade-offs

- [The engine cannot draw a map outside a game] → the spike of `engine-map-preview` comes first; nothing here starts before its result.
- [An author sends, outside the editor, an image that is not of the map] → only the format and size can be checked. It is the same trust as in names and graphics today; a wrong one is removed by hand in the database.
- [Many images through a small API] → only the covers of the cards in view, the others on a click, kept a year by the browser, none for adventures without an image.
- [An image kept by a browser after unpublishing] → accepted: that person had already seen it.
- [Old site with the new API] → publishing a draft fails with the general message until the site is deployed, minutes later.

## Migration Plan

1. Release engine 1.11.0. An older site ignores the new function.
2. Merge this repo. The workflows of the API and of the site start together, and the API may finish later: until then "Use this image" fails with a message and keeps the proposal.
3. No migration of data: the collection creates itself, and an adventure without `previews` has no image.

Rollback: the previous API ignores the field and the collection, and publishes without an image.
