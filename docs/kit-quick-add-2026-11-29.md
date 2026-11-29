# Kit send on phones, quick add, ad click keys, trade mapping (2026-11-29)

- Intake before: Upload a file (CSV/Excel), Paste a list, Export from your job software (help text), Send us your list (mailto). No way to type customers.
- Intake now: "Add a few customers" first (open by default under 768px), optional "Pick from my phone contacts" (Contact Picker feature-detected), then the four old options unchanged. Quick add saves through the same save() (planIntake dedupe + Free cap, same referral_contacts insert, same attest() permission gate) and then opens the launch composer.
- Launch minimum: no minimum beyond 1 eligible recipient. The composer sends to all eligible contacts; it has no per-contact selection (unchanged).
- Analytics: IGNORED_AD_KEYS (+ oai*/openai*/*clid <= 20 chars) no longer drop page events and are never stored. intake_opened method adds quick_add, contact_picker. DB capture stores meta verbatim (no method allow-list).
- Trade: signup stored "Home Services" correctly; the Kane Dog Tree Service row changed to "Auto Repair" 37s later in onboarding (industry stayed "Home Services"). signupCategory now maps every signup trade to an onboarding option. Added Tree service, Junk removal and hauling, Pressure washing.
- meta-capi edge function shares the signup trade list and was not redeployed.
