# HyperSnake graphics format (API 1.11.0)

How to write a graphic for HyperSnake as JSON. Written for a language model that generates or edits graphics.

A graphic is one JSON object with an `animation`: shapes drawn in order, whose sizes, positions and colors can change over time. There are no images, scripts or CSS. An unknown key or an invalid value is an error, so use only what is described here.

## The object

```json graphic item
{
  "animation": [
    { "circle": { "size": 100, "color": { "red": 0, "green": 0, "blue": 0 } } },
    { "sphere": { "size": 95, "color": { "red": 150, "green": 0, "blue": 0 } } }
  ]
}
```

| Key | Value |
|---|---|
| `animation` | Required. A frame, or a list of frames. The first is behind, the last in front. |
| `duration` | Whole number of turns the animation lasts, 1 or more. Default 1. |
| `rotate` | `true`: the drawing looks to the right and is turned toward where the entity moves. `{"start_position": "up"}` if it is drawn looking `up`, `down` or `left`. Without it, it is never turned. |
| `displacement` | `true`: slides from cell to cell. `false`: jumps. Leave it out: the entity decides. Never use it in items, walls or effects. |
| `force_static` | Only for a graphic that does not change over time: `"clip"` cuts what is outside the cell, `"fit"` shrinks it to fit. |

## Units

- `size`: 100 is a shape as wide as 90% of the cell. To fill the cell use about 110.
- `position`: `{"x": 0, "y": 0}` is the centre of the cell and 100 is half a cell, so the cell goes from -100 to 100. `x` grows to the right and `y` grows **down**.
- Angles are degrees, clockwise on the screen; 0 points to the right and 90 points down.
- Color channels go from 0 to 255.

Items, enemies, walls and the snake should stay inside their cell (from -100 to 100). Effects can be much larger: a cell is 200 units.

## Types of graphic

| Type | What it is | How it plays | `conditions` it can use |
|---|---|---|---|
| `snake_head` | The head | Repeats every `duration` turns | `action`, `state`, `direction` |
| `snake_body` | One cell of the body | Repeats | `state`, `direction` |
| `item` | A fruit or other item | Repeats | none |
| `enemy` | An enemy | Repeats | `direction` |
| `wall` | One wall cell | Repeats | none |
| `effect` | Something that happens once: an item eaten, a crash | Plays once for `duration` turns, then disappears | none |

A turn is short, usually between 0.05 and 0.25 seconds. An effect usually lasts 4 to 12 turns.

## Frames

A frame is **exactly one shape**, or a group. These keys can go beside the shape or inside it: `position`, `size`, `conditions`, `z_index`, `layer_id`, `rotation`, `blend`, `glow`, `repeat`, `trail`, `scale_x`, `scale_y`, `fill`.

| Shape | Drawing | Its own keys |
|---|---|---|
| `circle` | Flat circle | |
| `sphere` | Ball with volume, lit from the upper left | `light_colors`, `softness`, `degradation_direction`, `keep_graphic_defaults` |
| `beveled_block` | Square with four slanted sides, as wide as `size` | `beveled_proportion`, `bevel_composition`, `transparency`, `keep_graphic_defaults` |
| `star` | Flat star | `points` (default 5) |
| `volume_star` | Star with volume | `points` |
| `polygon` | Filled polygon | `coordinates`: at least 3 points from 0 to 100 over a square as wide as `size`; (50, 50) is its centre |
| `beam` (or `line`) | Segment | `from` (default 0, 0), `to` (default 100, 0), `width` (default 10), all in units of position, and `cap`: `round` or `flat` |

Every shape takes `color` (default white), `size` (default 100) and `position` (default the centre).

- `position` can be a **list**: one copy in each position.
- In `coordinates` and `points`, a point that leaves out `x` or `y` keeps the one of the point before.
- `z_index` (default 1): the lower ones are drawn first.

A **group** has `frames` instead of a shape. Its `position`, `size` (a percentage, constant), `rotation`, `blend`, `glow`, `repeat` and `trail` apply to everything in it, and its position is added to theirs. A group has no `color`, `fill`, `scale_x` or `scale_y`.

```json graphic item
{
  "duration": 6,
  "animation": [
    { "sphere": { "size": 45, "color": { "red": 230, "green": 180, "blue": 0 } } },
    {
      "rotation": { "linear_function": { "a": 60, "b": 0 } },
      "frames": [
        { "sphere": { "size": 22, "color": { "red": 0, "green": 120, "blue": 220 } }, "position": [{ "x": 65, "y": 0 }, { "x": -65, "y": 0 }] }
      ]
    }
  ]
}
```

### Light of a sphere

A sphere goes from its `color` at the edge to a lighter highlight. These keys change it, and none of them takes functions:

- `light_colors`: the lights it fades through, from the edge to the highlight. Each one is a color with an `intensity` from 0 to 100 (100 if left out), the percentage of it that is mixed into the result of the one before. A light only lightens; with `"blend": "normal"` the color moves toward the light instead, so one darker than the sphere darkens it. With `[]` it fades to white, as usual.
- `softness`: from 1 to 100, how fine the fade is. 40 is usual; a large sphere may need more.
- `degradation_direction`: where the highlight is, in degrees. 225, the upper left, is usual. It does not turn with the drawing.

A red ball under a violet light, with a cold highlight:

```json graphic item
{
  "animation": [
    {
      "sphere": {
        "size": 95,
        "color": { "red": 150, "green": 0, "blue": 0 },
        "light_colors": [{ "red": 150, "green": 0, "blue": 200, "intensity": 10 }, { "red": 150, "green": 200, "blue": 200, "intensity": 50 }],
        "softness": 60,
        "degradation_direction": 270
      }
    }
  ]
}
```

### Beveled blocks

- `beveled_proportion`: width of each slanted side, in percent of the block, from 0 to 50. 25 is usual; with 50 the sides meet in the centre.
- `bevel_composition`: a list of tints of the sides. Each one has a `direction` (`up`, `down`, `left` or `right`) and either `lighten`, from -255 to 255, added to each channel, or a `color` with an `intensity` from 0 to 100. The side moves toward that color, and can darken; with `"blend": "screen"` it only lightens. Those of one side apply in order, starting from the color of the block. A side without any has the color of the block. Without the list, the sides are lit from above.
- `transparency`: from 0 to 100, for the whole block at once.

They do not take functions; `color`, `size` and the keys of every shape do.

A map can have a style for all its spheres and blocks, which gives them the keys that they leave out. With `"keep_graphic_defaults": true` a shape ignores it: use it only when the style would spoil the drawing.

### Conditions

`conditions` draws a frame only in a situation: `{"action": "eating"}`, or a list of which any must hold. Keys left out accept anything. A frame without conditions is always drawn. They only work in the frames of `animation`, not inside a group.

- `action`: `moving`, `eating`, `crashing_wall`, `crashing_enemy`
- `state`: `normal`, `poisoned`, `burned`, `frozen`, `electrocuted`, `dead`
- `direction`: `up`, `down`, `left`, `right`

To turn a drawing toward where it moves use `rotate`, not a frame for each direction.

### Look of a frame

| Key | Effect |
|---|---|
| `rotation` | Degrees the shape is turned around its position; a group turns everything in it around its own. |
| `scale_x`, `scale_y` | Stretch a shape before turning it. A circle with `scale_y` 0.5 is an ellipse. |
| `glow` | Halo: `true`, its width in units of position, or `{"blur": 25, "color": {...}}`. It also takes space: count it when staying inside the cell. |
| `blend` | `additive` (light: fire, lasers), `screen`, `multiply`, `normal`. |
| `fill` | Gradient instead of `color`: `{"linear_gradient": {"from": {"x": 0, "y": 50}, "to": {"x": 100, "y": 50}, "colors": [...], "stops": [0, 100]}}` or `{"radial_gradient": {"center": {"x": 50, "y": 50}, "radius": 50, "inner_radius": 0, "colors": [...]}}`. Points go from 0 to 100 over the shape; in a `beam`, `x` goes along it and `y` across. Two or more colors; `stops`, if given, one for each. |
| `repeat` | 1 to 256 copies. In each one `index` is different and each `random` gives another value. |
| `trail` | Copies left behind by something that moves: `true`, a number from 1 to 32, or `{"count": 4, "delay": 0.04, "unit": "normalized", "fade": 0.8, "shrink": 0, "cyclic": false}`. `delay` is a part of the animation, or turns with `"unit": "turns"`. Use `cyclic` in what repeats. |

## Time

Two clocks can drive a value:

- **normalized**: from 0 at the start of the animation to 1 at its end.
- **turns**: 0, 1, 2... up to `duration`.

For effects use the normalized one. For what repeats (everything else) the end must meet the start: use turns and complete whole cycles in `duration`. With `duration` 6, `{"linear_function": {"a": 60, "b": 0}}` turns 360 degrees and starts again without a jump.

## Values

Where a number goes, a function can go, and functions can be nested. An object has exactly one function.

| Function | Result |
|---|---|
| `{"linear_function": {"start": 50, "end": 10}}` | From `start` to `end` over the animation. |
| `{"linear_function": {"a": 60, "b": 5}}` | a × turns + b. |
| `{"easing_function": {"start": 0, "end": 100, "type": "ease_out"}}` | Types: `linear`, `ease_in`, `ease_out`, `ease_in_out`, `ease_in_cubic`, `ease_out_cubic`, `ease_in_out_cubic`, `back_out`, `elastic_out`, `bounce_out`. |
| `{"power_function": {"start": 0, "end": 100, "exponent": 2}}` | `exponent` above 0: 2 speeds up, 0.5 slows down. |
| `{"exponential_function": {"start": 0, "end": 100, "rate": 3}}` | Negative `rate`: starts fast. |
| `{"logarithmic_function": {"start": 0, "end": 100, "rate": 9}}` | Starts fast, slows down. `rate` above -1. |
| `{"steps_function": {"start": 0, "end": 100, "steps": 4}}` | In jumps. |
| `{"path_function": {"values": [0, 80, 20], "calibrators": [0, 70, 100], "smooth": true, "closed": false}}` | Goes through every value; `calibrators`, one for each, say when (0 to 100). `closed` returns to the first. |
| `{"bezier_function": {"values": [0, 150, 100]}}` | Curve from the first to the last, pulled by the others. |
| `{"sen": 45}`, `{"cos": 45}`, `{"tan": 45}` | Of an angle in degrees. |
| `{"sen": {"a": 90, "b": 0}}` | Sine of a × turns + b degrees: with `a` 90, a cycle every 4 turns. Also `cos` and `tan`. |
| `{"add": [1, 2]}`, `{"product": [2, 3]}`, `{"min": [1, 2]}`, `{"max": [1, 2]}` | Of two or more values. To subtract, add a product by -1. |
| `{"clamp": {"value": 5, "min": 0, "max": 1}}`, `{"abs": -3}`, `{"mod": {"value": 7, "divisor": 3}}`, `{"pow": {"base": 2, "exponent": 3}}`, `{"f_sqrt": 9}` | Mathematics. |
| `{"time": "normalized"}`, `{"time": "turns"}` | The clock itself. |
| `{"time": {"from": 0.5, "to": 0.7}}` | 0 before `from`, 1 after `to`, rising in between: to make something happen in a part of the animation. |
| `{"random": {"min": 10, "max": 30}}` | A random number that does not change over time, another in each copy of `repeat`. `"integer": true` for whole numbers, `"shared": true` for the same in every copy. |
| `{"index": "value"}` | Number of the copy of `repeat`: 0, 1, 2... `"fraction"` is index / count (to spread angles); `"normalized"` goes from 0 to 1. |

The `*_function` ones, except `linear_function`, also take `progress`, a value from 0 to 1 that replaces the normalized clock, and `relative_period`, how many times it repeats in the animation. In what repeats, give `progress` in turns: `{"linear_function": {"a": 0.25, "b": 0}}` completes one round every 4 turns.

`repeat`, `trail`, `duration`, `rate`, `exponent`, `steps`, `calibrators`, `stops`, `relative_period` and `z_index` do not take functions.

## Positions that move

Instead of `{"x": ..., "y": ...}` (each of which can be a function), a position can be:

- `{"circle_movement": {"radius": 50, "angle": {"initial": 0, "final": 360}, "clockwise": true}}`. `angle` can also be a function, as `{"linear_function": {"a": 90, "b": 0}}` for a lap every 4 turns.
- `{"ellipse_movement": {"radius_x": 80, "radius_y": 40, "rotation": 30, "angle": ...}}`
- `{"path_movement": {"points": [...], "closed": true, "smooth": true, "progress": ...}}`: goes through 2 or more points.
- `{"bezier_movement": {"points": [...], "progress": ...}}`: a curve from the first point to the last, pulled by the others.

## Colors

`{"red": 0, "green": 160, "blue": 0, "alpha": 255}`: channels take functions, those left out are 0 and `alpha` is 255. At least one of red, green and blue is needed. There are no names or hexadecimal colors. A color can also be:

- `{"gradient": [c1, c2, c3]}`: changes from one to the next over the animation. For what repeats, end with the first one. (For a gradient over the shape, use `fill`.)
- `{"alternate": [c1, c2], "alternate_interval": 1}`: another one each turn.
- `{"options": [c1, c2, c3]}`: one of them at random, in each copy.
- `{"random_similar_color": {"color": c, "maximum_variation": 10}}`: each channel varies at random up to 10%.
- `"{{map_base_color}}"`: the color of the map. `"{{map_background_base_color}}"`: that of its background.

These operations make a color from others. They can be nested, and are the best way to get shades that follow the color of the map:

- `{"light": {"color": c, "quantity": 20}}`: 20% closer to white (0 to 100).
- `{"darken": {"color": c, "quantity": 20}}`: 20% closer to black (0 to 100).
- `{"offset_channels": {"color": c, "quantity": -30}}`: adds the same amount to red, green and blue (-255 to 255).
- `{"rotate_hue": {"color": c, "degrees": 180}}`: turns the hue. 180 is the opposite color, 30 a neighbor. A grey does not change.
- `{"saturate": {"color": c, "quantity": 40}}`: more color, up to 100, or less, down to -100, which is a grey.
- `{"accentuate": {"color": c, "percentage": 50, "cut_percentage": 100}}`: moves each channel away from the average of the three, up to `cut_percentage` percent of 255.
- `{"bring_closer": {"color1": c1, "color2": c2, "percentage": 50}}`: a mixture; 0 is the first color and 100 the second.
- `{"multiply_colors": {"color1": c1, "color2": c2}}`: channel by channel, as a color seen through a filter of the other: it only darkens.
- `{"screen_colors": {"color1": c1, "color2": c2, "percentage": 60}}`: the first color under a light of the second, with that strength (100 if left out): it only lightens, with a touch of the second color. The lights of a sphere work like this.

The amounts can change over time, as any value: `{"darken": {"color": c, "quantity": {"path_function": {"values": [0, 60], "closed": true}}}}`.

Only in a `wall`, `"{{cell_generated_color}}"` is the color generated for that wall: the color of the map with a small random change. Walls with it are not all equal, and all its uses in one wall are the same color, so a border can be a darker shade of its own face. In the other types it is an error.

## Variables

A text such as `"{{map_current_level}}"` can go where a number goes. Useful ones: `{{map_current_level}}`, `{{map_x_dimension}}` and `{{map_y_dimension}}` (columns and rows of the board), `{{map_required_fruits}}`, `{{map_enemy_number}}`, `{{game_chosen_difficulty}}`. The color variables `{{map_base_color}}` and `{{map_background_base_color}}` only go where a color goes. The `current_*` variables cannot be used in graphics.

In a `wall`, `"{{x}}"` and `"{{y}}"` are the column and the row of the cell, from 0. In the other types they are 0. Each cell is then a graphic of its own, so keep those simple.

## Limits

A graphic over a limit is not used. Copies multiply: a shape with `repeat` 20 and `trail` 4 is 100 layers, and inside a group with `repeat` 10 it is 1000.

| Limit | Maximum |
|---|---|
| Layers: shapes, counting every copy of `repeat`, `trail` and lists of positions | 1000 |
| Different images: each look a shape has over time counts, and so does each direction | 12000 |
| Area of those images, in cells | 14000 |
| Calculated steps: about 30 for each turn, for each layer that changes and again for its position | 300000 |

No shape can be longer than 64 cells. The walls of a map that use `{{x}}` or `{{y}}` share one set of limits.

In practice: moving a shape is cheap; changing its size, color or rotation is not, and less so if it is large. Keep items, enemies, walls and the snake under 20 layers, and effects under 150. The slower the game, the more steps a turn has.

## Templates and parameters

A graphic can be a template, so that whoever uses it can change some values. In the body of the template, each value that can be changed is a parameter with its default:

`{"template_parameter": "size", "default_value": 80}`

A parameter can replace any value: a number, a color, a list. Always give `default_value`: the graphic must be complete without choosing anything. Use clear names in English with underscores.

A graphic can also define **inner templates**, for parts used more than once. They go in `define_templates` of the same object, and only that graphic sees them. They are used with `{"template": "name"}`, or with parameters: `{"template": {"template_name": "name", "size": 30}}`. Other keys beside `template` replace those of the result.

```json template item
{
  "define_templates": [
    {
      "template_name": "eye",
      "template_value": {
        "frames": [
          { "circle": { "size": 34, "color": { "red": 255, "green": 255, "blue": 255 } } },
          { "circle": { "size": 16, "color": { "template_parameter": "pupil", "default_value": { "red": 0, "green": 0, "blue": 0 } } } }
        ],
        "position": { "x": { "template_parameter": "x", "default_value": 0 }, "y": -15 }
      }
    }
  ],
  "animation": [
    { "sphere": { "size": { "template_parameter": "size", "default_value": 95 }, "color": { "template_parameter": "color", "default_value": { "red": 200, "green": 60, "blue": 60 } } } },
    { "template": { "template_name": "eye", "x": -32 } },
    { "template": { "template_name": "eye", "x": 32, "pupil": { "red": 0, "green": 0, "blue": 160 } } }
  ]
}
```

## One example of each type

### Snake head

Drawn looking to the right, with an open mouth when it eats.

```json graphic snake_head
{
  "rotate": true,
  "animation": [
    { "sphere": { "size": 100, "color": { "red": 0, "green": 130, "blue": 60 } } },
    { "circle": { "size": 24, "color": { "red": 255, "green": 255, "blue": 255 } }, "position": [{ "x": 25, "y": -45 }, { "x": 25, "y": 45 }] },
    { "circle": { "size": 12, "color": { "red": 0, "green": 0, "blue": 0 } }, "position": [{ "x": 32, "y": -45 }, { "x": 32, "y": 45 }], "conditions": [{ "state": "normal" }, { "state": "initial" }] },
    { "circle": { "size": 20, "color": { "red": 150, "green": 0, "blue": 0 } }, "position": [{ "x": 25, "y": -45 }, { "x": 25, "y": 45 }], "conditions": { "state": "dead" } },
    { "polygon": { "size": 70, "coordinates": [{ "x": 30, "y": 50 }, { "x": 100, "y": 15 }, { "x": 100, "y": 85 }], "color": { "red": 90, "green": 0, "blue": 0 } }, "position": { "x": 25, "y": 0 }, "conditions": { "action": "eating" } }
  ]
}
```

### Snake body

```json graphic snake_body
{
  "rotate": true,
  "animation": [
    { "circle": { "size": 98, "color": { "red": 0, "green": 60, "blue": 30 } } },
    { "sphere": { "size": 90, "color": { "red": 0, "green": 130, "blue": 60 } } },
    { "circle": { "size": 36, "color": { "red": 170, "green": 210, "blue": 60 } }, "scale_y": 0.5 }
  ]
}
```

### Item

A golden star that beats once every 4 turns and shines.

```json graphic item
{
  "duration": 4,
  "animation": [
    {
      "volume_star": {
        "points": 5,
        "size": { "add": [76, { "product": [8, { "sen": { "a": 90, "b": 0 } }] }] },
        "color": { "red": 220, "green": 170, "blue": 0 }
      },
      "glow": { "blur": 8, "color": { "red": 255, "green": 230, "blue": 120 } }
    }
  ]
}
```

### Enemy

It has the same look in every direction, and spikes that turn a twelfth of a lap in 3 turns: as there are 12, they meet the start.

```json graphic enemy
{
  "duration": 3,
  "animation": [
    {
      "beam": { "from": { "x": 40, "y": 0 }, "to": { "x": 84, "y": 0 }, "width": 10, "color": { "red": 90, "green": 0, "blue": 110 } },
      "rotation": { "add": [{ "product": [{ "index": "fraction" }, 360] }, { "linear_function": { "a": 10, "b": 0 } }] },
      "repeat": 12
    },
    { "sphere": { "size": 66, "color": { "red": 150, "green": 0, "blue": 150 } } }
  ]
}
```

### Wall

A block in the color of the map, a little lighter in the lower rows.

```json graphic wall
{
  "animation": [
    { "polygon": { "size": 111, "coordinates": [{ "x": 0, "y": 0 }, { "x": 100 }, { "y": 100 }, { "x": 0 }], "color": { "light": { "color": "{{map_base_color}}", "quantity": { "min": ["{{y}}", 40] } } } } },
    { "polygon": { "size": 84, "coordinates": [{ "x": 0, "y": 0 }, { "x": 100 }, { "y": 100 }, { "x": 0 }], "color": { "light": { "color": "{{map_base_color}}", "quantity": 45 } } } }
  ]
}
```

A metal block with a thin border, lit from the left, over a black square that fills the cell:

```json graphic wall
{
  "animation": [
    { "beveled_block": { "size": 111, "beveled_proportion": 0, "color": { "red": 0, "green": 0, "blue": 0 } } },
    {
      "beveled_block": {
        "size": 100,
        "color": "{{map_base_color}}",
        "beveled_proportion": 12,
        "bevel_composition": [
          { "direction": "left", "color": { "red": 255, "green": 255, "blue": 255 }, "intensity": 40 },
          { "direction": "up", "lighten": 25 },
          { "direction": "right", "lighten": -50 },
          { "direction": "down", "lighten": -35 }
        ]
      }
    }
  ]
}
```

A block with a color of its own in each wall, over a border in a darker shade of it:

```json graphic wall
{
  "animation": [
    { "beveled_block": { "size": 111, "beveled_proportion": 0, "color": { "darken": { "color": "{{cell_generated_color}}", "quantity": 65 } } } },
    { "beveled_block": { "size": 96, "beveled_proportion": 18, "color": "{{cell_generated_color}}" } }
  ]
}
```

### Effect

An explosion: a ring that opens and fades, and 16 sparks that fly away at random distances.

```json graphic effect
{
  "duration": 8,
  "animation": [
    {
      "circle": {
        "size": { "easing_function": { "start": 40, "end": 420, "type": "ease_out" } },
        "color": { "red": 255, "green": 200, "blue": 80, "alpha": { "linear_function": { "start": 150, "end": 0 } } }
      }
    },
    {
      "sphere": {
        "size": { "linear_function": { "start": 34, "end": 6 } },
        "color": { "options": [{ "red": 255, "green": 80, "blue": 0 }, { "red": 255, "green": 180, "blue": 0 }] }
      },
      "position": {
        "circle_movement": {
          "radius": { "product": [{ "random": { "min": 250, "max": 600 } }, { "easing_function": { "start": 0, "end": 1, "type": "ease_out" } }] },
          "angle": { "add": [{ "product": [{ "index": "fraction" }, 360] }, { "random": { "min": -8, "max": 8 } }] }
        }
      },
      "repeat": 16
    }
  ]
}
```

## Before answering

- One JSON object with `animation`, without comments or trailing commas.
- Every frame has exactly one shape, or `frames`.
- Every key is in this guide, and is written as here (`color`, not `colour`).
- What repeats ends as it starts.
- It stays inside its cell, unless it is an effect.
