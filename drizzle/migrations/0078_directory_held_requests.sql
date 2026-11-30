CREATE TABLE public.directory_held_requests (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  listing_id uuid NOT NULL REFERENCES public.directory_listings(id) ON DELETE CASCADE,
  kind text NOT NULL CHECK (kind IN ('quote','recommend')),
  name text NOT NULL,
  email text NOT NULL,
  phone text,
  message text,
  consent boolean NOT NULL DEFAULT false,
  visitor_hash text,
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT ALL ON public.directory_held_requests TO service_role;
ALTER TABLE public.directory_held_requests ENABLE ROW LEVEL SECURITY;
CREATE INDEX directory_held_requests_listing_idx ON public.directory_held_requests (listing_id, created_at DESC);

CREATE OR REPLACE FUNCTION public.fn_directory_hold_request(p_slug text, p_kind text, p_name text, p_email text, p_phone text, p_message text, p_consent boolean, p_website text DEFAULT NULL)
 RETURNS boolean
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_catalog'
AS $function$
DECLARE l public.directory_listings%ROWTYPE; v text := public.fn_request_bucket();
  nm text := btrim(coalesce(p_name,'')); em text := lower(btrim(coalesce(p_email,'')));
  ph text := nullif(btrim(coalesce(p_phone,'')),''); msg text := nullif(btrim(coalesce(p_message,'')),'');
  place text; label text; hdrs json;
BEGIN
  IF nullif(btrim(coalesce(p_website,'')),'') IS NOT NULL THEN RETURN true; END IF;
  BEGIN hdrs := current_setting('request.headers', true)::json; EXCEPTION WHEN others THEN hdrs := NULL; END;
  IF hdrs IS NOT NULL AND public.fn_bot_reason(hdrs->>'user-agent', coalesce(hdrs->>'referer', 'x')) IS NOT NULL THEN RAISE EXCEPTION 'rate_limited'; END IF;
  IF p_kind NOT IN ('quote','recommend') OR p_consent IS NOT TRUE
     OR length(nm) NOT BETWEEN 1 AND 120
     OR length(em) NOT BETWEEN 3 AND 254 OR em !~ '^[^@[:space:]]+@[^@[:space:]]+\.[^@[:space:]]+$'
     OR length(coalesce(ph,'')) > 32 OR length(coalesce(msg,'')) > 1000 THEN
    RAISE EXCEPTION 'invalid_request';
  END IF;
  IF NOT public.fn_rate_bucket_hit('directory_hold:' || v, interval '1 hour', 5)
     OR NOT public.fn_rate_bucket_hit('directory_hold:global', interval '1 hour', 200) THEN
    RAISE EXCEPTION 'rate_limited';
  END IF;
  SELECT * INTO l FROM public.directory_listings WHERE slug = p_slug AND status = 'unclaimed' LIMIT 1;
  IF l.id IS NULL THEN RAISE EXCEPTION 'not_found'; END IF;
  INSERT INTO public.directory_held_requests(listing_id, kind, name, email, phone, message, consent, visitor_hash)
    VALUES (l.id, p_kind, nm, em, ph, msg, true, v);
  place := coalesce(nullif(concat_ws(', ', nullif(l.city, ''), nullif(regexp_replace(coalesce(l.region, ''), '^(US|CA)-', '', 'i'), '')), ''), 'unknown');
  label := CASE WHEN p_kind = 'quote' THEN 'Held quote request' ELSE 'Recommendation' END;
  PERFORM public.enqueue_email('transactional_emails', jsonb_build_object(
    'to', 'info@revvin.co', 'from', 'Revvin <info@revvin.co>', 'reply_to', 'info@revvin.co',
    'subject', label || ': ' || left(l.name, 120),
    'text', label || ' for ' || l.name || ' (' || coalesce(l.category, 'unknown trade') || ', ' || place || ', business phone ' || coalesce(l.phone, 'none listed') || ', /b/' || l.slug || '). The business has not claimed its profile. Visitor: ' || nm || ' <' || em || '>' || coalesce(', ' || ph, '') || '. Message: ' || coalesce(msg, 'none'),
    'html', '<p>' || label || ' for ' || public.fn_directory_html(l.name) || '</p><p>Trade: ' || public.fn_directory_html(coalesce(l.category, 'unknown')) || '<br>City: ' || public.fn_directory_html(place) || '<br>Business phone: ' || public.fn_directory_html(coalesce(l.phone, 'none listed')) || '<br>Profile: /b/' || public.fn_directory_html(l.slug) || '</p><p>Visitor: ' || public.fn_directory_html(nm) || ' &lt;' || public.fn_directory_html(em) || '&gt;' || coalesce(' ' || public.fn_directory_html(ph), '') || '</p><p>Message: ' || public.fn_directory_html(coalesce(msg, 'none')) || '</p><p>The business has not claimed its profile.</p>',
    'purpose', 'transactional', 'label', 'directory_held_request',
    'queued_at', to_char(now() AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"'),
    'idempotency_key', 'directory_held:' || gen_random_uuid()::text, 'message_id', gen_random_uuid()::text));
  RETURN true;
END $function$;
REVOKE ALL ON FUNCTION public.fn_directory_hold_request(text, text, text, text, text, text, boolean, text) FROM public;
GRANT EXECUTE ON FUNCTION public.fn_directory_hold_request(text, text, text, text, text, text, boolean, text) TO anon, authenticated, service_role;

CREATE OR REPLACE FUNCTION public.fn_owner_held_requests()
 RETURNS TABLE(id uuid, kind text, name text, email text, phone text, message text, created_at timestamptz, listing_name text)
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_catalog'
AS $function$
  SELECT h.id, h.kind, h.name, h.email, h.phone, h.message, h.created_at, l.name
  FROM public.directory_held_requests h
  JOIN public.directory_listings l ON l.id = h.listing_id
  JOIN public.businesses b ON b.id = l.claimed_business_id
  WHERE b.user_id = auth.uid() AND b.ownership_status = 'verified' AND l.status = 'claimed'
  ORDER BY h.created_at DESC
  LIMIT 200
$function$;
REVOKE ALL ON FUNCTION public.fn_owner_held_requests() FROM public, anon;
GRANT EXECUTE ON FUNCTION public.fn_owner_held_requests() TO authenticated, service_role;