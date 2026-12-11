import fs from "node:fs";
import path from "node:path";
import { createClient } from "@supabase/supabase-js";

interface SeedPrompt {
  mode: "truth_or_dare" | "know_me" | "this_or_that" | "after_dark";
  category: string;
  prompt_text: string;
  answer_type: string;
  options: string[] | null;
  intensity: number;
  distance_friendly: boolean;
  active: boolean;
}

function loadEnvFile(): void {
  const envPath = path.resolve(process.cwd(), ".env");
  if (!fs.existsSync(envPath)) return;

  const content = fs.readFileSync(envPath, "utf8");
  for (const line of content.split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;
    const eqIndex = trimmed.indexOf("=");
    if (eqIndex <= 0) continue;
    const key = trimmed.slice(0, eqIndex).trim();
    const val = trimmed.slice(eqIndex + 1).trim();
    if (!process.env[key]) {
      process.env[key] = val;
    }
  }
}

async function main(): Promise<void> {
  loadEnvFile();

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

  if (!url || !serviceRoleKey) {
    console.error(
      "Missing NEXT_PUBLIC_SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY in environment or .env",
    );
    process.exit(1);
  }

  const seedPath = path.resolve(process.cwd(), "supabase/seed/prompts.json");
  const raw = fs.readFileSync(seedPath, "utf8");
  const prompts = JSON.parse(raw) as SeedPrompt[];

  const supabase = createClient(url, serviceRoleKey, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
    },
  });

  const { error, data } = await supabase
    .from("questions")
    .upsert(prompts, { onConflict: "prompt_text" })
    .select("id");

  if (error) {
    console.error("Failed to seed prompts:", error.message, error.code ?? "");
    process.exit(1);
  }

  console.log(
    `Seeded ${data?.length ?? prompts.length} prompts into public.questions.`,
  );
}

main().catch((err) => {
  console.error("Unexpected seed error:", err);
  process.exit(1);
});
