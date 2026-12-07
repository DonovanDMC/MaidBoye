import {
    type ApplicationCommandOptions,
    type ApplicationCommandOptionsChoice,
    type ApplicationCommandOptionsWithValue,
    ApplicationCommandOptionTypes,
    type ChannelTypes,
} from "oceanic.js";

export default class CommandOption<T extends ApplicationCommandOptionTypes = ApplicationCommandOptionTypes> {
    autocomplete?: boolean;
    channelTypes?: Array<ChannelTypes>;
    choices: Array<ApplicationCommandOptionsChoice> = [];
    description = "";
    max?: number;
    min?: number;
    name: string;
    options: Array<ApplicationCommandOptions> = [];
    required?: boolean;
    type: T;
    constructor(type: T, name: string) {
        this.type = type;
        this.name = name;
    }

    addChoice(name: string, value: string | number): this {
        this.choices.push({ name, value });
        return this;
    }

    addOption(option: CommandOption | ApplicationCommandOptions): this {
        this.options.push(option instanceof CommandOption ? option.finalizeOption() : option);
        return this;
    }

    addOptions(options: Array<CommandOption | ApplicationCommandOptions>): this {
        for (const option of options) this.addOption(option);
        return this;
    }

    finalizeOption(): ApplicationCommandOptions {
        const { description, name, type } = this;
        switch (type) {
            case ApplicationCommandOptionTypes.SUB_COMMAND: {
                return { type, name, description, options: this.options as Array<ApplicationCommandOptionsWithValue> };
            }
            case ApplicationCommandOptionTypes.SUB_COMMAND_GROUP: {
                return { type, name, description, options: this.options } as ApplicationCommandOptions;
            }
            case ApplicationCommandOptionTypes.STRING: {
                return { type, name, description, autocomplete: this.autocomplete, choices: this.choices, minLength: this.min, maxLength: this.max, required: this.required } as ApplicationCommandOptions;
            }
            case ApplicationCommandOptionTypes.INTEGER:
            case ApplicationCommandOptionTypes.NUMBER: {
                return { type, name, description, autocomplete: this.autocomplete, choices: this.choices, minValue: this.min, maxValue: this.max, required: this.required } as ApplicationCommandOptions;
            }
            case ApplicationCommandOptionTypes.CHANNEL: {
                return { type, name, description, channelTypes: this.channelTypes, required: this.required } as ApplicationCommandOptions;
            }
            default: {
                return { type, name, description, required: this.required };
            }
        }
    }

    setAutocomplete(value = true): this {
        this.autocomplete = value;
        return this;
    }

    setChannelTypes(types: Array<ChannelTypes>): this {
        this.channelTypes = types;
        return this;
    }

    setChoices(choices: Array<ApplicationCommandOptionsChoice>): this {
        this.choices = choices;
        return this;
    }

    setDescription(value: string): this {
        this.description = value;
        return this;
    }

    setMinMax(min?: number, max?: number): this {
        this.min = min;
        this.max = max;
        return this;
    }

    setRequired(value = true): this {
        this.required = value;
        return this;
    }
}
