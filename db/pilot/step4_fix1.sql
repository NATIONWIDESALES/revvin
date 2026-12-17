-- REVVIN pilot, step 4 correction: the inbox shows what each request counts as, so a business can see its own record.
CREATE OR REPLACE FUNCTION public.pilot_inbox(p_token text) RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
DECLARE biz uuid := pilot_owner(p_token);
BEGIN
  RETURN coalesce((SELECT jsonb_agg(x.j ORDER BY x.created_at DESC, x.id) FROM (
    SELECT r.created_at, r.id, jsonb_build_object('id', r.id, 'reference', r.reference, 'project_slug', p.slug, 'project_type', v.project_type, 'source', r.source,
      'name', r.name, 'postal_code', r.postal_code, 'work_needed', r.work_needed, 'timeframe', r.timeframe, 'contact_method', r.contact_method, 'contact_value', r.contact_value,
      'status', r.status, 'status_reason', r.status_reason, 'estimate_day', r.estimate_day, 'created_at', r.created_at, 'updated_at', r.updated_at,
      'validity', r.validity, 'two_way', r.two_way, 'counts_as', pilot_request_class(r),
      'notification', (SELECT n.status FROM pilot_notifications n WHERE n.request_id = r.id),
      'events', (SELECT jsonb_agg(jsonb_build_object('status', e.status, 'reason', e.reason, 'at', e.at) ORDER BY e.at) FROM pilot_request_events e WHERE e.request_id = r.id)) AS j
    FROM pilot_requests r JOIN pilot_projects p ON p.id = r.project_id JOIN pilot_project_versions v ON v.id = r.version_id
    WHERE r.business_id = biz ORDER BY r.created_at DESC, r.id LIMIT 200) x), '[]'::jsonb);
END $$;
