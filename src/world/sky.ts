import { Color, Vector3 } from 'three/webgpu';
import { uniform } from 'three/tsl';

/* The weather and the hour. Everything outdoors reads these. */

export const uWind = uniform(0.2);
/** How clear the night is: 1 shows the stars. */
export const uNight = uniform(0);
/** Brightness of everything the city lights up. */
export const uGlow = uniform(1);
/** How much of the moon is out. */
export const uMoon = uniform(1);
/** Plain daylight on snow and walls, 0 … 1. */
export const uDay = uniform(0);
/** The visitor's light: where it falls on the screen (0 … 1 from the top left), and how strong it is. */
export const uTouch = uniform(new Vector3(0.7, 0.7, 0));
/** First light on the summit, 0 … 1. */
export const uDawn = uniform(0);
export const uSkyTop = uniform(new Color('#02060a'));
export const uSkyLow = uniform(new Color('#0d2a33'));
