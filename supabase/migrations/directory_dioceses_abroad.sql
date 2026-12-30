-- Uma diocese pode ter igrejas em mais de um país: a de Chipre e do Golfo tem em Dubai, a de Singapura, em Jacarta.
-- Agora ela entra em todos, com as regiões de cada um. Só troca a função; nenhum dado muda.
CREATE OR REPLACE FUNCTION directory.country_payload(p_code TEXT, p_drafts BOOLEAN, p_since TIMESTAMPTZ) RETURNS JSONB
LANGUAGE sql STABLE SET search_path = '' AS $$
  WITH c AS (SELECT * FROM directory.places p WHERE p.kind = 'country' AND p.code = p_code),
  -- p_since nulo traz todas
  n AS MATERIALIZED (
    SELECT array_agg(h.id) AS ids FROM directory.churches h JOIN c ON c.id = h.country_id
    WHERE h.status IN ('open', 'closed', 'moved')
      AND (p_since IS NULL OR h.updated_at > p_since
        OR h.id IN (SELECT a.church_id FROM directory.answers a WHERE a.church_id IS NOT NULL AND a.updated_at > p_since))
  )
  SELECT jsonb_build_object(
    'country', jsonb_strip_nulls(jsonb_build_object('code', c.code, 'slug', c.slug, 'slugEn', coalesce(c.slug_en, c.slug), 'names', c.names,
      'timezone', c.timezone, 'coverage', c.coverage)) || c.data,
    'regions', (SELECT coalesce(jsonb_agg(jsonb_build_object('code', r.code, 'names', r.names) ORDER BY r.names ->> 'pt'), '[]')
      FROM directory.places r WHERE r.kind = 'region' AND r.parent_id = c.id),
    'organizations', (SELECT coalesce(jsonb_agg(jsonb_strip_nulls(jsonb_build_object(
        'slug', o.slug, 'acronym', o.acronym, 'names', o.names, 'family', o.family, 'website', o.website, 'finder', o.finder_url,
        'descriptions', nullif(o.descriptions, '{}'), 'answers', directory.answers_of(o.id, p_drafts),
        'books', (SELECT jsonb_agg(b.prayer_book ORDER BY b.position) FROM directory.organization_prayer_books b WHERE b.organization_id = o.id)
      )) || o.data ORDER BY o.slug), '[]')
      FROM directory.organizations o JOIN directory.organization_places l ON l.organization_id = o.id AND l.place_id = c.id
      WHERE o.listed AND o.kind NOT IN ('diocese', 'missionary_district')),
    'dioceses', (SELECT coalesce(jsonb_agg(jsonb_strip_nulls(jsonb_build_object(
        'slug', o.slug, 'organization', p.slug, 'names', o.names, 'city', o.see, 'lat', o.latitude, 'lng', o.longitude, 'website', o.website,
        'regions', (SELECT jsonb_agg(r.code ORDER BY r.code) FROM directory.organization_places l JOIN directory.places r ON r.id = l.place_id
          WHERE l.organization_id = o.id AND r.kind = 'region' AND r.parent_id = c.id),
        -- O da sede vem primeiro; com um país só, o campo não vai.
        'countries', (SELECT jsonb_agg(a.code ORDER BY a.id <> o.country_id, a.code) FROM directory.organization_places l
          JOIN directory.places a ON a.id = l.place_id AND a.kind = 'country' WHERE l.organization_id = o.id HAVING count(*) > 1),
        'answers', nullif(directory.answers_of(o.id, p_drafts), '{}')
      )) || o.data ORDER BY o.names ->> 'pt'), '[]')
      FROM directory.organizations o
      JOIN directory.organization_links k ON k.child_id = o.id AND k.kind = 'part_of' AND k.ended IS NULL
      JOIN directory.organizations p ON p.id = k.parent_id
      WHERE o.listed AND o.kind IN ('diocese', 'missionary_district') AND (o.country_id = c.id
        -- Onde só há dioceses na lista, valem as que têm sede no país.
        OR (c.coverage = 3 AND EXISTS (SELECT 1 FROM directory.organization_places l WHERE l.organization_id = o.id AND l.place_id = c.id)))),
    'churches', (SELECT coalesce(jsonb_agg(r.record ORDER BY r.name, r.slug), '[]')
      FROM directory.church_records((SELECT n.ids FROM n), p_drafts) r),
    'books', (SELECT coalesce(jsonb_agg(jsonb_strip_nulls(jsonb_build_object('code', b.code, 'names', b.names, 'year', b.year, 'language', b.language)) || b.data
        ORDER BY b.code), '[]')
      FROM directory.prayer_books b
      WHERE c.data -> 'books' ? b.code OR EXISTS (SELECT 1 FROM directory.organization_prayer_books u
        JOIN directory.organization_places l ON l.organization_id = u.organization_id AND l.place_id = c.id WHERE u.prayer_book = b.code))
  )
  FROM c
$$;
