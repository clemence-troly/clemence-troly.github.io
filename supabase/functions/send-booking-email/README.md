# send-booking-email

Fonction Supabase Edge qui envoie les emails liés aux rendez-vous (demande, confirmation, annulation). Voir le détail des trois actions en haut de `index.ts`.

## Déployer une modification

Depuis un poste avec Node.js installé, à la racine de ce dossier (`clemence-troly.github.io`) :

```bash
export SUPABASE_ACCESS_TOKEN="<token d'accès personnel Supabase>"
npx -y supabase functions deploy send-booking-email --project-ref lzyuzepgzpljosomrcuv --use-api --no-verify-jwt
```

Le token d'accès personnel se génère depuis le dashboard Supabase : compte (en haut à droite) → **Access Tokens**.

## Secret requis

La fonction a besoin de `RESEND_API_KEY` (clé API Resend, pour l'envoi des emails), déjà configurée côté Supabase (Project Settings → Edge Functions → Secrets). Elle n'a pas besoin d'être redéfinie ici.
