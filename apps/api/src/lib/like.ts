export const escapeLike = (text: string) => text.replace(/[\\%_]/g, (match) => `\\${match}`);

export const containsPattern = (text: string) => `%${escapeLike(text)}%`;
