import { tPlain as t } from "../../i18n/index.ts";

import { Csrf } from "./Layout.tsx";

import type { ConfigOption } from "../../util/ConfigMenu.ts";
import type { Session } from "./Session.ts";

const onLabel = (option: { yesNo: boolean }): string => (option.yesNo ? t("common.yes") : t("common.enabled"));
const offLabel = (option: { yesNo: boolean }): string => (option.yesNo ? t("common.no") : t("common.disabled"));

/** The same options as /settings, as one form */
export function OptionsForm<C>({ action, config, disabled = false, options, session }: { action: string; config: C; disabled?: boolean; options: Array<ConfigOption<C>>; session: Session }): JSX.Element {
    return (
        <form method="post" action={action} class="panel">
            <Csrf session={session} />
            {options.map((option) => {
                const current = option.get(config);
                return (
                    <div class="option">
                        <label for={option.id} safe>{option.name}</label>
                        <p class="muted" safe>{option.description}</p>
                        <select id={option.id} name={option.id} disabled={disabled}>
                            {option.type === "boolean"
                                ? (
                                        <>
                                            <option value="true" selected={current === true} safe>{onLabel(option)}</option>
                                            <option value="false" selected={current === false} safe>{offLabel(option)}</option>
                                        </>
                                    )
                                : option.choices.map(choice => <option value={choice.value} selected={choice.value === current} safe>{choice.label}</option>)}
                        </select>
                    </div>
                );
            })}
            <button type="submit" disabled={disabled} safe>{t("dashboard.common.save")}</button>
        </form>
    );
}

export interface OptionChange { id: string; value: boolean | string }

/** Applies what changed, ignoring anything that isn't a valid value. Returns the changes, for the audit log */
export async function applyOptions<C>(options: Array<ConfigOption<C>>, config: C, form: URLSearchParams): Promise<Array<OptionChange>> {
    const changes: Array<OptionChange> = [];
    for (const option of options) {
        const raw = form.get(option.id);
        if (raw === null) continue;
        if (option.type === "boolean") {
            if (raw !== "true" && raw !== "false") continue;
            const value = raw === "true";
            if (option.get(config) === value) continue;
            await option.set(config, value);
            changes.push({ id: option.id, value });
        } else {
            if (!option.choices.some(choice => choice.value === raw) || option.get(config) === raw) continue;
            await option.set(config, raw);
            changes.push({ id: option.id, value: raw });
        }
    }
    return changes;
}
