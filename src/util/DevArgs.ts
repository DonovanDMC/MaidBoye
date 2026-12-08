const USER = /^(?:<@!?)?(\d{15,21})>?$/;
const INTEGER = /^-?\d{1,10}$/;

/** A user id from a mention or a bare id */
export const parseUser = (value: string | undefined): string | null => USER.exec(value ?? "")?.[1] ?? null;
export const parseInteger = (value: string | undefined): number | null => (INTEGER.test(value ?? "") ? Number(value) : null);
