CREATE TABLE public.mines (
  id uuid NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  name text NOT NULL UNIQUE,
  lat double precision NOT NULL,
  lng double precision NOT NULL,
  base_risk integer NOT NULL DEFAULT 40,
  baseline_violations integer NOT NULL DEFAULT 0,
  last_inspection date,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE public.reports (
  id uuid NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  mine text NOT NULL,
  category text NOT NULL,
  severity text NOT NULL,
  description text NOT NULL DEFAULT '',
  coords text,
  photo boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE public.alerts (
  id uuid NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  report_id uuid NOT NULL REFERENCES public.reports(id) ON DELETE CASCADE UNIQUE,
  mine text NOT NULL,
  severity text NOT NULL,
  status text NOT NULL DEFAULT 'open',
  acted_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE public.audit_log (
  id uuid NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  hash text NOT NULL,
  action text NOT NULL,
  mine text NOT NULL,
  kind text NOT NULL DEFAULT 'report',
  created_at timestamptz NOT NULL DEFAULT now()
);

GRANT SELECT ON public.mines TO anon;
GRANT SELECT ON public.mines TO authenticated;
GRANT ALL ON public.mines TO service_role;

GRANT SELECT, INSERT ON public.reports TO anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.reports TO authenticated;
GRANT ALL ON public.reports TO service_role;

GRANT SELECT, INSERT, UPDATE ON public.alerts TO anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.alerts TO authenticated;
GRANT ALL ON public.alerts TO service_role;

GRANT SELECT, INSERT ON public.audit_log TO anon;
GRANT SELECT, INSERT ON public.audit_log TO authenticated;
GRANT ALL ON public.audit_log TO service_role;

ALTER TABLE public.mines ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.reports ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.alerts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.audit_log ENABLE ROW LEVEL SECURITY;

CREATE POLICY "mines are readable by everyone" ON public.mines FOR SELECT USING (true);

CREATE POLICY "reports are readable by everyone" ON public.reports FOR SELECT USING (true);
CREATE POLICY "anyone can file a report" ON public.reports FOR INSERT WITH CHECK (true);

CREATE POLICY "alerts are readable by everyone" ON public.alerts FOR SELECT USING (true);
CREATE POLICY "anyone can raise an alert" ON public.alerts FOR INSERT WITH CHECK (true);
CREATE POLICY "anyone can act on an alert" ON public.alerts FOR UPDATE USING (true) WITH CHECK (true);

CREATE POLICY "audit log is readable by everyone" ON public.audit_log FOR SELECT USING (true);
CREATE POLICY "anyone can append to the audit log" ON public.audit_log FOR INSERT WITH CHECK (true);

ALTER PUBLICATION supabase_realtime ADD TABLE public.mines;
ALTER PUBLICATION supabase_realtime ADD TABLE public.reports;
ALTER PUBLICATION supabase_realtime ADD TABLE public.alerts;
ALTER PUBLICATION supabase_realtime ADD TABLE public.audit_log;

INSERT INTO public.mines (name, lat, lng, base_risk, baseline_violations, last_inspection) VALUES
  ('Jharia Colliery', 23.7501, 86.4184, 62, 8, '2026-07-28'),
  ('Talcher Coalfield', 20.9498, 85.2331, 41, 4, '2026-08-11'),
  ('Korba Mine', 22.3503, 82.6825, 55, 6, '2026-06-19'),
  ('Singrauli Mine', 24.1997, 82.6753, 34, 4, '2026-08-18');