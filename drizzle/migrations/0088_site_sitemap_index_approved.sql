CREATE OR REPLACE FUNCTION public.fn_site_sitemap() RETURNS TABLE(slug text, updated_at timestamptz) LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public','pg_catalog' AS $$
  SELECT b.slug, b.updated_at FROM public.businesses b
  WHERE public.fn_site_eligible(b) AND b.slug IS NOT NULL AND coalesce(b.index_approved, false)
    AND nullif(btrim(coalesce(b.phone,'')),'') IS NOT NULL
    AND (nullif(btrim(coalesce(b.description,'')),'') IS NOT NULL OR coalesce(array_length(b.services,1),0) > 0)
  ORDER BY b.slug LIMIT 5000
$$;