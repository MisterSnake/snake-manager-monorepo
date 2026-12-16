import { MapParameters } from './mapParameters';
import { JsonObject } from '../utils';

describe('MapParameters simultaneous_fruits', () => {
  function roundTrip(configuration: object): JsonObject | null {
    const params = new MapParameters();
    params.chargeConfiguration(configuration);
    return params.getSnakeParams();
  }

  it('reads and writes simultaneous_fruits as a number', () => {
    const saved = roundTrip({ simultaneous_fruits: 5 });
    expect(saved?.simultaneous_fruits).toBe(5);
    expect(saved).not.toHaveProperty('simultaneus_fruits');
  });

  it('reads and writes simultaneous_fruits as a range', () => {
    expect(roundTrip({ simultaneous_fruits: { min: 2, max: 6 } })?.simultaneous_fruits).toEqual({ min: 2, max: 6 });
  });

  it('no longer reads the old misspelled simultaneus_fruits key', () => {
    const params = new MapParameters();
    params.chargeConfiguration({ simultaneus_fruits: 3 });
    expect(params.simultaneousFruit).toBeNull();
  });
});
