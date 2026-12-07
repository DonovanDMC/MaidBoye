export function hasBits<T extends bigint | number>(value: T, ...bits: Array<T>): boolean {
    return bits.every(bit => (value & bit) === bit);
}

export function addBits<T extends bigint | number>(value: T, ...bits: Array<T>): T {
    for (const bit of bits) value = (value | bit) as T;
    return value;
}

export function removeBits<T extends bigint | number>(value: T, ...bits: Array<T>): T {
    for (const bit of bits) value = (value & ~bit) as T;
    return value;
}

export function setBit<T extends bigint | number>(value: T, bit: T, enabled: boolean): T {
    return enabled ? addBits(value, bit) : removeBits(value, bit);
}

export function getFlags<K extends string, T extends bigint | number>(list: Record<K, T>, value: T): Array<K> {
    return (Object.entries(list) as Array<[K, T]>)
        // a flag of 0 would always match
        // as bigints, & on numbers only covers 32 bits and some flags are higher
        .filter(([key, bit]) => Number.isNaN(Number(key)) && BigInt(bit) !== 0n && (BigInt(value) & BigInt(bit)) === BigInt(bit))
        .map(([key]) => key);
}
