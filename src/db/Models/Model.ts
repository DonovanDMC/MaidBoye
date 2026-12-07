import DB from "../DB.ts";

export async function insertRow<T>(table: string, data: Record<string, unknown>, ignoreDuplicate = false): Promise<T | null> {
    const values = withoutUndefined(data);
    const [row] = ignoreDuplicate
        ? await DB<Array<T>>`INSERT INTO ${DB(table)} ${DB(values)} ON CONFLICT DO NOTHING RETURNING *`
        : await DB<Array<T>>`INSERT INTO ${DB(table)} ${DB(values)} RETURNING *`;
    return row ?? null;
}

export async function updateRow<T>(table: string, id: string, data: Record<string, unknown>): Promise<T | null> {
    const values = withoutUndefined(data);
    Reflect.deleteProperty(values, "updated_at");
    const [row] = Object.keys(values).length === 0
        ? await DB<Array<T>>`UPDATE ${DB(table)} SET updated_at = CURRENT_TIMESTAMP(3) WHERE id = ${id} RETURNING *`
        : await DB<Array<T>>`UPDATE ${DB(table)} SET ${DB(values)}, updated_at = CURRENT_TIMESTAMP(3) WHERE id = ${id} RETURNING *`;
    return row ?? null;
}

export async function deleteRow(table: string, id: string): Promise<boolean> {
    const result = await DB`DELETE FROM ${DB(table)} WHERE id = ${id}` as { count: number };
    return result.count > 0;
}

export async function getRow<T>(table: string, id: string): Promise<T | null> {
    const [row] = await DB<Array<T>>`SELECT * FROM ${DB(table)} WHERE id = ${id}`;
    return row ?? null;
}

export function withoutUndefined(data: Record<string, unknown>): Record<string, unknown> {
    return Object.fromEntries(Object.entries(data).filter(([, value]) => value !== undefined));
}

export type Order = "ASC" | "DESC";
// ORDER BY can't take a parameter
export function order(value: Order): ReturnType<typeof DB.unsafe> {
    return DB.unsafe(value === "DESC" ? "DESC" : "ASC");
}
