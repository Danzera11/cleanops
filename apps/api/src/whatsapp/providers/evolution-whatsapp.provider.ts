import { Injectable } from "@nestjs/common";
import { WhatsappProvider, WhatsappSendInput, WhatsappSendResult } from "./whatsapp-provider";

function asErrorSummary(error: unknown) {
  if (error instanceof Error) return error.message.slice(0, 500);
  return String(error).slice(0, 500);
}

@Injectable()
export class EvolutionWhatsappProvider implements WhatsappProvider {
  readonly name = "evolution" as const;

  async send(input: WhatsappSendInput): Promise<WhatsappSendResult> {
    const baseUrl = (process.env.EVOLUTION_API_URL ?? "http://localhost:8080").replace(/\/$/, "");
    const instance = process.env.EVOLUTION_API_INSTANCE ?? "cleanops";
    const apiKey = process.env.EVOLUTION_API_KEY ?? "changeme";
    const countryCode = process.env.EVOLUTION_DEFAULT_COUNTRY_CODE ?? "55";
    const phone = input.phone.startsWith(countryCode) ? input.phone : `${countryCode}${input.phone.replace(/\D/g, "")}`;
    const payload = {
      number: phone,
      text: input.message
    };

    try {
      const response = await fetch(`${baseUrl}/message/sendText/${instance}`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          apikey: apiKey
        },
        body: JSON.stringify(payload)
      });
      const raw = await response.text();
      let json: Record<string, unknown>;
      try {
        json = raw ? JSON.parse(raw) : {};
      } catch {
        json = { raw };
      }

      if (!response.ok) {
        throw new Error(`Evolution API ${response.status}: ${raw.slice(0, 300)}`);
      }

      return {
        provider: this.name,
        providerId: String((json.key as { id?: string } | undefined)?.id ?? json.id ?? json.messageId ?? ""),
        payload,
        response: json
      };
    } catch (error) {
      throw new Error(asErrorSummary(error));
    }
  }
}
