import { ComponentTypes, type InteractionContent, type Message, type MessageComponent, MessageFlags } from "oceanic.js";

export function replaceContent(content: InteractionContent): InteractionContent {
    return { components: [], content: "", embeds: [], ...content };
}

export function isV2(message: Message): boolean {
    return (message.flags & MessageFlags.IS_COMPONENTS_V2) !== 0;
}

export function v2(components: Array<MessageComponent>): InteractionContent {
    return { components, flags: MessageFlags.IS_COMPONENTS_V2 };
}

// v2 messages can't go back to plain content, so the text goes in a text display
export function replaceText(message: Message, content: string): InteractionContent {
    return isV2(message) ? { components: [{ type: ComponentTypes.TEXT_DISPLAY, content }] } : replaceContent({ content });
}

// what's left of a v2 message once its buttons are gone, sections keep their text
export function stripInteractive(components: Array<MessageComponent>): Array<MessageComponent> {
    return components.flatMap((component): Array<MessageComponent> => {
        switch (component.type) {
            case ComponentTypes.ACTION_ROW: return [];
            case ComponentTypes.SECTION: return component.accessory.type === ComponentTypes.THUMBNAIL ? [component] : component.components;
            case ComponentTypes.CONTAINER: {
                const children = stripInteractive(component.components) as typeof component.components;
                return children.length === 0 ? [] : [{ ...component, components: children }];
            }
            case ComponentTypes.COLLAPSIBLE: return [{ ...component, items: component.items.map(item => ({ ...item, components: stripInteractive(item.components) as typeof item.components })) }];
            default: return [component];
        }
    });
}
