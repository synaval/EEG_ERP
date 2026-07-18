import { env } from "cloudflare:workers";

export async function GET() {
  const runtime = env as unknown as Record<string, string | undefined>;
  return Response.json({
    methods: [
      { id: "wave", name: "Wave", description: "Paiement direct depuis l’application Wave", ready: Boolean(runtime.WAVE_API_KEY) },
      { id: "flutterwave", name: "Carte & mobile money", description: "Carte bancaire et moyens mobiles via Flutterwave", ready: Boolean(runtime.FLW_SECRET_KEY) },
      { id: "orange", name: "Orange Money", description: "Disponible via Flutterwave ; accès direct après agrément marchand Orange", ready: Boolean(runtime.FLW_SECRET_KEY), gateway: "flutterwave" },
    ],
  });
}
