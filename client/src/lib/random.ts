import type {Rng} from '#shared/rng';

export const random: Rng = () => crypto.getRandomValues(new Uint32Array(1))[0] / 2 ** 32;
