# Spec Delta

## Purpose

The pictures that represent an adventure in the lists: how its author generates them from its maps, when one is required, and who can see them.

## ADDED Requirements

### Requirement: Generating the preview image
The Description panel of the adventure editor SHALL let the author generate a preview image: a picture of one map, or of an area of it, as it is when the map starts on desktop. It MUST be shown in the panel itself, without opening a dialog, a game or full screen, and without storing anything.

#### Scenario: First image
- **WHEN** the author of an adventure without an image presses "Generate image"
- **THEN** the picture of the map appears in the panel as a proposal, marked as not saved yet

#### Scenario: Another version
- **WHEN** the map has parts decided at random and the author presses "Generate again"
- **THEN** a new picture replaces the proposal

#### Scenario: Adventure without maps
- **WHEN** the adventure has no maps of its own
- **THEN** an image of a generated first map can be generated

### Requirement: Area of the map in the image
Before accepting a proposal the author SHALL be able to choose what area of the map it shows: from the whole map to 4 times larger, and any part of it. What the panel shows MUST be what is stored, sharp and at 800 x 500. Choosing the area MUST NOT draw the map again nor change anything random in it. It MUST be possible with a mouse, with the fingers on a phone, and with the keyboard.

#### Scenario: Part of a map
- **WHEN** the author zooms the proposal, drags it to a corner of the map and accepts it
- **THEN** the stored image shows that corner, with the same walls, colors and items that were on screen

#### Scenario: Large map
- **WHEN** the author generates an image of a map whose cells would be very small
- **THEN** the proposal starts zoomed on its center, and "Whole map" shows all of it

#### Scenario: Small map
- **WHEN** the author generates an image of a map of 20 x 12 cells
- **THEN** the proposal starts with the whole map

#### Scenario: Edge of the map
- **WHEN** the author drags the image beyond the edge of the map
- **THEN** it stops there, without an empty side that the zoom could avoid

#### Scenario: Wheel of the mouse
- **WHEN** the author turns the wheel over the proposal
- **THEN** it zooms at the pointer without scrolling the page, which scrolls only when there is no more zoom that way

#### Scenario: On a phone
- **WHEN** the author drags the zoomed proposal with one finger, or spreads two over it
- **THEN** the image moves or zooms, and neither the page nor its zoom do

#### Scenario: Scrolling a phone over the image
- **WHEN** the proposal shows the whole map and the author slides one finger up over it
- **THEN** the page scrolls

#### Scenario: Another version of the same map
- **WHEN** the author has chosen an area and presses "Generate again" without choosing another map
- **THEN** the new proposal shows the same area

### Requirement: Several images
An adventure SHALL have at most 5 preview images, and the first one is its cover. In the Description panel the author SHALL be able to see each one, add another while there are fewer than 5, generate one again in its place, use one as the cover, and delete one after confirming it. Two images MAY be of the same map.

#### Scenario: Adding images
- **WHEN** an adventure has 2 images and the author presses "Add image", generates one and accepts it
- **THEN** it is the third one, and the other two stay as they were

#### Scenario: Limit
- **WHEN** an adventure has 5 images
- **THEN** the panel offers no other, and the API refuses a sixth with a code that says why, also when two arrive at the same time

#### Scenario: Generating one again
- **WHEN** the author generates the second of 3 images again and accepts it
- **THEN** the new one is the second and the old one is deleted

#### Scenario: Another cover
- **WHEN** the author uses the third image as the cover
- **THEN** it is the first one, the others keep their order, and the lists show it

#### Scenario: Deleting one
- **WHEN** the author deletes the cover and confirms it
- **THEN** the next image is the cover

#### Scenario: Only image of a published adventure
- **WHEN** a published adventure has one image
- **THEN** it cannot be deleted, neither from the panel, which says why, nor through the API

### Requirement: Map shown in the image
The author SHALL be able to choose which map each image shows. Without a choice it MUST be the first map. Choosing a map MUST NOT change the image until one is generated.

#### Scenario: No choice
- **WHEN** the author generates the image without choosing a map
- **THEN** it shows the first map

#### Scenario: Maps in another order
- **WHEN** the author chose the map "Cave", accepted its image and then moves that map to another position
- **THEN** the selector still says "Cave"

#### Scenario: Chosen map deleted
- **WHEN** the chosen map is deleted
- **THEN** the selector goes back to the first map and the stored image stays

### Requirement: While the image is generated
While the image is being generated the panel SHALL say so in the place of the image, also to screen readers, and MUST NOT accept another request or another map until it ends.

#### Scenario: Waiting
- **WHEN** the author presses "Generate image" and the engine is not loaded yet
- **THEN** "Drawing the map…" is shown in the image's place, with the selector and the button disabled

#### Scenario: It cannot be drawn
- **WHEN** drawing fails
- **THEN** the panel shows a message, goes back to the image it had and lets the author try again

### Requirement: Accepting the image
A proposal SHALL be stored only when the author presses "Use this image", without saving the other fields of the panel. Until then the stored image MUST stay, and "Cancel" MUST go back to it.

#### Scenario: Accepting
- **WHEN** the author presses "Use this image"
- **THEN** the image is stored and the lists show it, and an unsaved description is still unsaved

#### Scenario: Cancelling
- **WHEN** an adventure with an image has a proposal and the author presses "Cancel"
- **THEN** the panel shows the stored image again

#### Scenario: Storing fails
- **WHEN** the server does not store the image
- **THEN** a message is shown and the proposal stays, to be sent again

### Requirement: The image shows what is saved
The image SHALL be drawn from the adventure as last saved. While there are unsaved changes the panel MUST say that the image will not have them.

#### Scenario: Unsaved walls
- **WHEN** the author has drawn walls without saving them and generates the image
- **THEN** the panel says that unsaved changes are not in the image, and the picture does not have those walls

### Requirement: Image required to publish
A draft SHALL NOT be published without a preview image, neither from the editor nor through the API. An adventure already published without one MUST stay published and editable.

#### Scenario: Draft without an image
- **WHEN** the author opens the Description panel of a draft without an image
- **THEN** the publish switch is disabled, with the reason beside it

#### Scenario: Draft with an image
- **WHEN** the author accepts an image for that draft
- **THEN** the switch can be used without reloading the page

#### Scenario: Request to the API
- **WHEN** a request changes a draft without an image to published
- **THEN** the API refuses it with a code that says why, and saves nothing of that request

#### Scenario: Published before images existed
- **WHEN** the author of a published adventure without an image changes its description
- **THEN** it is saved and the adventure stays published

#### Scenario: Unpublished and published again
- **WHEN** that author unpublishes the adventure and tries to publish it again
- **THEN** an image is required

### Requirement: Notice of an outdated image
When the map that an image shows, or what it takes from the global settings or from templates, has changed since the image was generated, the panel SHALL say so for that image, also while another one is shown large. The notice MUST NOT block publishing, saving or playing.

#### Scenario: Map changed
- **WHEN** the author saves new walls in the map of the image
- **THEN** the panel says that the map has changed since the image was generated, and offers to generate a new one

#### Scenario: Another map changed
- **WHEN** the author changes only a map that the image does not show
- **THEN** there is no notice

#### Scenario: Another first map
- **WHEN** the image is of the first map and the author moves another map to the first place
- **THEN** the notice is shown

#### Scenario: Template changed
- **WHEN** a user template used by that map changes and the author opens the adventure
- **THEN** the notice is shown

### Requirement: Who can see an image
The images of a published adventure SHALL be available to any signed-in user, and those of a draft only to its author. Only its author can add, replace, order or delete them. They MUST be deleted with their adventure.

#### Scenario: Image of a draft
- **WHEN** another user asks for the image of a draft
- **THEN** the API answers as if it did not exist

#### Scenario: Without a session
- **WHEN** a request without a session asks for an image
- **THEN** it is refused

#### Scenario: Replacing another author's image
- **WHEN** a user sends an image for an adventure that is not theirs
- **THEN** it is refused and the stored one stays

#### Scenario: Adventure deleted
- **WHEN** the author deletes the adventure
- **THEN** its images are deleted too

### Requirement: Accepted files
The API SHALL accept only still WebP or JPEG images of 800 x 500 pixels and at most 100 KB, whatever type the request declares. The editor MUST produce one that is accepted in every supported browser.

#### Scenario: Another file
- **WHEN** a request sends a PNG or a text declared as `image/webp`
- **THEN** it is refused and nothing is stored

#### Scenario: Too large
- **WHEN** a request sends more than 100 KB
- **THEN** it is refused and nothing is stored

#### Scenario: Browser that does not make WebP
- **WHEN** the author generates the image in a browser that cannot encode WebP
- **THEN** a JPEG is stored, and everybody sees it

#### Scenario: Board with much detail
- **WHEN** the first file made is over the limit
- **THEN** the editor lowers its quality until it fits, without asking the author

### Requirement: Images of an adventure at their size
Clicking an adventure in a list SHALL show all its images, one at a time, starting with the cover, at 800 x 500 pixels, or smaller and whole where the screen is smaller, never enlarged. With more than one, the user SHALL be able to go to each of the others, also with the keyboard, and see which one it is of how many. The images other than the cover MUST be asked for only then.

#### Scenario: Opening an adventure
- **WHEN** the user clicks an adventure with 3 images on a wide screen
- **THEN** its cover is shown at 800 x 500, the other two are asked for, and the user can go through the three

#### Scenario: Small screen
- **WHEN** the same is done on a phone
- **THEN** each image takes the available width, whole

#### Scenario: One that cannot be loaded
- **WHEN** one of the images cannot be loaded
- **THEN** its place says so, and the others are shown

### Requirement: Images loaded in the lists
A list SHALL ask for the cover of an adventure only when its card comes into view, and MUST NOT ask for the other images until the adventure is clicked. It MUST NOT ask for one for an adventure without an image. An image already downloaded MUST NOT be downloaded again until the author changes it.

#### Scenario: Cards out of view
- **WHEN** a list with 20 adventures opens and 4 cards are in view
- **THEN** only the covers of the cards in view are asked for

#### Scenario: Coming back to the list
- **WHEN** the user leaves the list and comes back
- **THEN** the images are shown without asking for them again

#### Scenario: New image
- **WHEN** the author accepts another image and a user loads the list again
- **THEN** the user sees the new one
