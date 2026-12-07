import { existsSync } from "node:fs";

import { ValidLocation } from "../cmd/Command.ts";
import { debug } from "../Logger.ts";

import type MaidBoye from "../../Client.ts";
import type { AutocompleteInteraction, ComponentInteraction, ModalSubmitInteraction } from "../cmd/Command.ts";
import type { BaseState } from "../State.ts";
import type { AutoCompleteFocusedOption } from "oceanic.js";

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Extra = any;

export interface ComponentHandler<V extends ValidLocation = ValidLocation, T = Extra> {
    action: string;
    command: string | null;
    handle: (this: MaidBoye, interaction: ComponentInteraction<V>, data: BaseState & T) => Promise<unknown>;
    kind: "component";
    location: V;
}

export interface ModalHandler<V extends ValidLocation = ValidLocation, T = Extra> {
    action: string;
    command: string | null;
    handle: (this: MaidBoye, interaction: ModalSubmitInteraction<V>, values: Record<string, string | undefined>, data: BaseState & T) => Promise<unknown>;
    kind: "modal";
    location: V;
}

export interface AutocompleteHandler<V extends ValidLocation = ValidLocation> {
    command: string;
    handle: (this: MaidBoye, interaction: AutocompleteInteraction<V>, focused: AutoCompleteFocusedOption) => Promise<unknown>;
    kind: "autocomplete";
    location: V;
    option: string;
}

/* eslint-disable @typescript-eslint/no-explicit-any */
export type AnyHandler = ComponentHandler<any> | ModalHandler<any> | AutocompleteHandler<any>;
/* eslint-enable @typescript-eslint/no-explicit-any */
type Definition<H extends { kind: string; location: ValidLocation }> = Omit<H, "kind" | "location"> & Partial<Pick<H, "location">>;

export function defineComponent<V extends ValidLocation = ValidLocation.BOTH, T = Record<string, never>>(def: Definition<ComponentHandler<V, T>>): ComponentHandler<V, T> {
    return { location: ValidLocation.BOTH as V, ...def, kind: "component" };
}

export function defineModal<V extends ValidLocation = ValidLocation.BOTH, T = Record<string, never>>(def: Definition<ModalHandler<V, T>>): ModalHandler<V, T> {
    return { location: ValidLocation.BOTH as V, ...def, kind: "modal" };
}

export function defineAutocomplete<V extends ValidLocation = ValidLocation.BOTH>(def: Definition<AutocompleteHandler<V>>): AutocompleteHandler<V> {
    return { location: ValidLocation.BOTH as V, ...def, kind: "autocomplete" };
}

function keyOf(handler: AnyHandler): string {
    return handler.kind === "autocomplete" ? `${handler.command}$${handler.option}` : `${handler.command ?? "null"}$${handler.action}`;
}

const DIR = new URL("../../interactions", import.meta.url).pathname;

export const Handlers = {
    autocomplete: new Map<string, AutocompleteHandler>(),
    component: new Map<string, ComponentHandler>(),
    modal: new Map<string, ModalHandler>(),

    getAutocomplete(command: string, option: string): AutocompleteHandler | null {
        return this.autocomplete.get(`${command}$${option}`) ?? null;
    },

    getComponent(command: string | null, action: string): ComponentHandler | null {
        return this.component.get(`${command ?? "null"}$${action}`) ?? null;
    },

    getModal(command: string | null, action: string): ModalHandler | null {
        return this.modal.get(`${command ?? "null"}$${action}`) ?? null;
    },

    async load(dir = DIR): Promise<void> {
        for (const folder of ["components", "modals", "autocomplete"]) {
            if (!existsSync(`${dir}/${folder}`)) continue;
            const files = [...new Bun.Glob(`${folder}/**/*.ts`).scanSync({ cwd: dir, absolute: true })].sort();
            for (const file of files) this.register((await import(file) as { default: AnyHandler }).default, file);
        }
        debug("interactions:load", `Loaded ${this.component.size} components, ${this.modal.size} modals and ${this.autocomplete.size} autocomplete handlers`);
    },

    register(handler: AnyHandler | undefined, file: string): void {
        if (handler === undefined || !["component", "modal", "autocomplete"].includes(handler.kind)) throw new TypeError(`${file} doesn't export a handler`);
        const map = this[handler.kind] as Map<string, AnyHandler>;
        const key = keyOf(handler);
        if (map.has(key)) throw new Error(`Duplicate ${handler.kind} handler "${key}" in ${file}`);
        map.set(key, handler);
    },
};
