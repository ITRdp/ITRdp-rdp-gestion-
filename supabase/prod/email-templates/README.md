# Plantillas de correo Supabase (ES + marca)

**Acción manual requerida:** copiar el HTML en **Authentication → Email Templates** del proyecto de producción. El código en este repo no aplica las plantillas solo; hay que pegarlas en el panel de Supabase.

| Archivo | Plantilla Supabase | Enlace |
|---|---|---|
| `recovery.html` | Reset password | `/auth/confirm?...&type=recovery&next=/restablecer` |
| `invite.html` | Invite user | `/auth/confirm?...&type=invite&next=/primer-ingreso` |
| `change-email.html` | Change email address | `/auth/confirm?...&type=email_change&next=/ajustes` |

Subject sugeridos:

- Recovery: `Restablecer contraseña — RDP Gestión`
- Invite: `Invitación a RDP Gestión`
- Change email: `Confirma tu nuevo correo — RDP Gestión`

Los botones usan `{{ .SiteURL }}/auth/confirm?token_hash={{ .TokenHash }}&type=…&next=…` (no `{{ .ConfirmationURL }}`).
Marca: Rojas · De Paz Abogados · `#340613` · `#D49F69`.
