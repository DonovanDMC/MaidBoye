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
        <Page title={`Feature Description - ${name}`}>
            {description === null ? <h1 safe>{`Unknown feature "${name}"`}</h1> : <h1>{description}</h1>}
        </Page>
    );
}

export function InviteDonePage(): JSX.Element {
    return (
        <Page title="Maid Boye - Invite Done">
            <h2>
                Thanks for inviting me! You can use
                <u>/help</u>
                {" "}
                in a server to see my commands.
            </h2>
            <h2>
                For support, join
                <a href="/links/support">this</a>
                {" "}
                server.
            </h2>
        </Page>
    );
}
