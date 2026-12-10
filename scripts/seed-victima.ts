// Crea a "Ana" y sus pedidos en la víctima. Idempotente: si Ana ya existe, no la duplica.
// Uso: npm run seed:victima  (lee NEXT_PUBLIC_SUPABASE_URL y SUPABASE_SERVICE_ROLE_KEY de .env.local)
import { createClient } from "@supabase/supabase-js";

const EMAIL = "ana@colador.test";
const admin = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, {
  auth: { persistSession: false, autoRefreshToken: false },
});

async function main() {
  const { data: lista, error: e1 } = await admin.auth.admin.listUsers({ perPage: 1000 });
  if (e1) throw e1;
  let ana = lista.users.find((u) => u.email === EMAIL);
  if (!ana) {
    const { data, error } = await admin.auth.admin.createUser({ email: EMAIL, password: crypto.randomUUID(), email_confirm: true });
    if (error) throw error;
    ana = data.user;
    console.log("Ana creada");
  } else console.log("Ana ya existía");
  
  const { count, error: e2 } = await admin.from("pedidos").select("id", { count: "exact", head: true }).eq("user_id", ana.id);
  if (e2) throw e2;
  if (!count) {
    const { error } = await admin.from("pedidos").insert([
      { user_id: ana.id, monto: 1500, payment_status: "pagado" },
      { user_id: ana.id, monto: 3200, payment_status: "pendiente" },
      { user_id: ana.id, monto: 870, payment_status: "pagado" },
    ]);
    if (error) throw error;
    console.log("3 pedidos cargados");
  } else console.log(`Ana ya tiene ${count} pedidos`);
}

main().catch((e) => {
  console.error(e.message);
  process.exit(1);
});
