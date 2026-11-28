/** Test formats shown on the single Tests page. Add a new entry here to grow the switcher. */
export const TEST_TYPES = ['test', 'cards', 'theory'] as const;

export type TestType = (typeof TEST_TYPES)[number];
