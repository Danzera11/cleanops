import { Injectable } from "@nestjs/common";
import { EvolutionWhatsappProvider } from "./evolution-whatsapp.provider";
import { MockWhatsappProvider } from "./mock-whatsapp.provider";
import { WhatsappProvider, WhatsappProviderName } from "./whatsapp-provider";

@Injectable()
export class WhatsappProviderFactory {
  constructor(
    private readonly mockProvider: MockWhatsappProvider,
    private readonly evolutionProvider: EvolutionWhatsappProvider
  ) {}

  currentProviderName(): WhatsappProviderName {
    return process.env.WHATSAPP_PROVIDER === "evolution" ? "evolution" : "mock";
  }

  getCurrent(): WhatsappProvider {
    return this.currentProviderName() === "evolution" ? this.evolutionProvider : this.mockProvider;
  }

  getConfig() {
    return {
      provider: this.currentProviderName(),
      evolutionApiUrl: process.env.EVOLUTION_API_URL ?? "http://localhost:8080",
      evolutionInstance: process.env.EVOLUTION_API_INSTANCE ?? "cleanops",
      defaultCountryCode: process.env.EVOLUTION_DEFAULT_COUNTRY_CODE ?? "55"
    };
  }
}
