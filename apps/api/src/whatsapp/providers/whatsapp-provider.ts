export type WhatsappProviderName = "mock" | "evolution";

export type WhatsappSendInput = {
  phone: string;
  message: string;
  metadata?: Record<string, unknown>;
};

export type WhatsappSendResult = {
  provider: WhatsappProviderName;
  providerId?: string;
  payload: Record<string, unknown>;
  response: Record<string, unknown>;
  mocked?: boolean;
};

export interface WhatsappProvider {
  readonly name: WhatsappProviderName;
  send(input: WhatsappSendInput): Promise<WhatsappSendResult>;
}
