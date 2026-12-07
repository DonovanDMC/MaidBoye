import { createWebhookComponent } from "../../../util/WebhookSetup.ts";

export default createWebhookComponent("welcome", interaction => ({ name: interaction.guild.name, avatar: interaction.guild.iconURL("png") }));
