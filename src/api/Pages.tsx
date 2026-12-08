import { t } from "../i18n/index.ts";

import type { PropsWithChildren } from "@kitajs/html";

// kitajs doesn't escape children on its own, anything from a request needs safe

function Page({ title, children }: PropsWithChildren<{ title: string }>): JSX.Element {
    return (
        <>
            {"<!DOCTYPE html>"}
            <html lang="en">
                <head>
                    <meta charset="utf-8" />
                    <meta name="viewport" content="width=device-width, initial-scale=1" />
                    <title safe>{title}</title>
                    <style>{"body { background-color: #2C2F33; color: #FFFFEA; font-family: sans-serif; text-align: center; padding: 10vh 10vw; } a { color: #FFF; }"}</style>
                </head>
                <body>{children}</body>
            </html>
        </>
    );
}

export function FeaturePage({ name, description }: { description: string | null; name: string }): JSX.Element {
    return (
        <Page title={t("common.pages.featureTitle", name)}>
            {description === null ? <h1 safe>{t("common.pages.unknownFeature", name)}</h1> : <h1>{description}</h1>}
        </Page>
    );
}

export function InviteDonePage(): JSX.Element {
    return (
        <Page title={t("common.pages.inviteTitle")}>
            <h2>
                {t("common.pages.thanks")}
                {" "}
                <u>/help</u>
                {" "}
                {t("common.pages.thanksAfter")}
            </h2>
            <h2>
                {t("common.pages.support")}
                {" "}
                <a href="/links/support">{t("common.pages.supportLink")}</a>
                {" "}
                {t("common.pages.supportAfter")}
            </h2>
        </Page>
    );
}
