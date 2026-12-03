-- =====================================================================
-- Footer copyright text, editable in Admin → Site settings.
--
--   * news_site_settings.copyright_text — a template shown at the bottom of
--     every public page. Placeholders, filled in when the page renders:
--         {year}       current year (India time), e.g. 2027
--         {years}      "Year started"–current year, e.g. 2026–2027
--                      (just the current year if no start year is set)
--         {site_name}  the site name
--     Empty / null = the built-in default:
--         © {years} {site_name}. सर्वाधिकार सुरक्षित।
--
-- Safe to run more than once. The site works before it is run: the footer
-- uses the default text and the setting can't be saved.
-- =====================================================================

alter table public.news_site_settings add column if not exists copyright_text text;
