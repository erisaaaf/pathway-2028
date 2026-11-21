-- Source registry review (21 Nov 2026). Each site's robots.txt and terms were read.
-- Automated ingestion is enabled ONLY where robots allows it, the terms permit reuse, AND an
-- official feed was verified to return RSS. All other sources stay manual-only (disabled).

update public.sources set
  feed_url = 'https://erasmus-plus.ec.europa.eu/rss.xml', access_method = 'rss', terms_url = 'https://commission.europa.eu/legal-notice_en',
  terms_review_status = 'permitted', enabled = true, polling_interval_hours = 24, robots_checked_at = '2026-11-21',
  notes = 'robots allows /opportunities; content CC BY 4.0 (Commission legal notice). Feed mixes calls, documents and news; most calls target institutions, so items enter review.'
where domain = 'erasmus-plus.ec.europa.eu';

update public.sources set
  feed_url = 'https://www.cmepius.si/feed/', access_method = 'rss', terms_url = 'https://www.cmepius.si/pravno-obvestilo/',
  terms_review_status = 'permitted', enabled = true, polling_interval_hours = 24, robots_checked_at = '2026-11-21',
  notes = 'robots disallows only /wp-content/uploads/dokumenti; legal notice permits non-commercial reproduction with a link to www.cmepius.si. Calls mostly for institutions.'
where domain = 'cmepius.si';

update public.sources set
  feed_url = 'https://youth.europa.eu/rss.xml', access_method = 'rss', terms_url = 'https://youth.europa.eu/terms-conditions_en',
  terms_review_status = 'permitted', enabled = false, robots_checked_at = '2026-11-21',
  notes = 'Terms allow reproduction with acknowledgement, but the only feed carries youth stories, not opportunity calls. Kept disabled to avoid non-opportunity records.'
where domain = 'youth.europa.eu';

update public.sources set terms_url = 'https://oead.at/en/imprint-en', terms_review_status = 'prohibited', enabled = false, robots_checked_at = '2026-11-21',
  notes = 'MANUAL ONLY. Imprint: direct access to OeAD databases via external websites only with express permission. Use grants.at / studyinaustria.at manually and add records with evidence.'
where domain = 'oead.at';

update public.sources set base_url = 'https://www.uwc.org/', terms_url = 'https://uwc.org/terms-conditions/', terms_review_status = 'prohibited', enabled = false, robots_checked_at = '2026-11-21',
  notes = 'MANUAL ONLY. Terms forbid storing content on networked servers and reproduction; robots signals ai-train=no. Feed exists but is not used.'
where domain = 'uwc.org';

update public.sources set domain = 'mash.rks-gov.net', base_url = 'https://mash.rks-gov.net/bursa-dhe-mundesi-per-studentet/', terms_review_status = 'pending', enabled = false, robots_checked_at = '2026-11-21',
  notes = 'MANUAL ONLY. No terms page found (all rights reserved); /feed returns HTML; scholarship listing last updated 2022-2023. Check /lajme/ manually.'
where domain = 'rks-gov.net';

update public.sources set base_url = 'https://www.daad.de/en/studying-in-germany/scholarships/', terms_url = 'https://www.daad.de/en/imprint/', terms_review_status = 'pending', enabled = false, robots_checked_at = '2026-11-21',
  notes = 'MANUAL ONLY for now. robots allows the scholarships page (Crawl-delay 2); imprint silent on automated access; no feed. Scholarship database at www2.daad.de not yet reviewed.'
where domain = 'daad.de';

update public.sources set terms_url = 'https://www.educanada.ca/notices-avis.aspx?lang=eng', terms_review_status = 'pending', enabled = false, robots_checked_at = '2026-11-21',
  notes = 'MANUAL ONLY. Terms silent on automated access; no feed; no scholarship listing page identified.'
where domain = 'educanada.ca';

update public.sources set base_url = 'https://www.sbfi.admin.ch/en/swiss-government-excellence-scholarships', terms_url = 'https://www.admin.ch/gov/en/start/terms-and-conditions.html', terms_review_status = 'pending', enabled = false, robots_checked_at = '2026-11-21',
  notes = 'MANUAL ONLY. Reproduction requires prior written consent; scholarships are postgraduate (low relevance for Fall 2028 bachelor entry).'
where domain = 'sbfi.admin.ch';

insert into public.sources (name, provider_name, domain, base_url, source_type, authority, access_method, item_kind, country_code, terms_review_status, enabled, robots_checked_at, notes)
values ('FLEX Global (Future Leaders Exchange)', 'American Councils / U.S. Department of State', 'discoverflexglobal.org', 'https://www.discoverflexglobal.org/apply-to-flex', 'nonprofit', 'official_primary', 'html', 'opportunity', 'US', 'pending', false, '2026-11-21',
  'MANUAL ONLY. robots allows; no terms page found; no feed. 2027-28 country list includes Kosovo. Program page: https://www.americancouncils.org/programs/flex-global-program')
on conflict do nothing;
