// The settings that tune how a map is generated and coloured (engine API 1.4.0; the background, 1.9.0). All are optional
// numbers, except `base_color` and `background_base_color`, objects with one number per channel.

/** Read from global and map sections. */
export const SHARED_GENERATION_KEYS = [
    'minimum_wall_percentage', 'minimum_fruit_required', 'minimum_normal_enemy_required', 'minimum_random_enemy_required',
    'wall_estimated_difficulty', 'normal_enemy_estimated_difficulty', 'random_enemy_estimated_difficulty',
    'fruit_capture_estimated_difficulty', 'simultaneous_fruit_estimated_difficulty_decrease',
    'walls_appearance_probability', 'normal_enemy_appearance_probability', 'random_enemy_appearance_probability',
    'necessary_fruit_appearance_probability', 'color_variation', 'background_color_variation'
] as const;
/** Read from global sections only. */
export const GLOBAL_GENERATION_KEYS = ['base_difficulty_index', 'difficulty_increase_per_level_index'] as const;
/** Read from map sections only. */
export const MAP_GENERATION_KEYS = ['difficulty_index'] as const;

export const GENERATION_KEYS = [...SHARED_GENERATION_KEYS, ...GLOBAL_GENERATION_KEYS, ...MAP_GENERATION_KEYS] as const;
export type GenerationKey = typeof GENERATION_KEYS[number];
