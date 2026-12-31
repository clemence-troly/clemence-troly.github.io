// Supabase Edge Function: send-booking-email
//
// Three actions:
//   - action: "request"  -> sent right after a client submits a booking request.
//             Notifies Clémence only (client gets no email yet, since she
//             validates manually first).
//   - action: "confirm"  -> sent when Clémence confirms the request from the
//             admin page. Sends the confirmation email to the client.
//   - action: "cancel"   -> sent when Clémence cancels an already-confirmed
//             appointment from the admin page. Sends a cancellation notice
//             to the client. Must be called BEFORE the booking row is
//             deleted, since this function looks the booking up by id.
//
// Required secrets:
//   RESEND_API_KEY
// Automatically provided by the Supabase platform:
//   SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY

const RESEND_API_KEY = Deno.env.get("RESEND_API_KEY")!;
const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
const SERVICE_ROLE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;

const ADMIN_EMAIL = "clemence.troly@gmail.com";
const FROM_EMAIL = "Clémence Troly <onboarding@resend.dev>";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

function formatDate(iso: string) {
  const d = new Date(iso);
  return d.toLocaleString("fr-FR", {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    timeZone: "Europe/Paris",
  });
}

async function sendEmail(to: string, subject: string, html: string) {
  const res = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${RESEND_API_KEY}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ from: FROM_EMAIL, to: [to], subject, html }),
  });
  if (!res.ok) {
    const text = await res.text();
    console.error("Resend error", res.status, text);
    return false;
  }
  return true;
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  try {
    const { bookingId, action } = await req.json();
    if (!bookingId || !action) {
      return new Response(JSON.stringify({ error: "bookingId ou action manquant" }), {
        status: 400,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const query = new URLSearchParams({
      select: "*,slots(*)",
      id: `eq.${bookingId}`,
    });

    const bookingRes = await fetch(
      `${SUPABASE_URL}/rest/v1/bookings?${query.toString()}`,
      {
        headers: {
          apikey: SERVICE_ROLE_KEY,
          Authorization: `Bearer ${SERVICE_ROLE_KEY}`,
        },
      },
    );

    const rows = await bookingRes.json();
    const booking = Array.isArray(rows) ? rows[0] : null;

    if (!booking) {
      return new Response(JSON.stringify({ error: "Réservation introuvable" }), {
        status: 404,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const slot = booking.slots;
    const when = slot ? formatDate(slot.starts_at) : "";

    if (action === "request") {
      await sendEmail(
        ADMIN_EMAIL,
        "Nouvelle demande de rendez-vous sur le site",
        `<p>Nouvelle demande de rendez-vous à valider :</p>
         <ul>
           <li>Nom : ${booking.client_name}</li>
           <li>Email : ${booking.client_email}</li>
           <li>Téléphone : ${booking.client_phone ?? "-"}</li>
           <li>Secteur / ville : ${booking.location ?? "-"}</li>
           <li>Créneau demandé : ${when}</li>
           <li>Note : ${booking.note ?? "-"}</li>
         </ul>
         <p>Connectez-vous à la page d'administration pour confirmer ou refuser cette demande.</p>`,
      );
    } else if (action === "confirm") {
      await sendEmail(
        booking.client_email,
        "Votre rendez-vous est confirmé — Clémence Troly",
        `<p>Bonjour ${booking.client_name},</p>
         <p>Votre rendez-vous est confirmé pour le <strong>${when}</strong>.</p>
         <p>À bientôt,<br/>Clémence Troly</p>`,
      );
    } else if (action === "cancel") {
      await sendEmail(
        booking.client_email,
        "Votre rendez-vous est annulé — Clémence Troly",
        `<p>Bonjour ${booking.client_name},</p>
         <p>Votre rendez-vous du <strong>${when}</strong> a été annulé.</p>
         <p>N'hésitez pas à me contacter pour toute question ou pour reprendre rendez-vous.</p>
         <p>À bientôt,<br/>Clémence Troly</p>`,
      );
    } else {
      return new Response(JSON.stringify({ error: "action inconnue" }), {
        status: 400,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    return new Response(JSON.stringify({ ok: true }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (err) {
    console.error(err);
    return new Response(JSON.stringify({ error: String(err) }), {
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
