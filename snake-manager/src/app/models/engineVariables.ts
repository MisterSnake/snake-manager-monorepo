// The engine's variables a numeric field or a condition can read (engine API 1.5.0), and the moment the game knows each
// one. Part of the engine's public contract (its configuration guide): a spec compares the names with the schema copy,
// and the moments are checked by hand on each engine release.

/**
 * The points at which the game reads keys, in order: three for the whole game, six for each map (`map1b`, the background, from engine 1.10.0), and play. A field
 * reads at one of them; a variable can be used from the first one at which its value is known.
 */
export const MOMENTS = ['game1', 'game2', 'game3', 'map1', 'map1b', 'map2', 'map3', 'map4', 'map5', 'play'] as const;
export type Moment = typeof MOMENTS[number];

export interface EngineVariable {
    name: string;
    label: string;
    description: string;
    unit?: string;
    type: 'number' | 'boolean';
    /** The first moment at which the game knows its value. */
    knownFrom: Moment;
}

const number = (name: string, knownFrom: Moment, label: string, description: string, unit?: string): EngineVariable =>
    ({ name, label, description, type: 'number', knownFrom, ...(unit === undefined ? {} : { unit }) });

export const ENGINE_VARIABLES: readonly EngineVariable[] = [
    { name: 'game_is_mobile', label: 'On mobile', description: '1 on a phone or tablet, 0 on a computer.', type: 'boolean', knownFrom: 'game1' },
    number('game_chosen_difficulty', 'game2', 'Chosen difficulty', 'The difficulty level of the game.'),
    number('game_base_difficulty_index', 'game3', 'Base difficulty index', 'The difficulty budget of level 1.'),
    number('game_difficulty_increase_per_level_index', 'game3', 'Difficulty increase per level', 'The budget added on each level.'),
    number('game_map_required', 'map1', 'Maps of the game', 'How many maps are cleared to finish the game.'),
    number('map_current_level', 'map1', 'Map level', 'The number of the map being played: 1 for the first one.'),
    number('map_difficulty_index', 'map1b', 'Difficulty index', 'The difficulty budget of this map.'),
    number('map_color_variation', 'map1b', 'Colour variation', 'The colour variation of this map.'),
    number('map_background_color_variation', 'map2', 'Background variation', 'How far the patches of the background are from its colour.'),
    number('map_x_dimension', 'map3', 'Board width', 'The columns of the board.', 'cells'),
    number('map_y_dimension', 'map3', 'Board height', 'The rows of the board.', 'cells'),
    number('map_speed', 'map3', 'Speed', 'Milliseconds per turn of this map, not the game speed setting.', 'ms per turn'),
    number('map_minimum_wall_percentage', 'map4', 'Minimum of walls', 'The starting amount of walls.', '%'),
    number('map_minimum_fruit_required', 'map4', 'Minimum of fruits', 'The starting amount of required fruits.'),
    number('map_minimum_normal_enemy_required', 'map4', 'Minimum of normal enemies', 'The starting amount of normal enemies.'),
    number('map_minimum_random_enemy_required', 'map4', 'Minimum of random enemies', 'The starting amount of random enemies.'),
    number('map_initial_snake_length', 'map4', "Snake's starting length", 'The length the snake starts the map with.', 'cells'),
    number('map_required_fruits', 'map5', 'Fruits required', 'The fruits needed to clear this map.'),
    number('map_simultaneous_fruit', 'map5', 'Simultaneous fruits', 'The fruits on the board at once on this map.'),
    number('map_enemy_number', 'map5', 'Enemies', 'The enemies of this map, normal and random.'),
    number('current_player_score', 'play', 'Score', 'The score so far.'),
    number('current_player_lives', 'play', 'Lives', 'The lives left.'),
    number('current_remaining_fruits', 'play', 'Remaining fruits', 'The fruits left to clear the map.'),
    number('current_snake_length', 'play', 'Snake length', 'The cells the snake takes now.', 'cells')
];

const BY_NAME = new Map(ENGINE_VARIABLES.map(variable => [variable.name, variable]));

export function engineVariable(name: string): EngineVariable | null {
    return BY_NAME.get(name) ?? null;
}

/** The variables whose value the game knows when it reads something at `moment`. */
export function variablesAt(moment: Moment): EngineVariable[] {
    const at = MOMENTS.indexOf(moment);
    return ENGINE_VARIABLES.filter(variable => MOMENTS.indexOf(variable.knownFrom) <= at);
}

/** Why a field offering `offered` cannot read the variable `name`; null when it can. */
export function variableWarning(name: string, offered: readonly EngineVariable[]): string | null {
    if (name === '' || offered.some(variable => variable.name === name)) {
        return null;
    }
    const variable = engineVariable(name);
    return variable === null ? 'The game has no value with this name.'
        : variable.type === 'boolean' ? 'This is a yes/no value, not a number.' : 'The game does not know this value when it reads this field.';
}

/** The name in a `"{{name}}"` text, or null when the value is not one. */
export function engineVariableName(value: unknown): string | null {
    return typeof value === 'string' ? /^\s*\{\{\s*(\w+)\s*\}\}\s*$/.exec(value)?.[1] ?? null : null;
}

/** When the game reads each modelled field, by its JSON key (`snake_size` for `snake.size`). */
export const FIELD_MOMENTS: Readonly<Record<string, Moment>> = {
    difficulty: 'game1', lives: 'game1',
    base_difficulty_index: 'game2', difficulty_increase_per_level_index: 'game2',
    finish_game_when: 'game3',
    difficulty_index: 'map1', color_variation: 'map1', base_color: 'map1',
    background_color_variation: 'map1b', background_base_color: 'map1b',
    dimensions: 'map2', game_speed: 'map2',
    minimum_wall_percentage: 'map3', minimum_fruit_required: 'map3', minimum_normal_enemy_required: 'map3',
    minimum_random_enemy_required: 'map3', wall_estimated_difficulty: 'map3', normal_enemy_estimated_difficulty: 'map3',
    random_enemy_estimated_difficulty: 'map3', fruit_capture_estimated_difficulty: 'map3',
    simultaneous_fruit_estimated_difficulty_decrease: 'map3', walls_appearance_probability: 'map3',
    normal_enemy_appearance_probability: 'map3', random_enemy_appearance_probability: 'map3',
    necessary_fruit_appearance_probability: 'map3', snake_size: 'map3',
    fruit_required: 'map4', simultaneous_fruits: 'map4', enemy_quantities: 'map4'
};

/** The moment of a field; items, limits, strategies and actions (`map5`) are not listed. */
export function fieldMoment(key: string): Moment {
    return FIELD_MOMENTS[key] ?? 'map5';
}
