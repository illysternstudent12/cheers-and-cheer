/*
 * The demo at /demo: the whole app with invented bars, coupons and fans. It has
 * its own database inside the visitor's browser and never talks to the server.
 * These accounts exist only there.
 */
export const DEMO_PASSWORD = 'PilotOwner!2026'
export const DEMO_FAN = { email: 'fan@cheers.test', password: 'PilotFan!2026' }
export const DEMO_BAR = 'copper-tap'
export const demoOwner = (venueId: string) => `owner+${venueId}@cheers.test`
